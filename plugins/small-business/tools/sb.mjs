// small-business tools: `node tools/sb.mjs <name> [KEY=value ...]` reads the ToolContext on stdin and writes one
// JSON output. The KEY=value arguments are the plugin settings the runtime fills in from ${user_config.KEY};
// storage is this plugin's own tables.
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { storage, SbError, fail, settingsOf } from './lib/base.mjs';
import { goal_list, goal_get, goal_propose, goal_update, goal_checkin, goal_approve } from './lib/goals.mjs';
import { goals_watch } from './lib/watch.mjs';
import { goals_import } from './lib/import.mjs';
import { history_import } from './lib/history.mjs';
import { scoreboard_sync, metrics_record } from './lib/board-sync.mjs';
import { goals_checkin, board_read } from './lib/checkin.mjs';
import { signals } from './lib/signals.mjs';
import { digest_save, decide, opportunities_card } from './lib/opportunities.mjs';
import { topic_next, topic_sync } from './lib/topics.mjs';
import { review } from './lib/review.mjs';
import { handoff_events_apply } from './lib/events.mjs';
import { overview_view } from './lib/overview.mjs';
import { overview_action } from './lib/overview-action.mjs';
import { business_get, business_save, business_view, business_action } from './lib/business.mjs';

export const TOOLS = {
  goal_list, goal_get, goal_propose, goal_update, goal_checkin, goal_approve, goals_watch, goals_import, history_import,
  scoreboard_sync, metrics_record, goals_checkin, board_read, signals, digest_save, opportunities_card,
  // Through an approval card or MCP: the operator who approves is the decider.
  decide: (input, deps) => decide(input, deps, { by: 'operator' }),
  topic_next, topic_sync, review, handoff_events_apply, overview_view, overview_action,
  business_get, business_save, business_view, business_action,
};

const PROJECT = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export async function run(name, ctx, { args = [], env = process.env, store, now = Date.now(), fetchImpl = fetch, apiTimeoutMs, home = homedir() } = {}) {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : null;
  if (!tool) fail('invalid_request', `Unknown tool ${name}.`);
  const input = ctx?.input && typeof ctx.input === 'object' ? ctx.input : {};
  const said = String(ctx?.project ?? env.SOOT_PROJECT ?? ''), project = PROJECT.test(said) ? said : null;
  const settings = settingsOf(args);
  return tool(input, {
    // `env` is what a tool may know of its run, and nothing of the machine: the plugin asks for no environment variable.
    // The run's product is one value for every module, whichever way the host said it; the key is the product's own setting.
    env: { SOOT_PROJECT: project ?? undefined, SCOREBOARD_KEY: env.SCOREBOARD_KEY, NORTH_STAR: settings.north_star },
    store: store ?? storage(env, fetchImpl), now, fetch: fetchImpl, apiTimeoutMs, ctx: ctx ?? {}, soot: ctx?.soot ?? null, settings, project, home,
  });
}

async function readStdin() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 4_000_000) fail('invalid_request', 'Input too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export async function main(name, args) {
  try {
    process.stdout.write(JSON.stringify(await run(name, await readStdin(), { args })) + '\n');
  } catch (e) {
    const known = e instanceof SbError;
    process.stdout.write(JSON.stringify({ error: { code: known ? e.code : 'failed', message: known ? e.message : 'The small-business tool could not complete the request.' } }) + '\n');
    if (!known) { process.stderr.write(`${e?.stack ?? e}\n`); process.exitCode = 1; }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2], process.argv.slice(3));
