// small-business tools: `node tools/sb.mjs <name> [KEY=value ...]` reads the ToolContext on stdin and writes one
// JSON output. The KEY=value arguments are the plugin settings the runtime fills in from ${user_config.KEY};
// storage is this pack's own tables.
import { pathToFileURL } from 'node:url';
import { storage, SbError, fail, settingsOf } from './lib/base.mjs';
import { goal_list, goal_get, goal_propose, goal_update, goal_checkin, goal_approve } from './lib/goals.mjs';
import { goals_watch } from './lib/watch.mjs';
import { goals_import } from './lib/import.mjs';
import { goals_checkin, board_read } from './lib/scoreboard.mjs';
import { goal_page_view, goal_page_action } from './lib/page.mjs';
import { business_get, business_save, business_view, business_action } from './lib/business.mjs';

export const TOOLS = { goal_list, goal_get, goal_propose, goal_update, goal_checkin, goal_approve, goals_watch, goals_import, goals_checkin, board_read, goal_page_view, goal_page_action, business_get, business_save, business_view, business_action };

const PROJECT = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export async function run(name, ctx, { args = [], env = process.env, store, now = Date.now(), fetchImpl = fetch } = {}) {
  const tool = TOOLS[name];
  if (!tool) fail('invalid_request', `Unknown tool ${name}.`);
  const input = ctx?.input && typeof ctx.input === 'object' ? ctx.input : {};
  const project = String(ctx?.project ?? env.SOOT_PROJECT ?? '');
  return tool(input, {
    store: store ?? storage(env, fetchImpl), now, env, fetch: fetchImpl, ctx: ctx ?? {},
    settings: settingsOf(args), project: PROJECT.test(project) ? project : null,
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
