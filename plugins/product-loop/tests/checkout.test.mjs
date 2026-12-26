// A delivered build frees its checkout once what it changed is committed; other people's unfinished files there never hold it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pair, ITEM } from './world.mjs';
import { scratchRepo } from './fake-bbs.mjs';
import { committed, deliveredIn, startedIn } from '../tools/lib/checkout.mjs';

const T1 = 'bs-tkt00001';
function gitRepo() {
  const dir = scratchRepo();
  const git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe' });
  const put = (f, s) => writeFileSync(join(dir, f), s);
  git('init', '-q'); put('app.js', '1'); put('shared.js', '1'); put('notes.md', 'a'); git('add', '-A'); git('commit', '-qm', 'first');
  return { dir, git, put };
}

test('the record of a build is what it changed, also in a file somebody else had already touched', async () => {
  const r = gitRepo();
  r.put('notes.md', 'my own notes'); r.put('shared.js', 'half done by a person');
  const start = await startedIn(r.dir);
  r.put('app.js', '2'); r.put('shared.js', 'half done by a person, then the build'); r.put('new.js', 'n');
  const done = await deliveredIn(r.dir, start);
  assert.deepEqual(JSON.parse(done).left.sort(), ['app.js', 'new.js', 'shared.js']);
  assert.equal(await committed(r.dir, done), false);
  r.git('add', 'app.js', 'new.js'); r.git('commit', '-qm', 'part of it');
  assert.equal(await committed(r.dir, done), false, 'one file of the build is still uncommitted');
  r.git('add', 'shared.js'); r.git('commit', '-qm', 'the rest');
  assert.equal(await committed(r.dir, done), true, 'the notes were never the build\'s');
});

test('nothing recorded says nothing: no git, no start record, a broken record', async () => {
  const plain = mkdtempSync(join(tmpdir(), 'no-git-'));
  assert.equal(await startedIn(plain), null);
  assert.equal(await deliveredIn(plain, null), null);
  const r = gitRepo();
  assert.equal(await deliveredIn(r.dir, null), null);
  assert.equal(await deliveredIn(r.dir, await startedIn(r.dir)), null, 'no change to see and no commit: the build keeps the checkout');
  const start = await startedIn(r.dir);
  r.put('app.js', '2'); r.git('commit', '-qam', 'committed before the watch looked');
  assert.equal(await committed(r.dir, await deliveredIn(r.dir, start)), true);
  for (const bad of [null, '', '{', '[]', '{"base":{}}']) assert.equal(await committed(r.dir, bad), false, String(bad));
});

test('a queued Go starts once the delivered change is committed, before any release; the first still waits for its release', async () => {
  const r = gitRepo();
  r.put('notes.md', 'my own notes');
  const p = await pair({ items: [ITEM.product, { ...ITEM.product, title: 'Gợi ý đọc tiếp theo thể loại' }], repo: r.dir }), [one, two] = p.refs;
  const states = () => [p.build(one).state, p.build(two).state];
  await p.pull();
  r.put('app.js', '2');
  p.m.b.ticket(T1, { status: 'in_review' });
  await p.watch(); await p.pull();
  assert.deepEqual(states(), ['delivered', 'queued'], 'built and uncommitted: the checkout is taken');
  r.git('add', 'app.js'); r.git('commit', '-qm', 'the build');
  assert.deepEqual((await p.pull()).started, [{ handoff: two, state: 'spawned' }]);
  assert.deepEqual(states(), ['delivered', 'spawned']);
});
