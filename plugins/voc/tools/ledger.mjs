// voc ledger tools: `node tools/ledger.mjs <name>` reads the ToolContext on stdin and writes one JSON answer.
// The ledger is this plugin's own table `ledger` (contacts allowed, never shared); the company-wide `voc` table stays
// identity-free. Routing and closing are code (lib/rules.mjs), not a model's call per row.
import { pathToFileURL } from 'node:url';
import {
  LedgerError, fail, KINDS, SEVERITIES, ROUTES, NO_TEAM, normRef, normChat, chatLink, normAnswered, normDecision, normSeverity, mergeTags,
  routeOf, decisionOf, closeOf, scrub, iso, localDay, zoneOf, addDays, isDay,
} from './lib/rules.mjs';
import { storage, eq, gte, lte, readPluginFile, writePluginFile } from './lib/store.mjs';

const T = 'ledger';
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const BRIEF = ['ref', 'day', 'kind', 'severity', 'status', 'route', 'decision', 'answered', 'chat', 'summary', 'repeats', 'duplicate_of', 'tags'];
const brief = (row, full = false) => Object.fromEntries((full ? [...BRIEF, 'contact', 'detail', 'close_reason', 'closed_at', 'raised_at'] : BRIEF)
  .filter(k => row[k] !== undefined && row[k] !== null && row[k] !== '').map(k => [k, k === 'chat' ? chatLink(row[k]) : row[k]]));
/** A repeat's line on its original: where that customer is answered (the chat), and the contact they left. */
const repeatLine = row => `+ ${[`${row.ref} ${row.day}`, chatLink(row.chat), row.contact].filter(Boolean).join(' · ')}: ${row.summary}`;

/** A closing reason turned into the columns it sets. */
const closing = (reason, now) => (reason ? { status: 'done', close_reason: reason, closed_at: iso(now) } : {});

/** File one note: insert it, or update the row of a re-sent note; route and close it by the rules; write its voc row once. */
export async function ledger_file(input, { store, now, team, zone }) {
  const ref = normRef(input.ref);
  if (!KINDS.includes(input.kind)) fail('invalid_input', `kind is one of ${KINDS.join(', ')}.`);
  const summary = text(input.summary, 300);
  if (summary.length < 3) fail('invalid_input', 'summary is the note\'s summary.');
  const at = Date.parse(input.at ?? '');
  const day = localDay(Number.isFinite(at) ? at : now, zone);
  const given = {
    kind: input.kind,
    product: team,
    summary,
    ...(SEVERITIES.includes(input.severity) ? { severity: input.severity } : {}),
  };
  const detail = text(input.detail, 4000), contact = text(input.contact, 200), chat = normChat(input.chat);
  const answered = normAnswered(input.answered), decision = normDecision(input.decision);
  const existing = await store.one(T, [eq('ref', ref)]);

  if (existing) {
    // A re-sent note: the same row, never a second one, and no second voc row.
    const merged = {
      ...existing, ...given,
      ...(detail ? { detail } : {}), ...(contact ? { contact } : {}), ...(chat ? { chat } : {}), ...(answered ? { answered } : {}),
      ...(decision ? { decision } : {}),
      tags: mergeTags(existing.tags, input.tags),
    };
    merged.route = routeOf(merged);
    merged.decision = merged.route === 'founder' ? decisionOf(merged) : null;
    const reason = closeOf(merged);
    const raise = merged.route === 'founder' && merged.status !== 'done' && !reason && !existing.raised_at;
    const set = {
      ...given, route: merged.route, decision: merged.decision, tags: merged.tags,
      ...(detail ? { detail } : {}), ...(contact ? { contact } : {}), ...(chat ? { chat } : {}), ...(answered ? { answered } : {}),
      ...closing(reason, now), ...(raise ? { raised_at: iso(now) } : {}),
    };
    await store.update(T, existing.id, set);
    return answer({ ...existing, ...set }, { refiled: true, voc: 'already', founder_need: raise });
  }

  const theme = scrub(chat ? String(input.theme ?? '').replaceAll(chat, '') : input.theme);
  if (theme.length < 3) fail('invalid_input', 'theme is the voc line for a new note: the theme in your own words, with no name, contact, id or quote.');
  let original = null;
  if (input.same_as) {
    const sameAs = normRef(input.same_as);
    if (sameAs === ref) fail('invalid_input', 'same_as names the ORIGINAL row of the same issue, not this note.');
    original = await store.one(T, [eq('ref', sameAs)]);
    if (!original) fail('not_found', `No ledger row ${sameAs}; leave same_as out when the issue is new.`);
  }
  const row = {
    ref, day, severity: 'thuong', ...given,
    answered, chat: chat || null, contact: contact || null, detail: detail || null,
    tags: mergeTags(input.tags, contact ? 'has-contact' : 'no-contact'),
    repeats: 0, status: 'open',
    duplicate_of: original?.ref ?? null,
    decision,
  };
  row.route = routeOf(row);
  row.decision = row.route === 'founder' ? decisionOf(row) : null;
  Object.assign(row, closing(closeOf(row), now));
  const raise = row.route === 'founder' && row.status === 'open';
  if (raise) row.raised_at = iso(now);
  if (original) {
    if (original.duplicate_of) fail('invalid_input', `${original.ref} is itself a repeat of ${original.duplicate_of}; give same_as ${original.duplicate_of}.`);
    row.detail = [`Repeat of ${original.ref}.`, row.detail].filter(Boolean).join('\n');
  }
  await store.insert(T, row);
  if (original) {
    await store.update(T, original.id, { detail: [original.detail, repeatLine(row)].filter(Boolean).join('\n').slice(-8000), repeats: Number(original.repeats ?? 0) + 1 });
  }
  let voc = 'recorded';
  try { await store.insert('voc', { product: row.product, kind: row.kind, summary: theme, created: iso(now) }); }
  catch { voc = 'failed: call voc_voc_record once for this note'; }
  return answer(row, { refiled: false, voc, founder_need: raise });
}

function answer(row, extra) {
  const chat = chatLink(row.chat);
  const next = extra.founder_need
    ? `Founder need: include this ref in the ONE report_blocker at the end of the run${chat ? `, with its chat ${chat}: the customer is answered there, not by email` : ''}.`
    : row.route === 'founder' && row.status === 'open' ? 'Founder item already raised: do not raise it again.'
      : row.route === 'engineering' ? 'Engineering backlog: its voc bug row is the backlog entry; never a founder need.'
      : row.status === 'done' ? 'Closed.' : `Open: the customer still waits for an answer${chat ? ` in ${chat}` : ''}.`;
  return { ok: true, ref: row.ref, status: row.status, route: row.route, ...(row.decision ? { decision: row.decision } : {}),
    ...(chat ? { chat } : {}), ...(row.close_reason ? { close_reason: row.close_reason } : {}), ...(row.duplicate_of ? { duplicate_of: row.duplicate_of } : {}), ...extra, next };
}

/** Change one row by ref: close or reopen it, add a line or tags, name its chat, set the decision, severity or what the customer heard. */
export async function ledger_update(input, { store, now, zone }) {
  const ref = normRef(input.ref);
  const row = await store.one(T, [eq('ref', ref)]);
  if (!row) fail('not_found', `No ledger row ${ref}.`);
  const set = {};
  if (input.note) set.detail = [row.detail, `${localDay(now, zone)}: ${text(input.note, 600)}`].filter(Boolean).join('\n').slice(-8000);
  const chat = normChat(input.chat);
  if (chat) set.chat = chat;
  if (input.tags) set.tags = mergeTags(row.tags, input.tags);
  if (SEVERITIES.includes(input.severity)) set.severity = input.severity;
  if (input.answered !== undefined) set.answered = normAnswered(input.answered);
  if (input.decision !== undefined) set.decision = normDecision(input.decision);
  const merged = { ...row, ...set };
  if (input.decision !== undefined || input.answered !== undefined) {
    merged.route = set.route = routeOf(merged);
    merged.decision = set.decision = merged.route === 'founder' ? decisionOf(merged) : null;
  }
  if (input.status !== undefined && !['open', 'done'].includes(input.status)) fail('invalid_input', 'status is open or done.');
  if (input.status === 'done') { if (row.status !== 'done') Object.assign(set, closing('resolved', now)); }
  else if (input.status === 'open') { if (row.status === 'done') Object.assign(set, { status: 'open', close_reason: null, closed_at: null }); }
  else Object.assign(set, closing(closeOf({ ...merged, status: row.status }), now));
  if (Object.keys(set).length === 0) return { ok: true, ref, unchanged: true, status: row.status, route: row.route };
  await store.update(T, row.id, set);
  return { ok: true, ...brief({ ...row, ...set }) };
}

/** Close rows already in the ledger onto the oldest row of the same issue, which counts them. Safe to rerun. */
export async function ledger_merge(input, { store, now, zone }) {
  const ref = normRef(input.ref);
  const refs = [...new Set((Array.isArray(input.repeats) ? input.repeats : []).map(normRef))];
  if (refs.length === 0 || refs.length > 50) fail('invalid_input', 'repeats is the list of 1 to 50 refs that close onto ref.');
  if (refs.includes(ref)) fail('invalid_input', 'ref is the ORIGINAL row; leave it out of repeats.');
  const original = await store.one(T, [eq('ref', ref)]);
  if (!original) fail('not_found', `No ledger row ${ref}.`);
  if (original.duplicate_of) fail('invalid_input', `${ref} is itself a repeat of ${original.duplicate_of}; give ref ${original.duplicate_of}.`);
  // Read and check every row before the first write, so a refused call changes nothing.
  const rows = [], already = [];
  for (const r of refs) {
    const row = await store.one(T, [eq('ref', r)]);
    if (!row) fail('not_found', `No ledger row ${r}; nothing was merged.`);
    if (row.duplicate_of === ref) { already.push(r); continue; }
    if (row.duplicate_of) fail('invalid_input', `${r} is already a repeat of ${row.duplicate_of}; nothing was merged.`);
    if (row.route === 'founder' && row.status !== 'done' && !(original.route === 'founder' && original.status !== 'done')) {
      fail('invalid_input', `${r} waits for the founder and ${ref} does not: merging would hide that decision. Nothing was merged.`);
    }
    rows.push(row);
  }
  const today = localDay(now, zone), lines = [];
  let repeats = Number(original.repeats ?? 0);
  for (const row of rows) {
    // Repeats of a merged row now point at the original, never at another repeat.
    for (const child of await store.query(T, [eq('duplicate_of', row.ref)], { limit: 500 })) await store.update(T, child.id, { duplicate_of: ref });
    repeats += Number(row.repeats ?? 0) + 1;
    lines.push(repeatLine(row));
    await store.update(T, row.id, {
      status: 'done', close_reason: 'duplicate', closed_at: row.closed_at ?? iso(now), duplicate_of: ref, repeats: 0,
      detail: [`Repeat of ${ref}.`, row.detail].filter(Boolean).join('\n').slice(0, 8000),
    });
  }
  if (input.note) lines.push(`${today}: ${text(input.note, 600)}`);
  if (lines.length) await store.update(T, original.id, { repeats, detail: [original.detail, ...lines].filter(Boolean).join('\n').slice(-8000) });
  return { ok: true, ref, status: original.status, repeats, merged: rows.map(r => r.ref), ...(already.length ? { already } : {}) };
}

/** Read the ledger: filtered rows (brief, or with contact and detail when full) and counts for the digest. */
export async function ledger_query(input, { store, now, zone }) {
  const where = [];
  if (input.ref) where.push(eq('ref', normRef(input.ref)));
  for (const k of ['status', 'route', 'kind', 'severity']) if (input[k]) where.push(eq(k, String(input[k])));
  const today = localDay(now, zone);
  const since = Number.isInteger(input.since_days) && input.since_days >= 0 ? addDays(today, -Math.min(input.since_days, 90)) : null;
  const from = input.day === 'today' ? today : isDay(input.day) ? input.day : isDay(input.day_from) ? input.day_from : since;
  const to = input.day === 'today' ? today : isDay(input.day) ? input.day : isDay(input.day_to) ? input.day_to : null;
  if (from) where.push(gte('day', from));
  if (to) where.push(lte('day', to));
  const limit = Math.min(Math.max(Number(input.limit) || 50, 1), 200);
  const rows = await store.query(T, where, { order: 'day', desc: true, limit: 500 });
  const counts = { total: rows.length, by_kind: {}, by_route: {}, by_status: {} };
  for (const r of rows) for (const [k, col] of [['by_kind', 'kind'], ['by_route', 'route'], ['by_status', 'status']]) {
    const v = r[col] ?? 'none';
    counts[k][v] = (counts[k][v] ?? 0) + 1;
  }
  return { ok: true, today, counts, rows: rows.slice(0, limit).map(r => brief(r, input.full === true)), more: rows.length > limit };
}

/** Route and close the open rows by the rules (no model): the schedule's sweep and the import's last step. */
export async function sweepRows(store, rows, now) {
  const out = { checked: 0, closed: 0, routed: 0, by_reason: {}, closed_refs: [] };
  for (const row of rows) {
    if (row.status === 'done') continue;
    out.checked++;
    const set = {};
    const route = ROUTES.includes(row.route) ? row.route : routeOf(row);
    if (route !== row.route) { set.route = route; set.decision = route === 'founder' ? decisionOf(row) : null; out.routed++; }
    const reason = closeOf({ ...row, route });
    if (reason) {
      Object.assign(set, closing(reason, now));
      out.closed++; out.by_reason[reason] = (out.by_reason[reason] ?? 0) + 1;
      if (out.closed_refs.length < 50) out.closed_refs.push(row.ref);
    }
    if (Object.keys(set).length) await store.update(T, row.id, set);
  }
  return out;
}

export async function ledger_sweep(_input, { store, now }) {
  const rows = await store.query(T, [eq('status', 'open')], { order: 'day', desc: false, limit: 500 });
  const out = await sweepRows(store, rows, now);
  const changed = out.closed + out.routed > 0;
  return { ok: true, ...out, open_left: out.checked - out.closed, more: rows.length === 500, notify: false, wake: false, ...(changed ? {} : { quiet: true }) };
}

/** Map a row of the old soot-level `support` table (the desk's `data` table before this ledger) onto the ledger. */
export function fromLegacy(r, now, zone = 'UTC', team = NO_TEAM) {
  const kind = KINDS.includes(r.kind) ? r.kind : 'feedback';
  const contact = text(r.contact, 200) || null;
  const row = {
    ref: normRef(r.ref),
    day: isDay(r.day) ? r.day : localDay(Date.parse(r.created_at ?? '') || now, zone),
    kind, product: team,
    summary: text(r.summary, 300) || '(empty)',
    detail: text(r.detail, 8000) || null,
    contact,
    severity: normSeverity(r.severity) ?? 'thuong',
    answered: normAnswered(r.answered),
    status: r.status === 'done' ? 'done' : 'open',
    tags: mergeTags(r.tags, 'imported'),
    repeats: 0, duplicate_of: null, decision: null,
  };
  row.route = routeOf(row);
  row.decision = row.route === 'founder' ? decisionOf(row) : null;
  if (row.status === 'done') Object.assign(row, { close_reason: 'imported' });
  return row;
}

/** One-time: copy the old `support` rows (inline `rows`, else the file operator/ledger-export wrote) and close what the rules close. */
export async function ledger_import(input, { store, now, env, team, zone, fetch: fetchImpl }) {
  let rows = input.rows;
  const file = Array.isArray(rows) ? null : text(input.file, 200) || 'ledger-import.json';
  if (file) {
    const raw = await readPluginFile(env, file, fetchImpl);
    try { rows = JSON.parse(raw); } catch { fail('invalid_input', 'The import file is not JSON.'); }
    if (!Array.isArray(rows) && Array.isArray(rows?.rows)) rows = rows.rows;
    if (!Array.isArray(rows)) fail('invalid_input', 'The import file holds no rows array.');
  }
  if (rows.length > 2000) fail('invalid_input', 'At most 2000 rows per import.');
  const out = { read: rows.length, imported: 0, skipped: 0, refused: [] };
  const fresh = [];
  for (const r of rows) {
    let row;
    try { row = fromLegacy(r ?? {}, now, zone, team); } catch (e) { out.refused.push({ ref: String(r?.ref ?? '').slice(0, 48), reason: e.message }); continue; }
    if (await store.one(T, [eq('ref', row.ref)])) { out.skipped++; continue; }
    try { row.id = await store.insert(T, row); } catch (e) { if (e.code === 'conflict') { out.skipped++; continue; } throw e; }
    out.imported++;
    fresh.push(row);
  }
  const swept = await sweepRows(store, fresh, now);
  // The file carried customer contacts into the Files; once they are in the ledger, the file is emptied.
  if (file) out.file_emptied = await writePluginFile(env, file, JSON.stringify({ rows: [], imported_at: iso(now), imported: out.imported, skipped: out.skipped }), fetchImpl).catch(() => false);
  return { ok: true, ...out, closed: swept.closed, by_reason: swept.by_reason, routed_engineering: fresh.filter(r => r.route === 'engineering').length,
    founder_open: fresh.filter(r => r.route === 'founder' && r.status === 'open').length, open_left: swept.checked - swept.closed, closed_refs: swept.closed_refs };
}

export const TOOLS = { ledger_file, ledger_update, ledger_merge, ledger_query, ledger_sweep, ledger_import };

/** The time a tool sees: the context's `now` when the caller gives one, else the wall clock. */
const clockNow = (ctx) => { const t = Date.parse(ctx?.now ?? ''); return Number.isFinite(t) ? t : Date.now(); };

export async function run(name, ctx, { env = process.env, store, now = clockNow(ctx), zone, fetchImpl = fetch } = {}) {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : null;
  if (!tool) fail('invalid_request', `Unknown tool ${name}.`);
  const team = env.SOOT_TEAM || NO_TEAM;
  return tool(ctx?.input ?? {}, { store: store ?? storage(env, fetchImpl), now, env, team, zone: zoneOf(zone), fetch: fetchImpl });
}

async function readStdin() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 1_000_000) fail('invalid_request', 'Input too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export async function main(name, zone) {
  try {
    process.stdout.write(JSON.stringify(await run(name, await readStdin(), { zone })) + '\n');
  } catch (e) {
    const known = e instanceof LedgerError;
    process.stdout.write(JSON.stringify({ error: { code: known ? e.code : 'failed', message: known ? e.message : 'The voc ledger tool could not complete the request.' } }) + '\n');
    // Exit 1 is the runner contract's decided refusal: the model still reads the answer, and a schedule records a failure.
    if (!known) process.stderr.write(`${e?.stack ?? e}\n`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2], process.argv[3]);
