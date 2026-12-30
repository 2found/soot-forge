import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readCatalog } from './catalog.mjs';
import { buildCards, checkPluginCard, checkTemplate, readCards, teamFile } from './cards.mjs';

const root = resolve(import.meta.dirname, '..'), catalog = await readCatalog(root), ids = catalog.plugins.map(p => p.id);
const template = async () => JSON.parse(await readFile(join(root, 'templates/customer-care.json'), 'utf8'));

test('every plugin has a card and a logo, every template a logo', async () => {
  const cards = await readCards(root, catalog);
  assert.deepEqual(Object.keys(cards.plugins).sort(), [...ids].sort());
  assert.ok(cards.templates.length >= 4);
  for (const c of [...Object.values(cards.plugins), ...cards.templates]) assert.match(c.logo, /^<svg /);
  assert.deepEqual(cards.plugins['live-chat'].name, { vi: 'Trò chuyện với khách', en: 'Customer conversations' }, 'named as its manifest does');
});

test('the release carries one cards.json with the team files inside, and the files beside it', async t => {
  const dist = await mkdtemp(join(tmpdir(), 'cards-')); t.after(() => rm(dist, { recursive: true, force: true }));
  const sums = await buildCards(root, dist, '9.9.9', catalog);
  const cards = JSON.parse(await readFile(join(dist, 'cards.json'), 'utf8'));
  assert.equal(cards.version, 1);
  for (const c of cards.templates) {
    assert.equal(c.team, undefined);
    assert.equal(await readFile(join(dist, `${c.id}_9.9.9.sootteam`), 'utf8'), c.file);
    const file = JSON.parse(c.file);
    assert.equal(file.sha256, createHash('sha256').update(JSON.stringify(file.team)).digest('hex'));
    assert.deepEqual(c.plugins, file.team.plugins);
  }
  assert.equal(sums.length, cards.templates.length + 1);
  // The whole list travels to the app in one answer.
  assert.ok(Buffer.byteLength(JSON.stringify(cards)) < 256 * 1024);
});

test('a card that does not say what it brings is refused', () => {
  const line = { vi: 'Một dòng', en: 'One line' };
  assert.throws(() => checkPluginCard({ line, gives: [] }, 'x'), /1 to 4 lines/);
  assert.throws(() => checkPluginCard({ line: { vi: 'chỉ tiếng Việt' }, gives: [line] }, 'x'), /en is missing/);
  assert.throws(() => checkPluginCard({ line, gives: [line] }, 'x', ['week']), /every recurring command: week/);
});

test('a template names only what Soot Forge carries and steps the app knows', async () => {
  const bad = async change => { const c = await template(); change(c); return () => checkTemplate(c, 'customer-care', ids); };
  assert.throws(await bad(c => { c.team.plugins.push('machine-lead'); }), /not a plugin Soot Forge carries/);
  assert.throws(await bad(c => { c.team.plugins.push('nobody'); }), /not a plugin Soot Forge carries/);
  assert.throws(await bad(c => { c.setup.push({ do: 'pay', why: { vi: 'a', en: 'b' } }); }), /unknown or repeated step pay/);
  assert.throws(await bad(c => { c.team.blanks.push({ text: '(không có ở đâu)', kind: 'product' }); }), /is no blank of the team/);
  assert.throws(await bad(c => { c.team.soots[1].id = 'feedback'; }), /keeps this id for itself/);
  assert.throws(await bad(c => { c.team.icon = 'newspaper'; }), /draws no icon newspaper/);
  assert.throws(await bad(c => { c.team.soots[1].only.push('crm'); }), /the team has no crm/);
});

test('a changed team changes its digest', async () => {
  const { team } = await template(), before = JSON.parse(teamFile(team)).sha256;
  team.name = 'Tên khác';
  assert.notEqual(JSON.parse(teamFile(team)).sha256, before);
});
