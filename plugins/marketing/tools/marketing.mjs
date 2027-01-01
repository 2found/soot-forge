// Hubless marketing tools: `node tools/marketing.mjs <name>` reads the
// ToolContext on stdin and writes one JSON output. Storage is this plugin's own
// (`plugin:marketing`); nothing here forwards to a hub.
import { pathToFileURL } from 'node:url';
import { storage, MarketingError } from './lib/store.mjs';
import * as ops from './lib/ops.mjs';
import { page_view, page_action, answer } from './lib/page.mjs';
import { video_import } from './lib/video.mjs';
import { video_brief } from './lib/brief.mjs';
import { video_job } from './lib/video-jobs.mjs';
import { answered } from './lib/factory-remote.mjs';
import { follow } from './lib/factory-send.mjs';
import { campaign_save, campaign_report } from './lib/campaign.mjs';
import { plan } from './lib/plan.mjs';
import { channels_probe } from './lib/probe.mjs';
import { report } from './lib/report.mjs';
import { radar_read, signals_list, signals_mark } from './lib/radar.mjs';
import { video_stats } from './lib/stats.mjs';
import { inputs_health } from './lib/health.mjs';
import { library_scan, item_save, file_read } from './lib/library.mjs';
import { followPosts } from './lib/actions.mjs';
import { slides_make } from './lib/slides.mjs';
import { publish_bundle, release_due } from './lib/bundle.mjs';
import { cms_autopublish } from './lib/autopublish.mjs';
import { measure } from './lib/measure.mjs';
import { geo_record } from './lib/geo.mjs';
import { retired } from './lib/item-social.mjs';
import { text_due } from './lib/text-due.mjs';
import { bundle_due } from './lib/bundle-due.mjs';

export const TOOLS = {
  draft_save: ops.draft_save, items: ops.items, check: ops.check, schedule: ops.schedule, due: ops.due,
  claim: ops.claim, record: ops.record, fail: ops.failIntent, pause: ops.pause,
  page_view, page_action, facts_sync: ops.facts_sync, gsc_sync: ops.gsc_sync, seo_brief: ops.seo_brief,
  channels_setup: ops.channels_setup, raised: ops.raised, answer, replies_sync: ops.replies_sync, reply_save: ops.reply_save,
  video_import, video_brief, video_job: (input, deps) => (input.follow === true ? follow(input, deps) : input.answer !== undefined ? answered(input, deps) : video_job(input, deps)), campaign_save, campaign_report, plan, channels_probe, report,
  radar_read, signals_list, signals_mark, video_stats, inputs_health, text_due, bundle_due,
  // The scan also reads what became of the posts somebody was asked to send: no schedule of their own.
  library_scan: async (input, deps) => { const out = await library_scan(input, deps); return out.ok ? { ...out, posts: await followPosts(deps) } : out; },
  item_save, file_read, slides_make, publish_bundle, release_due, cms_autopublish, measure, geo_record,
  // The hub social queue takes no new posts: the refusal says where social posts go (item-social.mjs).
  social_queue: async () => retired('social_queue'),
};

const REPAIRS = new Set(['page_action', 'release_due']);

/** Run one tool; `deps` overrides the store, clock and fetch in tests. */
export async function run(name, ctx, { env = process.env, store, now = Date.now(), fetchImpl = fetch, apiTimeoutMs, exec } = {}) {
  const tool = TOOLS[name];
  if (!tool) throw new MarketingError('invalid_request', `Unknown tool ${name}.`);
  const input = ctx?.input ?? {};
  const deps = { store: store ?? storage(env, fetchImpl), now, env };
  // The legacy `tiktok` row's one-time repair (ops.retireLegacyTiktok) also runs before the desk's actions and the release
  // schedule; due and channels_setup run it themselves. A preflight never writes.
  if (REPAIRS.has(name) && ctx?.hook !== 'tool.preflight') await ops.retireLegacyTiktok(deps.store, { env, now });
  return tool(input, { store: deps.store, now, env, fetch: fetchImpl, apiTimeoutMs, exec, soot: ctx?.soot ?? ctx?.miniapp?.soot ?? ctx?.page?.soot ?? null, page: ctx?.miniapp?.miniapp ?? ctx?.page?.page ?? null, request_id: ctx?.request_id ?? input.request_id, hook: ctx?.hook ?? 'tool.call', viewer: ctx?.viewer ?? null, event: ctx?.event ?? null,
    // The host's envelope: the team and, on a call a person approved, that approval's id.
    team: env.SOOT_TEAM || null, approval: ctx?.approval?.id ? { id: String(ctx.approval.id) } : null,
    // The team the mini app belongs to and the plugins that team has (Micro Fish, email): the host passes them on the mini app.
    teams: Array.isArray(ctx?.miniapp?.teams) ? ctx.miniapp.teams : null, plugins: Array.isArray(ctx?.miniapp?.plugins) ? ctx.miniapp.plugins : null });
}

async function readStdin() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 1_000_000) throw new MarketingError('invalid_request', 'Input too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

/** A person must sign in again: the host sign-in shape `{needs_person: {credential}}`
 * exits 1 (a decided refusal) so the host raises its sign-in item. `due` always
 * lists its needs_person items as an array, which is not that signal. */
export const signInExit = out => typeof out?.needs_person?.credential === 'string';

export async function main(name) {
  let ctx = {};
  try {
    ctx = await readStdin();
    const out = await run(name, ctx);
    process.stdout.write(JSON.stringify(out) + '\n');
    if (signInExit(out)) process.exitCode = 1;
  } catch (e) {
    const known = e instanceof MarketingError;
    // A preflight refusal is the exit status: the host shows no approval card and tells the Soot why.
    if (ctx?.hook === 'tool.preflight') { process.stderr.write((known ? e.message : 'The preview could not be built.') + '\n'); process.exitCode = 1; return; }
    process.stdout.write(JSON.stringify({ error: { code: known ? e.code : 'failed', message: known ? e.message : 'The marketing tool could not complete the request.' } }) + '\n');
    if (!known) process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2]);
