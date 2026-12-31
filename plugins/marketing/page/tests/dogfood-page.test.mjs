// Dogfood fixes (2026-12): what a busy founder reads on the desk. Titles without
// markdown, a tile line that says whose link was clicked, a status line that
// does not repeat the first row under it, no KPI row on an empty desk, and a
// stale TikTok hand-off that says how long it has waited and points to its list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import * as M from '../src/model.js';
import * as T from '../src/text.js';
import { mount, text } from './fake-dom.mjs';
import { world, T0, DAY } from '../../tests/desk-world.mjs';

const script = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const ctx = { now: T0 };

test('titles lose inline markdown, and keep a snake_case word', () => {
  assert.equal(T.plainTitle('What `2srv plan` cannot prove before deployment'), 'What 2srv plan cannot prove before deployment');
  assert.equal(T.plainTitle('**Mới:** đọc [truyện hay](https://x.example) ![ảnh](a.png) _nhanh_ hơn'), 'Mới: đọc truyện hay nhanh hơn');
  assert.equal(T.plainTitle('## Bật SOOT_AUTO_UPDATE và *chỉ* thế'), 'Bật SOOT_AUTO_UPDATE và chỉ thế');
  assert.equal(T.plainTitle(null), '');
  const late = M.blockerText({ kind: 'approval_late', title_code: 'approve', title_args: { title: 'What `2srv plan` cannot prove' }, meta_code: 'waiting', meta_args: { hours: 30 } }, ctx);
  assert.equal(late.title, 'Duyệt gấp: What 2srv plan cannot prove');
});

test('the clicks tile says the clicks came through the links Marketing tagged, not "của đội"', () => {
  const sub = M.tileText({ id: 'reads', value: 12, sub_code: 'link_clicks', sub_args: {} }, ctx).sub;
  assert.doesNotMatch(sub, /của đội/);
  assert.match(sub, /link Marketing gắn mã/);
  assert.doesNotMatch(M.topLine({ basis: 'utm', clicks: 3 }), /của đội/);
});

test('a channel nobody connected is named, and a poster that stopped asking is not green', () => {
  assert.equal(M.tileText({ id: 'channels', value: 0, sub_code: 'not_connected', sub_args: { channels: ['x', 'facebook'] }, tone: 'wait' }, ctx).sub, 'Chưa nối X, Facebook');
  const ago = ms => new Date(new Date(ctx.now) - ms).toISOString();
  const line = seen_at => M.posterLine({ seen_at, paused: false }, ctx);
  assert.equal(line(ago(20 * 60e3)).tone, 'ok');
  assert.equal(line(ago(18 * DAY)).tone, 'wait');
  assert.match(line(ago(18 * DAY)).text, /^Không hỏi bài từ /);
  assert.equal(line(null).tone, 'wait');
});

test('a hand-off says how long its oldest has waited; an item tag too, and a week-old one is a wait', () => {
  const at = new Date(T0 - 22 * DAY).toISOString();
  const b = { kind: 'handoff', count: 22, title_code: 'handoff', title_args: { n: 22 }, meta_code: 'oldest', meta_args: { at, title: 'Tập `1`' } };
  assert.match(M.blockerText(b, ctx).meta, /^Video cũ nhất đã chờ 22 ngày, từ \d\d:\d\d \d\d\/\d\d: Tập 1$/);
  assert.deepEqual(T.staleHandoff(b, T0), { days: 22, n: 22 });
  assert.equal(T.staleHandoff({ ...b, meta_args: { at: new Date(T0 - 3 * DAY).toISOString() } }, T0), null, 'three days is not stale');
  assert.equal(T.staleHandoff({ ...b, kind: 'approval' }, T0), null, 'only hand-offs');
  const st = M.itemState({ state: 'handoff', format: 'video', waiting_since: at }, T0);
  assert.deepEqual([st.tag, st.tone], ['Bạn đăng tay · chờ 22 ngày', 'wait']);
  assert.deepEqual([M.itemState({ state: 'handoff', format: 'video', waiting_since: new Date(T0 - 3600e3).toISOString() }, T0).tag], ['Bạn đăng tay']);
});

test('the status line is said once: a sign-out is the first row of Hôm nay, a pause is the notice under the tabs', () => {
  assert.deepEqual(['today', 'content', 'library'].map(t => T.statusShown('signed_out', t)), [false, true, true]);
  assert.deepEqual(['today', 'content', 'library'].map(t => T.statusShown('x_returns', t)), [false, true, true]);
  assert.deepEqual(['today', 'numbers', 'library'].map(t => T.statusShown('paused', t)), [false, false, true]);
  assert.equal(T.statusShown('approvals', 'today'), true);
});

test('the KPI row waits for something to count', () => {
  const blind = (id) => ({ id, value: null, why: 'no_posts_yet' });
  assert.equal(T.showTiles({ status: { code: 'setup' }, tiles: ['published', 'approval'].map(blind) }), false);
  assert.equal(T.showTiles({ status: { code: 'empty' }, tiles: [{ id: 'approval', value: 0 }] }), false);
  assert.equal(T.showTiles({ status: { code: 'waits' }, tiles: ['published', 'reads'].map(blind) }), false);
  assert.equal(T.showTiles({ status: { code: 'healthy' }, tiles: [blind('published'), { id: 'approval', value: 0 }] }), true);
  assert.equal(T.showTiles({ status: { code: 'hub_down' }, tiles: [{ id: 'published', value: null, why: 'hub' }] }), true, 'a tile that cannot read says why');
});

// ---------- drawn ----------

const SIGNED_OUT = { tone: 'err', code: 'signed_out', args: { account: '@acme', channel: 'tiktok' } };
const BLOCKER = { id: 'signed_out:acme:tiktok', kind: 'signed_out', tone: 'err', channel: 'tiktok', count: 0, title_code: 'signed_out', title_args: { account: '@acme', channel: 'tiktok' }, meta_code: 'signed_out_since', meta_args: {}, do: { label_code: 'fix_channel', sheet: { kind: 'channel', key: 'tiktok' } } };
/** A desk over a desk world; `patch` edits each view answer (real shape, one field changed). */
async function desk(w, patch = (x) => x) {
  const d = mount(script, async ({ mode, input }) => {
    if (mode === 'view' && input === 'approvals') return { approvals: [], total: 0 };
    if (mode === 'view') return patch(await w.view(input));
    if (mode === 'action') return { output: await w.call('page_action', input) };
    if (mode === 'ask') return { text: 'ok' };
    throw new Error(mode);
  });
  await d.flush();
  return d;
}
const press = async (d, el) => { assert.ok(el, 'element to press'); el.click(); await d.flush(); };
const statusLine = (d) => d.find('.mk-status');

test('drawn: a signed-out channel is said in Vì sao bài chưa lên on Hôm nay, and in the header on other tabs', async () => {
  const w = await world({ hub: false });
  const d = await desk(w, (out) => {
    if (out.summary) out.summary.status = SIGNED_OUT;
    if (out.view === 'today') out.blockers = [BLOCKER];
    return out;
  });
  assert.equal(statusLine(d), null, 'no status line above the list that says it');
  assert.match(text(d.app), /@acme trên TikTok đã đăng xuất/);
  await press(d, d.find('[data-k="tab:content"]'));
  assert.match(text(statusLine(d)), /@acme đã đăng xuất\. Bài lên kênh này đang đứng\./);
});

test('drawn: 22-day-old TikTok hand-offs say their age and offer the list, which opens Sắp lên', async () => {
  const w = await world({ hub: false });
  // The page reads its own clock (Date.now()); the delivery folder's age is the wait.
  const old = new Date(Date.now() - 22 * DAY - 3600e3);
  for (const slug of ['ep-1', 'ep-2']) {
    const camp = join(w.root, 'channels/acme-video/campaigns', slug);
    await mkdir(join(camp, '08-delivery'), { recursive: true });
    await writeFile(join(camp, 'campaign.json'), JSON.stringify({ slug, platforms: ['tiktok'] }));
    await writeFile(join(camp, `08-delivery/${slug}.mp4`), '');
    await utimes(join(camp, '08-delivery'), old, old);
  }
  await w.call('library_scan', { hub: false });
  const d = await desk(w);
  const row = d.all('.mk-row.act').find(r => /video chờ bạn đăng TikTok/.test(text(r)));
  assert.ok(row, 'the hand-off line');
  assert.match(text(row), /Video cũ nhất đã chờ 22 ngày/);
  const list = d.find('[data-k="list:handoff"]');
  assert.match(text(list), /^Xem cả 2 video$/);
  await press(d, list);
  assert.equal(d.find('[role="tab"][aria-selected="true"]')?.getAttribute('data-k'), 'tab:content');
  assert.equal(d.find('[data-k="stage:scheduled"]')?.getAttribute('aria-pressed'), 'true');
  assert.ok(d.all('.mk-tag').some(t => /^Bạn đăng tay · chờ 22 ngày$/.test(text(t))), 'each video in the list says its age');
});
