// `soot-channel <telegram|discord>` process lifecycle (channel-adapter.v1 §2, §4.1–4.2).
import {ChannelLink} from './link.js';
import {HostClient, exitOf} from './client.mjs';
import {EXIT_CONFIG, EXIT_OK, ExitError, PlatformError, backoff, deadline, makeLogger, sleep} from './errors.mjs';
import {Inbound} from './inbound.mjs';
import {Journal} from './journal.mjs';
import {Outbox} from './outbox.mjs';
import {Telegram} from '../platform/telegram.mjs';
import {Discord} from '../platform/discord.mjs';

export const CONTRACT = 'channel-adapter.v1';
export const VERSION = '0.3.0';
// channel-adapter v1.2 (§10.1): declared on every StatusReport.
export const CONTRACT_REVISION = 2;
const PLATFORMS = {telegram: Telegram, discord: Discord};
const REQUIRED = ['SOOT_CHANNEL_API', 'SOOT_CHANNEL_TOKEN', 'SOOT_CHANNEL_BINDING', 'SOOT_CHANNEL_PLATFORM', 'SOOT_CHANNEL_PLATFORM_TOKEN', 'SOOT_CHANNEL_STATE_DIR'];
const STOP_BUDGET_MS = 9000;

// Reads only the contract environment. Anything missing or inconsistent is a
// configuration the adapter cannot fix: exit 78.
export function readConfig(argv, env) {
  const platform = argv[0];
  if (env.SOOT_CHANNEL_CONTRACT !== CONTRACT) throw new ExitError(EXIT_CONFIG, 'unsupported_contract');
  for (const name of REQUIRED) if (!env[name]) throw new ExitError(EXIT_CONFIG, `missing_${name.toLowerCase()}`);
  if (!PLATFORMS[platform] || env.SOOT_CHANNEL_PLATFORM !== platform) throw new ExitError(EXIT_CONFIG, 'platform_mismatch');
  return {
    platform,
    api: env.SOOT_CHANNEL_API,
    token: env.SOOT_CHANNEL_TOKEN,
    binding: env.SOOT_CHANNEL_BINDING,
    platformToken: env.SOOT_CHANNEL_PLATFORM_TOKEN,
    stateDir: env.SOOT_CHANNEL_STATE_DIR,
  };
}

// Runs until stopped or a terminal condition; resolves to the exit code.
// `options` exists for tests: platform base URLs, fetch/WebSocket and the link's timings.
export async function runAdapter({argv, env, stop, log = makeLogger(), fetch = globalThis.fetch, platformOptions = {}, timing = {}}) {
  const stopper = new AbortController();
  const signal = stopper.signal;
  stop?.addEventListener('abort', () => stopper.abort(), {once: true});
  let config;
  try { config = readConfig(argv, env); }
  catch (error) { log('config_invalid', {detail: error.detail}); return error.exitCode; }

  let session, platform, outbox, status, link;
  try {
    const journal = new Journal(config.stateDir);
    link = new ChannelLink({
      base: config.api.replace(/\/+$/, ''), secret: config.token, fetch, timing,
      // The runtime supervises this process and may itself be restarting: wait for it.
      attempts: Infinity, lastTry: signal, replaceable: true,
      cursor: journal.cursor ?? undefined, onCursor: seq => journal.setCursor(seq),
      beforeReconnect: async () => { session = await fetchSession(client); },
      onState: (state, detail) => { if (state === 'degraded' && !signal.aborted) log('outbox_lost', {detail}); },
      onRetry: (error, path) => log('host_retry', {path: path.split('?')[0], status: error.status, code: error.code}),
    });
    const client = new HostClient(link);
    session = await fetchSession(client);
    platform = new PLATFORMS[config.platform]({token: config.platformToken, fetch, log, backoffBase: timing.backoffMinMs, ...platformOptions});
    status = new StatusReporter(link, log);
    status.report('connecting');
    const account = await startPlatform(platform, status, signal, timing.backoffMinMs);
    if (!account) return EXIT_OK;
    status.account = account;
    // The host serves revision-2 fields (`places`) only once a status has
    // declared that revision; the session read before it lacks them.
    await Promise.race([status.report('connected', null, true), deadline(3000)]);
    try { session = await fetchSession(client); }
    catch (error) { if (error instanceof ExitError) throw error; log('session_refresh_failed', {name: error?.name}); }

    const health = (state, detail, reason) => status.report(state, detail, false, reason);
    const inbound = new Inbound({client, journal, platform: platform.name, getSession: () => session, ops: platform.ops(), log});
    let fatal;
    const failed = new Promise(resolve => { fatal = resolve; });
    outbox = new Outbox({link, journal, platform, getSession: () => session, log, onHealth: health});
    outbox.onFatal = fatal;
    const stopped = new Promise(resolve => signal.addEventListener('abort', () => resolve(null), {once: true}));
    const outcome = await Promise.race([
      platform.listen(inbound, journal, signal, health).then(() => null, error => error),
      outbox.run(signal).then(() => null, error => error),
      failed, stopped,
    ]);
    stopper.abort();
    await Promise.race([outbox.drain(), deadline(STOP_BUDGET_MS)]);
    return await finish(outcome, status, log);
  } catch (error) {
    stopper.abort();
    if (outbox) await Promise.race([outbox.drain(), deadline(STOP_BUDGET_MS)]);
    return await finish(error, status, log);
  } finally {
    platform?.close?.();
    link?.close();
  }
}

async function finish(outcome, status, log) {
  if (!outcome) return EXIT_OK;
  outcome = exitOf(outcome);
  if (outcome instanceof ExitError) { log('exit', {code: outcome.exitCode, detail: outcome.detail}); return outcome.exitCode; }
  if (outcome instanceof PlatformError && outcome.tokenInvalid) {
    await status?.final('platform_token_invalid', outcome.code, outcome.reason);
    log('exit', {code: EXIT_CONFIG, detail: outcome.code});
    return EXIT_CONFIG;
  }
  log('crash', {name: outcome?.name, code: outcome?.code});
  return 1;
}

async function fetchSession(client) {
  const {status, body} = await client.get('/v1/channel/session');
  if (status !== 200) throw new ExitError(EXIT_CONFIG, body?.code || `session_${status}`);
  if (body.contract !== CONTRACT) throw new ExitError(EXIT_CONFIG, 'unsupported_contract');
  return body;
}

// The platform's first call proves the bot token. Rejected → exit 78 (after
// status); unreachable → retry with backoff while reporting degraded.
async function startPlatform(platform, status, signal, base = 1000) {
  for (let attempt = 0; !signal.aborted; attempt++) {
    try { return await platform.start(signal); }
    catch (error) {
      if (!(error instanceof PlatformError) || error.tokenInvalid) throw error;
      status.report('degraded', error.code, false, error.reason);
      await sleep(Math.max(error.retryAfter * 1000, backoff(attempt, base)), signal);
    }
  }
  return null;
}

class StatusReporter {
  constructor(link, log) {
    this.link = link;
    this.log = log;
    this.state = null;
    this.detail = null;
    this.reason = null;
    this.account = null;
  }

  // Sent on every change (health never blocks delivery); the link repeats it every minute.
  report(state, detail = null, force = false, reason = null) {
    if (!force && state === this.state && detail === this.detail && reason === this.reason) return Promise.resolve();
    if (!force && state === 'connected' && this.state === 'connected') return Promise.resolve();
    this.state = state;
    this.detail = detail;
    this.reason = reason;
    const body = {state, adapter_version: VERSION, contract_revision: CONTRACT_REVISION};
    if (reason) body.reason = reason;
    if (detail) body.detail = detail;
    if (this.account) body.platform_account = this.account;
    return this.link.report(body).catch(error => this.log('status_failed', {code: error?.code}));
  }

  async final(state, detail, reason) {
    await Promise.race([this.report(state, detail, true, reason), deadline(3000)]);
  }
}
