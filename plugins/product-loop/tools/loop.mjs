// product-loop tools: `node tools/loop.mjs <name>` reads the ToolContext on stdin and writes one JSON output. Storage is
// this plugin's own tables; the handoffs and topics of the team that keeps the goals are read through its shares.
import { pathToFileURL } from 'node:url';
import { LoopError, fail, storage } from './lib/base.mjs';
import { builds_pull } from './lib/builds.mjs';
import { team_watch } from './lib/builds-watch.mjs';
import { topics_pull, topic_report } from './lib/topics.mjs';
import { ai_use } from './lib/runtime.mjs';
import { history_import } from './lib/import.mjs';
import { productId } from './lib/products.mjs';

export const TOOLS = { builds_pull, team_watch, topics_pull, topic_report, ai_use, history_import };

export async function run(name, ctx, { env = process.env, store, now = Date.now(), fetchImpl = fetch } = {}) {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : fail('invalid_request', `Unknown tool ${name}.`);
  // The run's product is one value for every module, whichever way the host said it.
  const project = productId(String(ctx?.project ?? env.SOOT_PROJECT ?? ''));
  return tool(ctx?.input && typeof ctx.input === 'object' ? ctx.input : {}, { store: store ?? storage(env, fetchImpl), now, fetchImpl, env: { ...env, SOOT_PROJECT: project ?? undefined } });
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

export async function main(name) {
  try {
    process.stdout.write(JSON.stringify(await run(name, await readStdin())) + '\n');
  } catch (e) {
    const known = e instanceof LoopError;
    process.stdout.write(JSON.stringify({ error: { code: known ? e.code : 'failed', message: known ? e.message : 'The product-loop tool could not complete the request.' } }) + '\n');
    if (!known) { process.stderr.write(`${e?.stack ?? e}\n`); process.exitCode = 1; }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2]);
