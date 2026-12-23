// upstream.json maps every skill of the Anthropic small-business plugin to what this plugin did with it.
// With SB_UPSTREAM_DIR=<a checkout of knowledge-work-plugins/small-business at the pinned commit> the hashes are checked
// against the real files; without it the test checks the map itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const up = JSON.parse(readFileSync(`${root}upstream.json`, 'utf8'));
const skills = new Set(readdirSync(`${root}skills`));
const commands = new Set(readdirSync(`${root}commands`).map(f => f.replace(/\.md$/, '')));

test('the map is pinned and complete', () => {
  assert.equal(up.commit, 'cda82fc853026cda5cfac488ea6d931cf5c89859');
  assert.equal(up.license, 'Apache-2.0');
  assert.equal(up.skills.length, 44);
  assert.equal(new Set(up.skills.map(s => s.id)).size, 44);
  for (const s of up.skills) {
    assert.match(s.sha256, /^[0-9a-f]{64}$/, s.id);
    assert.ok(['adapt', 'covered', 'drop'].includes(s.verdict), s.id);
    assert.ok(s.target && s.reason, s.id);
    assert.equal(s.verdict === 'adapt', s.wave === 1 || s.wave === 2, `${s.id}: only adapted skills have a wave`);
  }
  assert.ok(up.shared.length >= 12);
  for (const f of up.shared) assert.match(f.sha256, /^[0-9a-f]{64}$/, f.file);
});

test('every wave-1 adaptation exists in this plugin with its credit', () => {
  const w1 = up.skills.filter(s => s.verdict === 'adapt' && s.wave === 1);
  assert.ok(w1.length >= 15);
  for (const s of w1) {
    const m = s.target.match(/^(skill|template) ([a-z-]+)|^merged into ([a-z-]+)/);
    assert.ok(m, `${s.id}: ${s.target}`);
    const name = m[2] || m[3];
    if (m[1] === 'template') assert.ok(commands.has(name), `${s.id}: template ${name}`);
    else assert.ok(skills.has(name), `${s.id}: skill ${name}`);
    const text = readFileSync(`${root}skills/${m[1] === 'template' ? 'month-close' : name}/SKILL.md`, 'utf8').replace(/\s+/g, ' ');
    if (m[1] !== 'template') assert.ok(text.includes('@ cda82fc8'), `${name} carries the credit`);
  }
});

test('covered and dropped skills are named, and nothing is both', () => {
  for (const s of up.skills.filter(x => x.verdict === 'drop')) assert.ok(['tax-prep', 'tax-season-organizer', 'grant-rfp-writer'].includes(s.id));
  assert.equal(up.skills.filter(s => s.verdict === 'covered').length, 11);
});

test('hashes match the upstream files when a checkout is given', { skip: !process.env.SB_UPSTREAM_DIR }, () => {
  const dir = process.env.SB_UPSTREAM_DIR;
  for (const s of up.skills) {
    const f = `${dir}/skills/${s.id}/SKILL.md`;
    assert.ok(existsSync(f), f);
    assert.equal(createHash('sha256').update(readFileSync(f)).digest('hex'), s.sha256, s.id);
  }
  for (const s of up.shared) assert.equal(createHash('sha256').update(readFileSync(`${dir}/shared/${s.file}`)).digest('hex'), s.sha256, s.file);
});
