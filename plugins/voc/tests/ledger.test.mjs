// Offline checks of the desk ledger tools: an in-memory plugin store, no runtime, no network.
// Run: node --test plugins/voc/tests/*.test.mjs (also part of scripts/test-plugins.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run, fromLegacy } from '../tools/ledger.mjs';
import { wrap } from '../tools/lib/store.mjs';
import { routeOf, closeOf } from '../tools/lib/rules.mjs';

const NOW = Date.parse('2026-12-12T03:00:00Z');

function fakeStore() {
  const tables = new Map();
  let seq = 0;
  const rows = t => tables.get(t) ?? tables.set(t, []).get(t);
  const ok = (row, c) => {
    const v = row[c.column];
    if (c.op === 'eq') return v === c.value;
    if (c.op === 'gte') return String(v ?? '') >= String(c.value);
    if (c.op === 'lte') return String(v ?? '') <= String(c.value);
    if (c.op === 'in') return c.values.includes(v);
    throw new Error(`op ${c.op}`);
  };
  const call = async (table, op, body) => {
    const list = rows(table);
    if (op === 'query') {
      let hit = list.filter(r => (body.where ?? []).every(c => ok(r, c)));
      if (body.order) hit = [...hit].sort((a, b) => String(a[body.order] ?? '').localeCompare(String(b[body.order] ?? '')) * (body.desc ? -1 : 1));
      return { rows: hit.slice(0, body.limit ?? 500).map(r => ({ ...r })) };
    }
    if (op === 'insert') {
      if (table === 'ledger' && list.some(r => r.ref === body.row.ref)) { const e = new Error('dup'); e.code = 'conflict'; throw e; }
      const id = `r${++seq}`;
      list.push({ id, ...body.row });
      return { id };
    }
    if (op === 'update') {
      const hit = list.filter(r => r.id === body.id);
      hit.forEach(r => Object.assign(r, body.set));
      return { affected: hit.length };
    }
    throw new Error(`op ${op}`);
  };
  const store = wrap(call);
  store.rows = rows;
  return store;
}

const call = (store, name, input, env = {}) => run(name, { input }, { store, now: NOW, env });
const note = over => ({ ref: 'FB-A1', kind: 'question', summary: 'How to top up credits', theme: 'How to top up credits', answered: 'yes', severity: 'thuong', decision: 'none', ...over });

test('a note the customer already got the full answer to closes at once; its voc row is identity-free', async () => {
  const s = fakeStore();
  const out = await call(s, 'ledger_file', note({ contact: 'a@b.com', theme: 'Top-up question, mail a@b.com call 0912 345 678' }));
  assert.equal(out.status, 'done');
  assert.equal(out.close_reason, 'answered');
  assert.equal(out.voc, 'recorded');
  const [voc] = s.rows('voc');
  assert.doesNotMatch(voc.summary, /@|0912/);
  assert.equal(s.rows('ledger')[0].contact, 'a@b.com', 'the private ledger keeps the contact');
  assert.equal(s.rows('ledger')[0].day, '2026-12-12');
});

test('a note keeps the chat it came from, and every answer gives it back as a link', async () => {
  const s = fakeStore(), link = 'soot://conversation/c1f0.web-7';
  const out = await call(s, 'ledger_file', note({ ref: 'FB-C1', kind: 'complaint', answered: 'no', decision: 'money', contact: 'a@b.com', chat: 'c1f0.web-7 · channel web · tenant t1', theme: 'Charged twice in c1f0.web-7' }));
  assert.equal(s.rows('ledger')[0].chat, 'c1f0.web-7');
  assert.equal(out.chat, link);
  assert.ok(out.founder_need && out.next.includes(link), out.next);
  assert.equal(s.rows('voc')[0].summary, 'Charged twice in', 'the chat never reaches the shared table');
  const again = await call(s, 'ledger_file', note({ ref: 'FB-C1', kind: 'complaint', answered: 'no', decision: 'money' }));
  assert.equal(again.chat, link, 'a re-sent note without the line keeps its chat');
  assert.equal((await call(s, 'ledger_query', {})).rows[0].chat, link);

  await call(s, 'ledger_file', note({ ref: 'FB-C2', kind: 'complaint', answered: 'no', chat: link.replace('c1f0', 'c2'), same_as: 'FB-C1' }));
  assert.match(s.rows('ledger')[0].detail, /\+ FB-C2 2026-12-12 · soot:\/\/conversation\/c2\.web-7: /);
});

test('a row without a chat says none, and ledger_update names it later; a chat that is no id is refused', async () => {
  const s = fakeStore();
  const out = await call(s, 'ledger_file', note({ ref: 'FB-C3', answered: 'no' }));
  assert.equal(out.chat, undefined);
  assert.equal((await call(s, 'ledger_query', {})).rows[0].chat, undefined);
  assert.equal((await call(s, 'ledger_update', { ref: 'FB-C3', chat: 'Conversation: c3' })).chat, 'soot://conversation/c3');
  await assert.rejects(call(s, 'ledger_file', note({ ref: 'FB-C4', chat: 'a@b.com' })), { code: 'invalid_input' });
  assert.equal(s.rows('ledger').length, 1);
});

test('partly or not answered stays open: the customer still waits', async () => {
  const s = fakeStore();
  assert.equal((await call(s, 'ledger_file', note({ ref: 'FB-A2', answered: 'partly', severity: 'cao' }))).status, 'open');
  await call(s, 'ledger_file', { ref: 'FB-A2', kind: 'question', summary: 'How to top up credits', answered: 'partly' });
  assert.equal(s.rows('ledger')[0].severity, 'cao', 'a re-sent note without severity keeps it');
  assert.equal((await call(s, 'ledger_file', note({ ref: 'FB-A3', answered: 'no' }))).status, 'open');
  assert.equal((await call(s, 'ledger_file', note({ ref: 'FB-A4', answered: '' }))).status, 'open');
});

test('a technical bug goes to engineering, never to the founder, even marked cao', async () => {
  const s = fakeStore();
  const out = await call(s, 'ledger_file', note({ ref: 'FB-B1', kind: 'bug', severity: 'cao', answered: 'yes', summary: 'Playback stops when the screen turns off', theme: 'Android playback stops with the screen off' }));
  assert.equal(out.route, 'engineering');
  assert.equal(out.founder_need, false);
  assert.equal(out.status, 'done', 'answered and nothing owed by the founder: closed');
  assert.equal(s.rows('voc')[0].kind, 'bug', 'the voc bug row is the engineering backlog entry');
  const open = await call(s, 'ledger_file', note({ ref: 'FB-B2', kind: 'bug', severity: 'cao', answered: 'no', theme: 'Pages fail to load' }));
  assert.equal(open.route, 'engineering');
  assert.equal(open.status, 'open');
  assert.equal(open.founder_need, false);
});

test('only money, account or policy reaches the founder, once, and stays open until settled', async () => {
  const s = fakeStore();
  const out = await call(s, 'ledger_file', note({ ref: 'FB-C1', kind: 'complaint', decision: 'money', answered: 'yes', summary: 'Charged twice', theme: 'Charged twice for one purchase' }));
  assert.equal(out.route, 'founder');
  assert.equal(out.decision, 'money');
  assert.equal(out.status, 'open', 'answered, but the founder still owes a decision');
  assert.equal(out.founder_need, true);
  const again = await call(s, 'ledger_file', note({ ref: 'FB-C1', kind: 'complaint', decision: 'money', answered: 'yes', summary: 'Charged twice' }));
  assert.equal(again.refiled, true);
  assert.equal(again.founder_need, false, 'a re-sent note is not raised twice');
  assert.match(again.next, /already raised/);
  assert.equal(s.rows('ledger').length, 1);
  assert.equal(s.rows('voc').length, 1, 'no second voc row for a re-sent note');
  const done = await call(s, 'ledger_update', { ref: 'FB-C1', status: 'done', note: 'Refunded' });
  assert.equal(done.status, 'done');
  assert.equal(s.rows('ledger')[0].close_reason, 'resolved');
  assert.match(s.rows('ledger')[0].detail, /2026-12-12: Refunded/);
});

test('a lead who left a contact is a sale: founder (money); without a contact it goes to the digest', async () => {
  const s = fakeStore();
  const withContact = await call(s, 'ledger_file', note({ ref: 'FB-D1', kind: 'lead', contact: 'shop@x.example', theme: 'A shop wants the chat widget' }));
  assert.deepEqual([withContact.route, withContact.decision, withContact.status], ['founder', 'money', 'open']);
  const none = await call(s, 'ledger_file', note({ ref: 'FB-D2', kind: 'lead', theme: 'Team pricing question' }));
  assert.deepEqual([none.route, none.status], ['digest', 'done']);
});

test('a repeat closes onto its original, which counts it', async () => {
  const s = fakeStore();
  await call(s, 'ledger_file', note({ ref: 'FB-E1', kind: 'bug', answered: 'no', theme: 'Playback stops between episodes' }));
  const rep = await call(s, 'ledger_file', note({ ref: 'FB-E2', kind: 'bug', answered: 'no', same_as: 'fb-e1', theme: 'Playback stops between episodes' }));
  assert.equal(rep.status, 'done');
  assert.equal(rep.close_reason, 'duplicate');
  assert.equal(rep.duplicate_of, 'FB-E1');
  const orig = s.rows('ledger').find(r => r.ref === 'FB-E1');
  assert.equal(orig.repeats, 1);
  assert.match(orig.detail, /\+ FB-E2 2026-12-12/);
  assert.equal(orig.status, 'open');
  assert.equal(s.rows('voc').length, 2, 'each note still counts once in voc');
  await assert.rejects(call(s, 'ledger_file', note({ ref: 'FB-E3', same_as: 'FB-NOPE' })), { code: 'not_found' });
  await assert.rejects(call(s, 'ledger_file', note({ ref: 'FB-E4', same_as: 'FB-E2' })), /repeat of FB-E1/);
});

test('ledger_merge: filed rows close onto the oldest one, which counts them; safe to rerun', async () => {
  const s = fakeStore();
  const row = ref => s.rows('ledger').find(r => r.ref === ref);
  for (const ref of ['FB-M1', 'FB-M2', 'FB-M3']) await call(s, 'ledger_file', note({ ref, kind: 'bug', answered: 'no', theme: 'Playback stops between episodes' }));
  await call(s, 'ledger_file', note({ ref: 'FB-M4', kind: 'bug', answered: 'no', same_as: 'FB-M2', theme: 'Playback stops between episodes' }));
  const out = await call(s, 'ledger_merge', { ref: 'fb-m1', repeats: ['FB-M2', 'fb-m3', 'FB-M3'], note: 'One issue: OP-1' });
  assert.deepEqual([out.merged, out.repeats, out.status], [['FB-M2', 'FB-M3'], 3, 'open'], 'the repeat of a merged row counts too');
  for (const ref of ['FB-M2', 'FB-M3']) assert.deepEqual([row(ref).status, row(ref).close_reason, row(ref).duplicate_of], ['done', 'duplicate', 'FB-M1']);
  assert.equal(row('FB-M4').duplicate_of, 'FB-M1', 'no repeat points at another repeat');
  assert.match(row('FB-M1').detail, /\+ FB-M2 2026-12-12[^]*\+ FB-M3[^]*One issue: OP-1/);
  const again = await call(s, 'ledger_merge', { ref: 'FB-M1', repeats: ['FB-M2', 'FB-M3'] });
  assert.deepEqual([again.merged, again.already, again.repeats], [[], ['FB-M2', 'FB-M3'], 3]);
  assert.equal(row('FB-M1').repeats, 3);
});

test('ledger_merge: a refused call changes nothing, and a founder decision is never hidden', async () => {
  const s = fakeStore();
  await call(s, 'ledger_file', note({ ref: 'FB-N1', kind: 'bug', answered: 'no' }));
  await call(s, 'ledger_file', note({ ref: 'FB-N2', kind: 'bug', answered: 'no' }));
  await call(s, 'ledger_file', note({ ref: 'FB-N3', kind: 'complaint', answered: 'no', decision: 'money' }));
  const before = JSON.stringify(s.rows('ledger'));
  await assert.rejects(call(s, 'ledger_merge', { ref: 'FB-N1', repeats: ['FB-N2', 'FB-NOPE'] }), { code: 'not_found' });
  await assert.rejects(call(s, 'ledger_merge', { ref: 'FB-N1', repeats: ['FB-N2', 'FB-N3'] }), /waits for the founder/);
  await assert.rejects(call(s, 'ledger_merge', { ref: 'FB-N1', repeats: ['FB-N1'] }), /ORIGINAL/);
  await assert.rejects(call(s, 'ledger_merge', { ref: 'FB-N1', repeats: [] }), { code: 'invalid_input' });
  assert.equal(JSON.stringify(s.rows('ledger')), before);
});

test('refusals: a bad ref, a bad kind, a new note with no theme', async () => {
  const s = fakeStore();
  await assert.rejects(call(s, 'ledger_file', note({ ref: 'abc' })), { code: 'invalid_input' });
  await assert.rejects(call(s, 'ledger_file', note({ kind: 'spam' })), { code: 'invalid_input' });
  await assert.rejects(call(s, 'ledger_file', note({ theme: 'x@y.com' })), /theme/);
  assert.equal(s.rows('ledger').length, 0, 'nothing filed on a refusal');
});

test('ledger_update: a later full answer closes; a decision re-routes; open reopens', async () => {
  const s = fakeStore();
  await call(s, 'ledger_file', note({ ref: 'FB-F1', answered: 'no' }));
  const closed = await call(s, 'ledger_update', { ref: 'FB-F1', answered: 'yes' });
  assert.equal(closed.status, 'done');
  const reopened = await call(s, 'ledger_update', { ref: 'FB-F1', status: 'open' });
  assert.equal(reopened.status, 'open');
  const founder = await call(s, 'ledger_update', { ref: 'FB-F1', decision: 'policy' });
  assert.deepEqual([founder.route, founder.decision, founder.status], ['founder', 'policy', 'open']);
  await assert.rejects(call(s, 'ledger_update', { ref: 'FB-ZZ' }), { code: 'not_found' });
});

test('ledger_query: today\'s rows and counts; contact only with full', async () => {
  const s = fakeStore();
  await call(s, 'ledger_file', note({ ref: 'FB-G1', contact: 'g@x.example' }));
  await call(s, 'ledger_file', note({ ref: 'FB-G2', kind: 'bug', answered: 'no', at: '2026-12-01T05:00:00Z', theme: 'An old bug' }));
  const today = await call(s, 'ledger_query', { day: 'today' });
  assert.equal(today.counts.total, 1);
  assert.equal(today.rows[0].ref, 'FB-G1');
  assert.equal(today.rows[0].contact, undefined);
  const full = await call(s, 'ledger_query', { ref: 'FB-G1', full: true });
  assert.equal(full.rows[0].contact, 'g@x.example');
  const open = await call(s, 'ledger_query', { status: 'open', since_days: 14 });
  assert.deepEqual(open.counts.by_route, { engineering: 1 });
});

// The audit's case: rows a desk filed with the data tool, answered but left open, high bugs raised to the founder.
const LEGACY = [
  { ref: 'FB-L1', day: '2026-12-01', kind: 'question', product: 'acme', severity: 'thuong', status: 'open', answered: 'answered', summary: 'Plan question', tags: 'no-contact' },
  { ref: 'FB-L2', day: '2026-12-02', kind: 'bug', product: 'acme', severity: 'cao', status: 'open', answered: 'answered', summary: 'Playback stops', tags: 'raised' },
  { ref: 'FB-L3', day: '2026-12-03', kind: 'bug', product: 'acme', severity: 'high', status: 'open', answered: 'unanswered', summary: 'Broken page' },
  { ref: 'FB-L4', day: '2026-12-04', kind: 'lead', product: 'widget', severity: 'cao', status: 'open', answered: 'answered', contact: 'lead@x.example', summary: 'Wants to buy' },
  { ref: 'FB-L5', day: '2026-12-05', kind: 'feedback', product: 'general', severity: 'normal', status: 'done', answered: 'answered', summary: 'Praise' },
  { ref: 'not-a-ref', kind: 'bug', summary: 'x' },
];

test('ledger_import closes the already-answered rows, routes bugs to engineering, keeps founder items open, and is safe to rerun', async () => {
  const s = fakeStore();
  const out = await call(s, 'ledger_import', { rows: LEGACY });
  assert.equal(out.imported, 5);
  assert.equal(out.refused.length, 1);
  assert.equal(out.closed, 2, 'FB-L1 and FB-L2: answered, nothing owed');
  assert.deepEqual(out.closed_refs.sort(), ['FB-L1', 'FB-L2']);
  assert.equal(out.routed_engineering, 2);
  assert.equal(out.founder_open, 1);
  assert.equal(out.open_left, 2, 'FB-L3 (customer unanswered) and FB-L4 (a lead to contact)');
  const by = Object.fromEntries(s.rows('ledger').map(r => [r.ref, r]));
  assert.equal(by['FB-L5'].status, 'done');
  assert.equal(by['FB-L5'].close_reason, 'imported');
  assert.match(by['FB-L2'].tags, /imported/);
  assert.deepEqual([by['FB-L3'].severity, by['FB-L5'].severity], ['cao', 'thuong'], 'an older table\'s high/normal map onto the stored words');
  assert.equal(s.rows('voc').length, 0, 'old notes already have their voc rows');
  const again = await call(s, 'ledger_import', { rows: LEGACY });
  assert.equal(again.imported, 0);
  assert.equal(again.skipped, 5);
});

test('ledger_import reads the file operator/ledger-export wrote, through the runtime files route', async () => {
  const s = fakeStore();
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push([init.method, url, init.headers.Authorization, init.body ? JSON.parse(init.body) : null]);
    return { status: 200, ok: true, text: async () => JSON.stringify({ rows: LEGACY.slice(0, 2) }) };
  };
  const out = await run('ledger_import', { input: {} }, { store: s, now: NOW, env: { SOOT_RUNTIME_URL: 'http://127.0.0.1:7788', SOOT_RUNTIME_TOKEN: 'srt_test' }, fetchImpl });
  assert.equal(out.imported, 2);
  assert.equal(out.file_emptied, true);
  const url = 'http://127.0.0.1:7788/v1/runtime/files?path=ledger-import.json';
  assert.deepEqual(seen.map(c => c.slice(0, 3)), [['GET', url, 'Bearer srt_test'], ['PUT', url, 'Bearer srt_test']]);
  assert.deepEqual(seen[1][3].rows, [], 'no contact stays in the team files after the import');
  await assert.rejects(run('ledger_import', { input: {} }, { store: s, now: NOW, env: {} }), { code: 'runtime_token_required' });
  const missing = async () => ({ status: 404, ok: false, text: async () => '' });
  await assert.rejects(run('ledger_import', { input: {} }, { store: s, now: NOW, env: { SOOT_RUNTIME_URL: 'http://x', SOOT_RUNTIME_TOKEN: 'srt_t' }, fetchImpl: missing }), { code: 'not_found' });
});

test('ledger_sweep: closes what the rules close, routes unrouted bugs, and is quiet the second time', async () => {
  const s = fakeStore();
  // Rows as an older desk left them: no route, answered, open.
  for (const r of LEGACY.slice(0, 4)) s.rows('ledger').push({ id: r.ref, ...fromLegacy(r, NOW), route: null, status: 'open' });
  const out = await call(s, 'ledger_sweep', {});
  assert.equal(out.closed, 2);
  assert.equal(out.routed, 4);
  assert.equal(out.open_left, 2);
  const by = Object.fromEntries(s.rows('ledger').map(r => [r.ref, r]));
  assert.equal(by['FB-L3'].route, 'engineering');
  assert.equal(by['FB-L4'].route, 'founder');
  assert.equal(by['FB-L4'].decision, 'money');
  const second = await call(s, 'ledger_sweep', {});
  assert.equal(second.closed + second.routed, 0);
  assert.equal(second.quiet, true);
});

test('rules: closing never reopens and never closes a founder item', () => {
  assert.equal(closeOf({ status: 'done', answered: 'unanswered' }), null);
  assert.equal(closeOf({ status: 'open', route: 'founder', answered: 'answered' }), null);
  assert.equal(closeOf({ status: 'open', route: 'digest', answered: 'partly-answered' }), null);
  assert.equal(routeOf({ kind: 'bug', decision: 'money' }), 'founder', 'a bug that cost the customer money is a money decision');
});

test('soot-plugin.json: every ledger tool runs tools/ledger.mjs with its own name; the ledger is never shared', () => {
  const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url)));
  const ledger = plugin.tools.filter(t => t.name.startsWith('ledger_'));
  assert.deepEqual(ledger.map(t => t.name).sort(), ['ledger_file', 'ledger_import', 'ledger_merge', 'ledger_query', 'ledger_sweep', 'ledger_update']);
  for (const t of ledger) assert.deepEqual(t.run.args, ['tools/ledger.mjs', t.name, '${user_config.VOC_TIMEZONE}']);
  assert.equal(plugin.tools.find(t => t.name === 'ledger_query').run.mode, 'read');
  assert.ok(plugin.storage.version >= 3);
  const cols = plugin.storage.tables.find(t => t.name === 'ledger').columns.map(c => c.name);
  for (const c of ['ref', 'status', 'route', 'answered', 'contact', 'closed_at']) assert.ok(cols.includes(c), c);
  assert.deepEqual(plugin.storage.tables.find(t => t.name === 'voc').columns.map(c => c.name), ['product', 'kind', 'summary', 'created'], 'voc stays identity-free');
});

test('the ledger day follows VOC_TIMEZONE (UTC when unset); an unknown zone is refused', async () => {
  const late = Date.parse('2026-12-12T23:30:00Z');
  const at = (zone, ref) => run('ledger_file', { input: note({ ref, answered: 'no' }) }, { store: s, now: late, zone });
  const s = fakeStore();
  await at(undefined, 'FB-T1');
  await at('Asia/Tokyo', 'FB-T2');
  await at('America/Los_Angeles', 'FB-T3');
  assert.deepEqual(s.rows('ledger').map(r => r.day), ['2026-12-12', '2026-12-13', '2026-12-12']);
  const today = await run('ledger_query', { input: { day: 'today' } }, { store: s, now: late, zone: 'Asia/Tokyo' });
  assert.equal(today.today, '2026-12-13');
  await assert.rejects(at('Mars/Olympus', 'FB-T4'), { code: 'invalid_config' });
});

test('a note belongs to the team of the run, chung outside a team', async () => {
  const s = fakeStore();
  await call(s, 'ledger_file', note({ ref: 'FB-P1' }));
  await call(s, 'ledger_file', note({ ref: 'FB-P2' }), { SOOT_TEAM: 'shop-app' });
  await call(s, 'ledger_import', { rows: LEGACY.slice(0, 1) }, { SOOT_TEAM: 'shop-app' });
  assert.deepEqual(s.rows('ledger').map(r => r.product), ['chung', 'shop-app', 'shop-app']);
  assert.deepEqual(s.rows('voc').map(r => r.product), ['chung', 'shop-app']);
});

test('the shipped plugin names no host product, and the ledger table keeps the exact shape hosts already store', () => {
  const plugin = readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8');
  const code = ['../tools/ledger.mjs', '../tools/lib/rules.mjs', '../tools/lib/store.mjs', '../skills/desk-ledger/SKILL.md', '../operator/ledger-export']
    .map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(plugin + code, /lohi|2novel|2found|trysoot|Linh Thạch|Cần bạn|Tệp/i);
  const storage = JSON.parse(plugin).storage;
  assert.equal(storage.version, 4);
  const shape = storage.tables.find(t => t.name === 'ledger').columns.map(c => [c.name, c.type, c.enum?.join('|') ?? '', ['required', 'unique', 'index', 'search'].filter(k => c[k]).join(',')].join(' '));
  assert.deepEqual(shape, [
    'ref text  required,unique,index', 'day text  index',
    'kind text feedback|bug|feature_request|question|lead|complaint required,index', 'product text  required,index',
    'severity text cao|thuong index', 'status text open|done required,index', 'route text founder|engineering|digest index',
    'decision text money|account|policy ', 'answered text answered|partly-answered|unanswered ', 'contact text  ',
    'summary text  required,search', 'detail text  search', 'tags text  ', 'repeats integer  ', 'duplicate_of text  index',
    'close_reason text  ', 'closed_at timestamp  ', 'raised_at timestamp  ', 'chat text  ',
  ]);
});
