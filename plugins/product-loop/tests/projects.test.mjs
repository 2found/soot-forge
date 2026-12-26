// One project per product (PRODUCT_REPOS, else PRODUCT_REPO), resolved on this machine, and where the requirement is written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { mac, pair, server, ITEM } from './world.mjs';
import { scratchRepo } from './fake-bbs.mjs';
import { projectOf, buildsHere, hasBuild } from '../tools/lib/products.mjs';

const STUDIO = { ...ITEM.product, product: 'studio', title: 'Gợi ý giày theo thể loại' };
const spawns = b => b.calls().filter(c => c.argv[1] === 'spawn');

test('projectOf: a PRODUCT_REPOS line wins for its product (comma or newline), PRODUCT_REPO is the fallback, nothing is ""', () => {
  const env = { PRODUCT_REPOS: 'shop=/a/shop, studio = soot-team/2agent\nsach-hay=/x', PRODUCT_REPO: '/fallback' };
  assert.equal(projectOf(env, 'shop'), '/a/shop');
  assert.equal(projectOf(env, 'studio'), 'soot-team/2agent');
  assert.equal(projectOf(env, 'other'), '/fallback');
  assert.equal(projectOf({ PRODUCT_REPO: '/only' }, 'shop'), '/only');
  assert.equal(projectOf({}, 'shop'), '');
  assert.equal(projectOf({ PRODUCT_REPOS: 'shop=' }, 'shop'), '');
  assert.deepEqual([hasBuild({}), hasBuild({ PRODUCT_REPO: '/p' }), hasBuild({ PRODUCT_REPOS: 'a=/p' }), hasBuild({ PRODUCT_REPOS: 'a=' })], [false, true, true, false]);
});

test('buildsHere: PRODUCT_REPO alone keeps the old rule (a product run builds only itself); a PRODUCT_REPOS line names its product', () => {
  assert.equal(buildsHere({ PRODUCT_REPO: '/p' }, 'shop'), true);
  assert.equal(buildsHere({ PRODUCT_REPO: '/p', SOOT_PROJECT: 'studio' }, 'shop'), false);
  assert.equal(buildsHere({ PRODUCT_REPO: '/p', SOOT_PROJECT: 'shop' }, 'shop'), true);
  assert.equal(buildsHere({ PRODUCT_REPOS: 'shop=/p' }, 'shop'), true);
  assert.equal(buildsHere({ PRODUCT_REPOS: 'shop=/p' }, 'studio'), false, 'a line for another product is not this one\'s repo');
  assert.equal(buildsHere({ PRODUCT_REPOS: 'shop=/p', SOOT_PROJECT: 'studio' }, 'shop'), true);
  assert.equal(buildsHere({}, 'shop'), false);
});

test('two products in two repos each build in their own repo; a product with no line is left alone', async () => {
  const shop = scratchRepo(), other = scratchRepo();
  const p = await pair({ items: [ITEM.product, STUDIO], macEnv: { PRODUCT_REPO: '', PRODUCT_REPOS: `shop=${shop},studio=${other}` } });
  assert.deepEqual((await p.pull()).started.map(x => x.state), ['spawned', 'spawned']);
  assert.deepEqual(Object.fromEntries(p.m.w.rows('builds').map(b => [b.product, b.repo])), { shop, studio: other });
  assert.deepEqual(spawns(p.m.b).map(c => c.cwd).sort(), [shop, other].map(d => realpathSync(d)).sort());
  const one = await pair({ items: [ITEM.product, STUDIO], macEnv: { PRODUCT_REPO: '', PRODUCT_REPOS: `shop=${shop}` } });
  const out = await one.pull();
  assert.deepEqual([out.started.length, out.skipped], [1, [{ handoff: one.refs[1], why: 'other_product' }]]);
});

test('a bbs workspace name resolves on this machine; an unresolvable one stops at no_repo with the reason and never falls back', async () => {
  const one = scratchRepo(), two = scratchRepo(), p = await pair(), { env } = p.m.w;
  p.m.b.workspace('acme', [one, two]);
  for (const [project, why] of [['acme', /có 2 kho/], ['nope', /không có workspace nope/], ['acme/missing', /không có kho missing/], ['a/b/c', /không phải đường dẫn tuyệt đối hay tên workspace/]]) {
    env.PRODUCT_REPOS = `shop=${project}`;
    const out = await p.pull();
    assert.deepEqual([out.failed[0].why, out.notify, p.build().state], ['no_repo', true, 'no_repo'], project);
    assert.match(p.build().note, why);
    assert.match(p.build().note, /giao việc này cho người/);
  }
  assert.equal(spawns(p.m.b).length, 0);
  env.PRODUCT_REPOS = `shop=acme/${basename(two)}`;
  assert.equal((await p.pull()).started[0].state, 'spawned');
  assert.equal(p.build().repo, two);
  // No bbs at all: a name cannot be resolved.
  const bare = await pair({ macEnv: { PRODUCT_REPOS: 'shop=acme', PATH: '/nonexistent', BBS_BIN: '/nonexistent/bbs' } });
  await bare.pull();
  assert.match(bare.build().note, /chưa có bbs/);
});

test('the requirement never lands in the product working tree; a file a person already put in the repo is used as it is', async () => {
  const p = await pair();
  await p.pull();
  assert.equal(execFileSync('git', ['-C', p.m.repo, 'status', '--porcelain'], { encoding: 'utf8' }), '');
  assert.ok(p.build().requirement_path.startsWith(p.m.w.env.BABYSIT_HOME));
  const s = await server(), m = mac(), file = join(m.repo, 'docs', 'requirements', `REQ-${s.ref}.md`);
  await s.go();
  mkdirSync(join(m.repo, 'docs', 'requirements'), { recursive: true });
  writeFileSync(file, 'EDITED BY A PERSON\n');
  m.cli.rows(s.w.rows('handoffs'));
  await m.w.call('builds_pull');
  assert.deepEqual([m.w.rows('builds')[0].requirement_path, readFileSync(file, 'utf8')], [file, 'EDITED BY A PERSON\n']);
  // No ticket home: said, instead of falling back to the product tree.
  const bare = await pair({ macEnv: { BABYSIT_HOME: '', HOME: '' } });
  await bare.pull();
  assert.equal(bare.build().state, 'no_repo');
  assert.match(bare.build().note, /BABYSIT_HOME/);
});

test('bbs never inherits the product paths, the storage grant or the runtime token', async () => {
  const p = await pair({ macEnv: { SOOT_STORAGE_TOKEN: 'sps_x', SOOT_STORAGE_URL: 'http://127.0.0.1:1' } });
  await p.pull();
  const calls = p.m.b.calls();
  assert.ok(calls.length > 0);
  for (const c of calls) assert.deepEqual(c.envKeys.filter(k => /^(PRODUCT_|SOOT_STORAGE_|SOOT_RUNTIME_)/.test(k)), []);
});

test('a build opened for bbs:team before is not read; the owner closes it', async () => {
  const p = await pair();
  await p.pull();
  await p.m.w.store.update('builds', p.build().id, { team_id: 'loop-x', ticket: 'bs-parent01', state: 'building', pushed: 'progress', pushed_detail: null, detail: null });
  await p.fold();
  const before = p.m.b.calls().length;
  await p.watch();
  assert.equal(p.m.b.calls().length, before, 'bbs is not asked about a team');
  await p.page('shipped'); await p.fold();
  assert.deepEqual((await p.watch()).changed, [{ ref: p.ref, state: 'released' }]);
});
