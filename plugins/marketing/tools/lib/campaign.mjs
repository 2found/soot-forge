// Campaigns: the campaign row, one tagged link per channel, the clicks and sign-ups somebody counted, `lead` outcomes for
// new sign-ups, and the 80 % token-budget note. Marketing calls no product api and knows no product's numbers: it opens
// `campaigns` and `links` to the team's other plugins to read, and `campaign_counts` for them to add to (plugin storage,
// `in_team`). A plugin that can count adds one row a read; campaign_report takes the rows in. With no such plugin a
// campaign works too: its links carry the UTM tags and its goal is what the desk counts by itself (published).
import { fail, eq, inList } from './store.mjs';
import { fold, platformOf, defaultsFor } from './guard.mjs';
import { createHash } from 'node:crypto';
import { channel, getSettings, setSetting } from './ops.mjs';
import { libraryRoot } from './root.mjs';
import { loadSetup } from './library.mjs';
import { DRAFT_PLATFORMS, handRow } from './item-social.mjs';

export const GOAL_METRICS = ['signups', 'first_topups', 'clicks', 'published'];
export const ID_RE = /^[a-z0-9][a-z0-9-]{1,63}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;
const TZ = 'Asia/Ho_Chi_Minh';
/** A campaign is one season: a longer one is split. */
export const MAX_DAYS = 62;

/** "Bánh Tết: đợt hai" → "banh-tet-dot-hai" (also the utm_campaign). */
export const slugOf = name => fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 64).replace(/-+$/, '');
/** The utm_source of a channel key: x-acme → x. */
export const platform = key => (String(key).startsWith('blog') ? 'blog' : platformOf(key) ?? key);
/** A local calendar day (Asia/Ho_Chi_Minh) of a timestamp. */
export const localDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ });
const dayStart = d => new Date(Date.parse(`${d}T00:00:00+07:00`)).toISOString();
const dayEnd = d => new Date(Date.parse(`${d}T23:59:59+07:00`)).toISOString();

/** The link target: the landing page tagged for this campaign and channel. */
export function targetOf(landing, id, key) {
  const u = new URL(landing);
  const p = platform(key);
  u.searchParams.set('utm_source', p);
  u.searchParams.set('utm_medium', p === 'blog' ? 'blog' : 'social');
  u.searchParams.set('utm_campaign', id);
  return u.toString();
}

// ---------- what another plugin counted ----------

const short = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const whole = v => (Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
/** One `campaign_counts` row as the campaign's report: {at, ok, by, numbers: [{source, clicks, signups, first_topups}]} or its failure. */
const reportOf = r => (r.ok
  ? { at: r.created_at, ok: true, by: short(r.by, 80), numbers: (Array.isArray(r.numbers) ? r.numbers : []).slice(0, 50)
    .map(x => ({ source: short(x?.source, 40), clicks: whole(x?.clicks), signups: whole(x?.signups), first_topups: whole(x?.first_topups) })) }
  : { at: r.created_at, ok: false, by: short(r.by, 80), message: short(r.message, 300) || 'Không đọc được.' });

/** Takes the counted rows in: each campaign's newest becomes its report, a short link replaces the plain one, and who
 * counts is remembered. A row about no campaign only says that somebody counts here. */
export async function takeCounts(store) {
  const rows = await store.query('campaign_counts', [], { order: 'created_at', desc: false, limit: 500 });
  if (!rows.length) return;
  const newest = new Map();
  for (const r of rows) {
    if (r.campaign) newest.set(r.campaign, r);
    for (const l of (r.campaign && Array.isArray(r.links) ? r.links.slice(0, 10) : [])) {
      if (typeof l?.channel === 'string' && typeof l.url === 'string' && /^https:\/\/[^\s]{1,290}$/.test(l.url)) await store.update('links', [eq('campaign', r.campaign), eq('channel', l.channel)], { url: l.url });
    }
  }
  for (const [key, r] of newest) await store.update('campaigns', [eq('key', key)], { report: reportOf(r) });
  await setSetting(store, 'counter', { by: short(rows.at(-1).by, 80), at: rows.at(-1).created_at });
  for (const r of rows) await store.remove('campaign_counts', [eq('id', r.id)]);
}
/** Who counts clicks and sign-ups for this team ({by, at}), or null: then only published posts are counted. */
export const counterOf = async store => (await store.one('settings', [eq('key', 'counter')]))?.value ?? null;

async function campaignRow(store, id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) fail('invalid_request', 'id is a campaign code (a-z, 0-9, -).');
  const row = await store.one('campaigns', [eq('key', id)]);
  if (!row) fail('not_found', `Không có chiến dịch ${id}.`);
  return row;
}
export const campaignExists = async (store, id) => typeof id === 'string' && ID_RE.test(id) && !!(await store.one('campaigns', [eq('key', id)]));
export const linksOf = (store, ids) => store.query('links', [inList('campaign', ids)], { limit: 500 });

/** The goals the desk counts by itself. */
export const PLAIN_METRICS = ['published'];
/** A link's code: the same campaign and channel always give the same one. */
const plainCode = (id, key) => `u-${createHash('sha256').update(`${id} ${key}`).digest('hex').slice(0, 12)}`;

/** The team's own page, as Bắt đầu marketing has it; '' when it named none. */
async function ownPage(env) {
  const lr = await libraryRoot(env ?? {}).catch(() => ({ ok: false }));
  const site = lr.ok ? String((await loadSetup(lr.root)).site ?? '').trim() : '';
  return !site || /^https:\/\//.test(site) ? site : `https://${site.replace(/^http:\/\//, '')}`;
}

/** campaign_save: create or update a campaign, then make each missing channel link. */
export async function campaign_save(input, deps) {
  const { store, now } = deps;
  const plain = !(await counterOf(store));
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 120) fail('invalid_request', 'name is 1–120 characters.');
  const goal = input.goal ?? {};
  if (!GOAL_METRICS.includes(goal.metric) || !Number.isInteger(goal.target) || goal.target < 1) fail('invalid_request', `goal is {metric: ${GOAL_METRICS.join('|')}, target ≥ 1}.`);
  if (plain && !PLAIN_METRICS.includes(goal.metric)) fail('invalid_request', 'Đội chưa có plugin nào đếm lượt bấm và đăng ký, nên Soot chỉ đếm được số bài đã đăng; hãy chọn mục tiêu đó.');
  if (!DAY_RE.test(input.starts ?? '') || !DAY_RE.test(input.ends ?? '') || Number.isNaN(Date.parse(input.starts)) || Number.isNaN(Date.parse(input.ends))) fail('invalid_request', 'starts and ends are YYYY-MM-DD.');
  if (input.ends < input.starts) fail('invalid_request', 'ends is on or after starts.');
  if ((Date.parse(input.ends) - Date.parse(input.starts)) / DAY + 1 > MAX_DAYS) fail('invalid_request', `Một chiến dịch dài tối đa ${MAX_DAYS} ngày; chia thành hai chiến dịch.`);
  const budget = input.token_budget ?? 0;
  if (!Number.isInteger(budget) || budget < 0) fail('invalid_request', 'token_budget is a whole number ≥ 0.');
  if (input.state !== undefined && !['active', 'stopped'].includes(input.state)) fail('invalid_request', 'state is active or stopped.');
  const keys = [...new Set(Array.isArray(input.channels) ? input.channels : [])];
  if (!keys.length || keys.length > 10) fail('invalid_request', 'channels lists 1–10 channel ids.');
  // An unknown channel is refused here. The bare `tiktok` is only the name of a link (utm_source=tiktok) that every TikTok
  // account's videos carry: it makes no channel row, so no sign-in is asked for an account nobody named.
  for (const k of keys) { if (k === 'tiktok') { if (!defaultsFor(k)) fail('unknown_channel', `Không có kênh "${k}".`); } else if (DRAFT_PLATFORMS.includes(k)) await handRow(store, k); else await channel(store, k); }
  // One link and one row per platform: two channels on one platform would share their numbers.
  const dup = keys.find((k, i) => keys.findIndex(o => platform(o) === platform(k)) !== i);
  if (dup) fail('invalid_request', `Mỗi nền tảng một kênh trong một chiến dịch (${dup} trùng nền tảng ${platform(dup)}).`);
  const id = input.id ?? slugOf(name);
  if (!ID_RE.test(id)) fail('invalid_request', 'Tên cần ít nhất 2 chữ hoặc số để làm mã chiến dịch.');
  const cur = await store.one('campaigns', [eq('key', id)]);
  // A new name that folds to another campaign's code must not overwrite it.
  if (cur && !input.id && cur.name !== name) fail('conflict', `Đã có chiến dịch mã ${id} ("${cur.name}"); đặt tên khác.`);
  const landing = input.landing ?? cur?.landing ?? await ownPage(deps.env);
  // A team with no website runs a campaign without links.
  if (landing !== '' && (typeof landing !== 'string' || !/^https:\/\/[^\s]+$/.test(landing) || landing.length > 300)) fail('invalid_request', 'landing is an https address.');
  const row = { name, goal: { metric: goal.metric, target: goal.target }, channels: keys, starts: dayStart(input.starts), ends: dayEnd(input.ends), token_budget: budget, landing, state: input.state ?? cur?.state ?? 'active' };
  // A changed budget gets its own 80 % note.
  if (cur) await store.update('campaigns', [eq('key', id)], { ...row, ...((cur.token_budget ?? 0) !== budget ? { budget_told: false } : {}) });
  else {
    try { await store.insert('campaigns', { key: id, ...row, tokens_used: 0, leads: 0, budget_told: false, report: null }); }
    catch (e) { if (e.code !== 'conflict') throw e; await store.update('campaigns', [eq('key', id)], row); }
  }
  // Links: one per channel, made once; a plugin that counts may put a short one in its place later.
  const have = await linksOf(store, [id]);
  for (const key of landing ? keys : []) {
    if (have.some(l => l.channel === key)) continue;
    const code = plainCode(id, key), url = targetOf(landing, id, key);
    try { await store.insert('links', { code, campaign: id, channel: key, post: null, target: url, url }); } catch (e) { if (e.code !== 'conflict') throw e; }
    have.push({ channel: key, code, url });
  }
  const links = have.filter(l => keys.includes(l.channel)).map(l => ({ channel: l.channel, code: l.code, url: l.url }));
  return { id, name, state: row.state, created: !cur, links, at: new Date(now).toISOString() };
}

export const registrations = report => (report?.ok ? report.numbers.reduce((s, x) => s + x.signups, 0) : null);

/** A campaign worth reading today: active, started, and not past its end plus 30 days. */
const running = (c, now) => c.state !== 'stopped' && Date.parse(c.starts) <= now && now <= Date.parse(c.ends) + 30 * DAY;

/** campaign_report: take in what was counted for running campaigns (or one), turn new signups into
 * `lead` outcomes the Soot records with host `outcome`, and keep the token budget. */
export async function campaign_report(input, deps) {
  const { store, now } = deps;
  await takeCounts(store);
  // The schedule's plain read: where nobody counts there is nothing to read, and nothing to say.
  if (!input.id && !(await counterOf(store))) return { ok: true, skipped: true, reason_code: 'nobody_counts', notify: false, wake: false, campaigns: [], outcomes: [], tell: [], tokens_due: [] };
  if (input.tokens_used !== undefined && (!input.id || !Number.isInteger(input.tokens_used) || input.tokens_used < 0)) fail('invalid_request', 'tokens_used is a whole number ≥ 0 and needs id.');
  const list = input.id ? [await campaignRow(store, input.id)] : (await store.query('campaigns', [], { limit: 100 })).filter(c => running(c, now));
  const outcomes = [], tell = [], out = [];
  for (const c of list) {
    const report = c.report ?? { ok: false, message: 'Chưa có số nào được đếm.' };
    const set = {};
    const total = registrations(report);
    if (total !== null && total > (c.leads ?? 0)) {
      outcomes.push({ id: 'lead', count: total - (c.leads ?? 0), ref: `utm:${c.key}:${localDay(now)}` });
      set.leads = total;
    }
    const used = input.tokens_used ?? c.tokens_used ?? 0;
    if (input.tokens_used !== undefined) set.tokens_used = used;
    const budget = c.token_budget ?? 0;
    // 80 % is said once; spending stays the founder's call, so nothing stops.
    if (budget > 0 && used >= 0.8 * budget && !c.budget_told) {
      set.budget_told = true;
      tell.push({ campaign: c.key, used, budget, pct: Math.round((used / budget) * 100), message: `Chiến dịch "${c.name}" đã dùng ${used.toLocaleString('vi-VN')} / ${budget.toLocaleString('vi-VN')} token (${Math.round((used / budget) * 100)}%). Soot không tự dừng; chi thêm hay dừng là bạn quyết.` });
    }
    if (Object.keys(set).length) await store.update('campaigns', [eq('key', c.key)], set);
    out.push({ id: c.key, ok: report.ok, ...(report.ok ? { registrations: total, clicks: report.numbers.reduce((s, x) => s + x.clicks, 0) } : { error: { code: 'not_counted', message: report.message } }), token_budget: budget, tokens_used: used });
  }
  // The Đầu mối wakes for outcomes to record, a budget note, or a budget to update.
  const tokens_due = input.tokens_used === undefined ? list.filter(c => (c.token_budget ?? 0) > 0).map(c => c.key) : [];
  const notify = outcomes.length > 0 || tell.length > 0 || tokens_due.length > 0;
  return { campaigns: out, outcomes, tell, tokens_due, notify, wake: notify };
}

/** The campaign a draft names, its channel checked and its link for that channel. */
export async function draftCampaign(store, id, chKey) {
  const c = await campaignRow(store, id);
  // A post on a TikTok account (tiktok-<handle>) carries the campaign's `tiktok` link.
  const own = !(c.channels ?? []).includes(chKey) && platform(chKey) === 'tiktok' && (c.channels ?? []).includes('tiktok') ? 'tiktok' : chKey;
  if (!(c.channels ?? []).includes(own)) fail('invalid_request', `Kênh ${chKey} không thuộc chiến dịch ${id} (${(c.channels ?? []).join(', ')}).`);
  const link = await store.one('links', [eq('campaign', id), eq('channel', own)]);
  return { campaign: c, link: link?.url ?? null };
}

/** The campaign running now (active, today between its first and last day) that has a `tiktok` link: `{campaign, link}` or null. The newest start wins. */
export async function runningTiktok(store, now) {
  const day = localDay(now);
  const rows = (await store.query('campaigns', [eq('state', 'active')], { limit: 50 }))
    .filter(c => (c.channels ?? []).includes('tiktok') && c.starts <= day && day <= c.ends)
    .sort((a, b) => String(b.starts).localeCompare(String(a.starts)));
  for (const c of rows) {
    const link = await store.one('links', [eq('campaign', c.key), eq('channel', 'tiktok')]);
    if (link?.url) return { campaign: c, link: link.url };
  }
  return null;
}

// ---------- Chiến dịch page model (read-only: a view's storage token cannot write) ----------

const CHANNEL_LABEL = { blog: 'Blog', x: 'X', facebook: 'Facebook', reddit: 'Reddit', tiktok: 'TikTok' };
const ORDER = ['blog', 'x', 'facebook', 'reddit', 'tiktok'];
const label = key => CHANNEL_LABEL[platform(key)] ?? key;
const byRank = (a, b) => (ORDER.indexOf(platform(a)) + 1 || 99) - (ORDER.indexOf(platform(b)) + 1 || 99);
const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);

/** Đang chạy / Sắp chạy / Đã xong / Đã dừng. */
export function phase(c, now) {
  if (c.state === 'stopped') return { phase: 'stopped', phase_label: 'Đã dừng' };
  if (now < Date.parse(c.starts)) return { phase: 'planned', phase_label: 'Sắp chạy' };
  if (now > Date.parse(c.ends)) return { phase: 'done', phase_label: 'Đã xong' };
  return { phase: 'running', phase_label: 'Đang chạy' };
}

/** Numbers of one campaign: the desk's own (published, reach) always; the counted ones (clicks, signups) only after a good read. */
function numbers(c, posts, metrics) {
  const mine = posts.filter(p => p.campaign === c.key && p.state === 'published');
  const since = localDay(Date.parse(c.starts));
  const reachOf = urls => sum(metrics.filter(m => urls.has(m.url) && !m.query && m.day >= since), m => (m.impressions ?? 0) + (m.views ?? 0));
  const r = c.report?.ok ? c.report : null;
  const rows = [...(c.channels ?? [])].sort(byRank).map(key => {
    const p = platform(key), ps = mine.filter(x => x.channel === key);
    const got = r ? r.numbers.filter(x => x.source === p) : null;
    return { channel: key, label: label(key), published: ps.length, reach: reachOf(new Set(ps.map(x => x.url).filter(Boolean))),
      clicks: got ? sum(got, x => x.clicks) : null,
      signups: got ? sum(got, x => x.signups) : null, first_topups: got ? sum(got, x => x.first_topups) : null };
  });
  const totals = { published: mine.length, reach: reachOf(new Set(mine.map(x => x.url).filter(Boolean))),
    clicks: r ? sum(r.numbers, x => x.clicks) : null, signups: r ? sum(r.numbers, x => x.signups) : null, first_topups: r ? sum(r.numbers, x => x.first_topups) : null };
  const goal = c.goal ?? { metric: 'signups', target: 0 };
  return { rows, totals, goal: { ...goal, value: totals[goal.metric] ?? null } };
}

const summary = (c, now) => ({ id: c.key, name: c.name, starts: c.starts, ends: c.ends, channels: [...(c.channels ?? [])].sort(byRank).map(label), ...phase(c, now) });

export async function campaignView(input, { store, now, soot }) {
  const settings = await getSettings(store), counter = await counterOf(store);
  const head = { page: 'campaigns', writer: settings.writer ?? null, editor: soot ?? null, counts: !!counter };
  const all = await store.query('campaigns', [], { order: 'starts', limit: 100 });
  const known = await store.query('channels', [], { limit: 50 });
  // A person may post by hand, so the platforms a hand can post on are always there to pick.
  const byHand = DRAFT_PLATFORMS.filter(p => !known.some(k => platform(k.key) === p));
  const choices = [...new Set(['blog', ...known.map(k => k.key), ...byHand])].sort(byRank)
    .map(key => ({ id: key, label: label(key), known: known.some(k => k.key === key) }));
  const ids = input.campaign ? [input.campaign] : all.map(c => c.key);
  const posts = ids.length ? await store.query('posts', [inList('campaign', ids), eq('state', 'published')], { limit: 500 }) : [];
  const urls = [...new Set(posts.map(p => p.url).filter(Boolean))];
  const metrics = urls.length ? await store.query('metrics', [inList('url', urls.slice(0, 200))], { order: 'day', limit: 500 }) : [];
  if (input.campaign) {
    const c = all.find(x => x.key === input.campaign);
    if (!c) fail('not_found', `Không có chiến dịch ${input.campaign}.`);
    const links = await linksOf(store, [c.key]);
    const n = numbers(c, posts, metrics);
    return {
      ...head, campaign: { ...summary(c, now), goal: n.goal, token_budget: c.token_budget ?? 0, tokens_used: c.tokens_used ?? 0, landing: c.landing,
        channel_ids: c.channels ?? [], state: c.state },
      totals: n.totals, rows: n.rows,
      read: counter && c.report ? { at: c.report.at, ok: c.report.ok, by: c.report.by ?? null, message: c.report.ok ? null : c.report.message ?? null } : null,
      links: links.sort((a, b) => byRank(a.channel, b.channel)).map(l => ({ channel: l.channel, label: label(l.channel), url: l.url })),
      choices,
    };
  }
  const rank = { running: 0, planned: 1, done: 2, stopped: 3 };
  const items = all.map(c => ({ ...summary(c, now), goal: numbers(c, posts, metrics).goal, published: posts.filter(p => p.campaign === c.key).length }))
    .sort((a, b) => rank[a.phase] - rank[b.phase] || Date.parse(b.starts) - Date.parse(a.starts));
  return { ...head, items, choices, empty: !items.length };
}
