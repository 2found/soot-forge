// product tools: `node tools/product.mjs <name>` reads the ToolContext on stdin and writes one JSON output.
import { pathToFileURL } from 'node:url';
import { ProductError, fail, storage } from './lib/base.mjs';
import { item_propose, product_action } from './lib/items.mjs';
import { items_watch, look } from './lib/watch.mjs';
import { product_get, product_view } from './lib/view.mjs';
import { offer } from './lib/brief.mjs';
import { document_ask, documents_action, documents_view } from './lib/documents.mjs';

/** What a person told their Soot about the code and its release: it waits on the page for the owner's Nhận. */
const product_propose = async (input, deps) => { const o = await offer(deps, input, 'soot'); return { ok: true, repos: o.repos.map(r => r.place), says: 'It waits on the Sản phẩm page. The owner presses Nhận; until then the factory does not see it.' }; };
export const TOOLS = { product_view, product_get, product_action, item_propose, product_propose, items_watch, documents_view, documents_action, document_ask };

export async function run(name, ctx, { env = process.env, store, now = Date.now(), fetchImpl = fetch, askPool } = {}) {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : fail('invalid_request', `Unknown tool ${name}.`);
  return tool(ctx?.input && typeof ctx.input === 'object' ? ctx.input : {}, { store: store ?? storage(env, fetchImpl), look, now, fetchImpl, env, askPool, ctx: ctx ?? {} });
}

async function readStdin() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) { size += chunk.length; if (size > 4_000_000) fail('invalid_request', 'Input too large.'); chunks.push(chunk); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export async function main(name) {
  try { process.stdout.write(JSON.stringify(await run(name, await readStdin())) + '\n'); } catch (e) {
    const known = e instanceof ProductError;
    process.stdout.write(JSON.stringify({ error: { code: known ? e.code : 'failed', message: known ? e.message : 'The product tool could not complete the request.' } }) + '\n');
    if (!known) { process.stderr.write(`${e?.stack ?? e}\n`); process.exitCode = 1; }
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2]);
