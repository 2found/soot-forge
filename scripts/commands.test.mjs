// The task templates (commands/<name>.md) of every plugin: a Lead proposes the ones with a repeat to a new team, so a
// wrong cron, tool or wake rule means work a shop was promised and never gets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { missingTemplates } from './catalog.mjs';

const plugins = resolve(import.meta.dirname, '..', 'plugins');
const ids = readdirSync(plugins, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
const manifest = id => JSON.parse(readFileSync(join(plugins, id, 'soot-plugin.json'), 'utf8'));

/** Just enough YAML for these files; a line it does not know is an unknown key, which the runtime refuses. */
function parse(raw, at) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  assert.ok(m, `${at}: front matter`);
  const out = { steps: [], body: m[2].trim() };
  for (const line of m[1].split('\n')) {
    let k;
    if ((k = /^(description|argument-hint): (.+)$/.exec(line))) out[k[1]] = k[2];
    else if ((k = /^ {2}repeat: "(.+)"$/.exec(line))) out.repeat = k[1];
    else if ((k = /^ {2}product: (required|optional|none)$/.exec(line))) out.product = k[1];
    else if ((k = /^ {2}wake_when: \{(.+)\}$/.exec(line))) out.wake = k[1];
    else if ((k = /^ {4}- (plugin|tool): (.+)$/.exec(line))) out.steps.push({ [k[1]]: k[2] });
    else if ((k = /^ {6}(plugin|tool|label|input_from): (.+)$/.exec(line))) out.steps.at(-1)[k[1]] = k[2];
    else if ((k = /^ {6}input: (.+)$/.exec(line))) out.steps.at(-1).input = JSON.parse(k[1].replace(/([{,] *)([a-z_]+):/g, '$1"$2":'));
    else assert.match(line, /^(soot:| {2}steps:)$/, `${at}: unknown line ${line}`);
  }
  return out;
}

const templates = ids.flatMap(id => (existsSync(join(plugins, id, 'commands')) ? readdirSync(join(plugins, id, 'commands')) : []).map(file => {
  const raw = readFileSync(join(plugins, id, 'commands', file), 'utf8');
  return { id, file, at: `${id}/${file}`, raw, ...parse(raw, `${id}/${file}`) };
}));

test('each template has a five-field cron, a product rule and steps that name real tools with valid input', () => {
  for (const t of templates) {
    assert.match(t.file, /^[a-z0-9][a-z0-9_-]{0,63}\.md$/, t.at);
    assert.ok(t.description && t.body && t.product, t.at);
    assert.equal(t.repeat?.split(' ').length, 5, `${t.at}: cron`);
    assert.doesNotMatch(t.raw, /max_output_tokens/, t.at);
    if (!t.id.startsWith('lohi-')) assert.doesNotMatch(t.raw, /lohi|2novel|2found|trysoot/i, `${t.at}: no product of one company in a shared plugin`);
    for (const step of t.steps) {
      const tool = manifest(step.plugin ?? t.id).tools.find(x => x.name === step.tool);
      assert.ok(tool && step.label, `${t.at}: ${step.tool}`);
      for (const [key, value] of Object.entries(step.input ?? {})) {
        const rule = tool.parameters?.properties?.[key];
        assert.ok(rule, `${t.at}: ${step.tool} takes ${key}`);
        if (typeof value === 'number') assert.ok(value >= (rule.minimum ?? value) && value <= (rule.maximum ?? value), `${t.at}: ${key} in range`);
      }
      for (const key of tool.parameters?.required ?? []) assert.ok(step.input_from || key in (step.input ?? {}), `${t.at}: ${step.tool} needs ${key}`);
    }
  }
});

test('a template with steps says when a model wakes; only pure housekeeping never does', () => {
  // Steps with no wake_when never wake a model, so the text below them is read only after a failure.
  assert.deepEqual(templates.filter(t => t.steps.length && !t.wake).map(t => t.at).sort(), ['marketing/library-scan.md', 'voc/ledger-sweep.md']);
  for (const t of templates.filter(x => x.wake)) {
    assert.ok(t.steps.length, `${t.at}: wake_when needs steps`);
    assert.match(t.wake, /^(notify: true|path: [a-z_.]+, (equals: \S+|changed: true|not_empty: true))$/, t.at);
  }
});

test('a plugin that promises scheduled work has a template, or is known to only lend a step to another', async () => {
  const missing = [];
  for (const id of ids) if (await missingTemplates(join(plugins, id), manifest(id))) missing.push(id);
  // claude-code: `watch` runs in marketing's video-import. lohi-ops: its repeats are in deployment.fragment.json.
  // social-poster: the desk's post-due replaced its queue.
  assert.deepEqual(missing.sort(), ['claude-code', 'lohi-ops', 'social-poster']);

  const root = mkdtempSync(join(tmpdir(), 'forge-commands-'));
  try {
    writeFileSync(join(root, 'README.md'), '# X\n\n## Recurring tasks\n');
    assert.equal(await missingTemplates(root, {}), true);
    mkdirSync(join(root, 'commands'));
    writeFileSync(join(root, 'commands', 'a.md'), '---\ndescription: a\n---\nBy hand.\n');
    assert.equal(await missingTemplates(root, {}), true, 'a command nobody schedules is not one');
    writeFileSync(join(root, 'commands', 'b.md'), '---\ndescription: b\nsoot:\n  repeat: "0 8 * * 1"\n---\nWeekly.\n');
    assert.equal(await missingTemplates(root, {}), false);
    writeFileSync(join(root, 'README.md'), '# X\n\nAn 8-step sigma schedule.\n');
    rmSync(join(root, 'commands'), { recursive: true });
    assert.equal(await missingTemplates(root, {}), false, 'another meaning of schedule');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
