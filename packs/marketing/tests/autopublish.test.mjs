// cms_autopublish: cms_publish for the sites listed in MARKETING_AUTOPUBLISH_SITES, so a host can leave it auto while
// cms_publish keeps its operator approval. Every other site is refused before the hub is called.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../tools/marketing.mjs';
import { fakeHub, hubEnv, HUB_TOKEN } from './fake-hub.mjs';
import { fakeStore } from './fake-store.mjs';

const world = (sites) => {
  const hub = fakeHub({ sites: ['acme', 'beta'] });
  const env = { ...hubEnv(), ...(sites === undefined ? {} : { MARKETING_AUTOPUBLISH_SITES: sites }) };
  const call = (tool, input) => run(tool, { input, soot: 'editor' }, { env, store: fakeStore(), fetchImpl: hub.fetch });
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

test('cms_autopublish refuses a site that is not listed, and every site when the setting is empty or unset; the hub is never called', async () => {
  const w = world('acme');
  const revision = await draft(w, 'beta');
  await assert.rejects(w.call('cms_autopublish', { site: 'beta', slug: 'trend-post', revision, title: 'Xu hướng tuần này' }),
    e => e.code === 'site_not_autopublish' && /"beta" does not go live without approval \(MARKETING_AUTOPUBLISH_SITES: acme\)/.test(e.message) && /publish_bundle/.test(e.message));
  for (const sites of ['', ' , ', undefined]) {
    const v = world(sites);
    await assert.rejects(v.call('cms_autopublish', { site: 'acme', slug: 'trend-post', revision: 1, title: 'x', status: 'archived' }),
      e => e.code === 'site_not_autopublish' && /none set/.test(e.message), JSON.stringify(sites));
    assert.equal(v.hub.count('cms_publish'), 0);
  }
  assert.equal(w.hub.count('cms_publish'), 0);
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

test('the manifest: cms_autopublish is a write on the hub resource, declares its setting, and says it only works for the listed sites', () => {
  const pack = JSON.parse(readFileSync(new URL('../pack.json', import.meta.url), 'utf8'));
  const t = pack.tools.find(x => x.name === 'cms_autopublish');
  assert.deepEqual([t.run.mode, t.run.resource, t.run.approval, t.run.secret_env], ['write', 'marketing_hub', undefined, { MARKETING_HUB: '{{cred:MARKETING_HUB}}' }]);
  assert.match(t.description, /MARKETING_AUTOPUBLISH_SITES/);
  assert.match(t.description, /site_not_autopublish/);
  assert.deepEqual(Object.keys(t.parameters.properties), Object.keys(pack.tools.find(x => x.name === 'cms_publish').parameters.properties), 'the same input as cms_publish');
  assert.ok(pack.needs.env.includes('MARKETING_AUTOPUBLISH_SITES'));
  assert.ok(pack.needs.env_info.MARKETING_AUTOPUBLISH_SITES.title && pack.needs.env_info.MARKETING_AUTOPUBLISH_SITES.description);
  assert.ok(!pack.needs.credentials.MARKETING_AUTOPUBLISH_SITES, 'a setting, not a secret');
});
