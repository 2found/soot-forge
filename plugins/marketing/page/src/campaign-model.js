// @ts-check
// Chiến dịch: the words, checks and bodies of the desk's campaign tab. Pure, like model.js. The rules are the tool's
// (tools/lib/campaign.mjs); a number nobody read is "—", never 0.
import { local, dayDiff, hm, num } from './model.js';

/** The goal as picked, and as it reads after its numbers. */
export const GOAL_FORM = { signups: 'người đăng ký mới', first_topups: 'người trả tiền lần đầu', clicks: 'lượt bấm', published: 'bài đã đăng' };
export const GOAL_UNIT = { signups: 'người đăng ký', first_topups: 'người trả tiền lần đầu', clicks: 'lượt bấm', published: 'bài đã đăng' };
/** The list's groups, in the server's order. */
export const PHASES = [
  { id: 'running', label: 'Đang chạy', icon: 'play' },
  { id: 'planned', label: 'Sắp chạy', icon: 'clock' },
  { id: 'done', label: 'Đã xong', icon: 'check_circle' },
  { id: 'stopped', label: 'Đã dừng', icon: 'stop' },
];
export const DONE_SHOWN = 5;
/** The product api reads at most this many days of one campaign. */
export const MAX_DAYS = 62;
export const KEY_LINK = 'soot://settings/setup?key=PRODUCT_MARKETING_KEY';
/** The api failures a key or an address in Kho khóa fixes. */
export const keyNeeded = (/** @type {string | undefined} */ code) => ['needs_credential', 'no_api', 'no_key', 'forbidden'].includes(code ?? '');

const DAY = 86_400_000;

/** The goals to pick from: without the product's api only what the desk counts by itself. @param {boolean} counts */
export function goalsFor(counts) { return Object.entries(GOAL_FORM).filter(([k]) => counts || k === 'published'); }
/** blog-acme → blog, x-acme → x. @param {string} key */
export function platformOf(key) { return String(key).startsWith('blog') ? 'blog' : String(key).split('-')[0]; }
/** The campaign code the server makes from a name. @param {string} name */
export function slugOf(name) {
  return String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 64).replace(/-+$/, '');
}
/** "2.000.000" or "2000000" → 2000000; empty → null. @param {string} s */
export function digits(s) { const d = String(s ?? '').replace(/\D/g, ''); return d ? Number(d) : null; }
/** A page as people write it, with https:// put before a bare name. @param {string} s */
export function pageOf(s) { const t = String(s ?? '').trim(); return !t || /^[a-z]+:\/\//i.test(t) ? t : `https://${t}`; }
/** The Việt Nam calendar day, as a date field holds it. @param {string | number} v */
export function localDate(v) {
  const p = local(v);
  return p ? `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}` : '';
}
/** "31/12 – 29/1". @param {string} starts @param {string} ends */
export function dayRange(starts, ends) {
  const at = (/** @type {string} */ v) => { const p = local(v); return p ? `${p.d}/${p.m}` : ''; };
  return `${at(starts)} – ${at(ends)}`;
}

/** A new one runs from today for 30 days on the channels already in use. @param {any[]} choices */
export function newCampaign(choices, { counts = true, landing = '', now = Date.now() } = {}) {
  return { name: '', metric: goalsFor(counts)[0][0], target: '', channels: choices.filter(c => c.known !== false).map(c => c.id), starts: localDate(now), ends: localDate(now + 29 * DAY), budget: '', landing };
}
/** What still stops "Tạo chiến dịch": {field, text}, or null when it can be sent. @param {any} f */
export function campaignProblem(f) {
  const bad = (/** @type {string} */ field, /** @type {string} */ text) => ({ field, text });
  if (!f.name.trim()) return bad('c-name', 'Đặt tên cho chiến dịch.');
  if (slugOf(f.name).length < 2) return bad('c-name', 'Tên cần ít nhất 2 chữ hoặc số.');
  if (!((digits(f.target) ?? 0) >= 1)) return bad('c-target', 'Đặt mục tiêu, một số lớn hơn 0.');
  if (!f.channels.length) return bad('c-channels', 'Chọn ít nhất một kênh.');
  if (!f.starts) return bad('c-starts', 'Chọn ngày bắt đầu và kết thúc.');
  if (!f.ends) return bad('c-ends', 'Chọn ngày bắt đầu và kết thúc.');
  if (f.ends < f.starts) return bad('c-ends', 'Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  if ((Date.parse(f.ends) - Date.parse(f.starts)) / DAY + 1 > MAX_DAYS) return bad('c-ends', `Một chiến dịch dài tối đa ${MAX_DAYS} ngày.`);
  if (f.landing.trim() && !/^https:\/\/[^\s]+\.[^\s]+$/.test(pageOf(f.landing))) return bad('c-landing', 'Trang khách sẽ tới cần một địa chỉ như tiembanh.vn.');
  return null;
}
/** The campaign_save body of the create sheet. @param {any} f */
export function campaignBody(f) {
  return { name: f.name.trim(), goal: { metric: f.metric, target: digits(f.target) ?? 0 }, channels: [...f.channels], starts: f.starts, ends: f.ends, token_budget: digits(f.budget) ?? 0, ...(f.landing.trim() ? { landing: pageOf(f.landing) } : {}) };
}
/** A saved campaign sent back whole, so a change (stop, resume) or a new try at its links loses nothing. @param {any} c */
export function campaignAgain(c, changes = {}) {
  return { id: c.id, name: c.name, goal: { metric: c.goal.metric, target: c.goal.target }, channels: [...c.channel_ids], starts: localDate(c.starts), ends: localDate(c.ends), token_budget: c.token_budget, ...(c.landing ? { landing: c.landing } : {}), state: c.state, ...changes };
}

/** "3 / 12"; "— / 300" before the first read. @param {any} goal */
export function goalValue(goal) { return `${goal.value === null || goal.value === undefined ? '—' : num(goal.value)} / ${num(goal.target)}`; }
/** Progress toward the goal, 0–100; null when not read. @param {any} goal */
export function goalPct(goal) { return goal.value === null || goal.value === undefined || !goal.target ? null : Math.min(100, Math.round((goal.value / goal.target) * 100)); }
/** A list row's second line. @param {any} c */
export function rowSub(c) {
  const unit = GOAL_UNIT[c.goal.metric];
  return `${dayRange(c.starts, c.ends)} · ${c.phase === 'planned' ? `mục tiêu ${num(c.goal.target)}` : goalValue(c.goal)} ${unit}`;
}
/** Under the goal's bar: what went out (when the goal counts something else), its views and the days left. */
export function goalFine(/** @type {any} */ c, /** @type {any} */ totals, now = Date.now()) {
  const left = c.phase === 'running' ? dayDiff(now, c.ends) : null;
  return [c.goal.metric === 'published' ? null : `${num(totals.published)} bài đã đăng`, `${num(totals.reach)} lượt xem`,
    left === null ? null : left > 0 ? `còn ${left} ngày` : 'ngày cuối'].filter(Boolean).join(' · ');
}
/** A channel's numbers on its link row; the api's ones only where the product has an api. @param {any} r @param {boolean} counts */
export function channelSub(r, counts) {
  return [`${num(r.published)} bài`, `${num(r.reach)} lượt xem`,
    ...(counts ? [`${num(r.clicks)} lượt bấm`, `${num(r.signups)} đăng ký`, `${num(r.first_topups)} trả tiền lần đầu`] : [])].join(' · ');
}
/** Why the sign-ups and clicks were not read, and when. @param {any} read */
export function readWhy(read) {
  return `${String(read.error?.message ?? 'Không đọc được').replace(/\.$/, '')} lúc ${hm(read.at) || '—'}. Số bài và lượt xem vẫn đúng.`;
}
/** The AI the campaign has used, against its limit. @param {any} c */
export function tokenLine(c) {
  return c.token_budget > 0 ? `${num(c.tokens_used)} / ${num(c.token_budget)} token. Đội báo bạn khi tới 80%.` : `${num(c.tokens_used)} token. Chưa đặt giới hạn.`;
}

/** "Nhờ đội viết bài": the person's short words, and the whole instruction for the team. @param {any} c @param {any[]} links */
export function writeAsk(c, links) {
  const where = links.length ? `. Dùng liên kết của từng kênh: ${links.map(l => `${l.label} ${l.url}`).join('; ')}` : `, kênh ${c.channels.join(', ')}`;
  return { text: `Viết bài cho chiến dịch ${c.name}`, data: { campaign: c.id, instruction: `Viết bài cho chiến dịch "${c.name}" (mã ${c.id})${where}.` } };
}
