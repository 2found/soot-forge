import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readCatalog } from './catalog.mjs';
import { buildCards, checkGroups, checkPluginCard, checkTemplate, factsOf, readCards, teamFile } from './cards.mjs';

const root = resolve(import.meta.dirname, '..'), catalog = await readCatalog(root), ids = catalog.plugins.map(p => p.id);
const template = async () => JSON.parse(await readFile(join(root, 'templates/product.json'), 'utf8'));
const runs = (await template()).jobs.map(j => j.run);

test('every plugin has a card and a logo, every template a logo', async () => {
  const cards = await readCards(root, catalog);
  assert.deepEqual(Object.keys(cards.plugins).sort(), [...ids].sort());
  assert.ok(cards.templates.length >= 1);
  for (const c of [...Object.values(cards.plugins), ...cards.templates]) assert.match(c.logo, /^<svg /);
  assert.deepEqual(cards.plugins['live-chat'].name, { vi: 'Chat khách', en: 'Customer conversations' }, 'named as its manifest does');
});

test('the release carries one cards.json with the team files inside, and the files beside it', async t => {
  const dist = await mkdtemp(join(tmpdir(), 'cards-')); t.after(() => rm(dist, { recursive: true, force: true }));
  const sums = await buildCards(root, dist, '9.9.9', catalog);
  const cards = JSON.parse(await readFile(join(dist, 'cards.json'), 'utf8'));
  assert.equal(cards.version, 1);
  // A team an older Soot cannot make (its plugin asks for a scope that Soot does not know) stands in a list only newer ones read.
  assert.deepEqual(cards.later.map(c => [c.id, c.scopes]), [['ideas', ['runs.read']]]);
  assert.ok(cards.templates.some(c => c.id === 'product') && !cards.templates.some(c => c.id === 'ideas'));
  const every = [...cards.templates, ...cards.later];
  for (const c of every) {
    assert.equal(c.team, undefined);
    assert.equal(await readFile(join(dist, `${c.id}_9.9.9.sootteam`), 'utf8'), c.file);
    const file = JSON.parse(c.file);
    assert.equal(file.sha256, createHash('sha256').update(JSON.stringify(file.team)).digest('hex'));
    assert.deepEqual(c.plugins, file.team.plugins);
  }
  assert.equal(sums.length, every.length + 1);
  // The whole list travels to the app in one answer.
  assert.ok(Buffer.byteLength(JSON.stringify(cards)) < 256 * 1024);
});

test('a card that does not say what it brings is refused', () => {
  const line = { vi: 'Một dòng', en: 'One line' }, group = 'web';
  assert.throws(() => checkPluginCard({ group, line, gives: [] }, 'x'), /1 to 4 lines/);
  assert.throws(() => checkPluginCard({ group, line: { vi: 'chỉ tiếng Việt' }, gives: [line] }, 'x'), /en is missing/);
  assert.throws(() => checkPluginCard({ group, line, gives: [line] }, 'x', ['week']), /every recurring command: week/);
});

test('a template names only what Soot Forge carries and steps the app knows', async () => {
  const bad = async change => { const c = await template(); change(c); return () => checkTemplate(c, 'product', ids, runs); };
  assert.throws(await bad(c => { c.team.plugins.push('machine-lead'); }), /not a plugin Soot Forge carries/);
  assert.throws(await bad(c => { c.team.plugins.push('nobody'); }), /not a plugin Soot Forge carries/);
  assert.throws(await bad(c => { c.setup.push({ do: 'pay', why: { vi: 'a', en: 'b' } }); }), /unknown or repeated step pay/);
  assert.throws(await bad(c => { c.team.blanks.push({ text: '(không có ở đâu)', kind: 'product' }); }), /is no blank of the team/);
  assert.throws(await bad(c => { c.team.soots.find(x => !c.team.entries.includes(x.id)).id = 'feedback'; }), /keeps this id for itself/);
  assert.throws(await bad(c => { c.team.icon = 'newspaper'; }), /draws no icon newspaper/);
  assert.throws(await bad(c => { c.team.soots[1].only.push('crm'); }), /the team has no crm/);
  assert.throws(await bad(c => { c.answers[0].blank = '(gì đó)'; }), /a blank and a plugin of the team/);
  assert.throws(await bad(c => { c.answers[0].plugin = 'crm'; }), /a blank and a plugin of the team/);
});

test('a job of a template is made from a recurring command of a plugin the team has', async () => {
  const c = await template();
  checkTemplate(c, 'product', ids, runs);
  assert.throws(() => checkTemplate(c, 'product', ids, runs.slice(1)), new RegExp(`no recurring command ${runs[0]}`));
  c.jobs[0].run = 'crm/follow-up';
  assert.throws(() => checkTemplate(c, 'product', ids, [...runs, 'crm/follow-up']), /no recurring command crm\/follow-up/);
});

test('a part of a template names only what the team has, and never takes the assistant that answers', async () => {
  const bad = async change => { const c = await template(); change(c); return () => checkTemplate(c, 'product', ids, runs); };
  assert.throws(await bad(c => { c.parts[0].soots.push('nobody'); }), /soots: the team has no nobody/);
  assert.throws(await bad(c => { c.parts[0].plugins.push('crm'); }), /plugins: the team has no crm/);
  assert.throws(await bad(c => { c.team.soots[0].mission = c.team.soots[0].mission.replace('## Marketing', '## Bài viết'); }), /sections: the team has no main\/Marketing/);
  assert.throws(await bad(c => { c.parts[0].jobs = [{ vi: 'khác', en: 'other' }]; }), /khác is not in/);
  assert.throws(await bad(c => { c.parts[0].soots.push('main'); }), /must stay/);
  assert.throws(await bad(c => { c.parts[1].id = c.parts[0].id; }), /a name of its own/);
  assert.throws(await bad(c => { c.parts[0].off = false; }), /off is true or absent/);
  assert.throws(await bad(c => { for (const p of c.parts) p.off = true; }), /one part is on/);
  assert.throws(await bad(c => { c.start.line.vi = 'Chuẩn bị đội.'; }), /its line holds a link/);
  assert.throws(await bad(c => { c.start.blank = '(tên sản phẩm)'; }), /its line holds a link/);
  assert.throws(await bad(c => { c.start.part = 'nobody'; }), /has no nobody/);
});

test('a changed team changes its digest', async () => {
  const { team } = await template(), before = JSON.parse(teamFile(team)).sha256;
  team.name = 'Tên khác';
  assert.notEqual(JSON.parse(teamFile(team)).sha256, before);
});

test('a plugin stands on one shelf, and says before the download what it asks of the machine', async () => {
  const { groups, plugins } = await readCards(root, catalog), line = { vi: 'a', en: 'a' };
  assert.throws(() => checkPluginCard({ group: 'nowhere', line, gives: [line] }, 'x', undefined, groups), /nowhere is not in cards\/groups\.json/);
  assert.throws(() => checkGroups([...groups, groups[0]]), /a name of its own/);
  // What only an operator uses is never offered to a team.
  assert.deepEqual(Object.keys(plugins).filter(id => groups.find(g => g.id === plugins[id].group).machine).sort(), ['chat-channels']);
  assert.deepEqual(plugins['live-chat'].facts, { needs: { chats: true }, tab: { label: { vi: 'Chat khách', en: 'Customer chats' }, icon: 'messages-square', order: 100 } });
  assert.deepEqual(plugins.product.facts.needs, { credentials: { DATA_POOL: { from: 'data_pool' } }, env: ['FACTORY_TEAM', 'PATH'], runtime: ['tasks.send', 'tasks.read'] });
  assert.equal(plugins.product.facts.on_host, true);
  assert.equal(plugins.research.facts.on_host, undefined);
  // A key's title is the plugin's own page's to say: only where it comes from travels.
  assert.deepEqual(factsOf({ needs: { credentials: { KEY: { from: 'workspace', title: 'x' }, TOKEN: { title: 'y' } } } }).needs, { credentials: { KEY: { from: 'workspace' }, TOKEN: {} } });
});
