// The idea ledger: `node tools/ideas.mjs <tool>` reads the ToolContext on stdin and writes one JSON answer.
import { pathToFileURL } from 'node:url';
import { eq, storageClient } from './lib/plugin-storage.mjs';
import { IdeaError, LIMITS, MAX_TRYING, MORE, dueAfter, fail, link, noPerson, shares, slug, stopReason, text, whole } from './lib/rules.mjs';

const { storage } = storageClient({ fail });
const newest = { desc: true, limit: 500 };
const onPage = ctx => !!ctx.miniapp && ctx.viewer?.kind === 'operator';

/** What the team's runs took (runtime scope runs.read). null: not known now, and then nothing is counted or stopped by it. */
async function teamRuns({ env, fetchImpl }, since) {
  const { SOOT_RUNTIME_URL: base, SOOT_RUNTIME_TOKEN: token } = env;
  if (!base || !token) return null;
  try {
    const res = await fetchImpl(`${base.replace(/\/+$/, '')}/v1/runtime/runs?limit=500&since=${encodeURIComponent(since)}`, { headers: { Authorization: `Bearer ${token}` } });
    return res.ok ? (await res.json()).runs : null;
  } catch { return null; }
}

/** The ledger as it stands, with what each idea used. `keep` writes the finished shares down, so they outlive the host's record of runs. */
async function read(d, { keep = false } = {}) {
  const [ideas, steps, sales] = await Promise.all([d.store.query('ideas', [], newest), d.store.query('steps', [], newest), d.store.query('sales', [], newest)]);
  const open = steps.filter(s => s.tokens == null), oldest = open.at(-1)?.created_at;
  // A run began before its first step: a day is longer than any run.
  const runs = open.length ? await teamRuns(d, new Date(Date.parse(oldest) - 86_400_000).toISOString()) : [];
  const found = shares(steps, runs ?? [], d.now);
  if (keep) await Promise.all([...found].filter(([, x]) => x.final).map(([id, x]) => d.store.update('steps', id, { tokens: x.tokens })));
  const used = {};
  for (const s of steps) used[s.idea] = (used[s.idea] ?? 0) + (s.tokens ?? found.get(s.id)?.tokens ?? 0);
  return { ideas, steps, sales, used, counted: runs !== null };
}

function shown(idea, { steps, sales, used }, now) {
  const mine = steps.filter(s => s.idea === idea.slug), paid = {};
  for (const s of sales) if (s.idea === idea.slug) paid[s.currency] = (paid[s.currency] ?? 0) + s.amount;
  const last = mine[0];
  return {
    id: idea.slug, name: idea.name, buyer: idea.buyer, why: idea.why, stop_when: idea.stop_when, state: idea.state, url: idea.url ?? undefined,
    ...(idea.due ? { due: idea.due, days_left: Math.max(0, Math.ceil((Date.parse(idea.due) - now) / 86_400_000)), tokens_used: used[idea.slug] ?? 0, token_limit: idea.token_limit } : {}),
    must_stop: stopReason(idea, used[idea.slug] ?? 0, now) || undefined,
    last: last && { at: last.created_at, did: last.did, url: last.url ?? undefined }, next: last?.next ?? undefined, steps: mine.length,
    sales: sales.filter(s => s.idea === idea.slug).length, paid: Object.entries(paid).map(([currency, amount]) => ({ currency, amount })),
    brief: idea.brief ?? undefined, learned: idea.learned ?? undefined, changed: idea.updated_at,
  };
}

async function board(_, d) {
  const all = await read(d), ideas = all.ideas.map(i => shown(i, all, d.now));
  const of = state => ideas.filter(i => i.state === state);
  return {
    now: new Date(d.now).toISOString(), can_act: onPage(d.ctx), may_start: Math.max(0, MAX_TRYING - of('trying').length), max_trying: MAX_TRYING, more: MORE, tokens_known: all.counted,
    trying: of('trying').reverse(), sold: of('sold'), listed: of('listed'), handed: of('handed'), dropped: of('dropped').slice(0, 30), dropped_total: of('dropped').length,
  };
}

const need = async (d, id) => await d.store.one('ideas', [eq('slug', slug(id))]) ?? fail('not_found', `There is no idea ${id}.`);

async function idea(input, d) {
  const id = slug(input.id), old = await d.store.one('ideas', [eq('slug', id)]), set = {};
  if (old && ['handed', 'dropped'].includes(old.state)) fail('closed', 'This idea is closed. A new attempt is a new idea with an id of its own.');
  for (const [key, max] of [['name', 60], ['buyer', 160], ['why', 800], ['stop_when', 240]]) {
    if (input[key] !== undefined) set[key] = noPerson(text(input[key], key, max), key);
    else if (!old) fail('invalid_request', `A new idea needs ${key}.`);
  }
  if (input.url !== undefined) set.url = link(input.url);
  if (!old) set.state = 'listed';
  if (input.state === 'trying' && old?.state !== 'trying') {
    if (old?.state === 'sold') fail('sold_already', 'Somebody paid for this one: prepare its handover.');
    if ((await d.store.query('ideas', [eq('state', 'trying')])).length >= MAX_TRYING) fail('too_many', `${MAX_TRYING} ideas are on trial. Drop one, or wait until one ends.`);
    Object.assign(set, { state: 'trying', due: dueAfter(d.now, whole(input.days, 'days', LIMITS.maxDays, LIMITS.days)), token_limit: whole(input.tokens, 'tokens', LIMITS.maxTokens, LIMITS.tokens) });
  } else if (input.days !== undefined || input.tokens !== undefined) fail('limits_fixed', 'The limits are set once, when the trial starts. Only the person gives more, on the Ý tưởng page.');
  if (input.state === 'dropped') Object.assign(set, { state: 'dropped', learned: noPerson(text(input.learned, 'learned', 400), 'learned') });
  if (old) await d.store.update('ideas', old.id, set); else await d.store.insert('ideas', { slug: id, ...set });
  return { ok: true, id, state: set.state ?? old.state, ...(set.due ? { due: set.due, token_limit: set.token_limit } : {}) };
}

async function step(input, d) {
  const row = await need(d, input.id), all = await read(d, { keep: true }), why = stopReason(row, all.used[row.slug] ?? 0, d.now);
  if (!['trying', 'sold'].includes(row.state)) fail('not_on_trial', 'This idea is not on trial: start it with ideas_idea state trying.');
  const line = { idea: row.slug, soot: String(d.ctx.soot ?? ''), did: noPerson(text(input.did, 'did', 400), 'did'), url: link(input.url), next: why ? null : noPerson(text(input.next, 'next', 240), 'next') };
  await d.store.insert('steps', line);
  return { ok: true, tokens_used: all.used[row.slug] ?? 0, token_limit: row.token_limit, due: row.due, ...(why ? { must_stop: why, say: 'Its limit is reached. Do no more work on it: drop it with what was learned. The person may give it more on the Ý tưởng page.' } : {}) };
}

/** Runs only after a person said yes to this exact line (run.approval: operator). */
async function sale(input, d) {
  if (!d.ctx.approval) fail('person_required', 'A payment is written down after a person has seen it.');
  const row = await need(d, input.id), ref = text(input.ref, 'ref', 80), amount = Number(input.amount);
  if (!(amount > 0 && amount < 1e12)) fail('invalid_request', 'amount is more than 0.');
  if (!['trying', 'sold', 'handed'].includes(row.state)) fail('not_on_trial', 'This idea is not on trial.');
  if (await d.store.one('sales', [eq('ref', ref)])) return { ok: true, skipped: true, reason_code: 'kept_already' };
  await d.store.insert('sales', { ref, idea: row.slug, amount, currency: input.currency, what: noPerson(text(input.what, 'what', 200), 'what') });
  if (row.state === 'trying') await d.store.update('ideas', row.id, { state: 'sold' });
  return { ok: true, id: row.slug, state: row.state === 'trying' ? 'sold' : row.state };
}

const BRIEF = ['product', 'buyers', 'proof', 'numbers', 'missing'];
async function handover(input, d) {
  const row = await need(d, input.id);
  if (row.state !== 'sold') fail('no_sale', 'Only an idea somebody paid for is handed over.');
  await d.store.update('ideas', row.id, { brief: Object.fromEntries(BRIEF.map(k => [k, noPerson(text(input[k], k, 600), k)])) });
  return { ok: true, id: row.slug, say: 'The person hands it over on the Ý tưởng page.' };
}

/** The person on the page. A Soot is refused: these are what only a person decides. */
async function press(input, d) {
  if (!onPage(d.ctx)) fail('person_required', 'Only the person decides this, on the Ý tưởng page.');
  const row = await need(d, input.id);
  const from = { more: ['trying'], drop: ['listed', 'trying', 'sold'], hand: ['sold', 'handed'] }[input.op];
  if (!from?.includes(row.state)) fail('changed', 'This idea changed meanwhile.');
  if (input.op === 'more') {
    const set = { due: dueAfter(Math.max(d.now, Date.parse(row.due)), MORE.days), token_limit: row.token_limit + MORE.tokens };
    await d.store.update('ideas', row.id, set);
    return { ok: true, ...set };
  }
  if (input.op === 'drop') { await d.store.update('ideas', row.id, { state: 'dropped', learned: text(input.note || 'Bạn cho dừng.', 'note', 400) }); return { ok: true }; }
  if (!row.brief) fail('no_brief', 'The team has not written the handover yet.');
  if (row.state === 'sold') await d.store.update('ideas', row.id, { state: 'handed' });
  return { ok: true, name: row.name, url: row.url ?? undefined, brief: row.brief };
}

export const TOOLS = { board, idea, step, sale, handover, press };
export async function run(name, ctx = {}, { env = process.env, store, now = Date.now(), fetchImpl = fetch } = {}) {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : fail('invalid_request', `Unknown tool ${name}.`);
  return tool(ctx.input && typeof ctx.input === 'object' ? ctx.input : {}, { store: store ?? storage(env, fetchImpl), env, now, fetchImpl, ctx });
}

async function main(name) {
  let given = '';
  for await (const chunk of process.stdin) if ((given += chunk).length > 1_000_000) break;
  try { process.stdout.write(`${JSON.stringify(await run(name, JSON.parse(given || '{}')))}\n`); } catch (e) {
    const known = e instanceof IdeaError;
    process.stdout.write(`${JSON.stringify({ error: { code: known ? e.code : 'failed', message: known ? e.message : 'The idea ledger could not finish.' } })}\n`);
    if (!known) { process.stderr.write(`${e?.stack ?? e}\n`); process.exitCode = 1; }
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2]);
