// goals_watch: a tool-only daily step. It raises and settles the goals' Cần bạn cards with no model: one card while
// drafts wait for approval (its id names the drafts, so a new draft replaces the card and the last approval settles
// it), and one card per material change of an active goal
// (status, end, target) made by a Soot, never for the person's own change. A card id is the runtime's
// idempotency key, so a second run raises the same ids and nothing new reaches the person. It answers notify
// only when a change is newer than the last run, so a schedule with wake_when {notify: true} wakes its Soot once
// per change to re-plan the tasks (skill goals › A goal changed).
import { createHash } from 'node:crypto';
import { cut, eq, getState, gte, iso, setState, short } from './base.mjs';
import { PAGE } from './cards.mjs';

export const PAGE_LINK = PAGE.link;
const WINDOW_MS = 7 * 86_400_000;
const LABEL = { level: { direction: 'hướng đi', cycle: 'mục tiêu chu kỳ' }, status: { draft: 'nháp', active: 'đang chạy', done: 'xong', dropped: 'bỏ' } };
const digest = parts => createHash('sha256').update(parts.join('\0')).digest('hex').slice(0, 12);
/** A card id is at most 128 characters of [A-Za-z0-9:._@-]: a goal id is used as is, else digested. */
const safe = s => (/^[A-Za-z0-9._@-]{1,64}$/.test(s) ? s : digest([s]));

export const DRAFTS_GROUP = 'sb:goal-drafts';
export const changeGroup = goal => `sb:goal-changed:${safe(goal)}`;

function draftsCard(drafts) {
  const ids = drafts.map(d => d.id).sort();
  // One draft is named in the title: a person with several teams tells the cards apart without opening each.
  const one = drafts.length === 1;
  const names = drafts.slice(0, 5).map(d => `- ${short(d.title, 90)} (${LABEL.level[d.level] ?? d.level})`);
  return {
    id: `${DRAFTS_GROUP}:${digest(ids)}`, group: DRAFTS_GROUP,
    title: one ? short(`Duyệt mục tiêu nháp: ${drafts[0].title}`, 200) : `Duyệt ${drafts.length} mục tiêu nháp`,
    why: cut(`${one ? 'Mục tiêu' : 'Các mục tiêu'} này chưa chạy cho tới khi bạn duyệt:\n${names.join('\n')}${drafts.length > 5 ? `\n… và ${drafts.length - 5} mục tiêu khác` : ''}\nMở trang Kinh doanh để duyệt hoặc bỏ${one ? '' : ' từng cái'}.`, 1500),
    link: PAGE_LINK, link_label: 'Mở Kinh doanh',
    options: [{ id: 'seen', label: 'Đã xem', recommended: true }],
  };
}

const show = (field, v) => (field === 'status' ? LABEL.status[v] ?? v : v === null || v === '' ? 'trống' : String(v));
function changeCard(c) {
  const what = (c.fields ?? []).map(f => `${f.field === 'status' ? 'trạng thái' : f.field === 'end' ? 'ngày kết thúc' : 'chỉ tiêu'}: ${show(f.field, f.from)} → ${show(f.field, f.to)}`);
  return {
    id: `${changeGroup(c.goal)}:${c.revision}`, group: changeGroup(c.goal),
    title: short(`Mục tiêu đổi: ${c.title}`, 200),
    why: short(`${what.join('; ')}. Người đổi: ${c.author}. Việc đang gắn với mục tiêu này cần xem lại: huỷ, giữ làm việc vận hành, hoặc đề xuất lại.`, 1500),
    link: PAGE_LINK, link_label: 'Mở Kinh doanh',
    options: [{ id: 'ack', label: 'Đã biết', recommended: true }],
  };
}

export async function goals_watch(input, deps) {
  const { store, now } = deps;
  const raise = [], settle = [];
  const drafts = await store.query('goals', [eq('status', 'draft')], { limit: 500 });
  if (drafts.length) raise.push(draftsCard(drafts)); else settle.push(DRAFTS_GROUP);
  // Material changes of the last week. Re-raising an id the runtime already filed is a no-op.
  const since = iso(Number(now) - WINDOW_MS);
  const changes = await store.query('changes', [gte('at', since)], { order: 'at', limit: 500 });
  for (const c of changes) if (!c.person) raise.push(changeCard(c));
  const seen = (await getState(store, 'changes_seen')) ?? '';
  const fresh = changes.filter(c => c.at > seen);
  const newest = changes.reduce((m, c) => (c.at > m ? c.at : m), seen);
  if (!input.dry_run && newest !== seen) await setState(store, 'changes_seen', newest);
  const loud = fresh.length > 0;
  const summary = `${drafts.length} mục tiêu nháp; ${fresh.length} thay đổi mới`;
  const cards = { ...(raise.length ? { raise } : {}), ...(settle.length ? { settle } : {}) };
  if (input.dry_run) return { dry_run: true, summary, ...cards, notify: false, wake: false };
  // A schedule wakes its Soot only on notify and never on done: a new change drops done and says notify.
  return { ...(loud ? {} : { done: true }), summary, changes: fresh.map(c => ({ goal: c.goal, revision: c.revision, fields: c.fields, by: c.author, person: !!c.person })), ...cards, notify: loud, wake: loud };
}
