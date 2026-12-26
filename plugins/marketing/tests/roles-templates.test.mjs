// Roles, settings and task templates of the plugin (Soot reads them from soot-plugin.json and commands/*.md; soot check proves
// the same on a real runtime). The radar role reads untrusted text at volume, so it can write a scored signal row and
// nothing that publishes, posts, claims or signs in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
const tools = new Map(plugin.tools.map(t => [t.name, t]));

test('roles: radar and desk name only tools the plugin has, and the settings it declares', () => {
  assert.deepEqual(Object.keys(plugin.roles).sort(), ['desk', 'radar']);
  for (const [name, role] of Object.entries(plugin.roles)) {
    assert.ok(role.tools.length > 0 && role.tools.length === new Set(role.tools).size, `${name}: tools once each`);
    for (const t of role.tools) assert.ok(tools.has(t), `${name}: ${t} is a tool of the plugin`);
    for (const s of role.settings ?? []) assert.ok(plugin.settings[s], `${name}: ${s} is a setting of the plugin`);
  }
});

test("each role holds every tool its own skills name", () => {
  const SKILLS = { desk: ['marketing-write', 'marketing-edit', 'marketing-publish', 'marketing-dispatch', 'marketing-browser-post', 'marketing-replies', 'marketing-video'], radar: ['marketing-radar', 'marketing-measure', 'marketing-research'] };
  for (const [role, skills] of Object.entries(SKILLS)) for (const s of skills) {
    const text = readFileSync(new URL(`../skills/${s}/SKILL.md`, import.meta.url), 'utf8');
    const named = [...new Set([...text.matchAll(/`([a-z][a-z_]+)[ `({]/g)].map(m => m[1]).filter(n => tools.has(n)))];
    assert.deepEqual(named.filter(n => !plugin.roles[role].tools.includes(n)), [], `${role}: ${s} names a tool the role lacks`);
  }
});

test('the radar role cannot publish, post, claim, sign in or touch the CMS', () => {
  const radar = plugin.roles.radar.tools;
  const banned = radar.filter(t => /^(cms_|social_|publish|release|claim|record$|fail$|due$|schedule$|page_action|channels_|answer$|pause$|item_save|draft_save|reply_save)/.test(t));
  assert.deepEqual(banned, []);
  assert.ok(!plugin.roles.radar.settings.includes('MARKETING_CLAIM_KEY'));
  // Every write the radar has stays in the plugin's own tables or reads a source; none takes the hub's publish path.
  for (const t of radar) if (tools.get(t).run.mode === 'write') assert.notEqual(tools.get(t).run.approval, 'operator', `${t}`);
  // The desk role is the general's: it publishes through approvals and posts through the signed claim.
  for (const t of ['publish_bundle', 'cms_autopublish', 'claim', 'record', 'fail', 'due', 'item_save', 'video_brief', 'video_import']) assert.ok(plugin.roles.desk.tools.includes(t), t);
});

test('settings: the hub and the claim key are one value per Nest, the product key one per product, all in the vault', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(plugin.settings).map(([k, s]) => [k, [s.sensitive, s.scope]])), {
    MARKETING_HUB: [true, 'nest'], MARKETING_CLAIM_KEY: [true, 'nest'], PRODUCT_AGENT_KEY: [true, 'product'],
  });
  // Tools keep reading them as {{cred:KEY}}: the runtime resolves a declared setting from its vault item.
  for (const key of Object.keys(plugin.settings)) assert.ok(plugin.tools.some(t => JSON.stringify(t.run).includes(`{{cred:${key}}}`)), key);
});

/** The front matter of a command file: just enough YAML for these files (scalars, one-line JSON inputs, a steps list). */
function front(text) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  assert.ok(m, 'front matter');
  const lines = m[1].split('\n');
  const out = { soot: {}, steps: [], body: m[2].trim() };
  let step = null;
  for (const line of lines) {
    let k;
    if ((k = /^description: (.+)$/.exec(line))) out.description = k[1];
    else if ((k = /^ {2}repeat: "(.+)"$/.exec(line))) out.soot.repeat = k[1];
    else if ((k = /^ {2}product: (\w+)$/.exec(line))) out.soot.product = k[1];
    else if ((k = /^ {4}- (plugin|tool): (.+)$/.exec(line))) { step = { [k[1]]: k[2] }; out.steps.push(step); }
    else if ((k = /^ {6}(plugin|tool|label|input_from): (.+)$/.exec(line))) step[k[1]] = k[2];
    else if ((k = /^ {6}input: (.+)$/.exec(line))) step.input = JSON.parse(k[1]);
  }
  return out;
}

test('task templates: each has a quoted cron, a product rule, and steps that name real tools with valid input', () => {
  const dir = new URL('../commands/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.md')).sort();
  for (const want of ['radar-daily', 'radar-week', 'seo-week', 'seo-refresh', 'blog-week', 'publish-week', 'post-due', 'video-week', 'video-import', 'text-daily', 'replies', 'week-review']) {
    assert.ok(files.includes(`${want}.md`), want);
  }
  for (const f of files) {
    const raw = readFileSync(new URL(f, dir), 'utf8');
    assert.match(f, /^[a-z0-9][a-z0-9_-]{0,63}\.md$/);
    assert.doesNotMatch(raw, /lohi|2novel|2found|trysoot/i, `${f}: no product of one company in the shared plugin`);
    const t = front(raw);
    assert.ok(t.description && t.body, f);
    assert.ok(['required', 'optional', 'none'].includes(t.soot.product), `${f}: product`);
    assert.equal(t.soot.repeat.trim().split(/\s+/).length, 5, `${f}: a five-field cron`);
    if (t.soot.product === 'required') assert.match(t.body, /\$\{product\}/, `${f}: a product template names its product`);
    for (const s of t.steps) {
      if (s.plugin && s.plugin !== 'marketing') continue;
      const tool = tools.get(s.tool);
      assert.ok(tool, `${f}: ${s.tool}`);
      const props = tool.parameters.properties ?? {};
      for (const key of Object.keys(s.input ?? {})) assert.ok(key in props, `${f}: ${s.tool} takes ${key}`);
    }
  }
});

test('seo-refresh sleeps while Search Console is not connected: the time of a failed read is not a reason to wake', async () => {
  const raw = readFileSync(new URL('../commands/seo-refresh.md', import.meta.url), 'utf8');
  assert.match(raw, /- tool: seo_brief/);
  assert.match(raw, /wake_when: \{path: queries, not_empty: true\}/);
  const { seo_brief } = await import('../tools/lib/ops.mjs');
  const rows = { settings: [{ key: 'gsc', value: { state: 'not_connected', at: '2027-01-01T00:00:00.000Z' } }] };
  const store = { query: async t => rows[t] ?? [], one: async t => (rows[t] ?? [])[0] ?? null };
  const got = await seo_brief({}, { store, now: Date.parse('2027-01-01T02:00:00Z') });
  assert.deepEqual(got.queries, []);
});
