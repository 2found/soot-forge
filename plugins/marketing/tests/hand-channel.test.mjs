// A Facebook or X account named at setup and connected nowhere: the founder posts there, so its drafts reach them at once
// as hand-offs (copy, post, paste the link) instead of ending as files with no channel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './desk-world.mjs';

const URL = 'https://www.facebook.com/tiembanhan/posts/pfbid02abc';
const POST = { channel: 'facebook', lang: 'vi', text: 'Sáng nay lò mở lúc sáu giờ, bánh mì nóng còn đến chín giờ.' };
const eq = (column, value) => ({ column, op: 'eq', value });
async function shop(setup = {}) {
  const w = await world({ hub: false });
  const s = await w.act({ op: 'setup', setup: { name: 'Tiệm bánh An', about: 'Tiệm bánh nhà làm.', channels: { facebook: 'Tiệm bánh An' }, blog: 'none', ...setup } });
  assert.equal(s.ok, true, JSON.stringify(s));
  return w;
}
const ask = async (w) => { const a = await w.act({ op: 'create', format: 'social', topic: 'Mẻ bánh sáng', channels: ['facebook'] }); assert.ok(a.ref, JSON.stringify(a)); return a; };
const save = (w, ref, text = POST.text) => w.call('item_save', { ref, slug: 'me-banh-sang', title: 'Mẻ bánh sáng', posts: [{ ...POST, text }] });

test('the first Facebook post of a new team waits for the founder, and its link closes it', async () => {
  const w = await shop();
  const a = await ask(w);
  assert.doesNotMatch(a.ask_text, /publish_bundle/, 'a social ask never names the tool that refuses it');
  const s = await save(w, a.ref);
  assert.match(s.social[0].id, /^P-/, JSON.stringify(s));
  const it = await w.view({ view: 'item', ref: a.ref });
  assert.equal(it.state, 'handoff');
  assert.deepEqual(it.plan.map(p => [p.channel, p.state, p.account]), [['facebook', 'handoff', 'Tiệm bánh An']]);
  assert.ok((await w.view({ view: 'today' })).blockers.some(b => b.kind === 'handoff_social' && b.ref === a.ref));
  assert.equal((await w.act({ op: 'confirm', ref: a.ref, outcome: 'posted', channel: 'facebook', lang: 'vi', url: 'https://example.com/x' })).error.code, 'bad_url');
  const done = await w.act({ op: 'confirm', ref: a.ref, outcome: 'posted', channel: 'facebook', lang: 'vi', url: URL });
  assert.deepEqual([done.state, done.url], ['posted', URL], JSON.stringify(done));
  assert.equal((await w.act({ op: 'confirm', ref: a.ref, outcome: 'posted', channel: 'facebook', lang: 'vi', url: URL })).already, true);
  // The numbers agree with the header: one post went out, on the one channel the team uses (it has no blog).
  const n = await w.view({ view: 'numbers' });
  assert.deepEqual(n.rows.filter(r => r.channel !== 'tiktok').map(r => [r.channel, r.published, r.why]), [['facebook', 1, 'by_hand']], JSON.stringify(n));
  assert.equal(w.store.data.publish_log.length, 1, 'one log row, so it counts once');
  assert.equal((await w.view({ view: 'item', ref: a.ref })).state, 'posted');
});

test('non-happy: a platform nobody named stays a file, and a stopped post leaves the to-do list', async () => {
  const w = await shop();
  const x = await w.call('item_save', { slug: 'x-only', format: 'social', title: 'Chỉ X', posts: [{ channel: 'x', lang: 'vi', text: 'Xin chào' }] });
  assert.equal(x.social[0].local, true);
  assert.equal(w.store.data.channels.length, 0);
  const a = await ask(w);
  await save(w, a.ref);
  assert.equal((await w.act({ op: 'stop', ref: a.ref })).ok, true);
  assert.equal((await w.view({ view: 'today' })).blockers.some(b => b.kind === 'handoff_social'), false);
});

test('a browser profile given later takes the channel over, waiting for its sign-in; one a person set to hand is kept', async () => {
  const w = await shop();
  await save(w, (await ask(w)).ref);
  await w.call('channels_setup', { channels: [{ id: 'facebook', profile: 'fb-an' }] });
  const row = w.store.data.channels.find(c => c.key === 'facebook');
  assert.deepEqual([row.publisher, row.paused, row.paused_reason, row.rules.profile, row.rules.publisher_by], ['browser', true, 'signed_out', 'fb-an', undefined]);
  await w.store.update('channels', [eq('key', 'facebook')], { publisher: 'hand', paused: false, rules: { publisher_by: 'person' } });
  await w.call('channels_setup', { channels: [{ id: 'facebook', profile: 'fb-hai' }] });
  assert.equal(w.store.data.channels.find(c => c.key === 'facebook').publisher, 'hand');
});

test('a post that went out counts without its link, and the link can still join it', async () => {
  const w = await shop(), a = await ask(w), at = { op: 'confirm', ref: a.ref, outcome: 'posted', channel: 'facebook', lang: 'vi' };
  await save(w, a.ref);
  assert.equal((await w.act(at)).error.code, 'bad_url', 'a link left out by mistake is still asked for');
  const done = await w.act({ ...at, no_link: true });
  assert.deepEqual([done.state, done.url ?? null], ['posted', null], JSON.stringify(done));
  assert.equal((await w.view({ view: 'item', ref: a.ref })).state, 'posted');
  assert.equal((await w.view({ view: 'today' })).blockers.some(b => b.kind === 'handoff_social'), false);
  assert.equal((await w.act({ ...at, url: URL })).url, URL);
  assert.equal((await w.act({ ...at, no_link: true })).url, URL, 'said again, the link stays');
  assert.equal(w.store.data.publish_log.length, 1);
});
