// The manifest and the runner as the runtime sees them: roles name declared tools and settings, every
// ${user_config.KEY} is declared and a sensitive one stands only in secret_env, the task templates name this
// plugin's tools, and `node tools/sb.mjs <name> KEY=value…` answers over the plugin-storage HTTP contract.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fakeStore } from './fake-store.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const plugin = JSON.parse(readFileSync(`${root}soot-plugin.json`, 'utf8'));
const names = new Set(plugin.tools.map(t => t.name));

test('a role with a page view also carries the action the page buttons run', () => {
  for (const { id, data } of plugin.interface.miniapps) for (const [name, { tools }] of Object.entries(plugin.roles))
    assert.equal(tools.includes(data.actions.act.tool), tools.includes(data.queries.view.tool), `${name}: ${id}`);
});

test('roles grant declared tools and settings; read is built in', () => {
  for (const [name, role] of Object.entries(plugin.roles)) {
    assert.match(name, /^[a-z][a-z0-9_-]*$/);
    assert.ok(!['read', 'write', 'full', 'all'].includes(name), name);
    for (const t of role.tools) assert.ok(names.has(t), `${name}: ${t}`);
    for (const s of role.settings ?? []) assert.ok(plugin.settings[s], `${name}: ${s}`);
  }
  assert.deepEqual(Object.keys(plugin.roles).sort(), ['coordinator', 'loop', 'office']);
  assert.ok(!plugin.roles.coordinator.tools.includes('goals_watch'), 'the loop steps are the loop team\'s');
});

test('settings: every placeholder is declared, a sensitive one only in secret_env, defaults as the plan', () => {
  const placeholder = /\$\{user_config\.([A-Z_]+)\}/g;
  for (const t of plugin.tools) {
    for (const arg of t.run.args) for (const [, key] of arg.matchAll(placeholder)) {
      assert.ok(plugin.settings[key], `${t.name}: ${key}`);
      assert.ok(!plugin.settings[key].sensitive, `${t.name}: sensitive ${key} in args`);
    }
    for (const [envName, ref] of Object.entries(t.run.secret_env ?? {})) {
      const m = /^\$\{user_config\.([A-Z_]+)\}$/.exec(ref);
      assert.ok(m && plugin.settings[m[1]].sensitive, `${t.name}: ${envName}`);
    }
  }
  const s = plugin.settings;
  assert.deepEqual([s.CYCLE_WEEKS.default, s.MAX_PER_PROJECT.default, s.MAX_PER_TEAM.default, s.OPS_WARN_RATIO.default, s.APPROVE_TEAM_GOALS.default], [6, 3, 3, 0.3, 'person']);
  assert.deepEqual(s.APPROVE_TEAM_GOALS.options, ['person', 'lead']);
  assert.deepEqual([s.SCOREBOARD_URL.scope, s.SCOREBOARD_KEY.scope, s.SCOREBOARD_KEY.sensitive], ['product', 'product', true]);
  // Only what reads a product's address carries it and its key; the check-in reads the stored board.
  for (const t of plugin.tools) assert.equal(t.run.args.some(a => a.includes('SCOREBOARD_')), ['scoreboard_sync', 'board_read'].includes(t.name), t.name);
  assert.deepEqual(plugin.tools.filter(t => t.run.secret_env).map(t => t.name).sort(), ['board_read', 'scoreboard_sync']);
  assert.equal(plugin.tools.find(t => t.name === 'board_read').run.mode, 'read');
  // A page belongs to a team, not a product: a tool that reads a product setting is refused there (needs_product).
  for (const t of plugin.tools.filter(x => /_(view|action)$/.test(x.name))) for (const [, key] of JSON.stringify(t.run).matchAll(placeholder)) assert.notEqual(s[key].scope, 'product', `${t.name}: ${key}`);
});

test('the plugin asks for nothing: no env, no runtime scope, no credential, and no tool reads the environment', () => {
  assert.equal(plugin.needs, undefined);
  const code = readdirSync(`${root}tools/lib`).map(f => readFileSync(`${root}tools/lib/${f}`, 'utf8')).join('\n');
  assert.doesNotMatch(code, /process\.env|child_process/);
  const read = new Set([...code.matchAll(/\benv\??\.([A-Z_]+)\b/g)].map(m => m[1]));
  assert.deepEqual([...read].sort(), ['NORTH_STAR', 'SCOREBOARD_KEY', 'SOOT_PROJECT', 'SOOT_STORAGE_TOKEN', 'SOOT_STORAGE_URL']);
  // What an older installation already keeps must stay declared, or the update is refused.
  assert.deepEqual([plugin.storage.version, plugin.storage.tables.some(t => t.name === 'builds')], [6, true]);
});

const frontmatter = text => {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(text);
  assert.ok(m, 'frontmatter');
  return { head: m[1], body: m[2].trim() };
};

test('task templates: a quoted repeat, a product rule, steps of this plugin, wake_when only with steps', () => {
  const files = readdirSync(`${root}commands`).sort();
  assert.deepEqual(files, ['close-month.md', 'cycle-review.md', 'friday-checkin.md', 'goals-watch.md', 'handoff-events.md', 'monday-pulse.md', 'niche-recheck.md', 'opportunities-watch.md', 'opportunities-weekly.md', 'receivables-weekly.md', 'restock-weekly.md', 'review-weekly.md', 'scoreboard-weekly.md', 'team-result-weekly.md', 'weekly-commitment.md', 'weekly-digest.md']);
  for (const f of files) {
    const { head, body } = frontmatter(readFileSync(`${root}commands/${f}`, 'utf8'));
    assert.match(head, /^description: .+/m, f);
    assert.match(head, /^ {2}repeat: "[0-9*/, -]+"$/m, f);
    assert.match(head, /^ {2}product: (required|optional|none)$/m, f);
    const steps = [...head.matchAll(/^ {4}- tool: (\S+)$/gm)].map(m => m[1]);
    for (const s of steps) assert.ok(names.has(s), `${f}: ${s}`);
    assert.equal(/wake_when: \{notify: true\}/.test(head), steps.length > 0, `${f}: wake_when needs steps`);
    assert.ok(body.length > 40, f);
  }
  const goalsWatch = readFileSync(`${root}commands/goals-watch.md`, 'utf8');
  assert.match(goalsWatch, /- tool: goals_watch/);
  assert.match(readFileSync(`${root}commands/scoreboard-weekly.md`, 'utf8'), /product: required/);
});

test('skills are English and name only tools this plugin has', () => {
  const tool = /small-business_([a-z_]+)/g;
  for (const dir of readdirSync(`${root}skills`)) {
    const text = readFileSync(`${root}skills/${dir}/SKILL.md`, 'utf8');
    assert.match(text, new RegExp(`^---\\nname: ${dir}\\n`));
    for (const [, t] of text.matchAll(tool)) assert.ok(names.has(t), `${dir}: ${t}`);
  }
});

// The runner over HTTP: a plugin-storage server in front of the fake store.
const store = fakeStore();
const server = createServer(async (req, res) => {
  const [table, op] = req.url.split('/').slice(-2);
  let body = '';
  for await (const c of req) body += c;
  try {
    if (req.headers.authorization !== 'Bearer sps_test') { res.writeHead(401).end('{}'); return; }
    const out = await store.call(table, op, JSON.parse(body || '{}'));
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(out));
  } catch (e) {
    res.writeHead(e.code === 'conflict' ? 409 : 400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ code: e.code, error: e.message }));
  }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
after(() => server.close());
const storageUrl = `http://127.0.0.1:${server.address().port}/v1/plugin-storage`;

function runTool(name, ctx) {
  const t = plugin.tools.find(x => x.name === name);
  // The runtime fills the placeholders; one is left unset as the runtime leaves it.
  const args = t.run.args.map(a => a.replace('${user_config.CYCLE_WEEKS}', '4').replace('${user_config.MAX_PER_PROJECT}', ''));
  return new Promise(resolve => {
    const child = execFile('node', args, { cwd: root, env: { PATH: process.env.PATH, SOOT_STORAGE_URL: storageUrl, SOOT_STORAGE_TOKEN: 'sps_test' } }, (err, stdout) => resolve({ code: err?.code ?? 0, out: JSON.parse(stdout) }));
    child.stdin.end(JSON.stringify(ctx));
  });
}

test('the runner: stdin context in, one JSON out; a refusal is an error object with exit 0', async () => {
  const propose = await runTool('goal_propose', { soot: 'lead', project: 'shop', input: { level: 'cycle', title: 'Paying', start: '2026-12-21', guardrails: [{ ref: 'shop:refunds', good: 'down', limit: 5 }] } });
  assert.equal(propose.code, 0);
  assert.equal(propose.out.goal.status, 'draft');
  assert.equal(propose.out.goal.end, '2027-01-17', 'CYCLE_WEEKS=4 reached the tool');
  const refused = await runTool('goal_approve', { soot: 'lead', input: { id: propose.out.goal.id } });
  assert.equal(refused.code, 0);
  assert.equal(refused.out.error.code, 'approval_required');
  const approved = await runTool('goal_approve', { soot: 'lead', approval: { id: 'AP-9' }, input: { id: propose.out.goal.id } });
  assert.equal(approved.out.goal.status, 'active');
  const list = await runTool('goal_list', { soot: 'lead', project: 'shop', input: {} });
  assert.deepEqual([list.out.total, list.out.rules.cycle_weeks, list.out.rules.max_per_project], [1, 4, 3]);
});
