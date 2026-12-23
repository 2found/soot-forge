// The hub social queue is retired: social_queue refuses, social parts are P- drafts of the posts chain, a bundle takes none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, XPOST, BLOG } from './desk-world.mjs';

const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
const NEW_X = { request_id: '7d0c7d55-1f7a-4d36-a2c2-6f0cba5ad2a1', channel: 'x', language: 'vi', text: 'Xin chào' };

test('social_queue answers retired with the next steps, queues nothing at the hub and adds no SP- or P- row', async () => {
  const w = await world();
  const out = await w.call('social_queue', NEW_X);
  assert.equal(out.error.code, 'retired');
  assert.match(out.error.message, /draft_save.*check.*schedule/s);
  assert.equal(w.hub.social.size, 0);
  assert.equal(w.store.data.posts.length, 0);
  const t = plugin.tools.find(x => x.name === 'social_queue');
  assert.deepEqual([t.run.program, t.run.args], ['node', ['tools/marketing.mjs', 'social_queue']], 'the tool no longer forwards to the hub');
  assert.ok(t.parameters.properties.channel, 'its schema stays so a narrowed grant still loads');
});

test('a bundle with a social part is refused in every channel, executed or previewed; community and newsletter parts are not social', async () => {
  const w = await world();
  const s = await w.call('item_save', { product: 'acme', slug: 'tien-hiep', langs: [BLOG], posts: [XPOST] });
  for (const channel of ['x', 'facebook', 'tiktok']) {
    const part = { channel, lang: 'vi', revision: s.revision, text: XPOST.text };
    assert.equal((await w.call('publish_bundle', { ref: s.ref, product: 'acme', posts: [part] })).error.code, 'retired', channel);
    assert.equal((await w.call('publish_bundle', { ref: s.ref, product: 'acme', posts: [part] }, { hook: 'tool.preflight' })).error.code, 'retired', channel);
  }
  assert.equal(w.store.data.bundles.length + w.store.data.releases.length, 0, 'a refused bundle writes nothing');
});

test('release_due still drains a row the hub era left: its data is kept and it is posted as before', async () => {
  const { approve, saved, bundleOf, MIN } = await import('./desk-world.mjs');
  const w = await world();
  const s = await saved(w);
  await approve(w, await bundleOf(w, s.ref));
  const [blog, x] = w.store.data.releases;
  w.now = Date.parse(x.slot_at) + MIN;
  await w.call('release_due', {});
  assert.equal(w.store.data.releases.find(r => r.key === blog.key).state, 'posted');
  assert.equal(w.store.data.releases.find(r => r.key === x.key).state, 'approved', 'handed to the Poster at the hub as before');
});

test('a video ask goes to the Producer, not the Builder', async () => {
  const w = await world();
  const r = await w.act({ op: 'create', product: 'acme', format: 'video', topic: 'Một phút về Acme' });
  assert.equal(r.to, 'producer');
  assert.match(r.ask_text, /Producer/);
  assert.doesNotMatch(r.ask_text, /Builder/);
});

test('a channel the founder posts by hand still gets the part as a P- draft, shown as a hand-off', async () => {
  const w = await world();
  await w.call('channels_setup', { channels: [{ id: 'x-acme', account: '@acme', rules: { product: 'acme' } }] });
  await w.store.update('channels', [{ column: 'key', op: 'eq', value: 'x-acme' }], { publisher: 'hand' });
  const s = await w.call('item_save', { product: 'acme', slug: 'tien-hiep', langs: [BLOG], posts: [XPOST] });
  assert.match(s.social[0].id, /^P-/, JSON.stringify(s));
  const it = await w.view({ view: 'item', ref: s.ref });
  assert.deepEqual(it.plan.filter(p => p.channel === 'x').map(p => p.state), ['handoff']);
});

test('non-happy: saving an item whose part is a hub-era SP- draft keeps that draft and adds no P- post', async () => {
  const w = await world();
  await w.call('channels_setup', { channels: [{ id: 'x-acme', account: '@acme', rules: { product: 'acme' } }] });
  const s = await w.call('item_save', { product: 'acme', slug: 'tien-hiep', langs: [BLOG], posts: [XPOST] });
  const row = w.store.data.library.find(r => r.kind === 'item' && r.meta?.ref === s.ref);
  row.meta.posts = row.meta.posts.map(p => p.channel === 'x' ? { ...p, id: 'SP-00000000A1' } : p);
  w.store.data.posts = w.store.data.posts.filter(p => p.kind !== 'social');
  const again = await w.call('item_save', { product: 'acme', slug: 'tien-hiep', langs: [BLOG], posts: [{ ...XPOST, text: XPOST.text + ' Mới.' }] });
  assert.equal(again.social.find(p => p.channel === 'x').id, 'SP-00000000A1');
  assert.equal(w.store.data.posts.filter(p => p.kind === 'social').length, 0, 'no second post beside the hub row');
  assert.ok((again.notes ?? again.hub_notes ?? []).some(n => /SP-00000000A1/.test(n)), JSON.stringify(again));
});
