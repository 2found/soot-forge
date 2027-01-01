// cms_autopublish: cms_publish whose level is ask, freed by the founder's standing rule {team, site} that the runtime
// matches before the tool starts. A call a person approved always goes. For one release, while
// MARKETING_AUTOPUBLISH_SITES is set, an unasked call must also name a listed site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../tools/marketing.mjs';
import { hubBinding } from '../tools/lib/hub.mjs';
import { fakeHub, hubEnv, HUB_TOKEN } from './fake-hub.mjs';
import { fakeStore } from './fake-store.mjs';

const world = (sites, team = 'acme') => {
  const hub = fakeHub({ sites: ['acme', 'beta'] });
  const env = { ...hubEnv(), ...(team ? { SOOT_TEAM: team } : {}), ...(sites === undefined ? {} : { MARKETING_AUTOPUBLISH_SITES: sites }) };
  const call = (tool, input, extra = {}) => run(tool, { input, soot: 'editor', ...extra }, { env, store: fakeStore(), fetchImpl: hub.fetch });
  return { hub, env, call };
};
// cms_save is forwarded by `soot tool-forward`, not a node tool: the Writer's draft is saved at the hub directly.
const draft = async (w, site, slug = 'trend-post') => {
  const res = await w.hub.fetch('http://127.0.0.1:18999/api/hub/v1/tool', { headers: { Authorization: `Bearer ${HUB_TOKEN}` }, body: JSON.stringify({ operation: 'marketing_cms_save', input: { site, slug, request_id: `r-${site}-${slug}`, expected_revision: 0, title: 'Xu hướng tuần này', summary: 's', body_markdown: 'b', language: 'vi', status: 'draft' } }) });
  return (await res.json()).revision;
};

test('cms_autopublish takes a reviewed revision live on a listed site, through the hub\'s cms_publish', async () => {
  const w = world('acme, other-blog');
  const revision = await draft(w, 'acme');
  const out = await w.call('cms_autopublish', { site: 'acme', slug: 'trend-post', revision, title: 'Xu hướng tuần này' });
  assert.deepEqual([out.status, out.url], ['published', 'https://acme.example/blog/trend-post']);
  assert.deepEqual(w.hub.calls.at(-1), ['cms_publish', { site: 'acme', slug: 'trend-post', revision, title: 'Xu hướng tuần này', status: 'published' }]);
  // Archive (take a live post down) is allowed on a listed site too.
  const down = await w.call('cms_autopublish', { site: 'acme', slug: 'trend-post', revision: out.revision, title: 'Xu hướng tuần này', status: 'archived' });
  assert.equal(down.status, 'archived');
  assert.equal(w.hub.count('cms_publish'), 2);
});

test('the old setup (env list set): an unasked call on a site not listed is refused and the hub is never called', async () => {
  const w = world('acme');
  const revision = await draft(w, 'beta');
  await assert.rejects(w.call('cms_autopublish', { site: 'beta', slug: 'trend-post', revision, title: 'Xu hướng tuần này' }),
    e => e.code === 'site_not_autopublish' && /"beta" does not go live without approval \(MARKETING_AUTOPUBLISH_SITES: acme\)/.test(e.message) && /publish_bundle/.test(e.message));
  assert.equal(w.hub.count('cms_publish'), 0);
  // A person approved this very call: the env list does not stop it.
  const ok = await w.call('cms_autopublish', { site: 'beta', slug: 'trend-post', revision, title: 'Xu hướng tuần này' }, { approval: { id: 'apr-1' } });
  assert.equal(ok.status, 'published');
});

test('the new setup (no env list): the runtime let the call through by the standing rule, so it publishes; with no team it does not', async () => {
  for (const sites of ['', ' , ', undefined]) {
    const v = world(sites);
    const revision = await draft(v, 'beta');
    const out = await v.call('cms_autopublish', { site: 'beta', slug: 'trend-post', revision, title: 'Xu hướng tuần này' });
    assert.equal(out.status, 'published', JSON.stringify(sites));
    // A run with no team cannot have been freed by a rule that names one.
    await assert.rejects(run('cms_autopublish', { input: { site: 'beta', slug: 'trend-post', revision: out.revision, title: 'x', status: 'archived' }, soot: 'editor' }, { env: { ...v.env, SOOT_TEAM: undefined }, store: fakeStore(), fetchImpl: v.hub.fetch }),
      e => e.code === 'site_not_autopublish' && /no team/.test(e.message), JSON.stringify(sites));
    assert.equal(v.hub.count('cms_publish'), 1);
  }
});

test('cms_autopublish non-happy: the hub\'s refusal, no answer and no binding come back as plain codes, never a second send', async () => {
  const w = world('acme');
  const revision = await draft(w, 'acme');
  await assert.rejects(w.call('cms_autopublish', { site: 'acme', slug: 'trend-post', revision: revision + 5, title: 'Xu hướng tuần này' }), e => e.code === 'refused' && /revision/.test(e.message));
  w.hub.lose.add('cms_publish');
  await assert.rejects(w.call('cms_autopublish', { site: 'acme', slug: 'trend-post', revision, title: 'Xu hướng tuần này' }), e => e.code === 'unknown_outcome' && /cms_read/.test(e.message));
  assert.equal(w.hub.count('cms_publish'), 2, 'one call each, no retry');
  const unbound = run('cms_autopublish', { input: { site: 'acme', slug: 'a', revision: 1, title: 'x' } }, { env: { MARKETING_AUTOPUBLISH_SITES: 'acme' }, store: fakeStore() });
  await assert.rejects(unbound, e => e.code === 'not_configured');
});

test('the manifest: cms_autopublish is a write on the hub resource at level ask, says the standing rule frees it, and keeps the env for one release', () => {
  const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
  const t = plugin.tools.find(x => x.name === 'cms_autopublish');
  assert.deepEqual([t.run.mode, t.run.resource, t.run.approval, t.run.secret_env], ['write', 'marketing_hub', 'operator', { MARKETING_HUB: '{{cred:MARKETING_HUB}}', MARKETING_TEAM_HUB: '{{cred:MARKETING_TEAM_HUB}}' }]);
  assert.match(t.description, /grants\.rules \{op: marketing_cms_autopublish, when: \{team, site\}\}/);
  assert.match(t.description, /MARKETING_AUTOPUBLISH_SITES/);
  assert.match(t.description, /site_not_autopublish/);
  assert.deepEqual(Object.keys(t.parameters.properties), Object.keys(plugin.tools.find(x => x.name === 'cms_publish').parameters.properties), 'the same input as cms_publish');
  assert.ok(plugin.needs.env.includes('MARKETING_AUTOPUBLISH_SITES'));
  assert.ok(plugin.needs.env_info.MARKETING_AUTOPUBLISH_SITES.title && plugin.needs.env_info.MARKETING_AUTOPUBLISH_SITES.description);
  assert.ok(!plugin.needs.credentials.MARKETING_AUTOPUBLISH_SITES, 'a setting, not a secret');
});

test('an autopublished post goes on record as a posted release (and a take-down as pulled), so video briefs and the desk see it', async () => {
  const hub = fakeHub({ sites: ['acme'] });
  const env = { ...hubEnv(), SOOT_TEAM: 'acme' };
  const store = fakeStore();
  await store.insert('library', { path: 'content/2026-12-01-trend/meta.json', kind: 'item', ref: 'MK-TREND1', title: 't', meta: { ref: 'MK-TREND1', langs: [{ lang: 'vi', site: 'acme', slug: 'trend-post' }] } });
  const call = (input) => run('cms_autopublish', { input, soot: 'editor' }, { env, store, fetchImpl: hub.fetch });
  const w = { hub };
  const revision = await draft(w, 'acme');
  const out = await call({ site: 'acme', slug: 'trend-post', revision, title: 'Xu hướng tuần này' });
  let rel = await store.one('releases', [{ column: 'key', op: 'eq', value: 'autopublish:acme:trend-post' }]);
  assert.deepEqual([rel.ref, rel.channel, rel.state, rel.url, rel.lang], ['MK-TREND1', 'blog', 'posted', out.url, 'vi']);
  await call({ site: 'acme', slug: 'trend-post', revision: out.revision, title: 'Xu hướng tuần này', status: 'archived' });
  rel = await store.one('releases', [{ column: 'key', op: 'eq', value: 'autopublish:acme:trend-post' }]);
  assert.equal(rel.state, 'pulled');
  assert.equal((await store.query('releases', [], { limit: 10 })).length, 1);
});

test('a post that goes live is counted once, by the release schedule: not a second revision, not a take-down, never inside a model run', async () => {
  const hub = fakeHub({ sites: ['acme'] });
  const env = { ...hubEnv(), SOOT_TEAM: 'acme' }, store = fakeStore(), w = { hub };
  const call = (tool, input = {}, extra = {}) => run(tool, { input, soot: 'editor', ...extra }, { env, store, fetchImpl: hub.fetch });
  const schedule = () => call('release_due', {}, { event: { source: 'schedule' } });
  const publish = async (slug, revision, status) => call('cms_autopublish', { site: 'acme', slug, revision, title: 'Xu hướng tuần này', ...(status && { status }) });
  const one = await publish('trend-one', await draft(w, 'acme', 'trend-one'));
  const two = await publish('trend-two', await draft(w, 'acme', 'trend-two'));
  assert.equal(one.outcome, undefined, 'the runtime records nothing a tool answers inside a run, so the answer does not claim it');
  // The same post again before the schedule ran: still one.
  const again = await publish('trend-one', one.revision);
  assert.equal((await call('release_due')).outcome, undefined, 'a model calling release_due hands nothing over');
  const counted = [(await schedule()).outcome, (await schedule()).outcome];
  assert.deepEqual(counted.map(o => [o.id, o.ref]).sort(), [['post_published', one.url], ['post_published', two.url]]);
  assert.equal((await schedule()).outcome, undefined, 'each post once');
  // A new revision, a take-down and the way back are the same post.
  const next = await publish('trend-one', again.revision);
  const down = await publish('trend-one', next.revision, 'archived');
  await publish('trend-one', down.revision);
  assert.equal((await schedule()).outcome, undefined);
});

test('a team\'s own posting key wins over the machine\'s; empty or unset, the machine\'s is used', () => {
  const key = (host, c) => JSON.stringify({ service_url: `https://${host}/api/hub`, service_token: c.repeat(40) });
  const MARKETING_HUB = key('shared.example', 'm');
  assert.equal(hubBinding({ MARKETING_HUB, MARKETING_TEAM_HUB: key('team.example', 'k') }).token, 'k'.repeat(40));
  for (const MARKETING_TEAM_HUB of [undefined, '', '  ']) assert.equal(hubBinding({ MARKETING_HUB, MARKETING_TEAM_HUB }).token, 'm'.repeat(40));
  // A broken team key is an error, never a silent fall back to the shared one.
  assert.equal(hubBinding({ MARKETING_HUB, MARKETING_TEAM_HUB: 'not json' }).ok, false);
  const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
  for (const t of plugin.tools.filter(t => t.run.program === 'node' && t.run.secret_env?.MARKETING_HUB)) assert.equal(t.run.secret_env.MARKETING_TEAM_HUB, '{{cred:MARKETING_TEAM_HUB}}', t.name);
});
