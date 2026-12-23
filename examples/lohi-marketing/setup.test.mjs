import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findConnection } from './setup.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'conn-'));
const put = (dir, name = 'connection.yaml') => { mkdirSync(join(dir, '.2server'), { recursive: true }); writeFileSync(join(dir, '.2server', name), 'x'); return join(dir, '.2server', name); };

test('findConnection: the checkout above the forge wins, then ~/.2server, else null', () => {
  const repo = tmp(), home = tmp(), empty = tmp();
  const file = put(repo);
  const deep = join(repo, '2agent', 'soot-forge'); mkdirSync(deep, { recursive: true });
  assert.equal(findConnection({ repo: undefined, start: deep, home }), file);
  assert.equal(findConnection({ repo, start: empty, home }), file, 'LOHI_REPO first');
  const homeFile = put(home, 'connection.json');
  assert.equal(findConnection({ repo: undefined, start: empty, home }), homeFile);
  assert.equal(findConnection({ repo: undefined, start: empty, home: tmp() }), null);
});

test('build: no default blog remote, --blog-remote writes only what it is given', async () => {
  const { build, HOST_ENV } = await import('./setup.mjs');
  const { readFileSync } = await import('node:fs');
  assert.equal(HOST_ENV.LOHI_BLOG_REMOTE, undefined, 'the real blog repo is never a default');
  const none = build(tmp(), { env: true, video: false, connection: null, home: tmp() });
  assert.equal(none.hostEnv.LOHI_BLOG_REMOTE, undefined);
  assert.equal(JSON.parse(readFileSync(join(none.out, 'deployment.json'), 'utf8')).env.LOHI_BLOG_REMOTE, undefined);
  const set = build(tmp(), { env: true, video: false, connection: null, home: tmp(), blog: 'git', blogRemote: '/tmp/scratch.git' });
  assert.equal(JSON.parse(readFileSync(join(set.out, 'deployment.json'), 'utf8')).env.LOHI_BLOG_REMOTE, '/tmp/scratch.git');
});

test('build: the blog goes to the CMS (lohi2.com/blog) by default; --blog git needs a remote and is the only way LOHI_BLOG_REMOTE is written', async () => {
  const { build, HOST_ENV, personSteps } = await import('./setup.mjs');
  const { readFileSync, existsSync } = await import('node:fs');
  const envOf = r => JSON.parse(readFileSync(join(r.out, 'deployment.json'), 'utf8')).env;
  assert.equal(HOST_ENV.LOHI_BLOG_TARGET, 'cms', 'the Lohi default: lohi2.com/blog');
  const cms = build(tmp(), { env: true, video: false, connection: null, home: tmp(), blogRemote: '/tmp/ignored.git' });
  assert.equal(cms.blog, 'cms');
  assert.equal(envOf(cms).LOHI_BLOG_TARGET, 'cms');
  assert.equal(envOf(cms).LOHI_BLOG_REMOTE, undefined, 'a remote given with --blog cms is not written');
  const git = build(tmp(), { env: true, video: false, connection: null, home: tmp(), blog: 'git', blogRemote: '/tmp/scratch.git' });
  assert.deepEqual([envOf(git).LOHI_BLOG_TARGET, envOf(git).LOHI_BLOG_REMOTE], ['git', '/tmp/scratch.git']);
  assert.throws(() => build(tmp(), { env: true, video: false, connection: null, home: tmp(), blog: 'ftp' }), /--blog/);
  // The installed publisher can use the CMS credential and the target; the host grants both names.
  const host = JSON.parse(readFileSync(join(cms.out, 'deployment.json'), 'utf8'));
  const plugin = JSON.parse(readFileSync(join(cms.out, 'plugins', 'lohi-blog', 'soot-plugin.json'), 'utf8'));
  assert.deepEqual(plugin.needs.env.filter(e => !host.grants.plugins['lohi-blog'].env.includes(e)), [], 'every env the publisher asks for is granted');
  assert.ok(plugin.needs.credentials.MARKETING_HUB && plugin.tools.filter(t => t.name !== 'catalog').every(t => t.run.secret_env.MARKETING_HUB));
  assert.ok(!existsSync(join(cms.out, 'plugins', 'lohi-blog', 'tests')));
  assert.match(personSteps().find(s => /blog/i.test(s)), /MARKETING_HUB/);
  assert.match(personSteps({ blog: 'git' }).find(s => /blog/i.test(s)), /kho git/);
});

test('recipe: no Soot guidance names blog.lohi2.com; the blog is lohi2.com/blog', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const soots = join(import.meta.dirname, 'soots');
  for (const f of ['SOUL.md', ...readdirSync(soots).filter(d => !d.endsWith('.md')).map(d => join(d, 'MISSION.md'))]) {
    assert.doesNotMatch(readFileSync(join(soots, f), 'utf8'), /blog\.lohi2\.com/, f);
  }
  assert.match(readFileSync(join(import.meta.dirname, 'soots', 'SOUL.md'), 'utf8'), /https:\/\/lohi2\.com\/blog/);
});

test('build: the Forge plugins are copied exactly as the release archive ships them (so the runtime adopts them by digest)', async () => {
  const { build } = await import('./setup.mjs');
  const { pluginFiles } = await import('../../scripts/archive.mjs');
  const { join: j, resolve: r } = await import('node:path');
  const out = build(tmp(), { env: true, video: false, connection: null, home: tmp() }).out;
  for (const id of ['marketing', 'browser-use', 'small-business']) {
    const want = (await pluginFiles(r(import.meta.dirname, '..', '..', 'plugins', id))).sort();
    const got = (await pluginFiles(j(out, 'plugins', id), { slim: false })).sort();
    assert.deepEqual(got, want, `${id}: installed files differ from the release archive's`);
  }
});

test('build: --product-repo has no default; small-business gets the scoreboard address and the repo only when given', async () => {
  const { build, HOST_ENV } = await import('./setup.mjs');
  const { readFileSync } = await import('node:fs');
  assert.equal(HOST_ENV.PRODUCT_REPO, undefined, 'the real checkout is never a default');
  assert.match(HOST_ENV.SCOREBOARD_URL, /^https:\/\/.+\/scoreboard$/);
  const none = build(tmp(), { env: true, video: false, connection: null, home: tmp() });
  const d0 = JSON.parse(readFileSync(join(none.out, 'deployment.json'), 'utf8'));
  assert.equal(d0.env.PRODUCT_REPO, undefined);
  assert.equal(d0.env.SCOREBOARD_URL, HOST_ENV.SCOREBOARD_URL);
  const set = build(tmp(), { env: true, video: false, connection: null, home: tmp(), productRepo: '/tmp/scratch-product' });
  assert.equal(JSON.parse(readFileSync(join(set.out, 'deployment.json'), 'utf8')).env.PRODUCT_REPO, '/tmp/scratch-product');
});

test('build: the Video Soot is added only when the workspace has the 2build plugin (a missing plugin would stop the whole workspace loading)', async () => {
  const { build } = await import('./setup.mjs');
  const { readFileSync, existsSync } = await import('node:fs');
  const soots = out => JSON.parse(readFileSync(join(out, 'deployment.json'), 'utf8')).soots;
  const bare = build(tmp(), { env: true, connection: null, home: tmp() });
  assert.equal(bare.video, false);
  assert.ok(!soots(bare.out).some(f => f.includes('lohi-video')), 'no 2build plugin: no Video Soot');
  assert.ok(!existsSync(join(bare.out, 'soots', 'lohi-video')));
  assert.throws(() => build(tmp(), { env: true, video: true, connection: null, home: tmp() }), /plugin 2build/, '--video without the plugin is refused');
  const dir = tmp();
  mkdirSync(join(dir, 'plugins', '2build'), { recursive: true });
  writeFileSync(join(dir, 'plugins', '2build', 'soot-plugin.json'), '{}');
  const withPlugin = build(dir, { env: true, connection: null, home: tmp() });
  assert.equal(withPlugin.video, true);
  assert.ok(soots(withPlugin.out).some(f => f.includes('lohi-video')));
  assert.equal(build(dir, { env: true, video: false, connection: null, home: tmp() }).video, false, '--no-video wins');
});

test('personSteps: the build step asks for --product-repo only when it was not given; the first step creates the recurring work', async () => {
  const { personSteps } = await import('./setup.mjs');
  assert.match(personSteps().at(-1), /--product-repo/);
  assert.doesNotMatch(personSteps({ productRepo: '/tmp/p' }).at(-1), /--product-repo/);
  const first = personSteps({ out: '/tmp/ws' })[0];
  assert.match(first, /--recurring \/tmp\/ws/);
  assert.match(first, /Lead/);
  assert.match(first, /\/tmp\/ws\/recurring\.json/);
});

test('recipe: every env a Forge plugin asks for is granted (a missing name holds the plugin update for a person)', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve: r } = await import('node:path');
  const host = JSON.parse(readFileSync(r(import.meta.dirname, 'deployment.example.json'), 'utf8'));
  for (const id of ['small-business', 'marketing', 'browser-use']) {
    const plugin = JSON.parse(readFileSync(r(import.meta.dirname, '..', '..', 'plugins', id, 'soot-plugin.json'), 'utf8'));
    const granted = host.grants.plugins?.[id]?.env ?? [];
    assert.deepEqual((plugin.needs?.env ?? []).filter(e => !granted.includes(e)), [], `${id}: env not granted by the recipe`);
  }
});

test('build: the lean team (Ops, Writer, Analyst, Radar) is installed with its missions; LOOP_SOOT_CONFIG points at this workspace; --no-video keeps working', async () => {
  const { build } = await import('./setup.mjs');
  const { readFileSync, existsSync } = await import('node:fs');
  const r = build(tmp(), { env: true, video: false, connection: null, home: tmp() });
  const host = JSON.parse(readFileSync(join(r.out, 'deployment.json'), 'utf8'));
  const ids = ['lohi-analyst', 'lohi-catalog', 'lohi-editor', 'lohi-finance', 'lohi-radar', 'lohi-writer'];
  assert.deepEqual(host.soots.sort(), ids.map(id => `soots/${id}/soot.json`));
  for (const id of ids) for (const f of ['soot.json', 'SOUL.md', 'MISSION.md']) assert.ok(existsSync(join(r.out, 'soots', id, f)), `${id}/${f}`);
  // The op-catalog Soot comes from the lohi-ops plugin: its files leave the plugin dir, its approvals reach the host.
  assert.ok(!existsSync(join(r.out, 'plugins', 'lohi-ops', 'soots')));
  assert.equal(host.grants.approvals['lohi-ops_appstore_post'], 'operator');
  assert.equal(host.grants.approvals['lohi-ops_comments_resolve'], 'operator');
  assert.equal(host.env.LOOP_SOOT_CONFIG, join(r.out, 'deployment.json'));
  assert.equal(host.env.LOOP_SOOT_BIN, undefined, 'no machine path baked in: the CLI is found on PATH');
  assert.ok(existsSync(join(r.out, 'plugins', 'lohi-ops', 'soot-plugin.json')), 'the recipe ships lohi-ops: it is installed');
  assert.ok(r.plugins.includes('lohi-ops'));
  assert.ok(!host.tool_hosts['lohi-video']);
  // The deployment carries no schedules (the runtime refuses the key); the recurring work is recurring.json, one task body each.
  assert.equal(host.schedules, undefined);
  const recurring = JSON.parse(readFileSync(join(r.out, 'recurring.json'), 'utf8'));
  assert.equal(r.recurring, recurring.length);
  assert.ok(recurring.every(t => t.assignee_kind === 'soot' && host.soots.includes(`soots/${t.assignee}/soot.json`)), 'no recurring task points at a left-out Soot');
  const sids = recurring.map(t => t.repeat.schedule_id);
  assert.equal(new Set(sids).size, sids.length, 'one task per schedule id');
  const ops = JSON.parse(readFileSync(join(import.meta.dirname, 'plugins', 'lohi-ops', 'deployment.fragment.json'), 'utf8'));
  for (const id of ['marketing-plan', 'marketing-blog', 'scoreboard', ...ops.schedules.map(s => s.id)]) assert.ok(sids.includes(id), id);
});

test('recurringTask: an old schedule entry becomes the POST /v1/workspace/tasks body with the same id, name, cadence, tool chain and text', async () => {
  const { recurringTask } = await import('./setup.mjs');
  const { readFileSync } = await import('node:fs');
  const plan = JSON.parse(readFileSync(join(import.meta.dirname, 'recurring.example.json'), 'utf8')).schedules.find(s => s.id === 'marketing-plan');
  assert.deepEqual(recurringTask(plan), {
    title: plan.name, assignee_kind: 'soot', assignee: 'lohi-writer',
    repeat: { schedule_id: 'marketing-plan', ...(plan.every ? { every: plan.every } : {}), ...(plan.cron ? { cron: plan.cron } : {}), ...(plan.at ? { at: plan.at } : {}), timezone: 'Asia/Ho_Chi_Minh', how: { text: plan.text, tool: plan.tool, then: plan.then, wake_when: plan.wake_when } },
  });
  assert.deepEqual(recurringTask({ id: 'x', soot: 's', every: '24h', text: 't', paused: true, group: 'g' }), { title: 'x', assignee_kind: 'soot', assignee: 's', repeat: { schedule_id: 'x', every: '24h', group: 'g', state: 'paused', how: { text: 't' } } });
});

test('createRecurring: lists the recurring tasks, POSTs only the missing schedule ids with the operator token, reports failures', async () => {
  const { createRecurring } = await import('./setup.mjs');
  const dir = tmp();
  writeFileSync(join(dir, 'deployment.json'), JSON.stringify({ server: { listen: '127.0.0.1:7999' } }));
  const body = id => ({ title: id, assignee_kind: 'soot', assignee: 's', repeat: { schedule_id: id, every: '24h', how: { text: 't' } } });
  writeFileSync(join(dir, 'recurring.json'), JSON.stringify(['a', 'b', 'c', 'd'].map(body)));
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push([init.method ?? 'GET', url, init.headers.Authorization, init.body && JSON.parse(init.body).repeat.schedule_id]);
    const json = (status, v) => ({ ok: status < 300, status, json: async () => v });
    if (!init.method) return url.includes('offset=0') ? json(200, { tasks: [{ repeat: { schedule_id: 'a' } }, { repeat: null }], total: 2, next_offset: 2 }) : json(200, { tasks: [{ repeat: { schedule_id: 'c' } }], total: 3 });
    return JSON.parse(init.body).repeat.schedule_id === 'd' ? json(400, { code: 'invalid', message: 'No such Soot or team to assign.' }) : json(201, {});
  };
  const r = await createRecurring(dir, { token: 'tok', fetchImpl });
  assert.deepEqual(r, { created: ['b'], skipped: ['a', 'c'], failed: [{ id: 'd', error: '400 No such Soot or team to assign.' }] });
  assert.ok(calls.every(c => c[2] === 'Bearer tok'));
  assert.deepEqual(calls.map(c => [c[0], c[1].replace('http://127.0.0.1:7999', ''), c[3]]), [
    ['GET', '/v1/workspace/tasks?repeat=1&limit=200&offset=0', undefined], ['GET', '/v1/workspace/tasks?repeat=1&limit=200&offset=2', undefined],
    ['POST', '/v1/workspace/tasks', 'b'], ['POST', '/v1/workspace/tasks', 'd'],
  ], 'the runtime address comes from deployment.json; only missing ids are posted');
  const { localConnection } = await import('./setup.mjs');
  const { realpathSync } = await import('node:fs');
  const home = tmp();
  assert.equal(localConnection(dir, home), null, 'no store: no key');
  writeFileSync(join(home, 'connections.json'), JSON.stringify({ connections: { [realpathSync(join(dir, 'deployment.json'))]: { url: 'http://127.0.0.1:7999', token: 'k'.repeat(30) } } }));
  assert.deepEqual(localConnection(dir, home), { url: 'http://127.0.0.1:7999', token: 'k'.repeat(30) }, 'the key a local runtime saved under this deployment.json');
  assert.equal(localConnection(tmp(), home), null, 'another workspace has no key there');
  await assert.rejects(createRecurring(dir, { url: 'http://x/', token: 'bad', fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ message: 'unauthorized' }) }) }), /401 unauthorized/);
});

test('installLocalPlugin: the lohi-ops slot copies the plugin without tests and merges its fragment; a missing plugin or a duplicate schedule changes nothing', async () => {
  const { installLocalPlugin } = await import('./setup.mjs');
  const { existsSync } = await import('node:fs');
  const out = tmp(); mkdirSync(join(out, 'plugins'), { recursive: true });
  const host = { grants: { plugins: { marketing: { env: ['PATH'] } } } };
  const recurring = [{ id: 'marketing-gsc' }, { id: 'marketing-report' }];
  assert.deepEqual(installLocalPlugin(out, 'lohi-ops', { host, recurring, from: join(tmp(), 'nope') }), { installed: false, recurring });
  const src = tmp();
  mkdirSync(join(src, 'tests'), { recursive: true });
  writeFileSync(join(src, 'soot-plugin.json'), '{}'); writeFileSync(join(src, 'tests', 'x.mjs'), '');
  writeFileSync(join(src, 'deployment.fragment.json'), JSON.stringify({ grants: { plugins: { 'lohi-ops': { env: ['PATH'] } } }, soot_plugins: { 'lohi-editor': ['lohi-ops'] }, replace_schedules: ['marketing-gsc'], schedules: [{ id: 'marketing-gsc', note: 'new' }, { id: 'marketing-report', note: 'dup' }, { id: 'ops-new' }] }));
  const r = installLocalPlugin(out, 'lohi-ops', { host, recurring, from: src });
  assert.equal(r.installed, true);
  assert.ok(existsSync(join(out, 'plugins', 'lohi-ops', 'soot-plugin.json')) && !existsSync(join(out, 'plugins', 'lohi-ops', 'tests')));
  assert.ok(host.grants.plugins['lohi-ops'] && host.grants.plugins.marketing);
  assert.equal(host.schedules, undefined, 'schedules never reach the deployment');
  assert.deepEqual(r.recurring.map(s => [s.id, s.note]), [['marketing-report', undefined], ['marketing-gsc', 'new'], ['ops-new', undefined]], 'replace_schedules swaps; an existing id never doubles');
  assert.deepEqual(recurring.map(s => s.id), ['marketing-gsc', 'marketing-report'], 'the input list is left as it was');
  assert.deepEqual(r.soot_plugins, { 'lohi-editor': ['lohi-ops'] });
});

test('recipe: no workspace env name starts with SOOT_ (the runtime reserves them and refuses the whole deployment)', async () => {
  const { build, HOST_ENV } = await import('./setup.mjs');
  const { readFileSync } = await import('node:fs');
  const r = build(tmp(), { env: true, video: false, connection: null, home: tmp() });
  const host = JSON.parse(readFileSync(join(r.out, 'deployment.json'), 'utf8'));
  for (const name of Object.keys(host.env)) if (name !== 'SOOT_BROWSER_PERSISTENT_SOOTS') assert.doesNotMatch(name, /^SOOT_/, name);
  for (const g of Object.values(host.grants.plugins)) for (const name of g.env ?? []) if (name !== 'SOOT_BROWSER_PERSISTENT_SOOTS') assert.doesNotMatch(name, /^SOOT_/, name);
  assert.ok('LOOP_SOOT_CONFIG' in host.env && !('LOOP_SOOT_CONFIG' in HOST_ENV));
});
