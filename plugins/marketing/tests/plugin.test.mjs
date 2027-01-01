import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { readSkills } from '../../../scripts/catalog.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const plugin = JSON.parse(readFileSync(join(root, 'soot-plugin.json'), 'utf8'));
const skills = await readSkills(root);
const tools = Object.fromEntries(plugin.tools.map(t => [t.name, t]));
const ajv = new Ajv({ strict: false, validateFormats: false });
const accepts = (tool, input) => ajv.compile(tools[tool].parameters)(input);

// The hub contract (2found.dev api, POST /api/hub/v1/tool) routes on these
// tool names; the browser poster's tools live in its own plugin.
const HUB = ['cms_list', 'cms_read', 'cms_save', 'cms_publish', 'social_channels', 'social_list', 'social_update', 'social_publish', 'social_record', 'radar_feeds', 'radar_scan', 'radar_items', 'radar_mark', 'content_stats'];
const READS = ['cms_list', 'cms_read', 'social_channels', 'social_list', 'radar_feeds', 'radar_items', 'content_stats'];

// Hubless mode adds the plugin's own tools (tests/hubless.test.mjs); the hub
// tools stay exactly as they were.
const OWN = ['slides_make', 'bundle_due', 'draft_save', 'check', 'schedule', 'due', 'claim', 'record', 'fail', 'pause', 'items', 'facts_sync', 'gsc_sync', 'seo_brief', 'page_view', 'page_action', 'channels_setup', 'raised', 'answer', 'replies_sync', 'reply_save', 'video_import', 'video_brief', 'video_job', 'campaign_save', 'campaign_report', 'plan', 'channels_probe', 'report', 'radar_read', 'signals_list', 'signals_mark', 'video_stats', 'inputs_health', 'text_due', 'library_scan', 'item_save', 'file_read', 'publish_bundle', 'release_due', 'cms_autopublish', 'social_queue', 'measure', 'geo_record'];

test('the plugin is one flat set: five role skills, three social skills, the video glue, the team setup, every hub tool once and the hubless tools', () => {
  assert.deepEqual(skills.map(s => s.name).sort(), ['marketing-browser-post', 'marketing-dispatch', 'marketing-edit', 'marketing-measure', 'marketing-publish', 'marketing-radar', 'marketing-replies', 'marketing-research', 'marketing-setup', 'marketing-video', 'marketing-write']);
  assert.deepEqual(plugin.tools.map(t => t.name).sort(), [...HUB, ...OWN].sort());
  assert.equal(new Set(plugin.tools.map(t => t.name)).size, HUB.length + OWN.length);
  assert.equal(plugin.capabilities, undefined);
  assert.equal(plugin.use, undefined);
  assert.deepEqual(plugin.needs.credentials.MARKETING_HUB.from ?? 'operator', 'operator');
});

test('a published post is a typed outcome, so the runtime lists it among the things made; a lead stays a count', () => {
  const kinds = Object.fromEntries(plugin.outcomes.map(o => [o.id, o.kind]));
  assert.equal(kinds.post_published, 'post');
  assert.equal(kinds.lead, undefined);
});

test('every hub tool forwards to the hub through the MARKETING_HUB binding and nothing else', () => {
  for (const name of HUB) {
    const t = tools[name];
    assert.equal(t.run.program, 'soot', name);
    assert.deepEqual(t.run.args, ['tool-forward', '--binding-env', 'MARKETING_HUB'], name);
    assert.deepEqual(t.run.secret_env, { MARKETING_HUB: '{{cred:MARKETING_HUB}}' }, name);
    assert.equal(t.run.resource, 'marketing_hub', name);
    assert.equal(t.run.stdin, 'context', name);
    assert.equal(t.run.mode, READS.includes(name) ? 'read' : 'write', name);
    assert.equal(t.parameters.additionalProperties, false, name);
    assert.ok(t.title && t.description, name);
  }
});

test('a site is any hub site id, so one plugin serves every team', () => {
  for (const site of ['acme', '2novel', 'my-shop']) assert.ok(accepts('cms_list', { site }), site);
  for (const site of ['Acme', '../x', 'a--b', '', 'x'.repeat(65)]) assert.ok(!accepts('cms_list', { site }), site);
  assert.ok(accepts('social_queue', { request_id: '7d0c7d55-1f7a-4d36-a2c2-6f0cba5ad2a1', channel: 'x', language: 'vi', text: 'Xin chào', source: { site: 'acme', slug: 'chuong-moi' } }));
});

test('content_stats takes an optional site and a bounded window', () => {
  assert.ok(accepts('content_stats', {}));
  assert.ok(accepts('content_stats', { site: 'acme', days: 30 }));
  for (const days of [0, 91, 1.5]) assert.ok(!accepts('content_stats', { days }), String(days));
  assert.ok(!accepts('content_stats', { visits: true }));
});

test('publishing still binds the reviewed revision', () => {
  assert.ok(!accepts('cms_publish', { site: 'acme', slug: 'a', title: 'A' }), 'revision is required');
  assert.ok(!accepts('social_publish', { id: 'SP-0000000A', channel: 'x', text: 't' }), 'expected_revision is required');
  // The hub checks a publish without posting (tool.preflight): dry runs and an approval card see why it would fail.
  for (const name of ['cms_publish', 'social_publish']) assert.equal(tools[name].run.preflight, true, name);
});

test('the plugin is product-neutral: brands live in each team\'s own skill', () => {
  const files = [join(root, 'soot-plugin.json'), ...skills.map(s => join(root, s.file)), ...readdirSync(join(root, 'tools/lib')).map(f => join(root, 'tools/lib', f)), join(root, 'page/app.js')];
  for (const file of files) {
    assert.ok(existsSync(file), file);
    assert.doesNotMatch(readFileSync(file, 'utf8'), /2found|2novel|lohi|trysoot|FOUND_HUB|found_hub/i, file);
  }
});

test('the role skills work on tasks, team tables and team memory', () => {
  const read = name => readFileSync(join(root, 'skills', `marketing-${name}`, 'SKILL.md'), 'utf8');
  assert.match(read('radar'), /`signals`/);
  assert.match(read('write'), /`content`[\s\S]*`review`/);
  assert.match(read('edit'), /learn/);
  assert.match(read('publish'), /report_blocker/);
  assert.match(read('measure'), /`visits`[\s\S]*null/);
  for (const name of ['radar', 'write', 'edit', 'measure']) assert.match(read(name), /team\.brief|team memory/, name);
});

// F3: a restart that cuts a `write` tool leaves its resource "result unknown" until a person settles it. The tools below
// only keep their own bookkeeping rows (attention, probe, plan stamps) and are safe to run again, but the runtime gives a
// `read` tool a read-only storage grant, so they cannot be `read` without losing that bookkeeping. They stay `write`
// until the runtime can declare a tool re-runnable; claim, record, fail and pause are real effects and stay writes
// for good. Pure reads are `read` today.
test('restart safety: re-runnable bookkeeping tools are listed, real effects stay writes, pure reads are reads', () => {
  const RERUNNABLE = ['due', 'plan', 'channels_probe', 'report', 'radar_read', 'signals_mark', 'check', 'schedule', 'facts_sync', 'gsc_sync'];
  const EFFECTS = ['claim', 'record', 'fail', 'pause', 'draft_save', 'reply_save', 'cms_publish', 'cms_autopublish', 'social_publish', 'social_record', 'campaign_save'];
  const PURE = ['items', 'seo_brief', 'signals_list', 'inputs_health', 'page_view'];
  for (const n of [...RERUNNABLE, ...EFFECTS]) assert.equal(tools[n].run.mode, 'write', n);
  for (const n of PURE) assert.equal(tools[n].run.mode, 'read', n);
  // claim is the one that needs the operator and its key; nothing in the re-runnable list may take a claim key.
  for (const n of RERUNNABLE) assert.ok(!tools[n].run.secret_env?.MARKETING_CLAIM_KEY, n);
  assert.equal(tools.claim.run.approval, 'operator');
});

test('every tool that reads the library gets MARKETING_ROOT from the operator', () => {
  // A tool without it falls back to no root in production while tests inject env directly (radar_read read no radar.json).
  for (const name of ['radar_read', 'measure', 'item_save', 'video_brief', 'gsc_sync', 'library_scan', 'file_read'])
    assert.equal(tools[name].run.secret_env?.MARKETING_ROOT, '{{cred:MARKETING_ROOT}}', name);
});
