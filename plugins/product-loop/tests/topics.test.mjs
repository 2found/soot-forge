// The topic queue across two runtimes: Marketing's machine pulls the business team's `topics` and reports on `topic_events`;
// the business team's machine folds the reports (inside handoff_events_apply). The `soot` CLI is a stub wired to both worlds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stubSoot, TOKEN, RUNTIME } from './stub-soot.mjs';
import { machine, world, ITEM, DAY, PAGE } from './world.mjs';

const HOUR = DAY / 24;
const SECOND = { ...ITEM.content, title: 'Giày ngôn tình hay', query: 'giày ngôn tình hay' };
const OTHER = { ...ITEM.content, title: 'Khoá học tiếng Anh', query: 'cách học tiếng anh', product: 'studio' };

async function pair({ items = [ITEM.content, SECOND], env = {} } = {}) {
  const s = world(), cli = stubSoot();
  await s.call('digest_save', { opportunities: items });
  for (const t of s.rows('topics')) s.now += 1000, t.created_at = new Date(s.now).toISOString();
  const m = machine({ env: { LOOP_SOOT_BIN: cli.bin, SOOT_RUNTIME_URL: RUNTIME, SOOT_RUNTIME_TOKEN: TOKEN, ...env } });
  cli.flag('filter', true);
  let told = 0;
  const tick = async (tool, input) => {
    cli.rows(s.rows('topics')); m.now = s.now;
    try { return await m.call(tool, input); } finally {
      const sent = cli.inserts();
      for (const r of sent.slice(told)) await s.store.insert('topic_events', r);
      told = sent.length;
    }
  };
  return { s, m, cli, pull: (i = {}) => tick('topics_pull', i), report: i => tick('topic_report', i), fold: () => s.call('handoff_events_apply'), topic: q => s.rows('topics').find(t => t.query === q) };
}

test('pull hands out the oldest topic, says so once, and repeats it until it is reported', async () => {
  const p = await pair();
  const a = await p.pull();
  assert.deepEqual([a.topic.query, a.topic.awareness, a.topic.product, a.waiting, a.more[0].query], [ITEM.content.query, 'problem', 'shop', 1, SECOND.query]);
  const [q, , ins] = p.cli.calls();
  assert.deepEqual(q.argv.slice(0, 6), ['data', 'query', '--team', 'business', '--item', 'topics']);
  assert.deepEqual(ins.argv.slice(0, 6), ['data', 'insert', '--team', 'business', '--queue', 'topic_events']);
  assert.equal((await p.pull()).topic.ref, a.topic.ref, 'before the fold: the same topic, never a second one');
  await p.fold();
  assert.equal(p.topic(ITEM.content.query).state, 'handed');
  const n = p.cli.inserts().length;
  assert.equal((await p.pull()).topic.ref, a.topic.ref, 'after the fold: still the one being written');
  assert.equal(p.cli.inserts().length, n, 'handed is said once');
});

test('written, then published with its address, then its clicks: the topic is measured from its publish day', async () => {
  const p = await pair();
  const { topic } = await p.pull();
  await p.report({ ref: topic.ref, state: 'written', post: 'MK-1' });
  await p.fold();
  assert.deepEqual([p.topic(topic.query).state, p.topic(topic.query).post], ['written', 'MK-1']);
  assert.equal((await p.pull()).topic.query, SECOND.query, 'the next one is handed out');
  p.s.now += DAY;
  await p.report({ ref: topic.ref, state: 'published', url: 'https://blog.example/a' });
  await p.fold();
  const day = p.topic(topic.query).published_at;
  assert.equal(day, new Date(p.s.now).toISOString());
  p.s.now += 8 * DAY;
  await p.report({ ref: topic.ref, state: 'published', url: 'https://blog.example/a', clicks: 31 });
  await p.fold();
  assert.deepEqual([p.topic(topic.query).published_at, p.topic(topic.query).post_clicks], [day, 31], 'numbers never move the publish day');
  const r = await p.s.call('review');
  assert.deepEqual(r.reviewed.map(x => [x.measured_by, x.actual, x.hit]), [['clicks', 31, true]]);
});

test('covered closes the topic, is never handed again and is reviewed as not measured', async () => {
  const p = await pair({ items: [ITEM.content] });
  const { topic } = await p.pull();
  await p.report({ ref: topic.ref, state: 'covered', url: 'https://blog.example/old' });
  await p.fold();
  assert.deepEqual([p.topic(topic.query).state, p.topic(topic.query).post_url], ['covered', 'https://blog.example/old']);
  assert.deepEqual(await p.pull(), { topic: null, waiting: 0, notify: false, wake: false });
  assert.deepEqual((await p.s.call('review')).unmeasured, [topic.ref]);
  assert.deepEqual((await p.s.call('overview_view', {}, PAGE)).topics, { queued: 0, handed: 0 });
  await p.report({ ref: topic.ref, state: 'published', url: 'https://blog.example/new' });
  await p.fold();
  assert.equal(p.topic(topic.query).published_at ?? null, null, 'a closed topic stays closed');
});

test('dropped closes a topic with nothing in it for a reader, with no url, and it is reviewed as not measured', async () => {
  const p = await pair({ items: [ITEM.content] });
  const { topic } = await p.pull();
  await p.report({ ref: topic.ref, state: 'dropped' });
  await p.fold();
  assert.equal(p.topic(topic.query).state, 'dropped');
  assert.equal((await p.pull()).topic, null);
  assert.deepEqual((await p.s.call('review')).unmeasured, [topic.ref]);
  assert.deepEqual((await p.s.call('overview_view', {}, PAGE)).topics, { queued: 0, handed: 0 });
});

test('after a report the next pull is the next topic at once, before the other side folded it', async () => {
  const p = await pair();
  const first = (await p.pull()).topic;
  await p.report({ ref: first.ref, state: 'covered', url: 'https://blog.example/old' });
  assert.equal((await p.pull()).topic.query, SECOND.query);
  await p.fold();
  assert.deepEqual([p.topic(first.query).state, p.topic(SECOND.query).state], ['covered', 'handed']);
});

test('a topic nobody reported goes back to the queue after 48 hours, and a late report still counts', async () => {
  const p = await pair({ items: [ITEM.content] });
  const { topic } = await p.pull();
  await p.fold();
  p.s.now += 47 * HOUR; await p.fold();
  assert.equal(p.topic(topic.query).state, 'handed');
  p.s.now += 2 * HOUR; await p.fold();
  assert.equal(p.topic(topic.query).state, 'queued');
  await p.report({ ref: topic.ref, state: 'written', post: 'MK-2' });
  await p.fold();
  assert.equal(p.topic(topic.query).state, 'written');
});

test('events are folded once, in order; an unknown topic, a bad state or another product changes nothing', async () => {
  const p = await pair({ items: [ITEM.content, OTHER] });
  const ref = p.topic(OTHER.query).opportunity_ref;
  for (const r of [{ opportunity_ref: 'OP-00000000', state: 'written' }, { opportunity_ref: ref, state: 'gone' }, { opportunity_ref: ref, state: 'written', product: 'shop', post: 'x' }]) await p.s.store.insert('topic_events', r);
  const out = await p.fold();
  assert.deepEqual(out.skipped.map(x => x.why), ['unknown_topic', 'bad_state', 'other_product']);
  assert.deepEqual(await p.fold(), { done: true });
  assert.ok(p.s.rows('topics').every(t => t.state === 'queued'));
});

test('one product pulls only its own topics; the team id follows BUSINESS_TEAM', async () => {
  const p = await pair({ items: [ITEM.content, OTHER], env: { BUSINESS_TEAM: 'hq', SOOT_PROJECT: 'studio' } });
  const out = await p.pull();
  assert.deepEqual([out.topic.query, out.waiting], [OTHER.query, 0]);
  assert.equal(p.cli.calls()[0].argv[3], 'hq');
});

test('a report is checked before it is sent; an unreachable team is said, never lost quietly', async () => {
  const p = await pair({ items: [ITEM.content] });
  const { topic } = await p.pull(), n = p.cli.inserts().length;
  for (const bad of [{ ref: 'x', state: 'written', post: 'a' }, { ref: topic.ref, state: 'done' }, { ref: topic.ref, state: 'written' }, { ref: topic.ref, state: 'published' }, { ref: topic.ref, state: 'published', url: 'javascript:alert(1)' }, { ref: topic.ref, state: 'published', url: 'https://a.example/x', published_at: '2099-01-01T00:00:00Z' }]) await assert.rejects(p.report(bad), { code: 'invalid_request' });
  assert.equal(p.cli.inserts().length, n);
  p.cli.flag('fail-insert', true);
  await assert.rejects(p.report({ ref: topic.ref, state: 'written', post: 'MK-1' }), { code: 'not_sent' });
  p.cli.flag('fail-query', true);
  assert.deepEqual([(await p.pull()).skipped, (await p.pull()).reason_code], [true, 'topics_unreadable']);
  assert.equal((await machine().call('topics_pull')).skipped, true, 'no runtime token: quiet');
});
