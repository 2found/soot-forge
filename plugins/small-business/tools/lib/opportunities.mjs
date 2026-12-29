// Opportunities, the decision on each (Làm / Để sau / Bỏ) and the decision log. A content opportunity costs nothing and is
// reversible, so digest_save sends it straight to a topic (go by "soot"); a product opportunity waits for the owner's tap
// on the Kinh doanh page.
import { createHash } from 'node:crypto';
import { eq, fail, fold, getState, iso, mondayOf, ictDay, short } from './base.mjs';
import { boardFor, tileOf } from './board.mjs';
import { startHandoff } from './handoff.mjs';
import { scopeProduct, productId, hostProduct } from './products.mjs';
import { coveredBy, queueTopic } from './topics.mjs';
import { PAGE } from './cards.mjs';
import { OPEN } from './rules.mjs';

/** Who a content topic speaks to: has not noticed the problem, knows it, is choosing a solution. */
export const AWARENESS = ['unaware', 'problem', 'choosing'];
const enumProblem = (field, v, list, need) => (v === undefined || v === null ? (need ? [`${field} là một trong ${list.join('|')}`] : []) : list.includes(v) ? [] : [`${field} là một trong ${list.join('|')}`]);

export const KINDS = ['content', 'product'];
const OUTCOME_ID = /^[a-z][a-z0-9_]{1,47}$/;

export const refOf = (kind, title) => `OP-${createHash('sha1').update(`${kind}:${fold(title).replace(/[^a-z0-9]+/g, ' ').trim()}`).digest('hex').slice(0, 8).toUpperCase()}`;

const GOAL_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
const num = v => typeof v === 'number' && Number.isFinite(v);

/** Problems of one digest item (empty = fine). */
export function itemProblems(it) {
  const p = [];
  if (!it || typeof it !== 'object' || Array.isArray(it)) return ['không phải một đối tượng'];
  if (!text(it.title, 3, 140)) p.push('title 3–140 ký tự');
  if (!text(it.product, 2, 32) || !/^[a-z0-9][a-z0-9-]*$/.test(it.product)) p.push('product là mã sản phẩm (a-z, 0-9, -)');
  if (!KINDS.includes(it.kind)) p.push('kind là content hoặc product');
  if (!Array.isArray(it.evidence_refs) || !it.evidence_refs.length || it.evidence_refs.length > 8 || it.evidence_refs.some(r => !text(r, 1, 200))) p.push('evidence_refs 1–8 tham chiếu ngắn');
  if (!Number.isInteger(it.signal_count) || it.signal_count < 1) p.push('signal_count là số nguyên ≥ 1');
  if (!text(it.est_effort, 1, 40)) p.push('est_effort');
  if (!text(it.est_value, 1, 40)) p.push('est_value');
  if (!num(it.confidence) || it.confidence < 0 || it.confidence > 1) p.push('confidence từ 0 đến 1');
  // Without a target_outcome the hit rate cannot be measured, so the item cannot be marked go.
  if (typeof it.target_outcome !== 'string' || !OUTCOME_ID.test(it.target_outcome)) p.push('target_outcome (khoá số liệu hoặc mã outcome) là bắt buộc');
  if (!num(it.expected_delta) || it.expected_delta === 0) p.push('expected_delta là số khác 0');
  if (!Number.isInteger(it.check_after_days) || it.check_after_days < 1 || it.check_after_days > 180) p.push('check_after_days 1–180');
  if (it.kind === 'content' && !(text(it.query, 3, 120) && it.query.trim().split(/\s+/).length >= 2)) p.push('content cần query: một cụm tìm kiếm tiếng Việt từ 2 từ');
  if (it.kind === 'product' && !text(it.summary, 20, 600)) p.push('product cần summary 20–600 ký tự: dựng gì và vì sao');
  if (it.summary !== undefined && !text(it.summary, 1, 600)) p.push('summary tối đa 600 ký tự');
  if (it.query !== undefined && !text(it.query, 3, 120)) p.push('query tối đa 120 ký tự');
  p.push(...enumProblem('awareness', it.awareness, AWARENESS, it.kind === 'content'));
  // pain: who suffers from what, from customer evidence. A product change without it is a guess.
  if (it.kind === 'product' ? !text(it.pain, 10, 200) : it.pain !== undefined && !text(it.pain, 10, 200)) p.push('pain 10–200 ký tự: ai khổ vì gì (từ lời khách)');
  // goal: optional; the goal of this plugin the bet moves (digest_save checks that it is open and of the same product).
  if (it.goal !== undefined && !(typeof it.goal === 'string' && GOAL_ID.test(it.goal))) p.push('goal là mã mục tiêu lấy từ signals hoặc goal_list, hoặc bỏ trống');
  return p;
}

/** Why an item's goal cannot be used, or null: it is an open goal of this plugin, of the item's product or of the whole workspace. */
async function goalProblem(store, it) {
  if (typeof it?.goal !== 'string' || !GOAL_ID.test(it.goal)) return null;
  const g = await store.get('goals', it.goal);
  if (!g) return `goal ${it.goal} không có trong plugin`;
  if (!OPEN.includes(g.status)) return `goal ${it.goal} đã đóng`;
  return g.project && it.product && g.project !== it.product ? `goal ${it.goal} thuộc sản phẩm ${g.project}` : null;
}

/** The value of a scoreboard metric now, on the product's own board: the decision's baseline (null when the target is not a metric). */
export async function baselineFor(store, target, product) {
  const board = await boardFor(store, {}, product, await getState(store, 'host_product'));
  const v = tileOf(board, target)?.value;
  return Number.isFinite(v) ? v : null;
}

export async function logDecision(store, opp, decision, by, note, now, stage = 'digest') {
  await store.insert('decisions', {
    at: iso(now), stage, opportunity_ref: opp.ref, product: opp.product ?? null, goal: opp.goal ?? null, decision, by, note: note ? short(note, 300) : null,
    evidence_refs: opp.evidence_refs ?? [], target_outcome: opp.target_outcome, expected_delta: opp.expected_delta,
    check_after_days: opp.check_after_days, baseline_value: await baselineFor(store, opp.target_outcome, opp.product), actual_delta: null,
  });
}

export const PROPOSALS_GROUP = 'sb:proposals';

/**
 * The one Cần bạn card for the product opportunities still `proposed`, derived from the table on every tick, with no model and
 * nothing remembered: the id is the set of waiting refs (a new set is a new card that replaces the old one), the count in it is
 * current, and when none is proposed any more (the owner chose on the Kinh doanh page) the card is settled. `Đã xem` only
 * acknowledges; it never wakes a model, and the app leads with the page, where each one is chosen. The link is a structured field, not text in the body.
 */
export async function opportunities_card(input, deps) {
  // One product (input, else the run's own) keeps its own card (its own group), so products never settle each other's.
  const want = scopeProduct(input, deps.env);
  const group = want ? `${PROPOSALS_GROUP}:${want}` : PROPOSALS_GROUP;
  const host = want ? await hostProduct(deps.store, null) : null;
  const waiting = (await deps.store.query('opportunities', [eq('state', 'proposed')], { order: 'created_at', desc: true, limit: 50 })).filter(o => !want || (productId(o.product) ?? host) === want);
  if (!waiting.length) return { done: true, waiting: 0, settle: [group] };
  const key = createHash('sha1').update(waiting.map(w => w.ref).sort().join(',')).digest('hex').slice(0, 10);
  const names = waiting.slice(0, 5).map(w => `• ${short(w.title, 100)}`).join('\n');
  return { done: true, waiting: waiting.length, raise: {
    id: `${group}:${key}`, group, title: `Chọn làm hay bỏ ${waiting.length} cơ hội sản phẩm`,
    why: `${names}${waiting.length > 5 ? `\n… và ${waiting.length - 5} cơ hội nữa` : ''}\nMở trang Kinh doanh: mỗi cơ hội có nút Làm, Để sau, Bỏ. Việc chỉ bắt đầu sau khi bạn bấm Làm.`,
    ...PAGE, reraise_after_hours: 168,
  } };
}

const EVIDENCE_MAX = 8;
/**
 * New signals for opportunities that are already there: `[{ref, evidence_refs, signal_count}]`, how the same problem coming
 * back is recorded instead of being filed again in other words. `signal_count` is the total now. One the owner put off comes
 * back to them once it has at least twice the signals it had; a Go or a waiting one only learns; a dropped one is refused.
 */
async function evidenceProblems(store, list, scope) {
  const p = [], rows = [];
  for (const [i, e] of list.entries()) {
    const at = `more_evidence #${i + 1}`;
    const refs = Array.isArray(e?.evidence_refs) ? e.evidence_refs : [];
    if (!refs.length || refs.length > EVIDENCE_MAX || refs.some(r => !text(r, 1, 200))) p.push(`${at} evidence_refs 1–${EVIDENCE_MAX} tham chiếu ngắn`);
    if (!Number.isInteger(e?.signal_count) || e.signal_count < 1) p.push(`${at} signal_count là số nguyên ≥ 1`);
    const opp = typeof e?.ref === 'string' ? await store.one('opportunities', [eq('ref', e.ref)]) : null;
    if (!opp) p.push(`${at} không có cơ hội ${e?.ref}`);
    else if (opp.state === 'drop') p.push(`${at} ${opp.ref} đã bỏ`);
    else if (scope && opp.product && opp.product !== scope) p.push(`${at} ${opp.ref} thuộc sản phẩm ${opp.product}`);
    else if (rows.some(r => r.opp.id === opp.id)) p.push(`${at} ${opp.ref} lặp lại`);
    else rows.push({ opp, refs, count: e.signal_count });
  }
  return { p, rows };
}
async function addEvidence(store, { opp, refs, count }) {
  const signal_count = Math.max(count, opp.signal_count ?? 0);
  const back = opp.state === 'later' && signal_count >= 2 * Math.max(opp.signal_count ?? 0, 1);
  await store.update('opportunities', opp.id, { evidence_refs: [...new Set([...refs, ...(opp.evidence_refs ?? [])])].slice(0, EVIDENCE_MAX), signal_count, ...(back ? { state: 'proposed' } : {}) });
  return { ...view({ ...opp, state: back ? 'proposed' : opp.state }), signal_count, ...(back ? { reopened: true } : {}) };
}

const view = o => ({ ref: o.ref, title: o.title, kind: o.kind, state: o.state });

export async function digest_save(input, deps) {
  const { store, now } = deps;
  const scope = scopeProduct(input, deps.env);
  // `product` (input, else the run's own) is the product of the whole digest: an item may leave its own out, and an
  // item of another product is refused rather than filed under the wrong one.
  const items = Array.isArray(input.opportunities) ? input.opportunities.map(it => (it && typeof it === 'object' && !Array.isArray(it) && scope && it.product === undefined ? { ...it, product: scope } : it)) : input.opportunities;
  const more = input.more_evidence ?? [];
  if (!Array.isArray(more) || more.length > 10) fail('invalid_request', 'more_evidence là danh sách tối đa 10 mục.');
  if (!Array.isArray(items) || (!items.length && !more.length) || items.length > 5) fail('invalid_request', 'opportunities là danh sách 1–5 cơ hội (để trống được khi có more_evidence).');
  const problems = items.flatMap((it, i) => itemProblems(it).map(m => `#${i + 1} ${m}`));
  if (scope) items.forEach((it, i) => { if (it?.product && it.product !== scope) problems.push(`#${i + 1} product ${it.product} không phải ${scope}`); });
  for (const [i, it] of items.entries()) { const why = await goalProblem(store, it); if (why) problems.push(`#${i + 1} ${why}`); }
  const known = await evidenceProblems(store, more, scope);
  problems.push(...known.p);
  const refs = items.map(it => refOf(it?.kind, it?.title));
  if (new Set(refs).size !== refs.length) problems.push('hai cơ hội trùng nhau');
  if (problems.length) fail('invalid_request', `Chưa lưu cơ hội nào (tất cả hoặc không): ${problems.join('; ')}.`);

  const week = mondayOf(ictDay(now));
  const saved = [], skipped = [], updated = [];
  let fresh = 0;
  for (const e of known.rows) updated.push(await addEvidence(store, e));
  for (const [i, it] of items.entries()) {
    const ref = refs[i];
    const row = {
      title: it.title.trim(), product: it.product, kind: it.kind, query: it.query?.trim() ?? null, summary: it.summary?.trim() ?? null,
      evidence_refs: it.evidence_refs, signal_count: it.signal_count, est_effort: it.est_effort, est_value: it.est_value,
      confidence: it.confidence, awareness: it.awareness ?? null, pain: it.pain?.trim() ?? null, goal: it.goal ?? null, target_outcome: it.target_outcome, expected_delta: it.expected_delta, check_after_days: it.check_after_days, digest_week: week,
    };
    const had = await store.one('opportunities', [eq('ref', ref)]);
    if (had && (had.state === 'go' || had.state === 'drop')) { skipped.push({ ...view(had), why: had.state === 'go' ? 'đã chọn làm' : 'đã bỏ' }); continue; }
    const twin = it.kind === 'content' ? await coveredBy(store, it.product, it.query, now) : null;
    if (twin) { skipped.push({ ref, title: it.title, kind: it.kind, why: `đã có chủ đề "${short(twin.query, 80)}"` }); continue; }
    if (had) await store.update('opportunities', had.id, { ...row, state: 'proposed' });
    else { await store.insert('opportunities', { ref, ...row, state: 'proposed' }); fresh++; }
    const opp = { ref, ...row };
    if (it.kind === 'content') {
      await store.update('opportunities', [eq('ref', ref)], { state: 'go' });
      await logDecision(store, opp, 'go', 'soot', 'Nội dung: không tốn tiền, không đụng mã, hoàn tác được.', now);
      await queueTopic(store, opp, 'content', it.summary || it.title, it.query);
      saved.push({ ...view(opp), state: 'go', topic: short(it.query, 80) });
    } else saved.push({ ...view(opp), state: 'proposed' });
  }

  const waiting = await store.query('opportunities', [eq('state', 'proposed')], { order: 'created_at', desc: true, limit: 50 });
  const out = { saved, skipped, ...(updated.length ? { updated } : {}), waiting: waiting.length };
  if (fresh) out.outcomes = [{ id: 'opportunity_found', count: fresh, ref: `digest:${week}` }];
  // The Cần bạn card is not filed here: `opportunities_card` (a tool-only schedule) keeps it from the table, no model.
  return out;
}

/** Làm / Để sau / Bỏ. `by` is who decided: the owner on the page, `operator` through an approval. */
export async function decide(input, deps, { by = 'operator' } = {}) {
  const { store, now } = deps;
  if (!['go', 'later', 'drop'].includes(input.decision)) fail('invalid_request', 'decision là go, later hoặc drop.');
  const opp = typeof input.id === 'string' ? await store.one('opportunities', [eq('ref', input.id)]) : null;
  if (!opp) fail('not_found', `Không có cơ hội ${input.id}.`);
  const scope = scopeProduct(input, deps.env);
  if (scope && opp.product && opp.product !== scope) fail('invalid_request', `Cơ hội ${opp.ref} thuộc sản phẩm ${opp.product}, không phải ${scope}.`);
  const note = typeof input.note === 'string' ? input.note : null;
  if (input.decision !== 'go') {
    if (opp.state === 'go') fail('invalid_request', 'Cơ hội này đã chọn làm, không đổi lại được.');
    if (opp.state === input.decision) return { ok: true, already: true, opportunity: view(opp) };
    await store.update('opportunities', opp.id, { state: input.decision });
    await logDecision(store, opp, input.decision, by, note, now, 'gate');
    return { ok: true, opportunity: view({ ...opp, state: input.decision }) };
  }
  if (opp.state === 'go') return { ok: true, already: true, opportunity: view(opp), handoff: await store.one('handoffs', [eq('opportunity', opp.ref)]) };
  await store.update('opportunities', opp.id, { state: 'go' });
  await logDecision(store, opp, 'go', by, note, now, 'gate');
  if (opp.kind === 'content') {
    await queueTopic(store, opp, 'content', opp.summary || opp.title, opp.query);
    return { ok: true, opportunity: view({ ...opp, state: 'go' }), topic: opp.query };
  }
  const handoff = await startHandoff(opp, deps, { baseline: await baselineFor(store, opp.target_outcome, opp.product), person: input.build === 'person' });
  return { ok: true, opportunity: view({ ...opp, state: 'go' }), handoff: { state: handoff.state, requirement_path: handoff.requirement_path, ticket: handoff.ticket ?? null, note: handoff.note, command: handoff.command } };
}

/** A later or dropped opportunity back to the owner's list. The log keeps the decision that was taken back. */
export async function reopen(input, { store }) {
  const opp = typeof input.id === 'string' ? await store.one('opportunities', [eq('ref', input.id)]) : null;
  if (!opp) fail('not_found', `Không có cơ hội ${input.id}.`);
  if (opp.state === 'proposed') return { ok: true, already: true, opportunity: view(opp) };
  if (opp.state === 'go') fail('invalid_request', 'Cơ hội này đã chọn làm, không mở lại được.');
  await store.update('opportunities', opp.id, { state: 'proposed' });
  return { ok: true, opportunity: view({ ...opp, state: 'proposed' }) };
}
