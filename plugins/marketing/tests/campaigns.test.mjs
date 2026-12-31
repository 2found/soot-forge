// Campaigns (MK4 lead): campaign_save makes one tagged link per channel; another plugin of the team counts and adds rows to
// `campaign_counts`; campaign_report takes them in, returns new signups once as `lead` outcomes and says 80 % of the token
// budget once; the Chiến dịch page model keeps the desk's own numbers when a read failed or nobody counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';
import { slugOf, targetOf } from '../tools/lib/campaign.mjs';

const T0 = Date.parse('2026-12-05T03:00:00Z'); // 10:00 on 5/12 in Asia/Ho_Chi_Minh
const DAY = 86_400_000;
const BY = 'api.acme.vn';

/** A team; with `counted` (the default) a plugin has said that it counts. */
async function world({ counted = true } = {}) {
  const w = { now: T0 };
  w.store = fakeStore({ clock: () => w.now });
  w.call = (name, input, extra = {}) => run(name, { input, ...extra }, { store: w.store, now: w.now, env: { SOOT_TEAM: 'acme' }, fetchImpl: async () => { throw new Error('no call to anywhere'); } });
  w.count = (row) => w.store.insert('campaign_counts', { by: BY, ok: true, ...row });
  if (counted) { await w.count({}); await w.call('campaign_report', {}); }
  return w;
}
const CAMPAIGN = { name: 'Acme tháng 12: hàng mới', goal: { metric: 'signups', target: 300 }, channels: ['blog', 'x-acme', 'facebook-acme', 'reddit-acme'], starts: '2026-12-01', ends: '2026-12-31', token_budget: 2_000_000, landing: 'https://acme.vn/' };
const ID = 'acme-thang-12-hang-moi';
const view = (w, input = {}) => w.call('page_view', { ...input }, { page: { page: 'campaigns' } });
const rows = async (w, table) => (await w.store.call(table, 'query', {})).rows;

test('campaign_save: slug code, one tagged link per channel, saved again without new links', async () => {
  const w = await world();
  const out = await w.call('campaign_save', CAMPAIGN);
  assert.equal(out.id, ID);
  assert.equal(slugOf('Đà Lạt — mùa đông!'), 'da-lat-mua-dong');
  assert.deepEqual(out.links.map(l => l.channel), CAMPAIGN.channels);
  assert.equal(out.links[1].url, `https://acme.vn/?utm_source=x&utm_medium=social&utm_campaign=${ID}`);
  assert.match(targetOf('https://acme.vn/', ID, 'blog'), /utm_source=blog&utm_medium=blog/);
  const again = await w.call('campaign_save', { ...CAMPAIGN, id: out.id, token_budget: 3_000_000 });
  assert.deepEqual([again.created, (await rows(w, 'links')).length, (await rows(w, 'campaigns'))[0].token_budget], [false, 4, 3_000_000]);
  // Another name that folds to the same code does not overwrite it.
  await assert.rejects(w.call('campaign_save', { ...CAMPAIGN, name: 'Acme tháng 12 — hàng mới' }), /Đã có chiến dịch mã/);
  for (const bad of [{ goal: { metric: 'likes', target: 1 } }, { ends: '2026-11-01' }, { channels: [] }, { channels: ['myspace'] }, { name: '!!' }, { token_budget: -1 }, { landing: 'http://acme.vn' },
    { starts: '2026-10-01' }, { channels: ['x-acme', 'x-acme2'] }])
    await assert.rejects(w.call('campaign_save', { ...CAMPAIGN, ...bad, ...(bad.name ? {} : { id: 'c-bad' }) }), JSON.stringify(bad));
});

test('posts in a campaign carry it and go out with its channel link; another channel is refused', async () => {
  const w = await world();
  const c = await w.call('campaign_save', { ...CAMPAIGN, channels: ['x-acme'] });
  const link = c.links[0].url;
  const d = await w.call('draft_save', { request_id: 'r1', kind: 'social', channel: 'x-acme', campaign: c.id, body: 'Truyện mới tháng 12 trên Acme: nghe thử chương đầu miễn phí.' });
  assert.equal(d.campaign_link, link);
  const p = (await w.call('items', { campaign: c.id })).items[0];
  assert.equal(p.campaign, c.id);
  assert.equal((await w.store.call('posts', 'query', {})).rows[0].link, link);
  // An edit without `campaign` keeps it.
  const e = await w.call('draft_save', { id: d.id, expected_revision: 1, kind: 'social', channel: 'x-acme', body: 'Truyện mới tháng 12 trên Acme: nghe chương đầu miễn phí.' });
  assert.equal(e.campaign_link, link);
  assert.equal((await w.store.call('posts', 'query', {})).rows[0].campaign, c.id);
  await assert.rejects(w.call('draft_save', { request_id: 'r2', kind: 'social', channel: 'facebook-acme', campaign: c.id, body: 'x' }), /không thuộc chiến dịch/);
  await assert.rejects(w.call('draft_save', { request_id: 'r3', kind: 'social', channel: 'x-acme', campaign: 'khong-co', body: 'x' }), /Không có chiến dịch/);
});

test('campaign_report: the newest counted row is the report; new signups are lead outcomes once; the rows are taken', async () => {
  const w = await world();
  const c = await w.call('campaign_save', CAMPAIGN);
  await w.count({ campaign: c.id, numbers: [{ source: 'blog', clicks: 1, signups: 1, first_topups: 0 }] });
  await w.count({ campaign: c.id, numbers: [{ source: 'blog', clicks: 312, signups: 54, first_topups: 4 }, { source: 'x', clicks: 410, signups: 38, first_topups: 2 }] });
  await w.count({ campaign: 'khong-co', numbers: [{ source: 'x', signups: 9 }] });
  const r1 = await w.call('campaign_report', {});
  assert.deepEqual([r1.outcomes, r1.notify, r1.campaigns[0].clicks], [[{ id: 'lead', count: 92, ref: `utm:${ID}:2026-12-05` }], true, 722]);
  assert.equal((await rows(w, 'campaign_counts')).length, 0);
  // Nothing new counted: nothing new to record.
  const r2 = await w.call('campaign_report', { id: c.id, tokens_used: 820_000 });
  assert.deepEqual([r2.outcomes, r2.tell], [[], []]);
  w.now += DAY;
  await w.count({ campaign: c.id, numbers: [{ source: 'blog', signups: 54 }, { source: 'x', signups: 41 }] });
  const r3 = await w.call('campaign_report', {});
  assert.deepEqual(r3.outcomes, [{ id: 'lead', count: 3, ref: `utm:${ID}:2026-12-06` }]);
  assert.deepEqual(r3.tokens_due, [c.id], 'the Đầu mối is woken to update the token count');
  // A finished campaign is read for 30 more days, then no longer.
  w.now = Date.parse('2027-02-15T03:00:00Z');
  assert.deepEqual((await w.call('campaign_report', {})).campaigns, []);
});

test('a short link takes the place of the tagged one, on the campaign\'s own channel and over https only', async () => {
  const w = await world();
  const c = await w.call('campaign_save', CAMPAIGN);
  await w.count({ campaign: c.id, numbers: [], links: [{ channel: 'x-acme', url: 'https://acme.vn/r/abc' }, { channel: 'blog', url: 'http://acme.vn/r/no' }, { channel: 'tiktok', url: 'https://acme.vn/r/other' }, null] });
  await w.call('campaign_report', {});
  const url = Object.fromEntries((await rows(w, 'links')).map(l => [l.channel, l.url]));
  assert.equal(url['x-acme'], 'https://acme.vn/r/abc');
  assert.equal(url.blog, targetOf(CAMPAIGN.landing, c.id, 'blog'));
  assert.equal(Object.keys(url).length, 4);
  assert.equal((await w.call('campaign_save', { ...CAMPAIGN, id: c.id })).links.find(l => l.channel === 'x-acme').url, 'https://acme.vn/r/abc', 'saving again keeps it');
});

test('the token budget: told once at 80 %, never stopped; a new budget gets its own note', async () => {
  const w = await world();
  const c = await w.call('campaign_save', CAMPAIGN);
  const tell = async (tokens_used) => (await w.call('campaign_report', { id: c.id, tokens_used })).tell;
  assert.deepEqual(await tell(1_500_000), []);
  const t = await tell(1_600_000);
  assert.equal(t.length, 1);
  assert.match(t[0].message, /1\.600\.000 \/ 2\.000\.000 token \(80%\)/);
  assert.deepEqual(await tell(2_400_000), [], 'said once');
  assert.equal((await rows(w, 'campaigns'))[0].state, 'active');
  await w.call('campaign_save', { ...CAMPAIGN, id: c.id, token_budget: 4_000_000 });
  assert.deepEqual([(await tell(2_500_000)).length, (await tell(3_300_000)).length], [0, 1]);
  await assert.rejects(w.call('campaign_report', { tokens_used: 5 }), /needs id/);
});

test('Chiến dịch page: list with goal progress, detail per channel against the goal, links and tokens', async () => {
  const w = await world();
  const c = await w.call('page_action', { op: 'campaign_save', request_id: 'rq-new', campaign: CAMPAIGN }, { page: { page: 'campaigns' } });
  await w.store.insert('posts', { ref: 'P-0000000001', kind: 'social', channel: 'x-acme', campaign: c.id, body: 'b', state: 'published', url: 'https://x.com/acme/status/1', revision: 1 });
  await w.store.insert('metrics', { url: 'https://x.com/acme/status/1', source: 'x', day: '2026-12-03', query: '', impressions: 0, clicks: 0, views: 8900 });
  await w.store.insert('metrics', { url: 'https://x.com/acme/status/1', source: 'x', day: '2026-11-20', query: '', impressions: 0, clicks: 0, views: 5 });
  await w.count({ campaign: c.id, numbers: [{ source: 'x', clicks: 410, signups: 38, first_topups: 2 }, { source: 'blog', clicks: 0, signups: 88, first_topups: 7 }] });
  await w.call('campaign_report', { id: c.id, tokens_used: 820_000 });
  await w.call('campaign_save', { name: 'Cho người lái xe', goal: { metric: 'clicks', target: 500 }, channels: ['x-acme', 'facebook-acme'], starts: '2026-11-15', ends: '2026-11-30' });
  const list = await view(w);
  assert.equal(list.counts, true);
  assert.deepEqual(list.items.map(i => [i.name, i.phase_label]), [[CAMPAIGN.name, 'Đang chạy'], ['Cho người lái xe', 'Đã xong']]);
  assert.deepEqual(list.items[0].goal, { metric: 'signups', target: 300, value: 126 });
  assert.deepEqual(list.items[0].channels, ['Blog', 'X', 'Facebook', 'Reddit']);
  assert.equal(list.items[1].goal.value, null, 'never read: no number, never 0');
  const before = JSON.stringify(w.store.data);
  const d = await view(w, { campaign: c.id });
  assert.equal(JSON.stringify(w.store.data), before, 'the view never writes (its storage token is read-only)');
  assert.deepEqual(d.totals, { published: 1, reach: 8900, clicks: 410, signups: 126, first_topups: 9 });
  assert.deepEqual(d.rows.find(r => r.label === 'X'), { channel: 'x-acme', label: 'X', published: 1, reach: 8900, clicks: 410, signups: 38, first_topups: 2 });
  assert.deepEqual([d.read.ok, d.read.by, d.links.length], [true, BY, 4]);
  assert.deepEqual([d.campaign.tokens_used, d.campaign.token_budget], [820_000, 2_000_000]);
  await assert.rejects(view(w, { campaign: 'khong-co' }), /Không có chiến dịch/);
});

test('a read that failed: the page keeps the desk\'s own numbers and says why; no lead is made; the next good one clears it', async () => {
  const w = await world();
  const c = await w.call('campaign_save', CAMPAIGN);
  await w.store.insert('posts', { ref: 'P-0000000002', kind: 'article', channel: 'blog', campaign: c.id, body: 'b', state: 'published', url: 'https://blog.acme.vn/a/', revision: 1 });
  await w.count({ campaign: c.id, ok: false, message: `${BY} không trả lời.` });
  const r = await w.call('campaign_report', {});
  assert.deepEqual([r.outcomes, r.campaigns[0].ok, r.campaigns[0].error.message], [[], false, `${BY} không trả lời.`]);
  const d = await view(w, { campaign: c.id });
  assert.deepEqual([d.read.ok, d.read.message, d.totals.published, d.totals.clicks, d.totals.signups], [false, `${BY} không trả lời.`, 1, null, null]);
  await w.count({ campaign: c.id, numbers: [] });
  await w.call('campaign_report', {});
  assert.equal((await view(w, { campaign: c.id })).read.ok, true);
});

test('nobody counts: tagged links to the team\'s own page, a hand channel, only published posts as the goal, a quiet schedule', async () => {
  const w = await world({ counted: false });
  const TET = { name: 'Bánh Tết', goal: { metric: 'published', target: 12 }, channels: ['facebook'], starts: '2026-12-01', ends: '2026-12-31', landing: 'https://tiembanhan.vn/' };
  const out = await w.call('page_action', { op: 'campaign_save', request_id: 'rq', campaign: TET }, { page: { page: 'campaigns' } });
  assert.deepEqual(out.links.map(l => l.url), ['https://tiembanhan.vn/?utm_source=facebook&utm_medium=social&utm_campaign=banh-tet']);
  assert.equal(w.store.data.channels.find(c => c.key === 'facebook').publisher, 'hand', 'no sign-in is asked for');
  const d = await view(w, { campaign: out.id });
  assert.deepEqual([d.counts, d.read], [false, null]);
  // No website: a campaign without links. A goal nobody can count is refused.
  assert.deepEqual((await w.call('campaign_save', { ...TET, name: 'Không trang', landing: undefined })).links, []);
  await assert.rejects(w.call('campaign_save', { ...TET, name: 'Đăng ký', goal: { metric: 'signups', target: 3 } }), /số bài đã đăng/);
  const r = await w.call('campaign_report', {});
  assert.deepEqual([r.skipped, r.reason_code, r.notify, r.wake], [true, 'nobody_counts', false, false]);
});

test('Marketing holds no product\'s key or address, and opens to the team\'s plugins only what a counter needs', () => {
  const raw = readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'), plugin = JSON.parse(raw);
  assert.doesNotMatch(raw, /PRODUCT_[A-Z]+_KEY|PRODUCT_API|lohi/);
  const open = Object.fromEntries(plugin.storage.tables.filter(t => t.in_team).map(t => [t.name, t.in_team]));
  assert.deepEqual(Object.keys(open), ['campaigns', 'campaign_counts', 'links']);
  assert.deepEqual([open.campaigns.insert, open.links.insert, open.campaign_counts.read], [undefined, undefined, undefined]);
  assert.deepEqual(plugin.interface.miniapps.map(p => [p.id, p.slot, p.label.vi]), [['desk', 'team.tab', 'Marketing']], 'Chiến dịch is a tab of the desk, not a mini app of its own');
});

test('a draft tagged before campaigns existed is still editable and keeps its tag', async () => {
  const w = await world();
  await w.store.insert('posts', { ref: 'P-0000000009', kind: 'social', channel: 'x-acme', campaign: 'Acme Dec', body: 'cũ', state: 'draft', revision: 1, content_hash: 'h' });
  const d = await w.call('draft_save', { id: 'P-0000000009', expected_revision: 1, kind: 'social', channel: 'x-acme', body: 'Hàng mới tháng 12.' });
  assert.equal(d.revision, 2);
  assert.equal((await rows(w, 'posts')).find(x => x.ref === 'P-0000000009').campaign, 'Acme Dec');
});

test('a campaign may name the tiktok link: it makes no channel row, and a TikTok account carries that link', async () => {
  const w = await world();
  const out = await w.call('campaign_save', { ...CAMPAIGN, name: 'Acme: nghe truyện audio', channels: ['blog', 'tiktok'] });
  assert.deepEqual(out.links.map(l => l.channel), ['blog', 'tiktok']);
  // The bare `tiktok` is a link name only: no channel row, so no sign-in is asked for an account nobody named.
  assert.equal(await w.store.one('channels', [{ column: 'key', op: 'eq', value: 'tiktok' }]), null);
  // A video on a TikTok account of the campaign carries the `tiktok` link.
  const d = await w.call('draft_save', { request_id: 'tt-1', kind: 'video', channel: 'tiktok-acme', campaign: out.id, body: 'Nghe thử một cảnh truyện' });
  assert.equal(d.campaign_link, out.links.find(l => l.channel === 'tiktok').url);
  const row = await w.store.one('posts', [{ column: 'ref', op: 'eq', value: d.id }]);
  assert.equal(row.link, d.campaign_link);
});
