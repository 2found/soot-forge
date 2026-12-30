// video_brief points Claude Code at MARKETING_ROOT itself and runs mvf with MVF_MARKETING_DIR / MVF_LIBRARY so the
// video's files and mvf's reusable library stay under the team's root. Neutral fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';

const T0 = Date.parse('2026-12-02T03:00:00Z');
const put = (root, rel, data) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data)); };
const PRODUCTS = { products: [{ id: 'acme', name: 'Acme', video_channels: ['acme-video'], accounts: { tiktok: [{ handle: 'acme', video_channel: 'acme-video' }] } }] };

/** A team-folder style root (<data>/team-folders/ops/MARKETING_ROOT, with a space in the path) and an mvf skill file. */
function setup({ spaced = false } = {}) {
  const data = realpathSync(mkdtempSync(join(tmpdir(), 'brief-root-')));
  const root = join(data, spaced ? 'Team Folders' : 'team-folders', 'ops', 'MARKETING_ROOT');
  put(root, 'products.json', PRODUCTS);
  mkdirSync(join(root, 'channels/acme-video'), { recursive: true });
  put(data, 'skill/SKILL.md', '# marketing-video\n');
  return { data, root, skill: join(data, 'skill/SKILL.md') };
}
function world(env) {
  const w = { now: T0 };
  w.store = fakeStore({ clock: () => w.now });
  w.env = env;
  w.call = (name, input) => run(name, { input }, { store: w.store, now: w.now, env: w.env, fetchImpl: async () => { throw new Error('no network'); } });
  return w;
}
const article = (w) => w.store.insert('posts', { ref: 'P-00000000A1', kind: 'article', channel: 'blog-acme', title: 'Nine demo stories', brief: { title: 'Nine demo stories', slug: 'nine' }, body: 'Nine demo stories to hear tonight.', state: 'published', revision: 1, content_hash: 'h', url: 'https://acme.example/nine' });

test('dir is MARKETING_ROOT; every mvf command carries MVF_MARKETING_DIR and MVF_LIBRARY under the root; the result path is root-relative', async () => {
  const { data, root, skill } = setup();
  try {
    const w = world({ MARKETING_ROOT: root, MVF_SKILL: skill });
    await article(w);
    const out = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.deepEqual(Object.keys(out).sort(), ['dir', 'key', 'prompt', 'title']);
    assert.equal(out.dir, root);
    const env = `MVF_MARKETING_DIR=${root} MVF_LIBRARY=${root}/.mvf-library`;
    for (const must of [`${env} mvf init nine-demo-stories-1202 --product "acme" --channel acme-video`, 'channels/acme-video/campaigns/nine-demo-stories-1202/', `relative to ${root} (MARKETING_ROOT)`, skill, `${root}/.mvf-library`])
      assert.ok(out.prompt.includes(must), must);
    assert.doesNotMatch(out.prompt, /the repository that holds/);
  } finally { rmSync(data, { recursive: true, force: true }); }
});

test('a root path with a space is quoted for the shell; the skill guess beside the root\'s parent still works when MVF_SKILL is unset', async () => {
  const { data, root } = setup({ spaced: true });
  try {
    const w = world({ MARKETING_ROOT: root, MVF_SKILL: join(data, 'skill/SKILL.md') });
    await article(w);
    const out = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.ok(out.prompt.includes(`MVF_MARKETING_DIR='${root}' MVF_LIBRARY='${root}/.mvf-library' mvf init`), 'quoted as one shell word each');
  } finally { rmSync(data, { recursive: true, force: true }); }
  // Old layout: <repo>/marketing is the root and <repo>/2build/skills/marketing-video/SKILL.md the skill.
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'brief-old-')));
  try {
    put(join(repo, 'marketing'), 'products.json', PRODUCTS);
    mkdirSync(join(repo, 'marketing/channels/acme-video'), { recursive: true });
    put(repo, '2build/skills/marketing-video/SKILL.md', '# s\n');
    const w = world({ MARKETING_ROOT: join(repo, 'marketing') });
    await article(w);
    const out = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.equal(out.dir, join(repo, 'marketing'));
    assert.ok(out.prompt.includes(join(repo, '2build/skills/marketing-video/SKILL.md')));
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('non-happy: no root and a missing channel folder are thrown refusals that name the root, not a repository', async () => {
  const { data, root, skill } = setup();
  try {
    await assert.rejects(world({ MVF_SKILL: skill }).call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] }), { code: 'not_configured', message: /MARKETING_ROOT is not set/ });
    rmSync(join(root, 'channels'), { recursive: true });
    const w = world({ MARKETING_ROOT: root, MVF_SKILL: skill });
    await article(w);
    await assert.rejects(w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] }), { code: 'not_found', message: /channels\/acme-video does not exist under MARKETING_ROOT/ });
  } finally { rmSync(data, { recursive: true, force: true }); }
});
