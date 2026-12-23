import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RUNTIME_PLUGINS } from './catalog.mjs';
import { readTeams, validateTeam, refPlugin, refTools, refRole } from './teams.mjs';

const root = new URL('..', import.meta.url).pathname;
const pluginTool = (plugin, name) => JSON.parse(readFileSync(new URL(`../plugins/${plugin}/soot-plugin.json`, import.meta.url), 'utf8')).tools.find(t => t.name === name);
const source = id => JSON.parse(readFileSync(new URL(`../teams/${id}/team.source.json`, import.meta.url), 'utf8'));

const STANDARD = ['business', 'growth', 'support', 'operations'];
const DEPRECATED = { 'marketing-team': 'growth', 'support-team': 'support', 'team-insight': 'business', 'team-marketing': 'growth', 'team-financial': 'business', 'team-op': 'operations', 'finance': 'business' };

test('the catalog lists the five standard teams first, then the utilities, then the deprecated ids; every template validates', async () => {
  const catalog = await readTeams(root);
  assert.deepEqual(catalog.teams.map(g => g.id), [...STANDARD, 'workshop', 'society-sim', 'server-watch', ...Object.keys(DEPRECATED)]);
  for (const id of [...STANDARD, 'workshop', 'server-watch', ...Object.keys(DEPRECATED)]) {
    const t = source(id);
    assert.equal(t.api_version, STANDARD.includes(id) || ['workshop','finance'].includes(id) || id.startsWith('team-') ? 'soot/team-template/v3' : 'soot/team-template/v2');
        assert.equal(t.root, id === 'growth' ? 'marketing' : '', `${id} asks for its Đầu mối, except growth: the Marketing Soot is its Đầu mối`);
    assert.match(t.members[0].soul, /Đầu mối/, `${id}/${t.members[0].id} knows what to do as the team's Đầu mối`);
    for (const m of t.members) {
      assert.doesNotMatch(`${m.soul} ${m.mission} ${t.description}`, /Kamaji|\bthe lead\b/, `${id}/${m.id}: the Lead is in no team`);
    }
    // growth asks nothing: the Marketing desk's setup is the one place a product is entered (re-audit N2).
    if (id === 'growth') assert.equal(t.inputs, undefined, 'growth asks no brief');
    else assert.ok(t.inputs.some(i => i.confirm), `${id} confirms something before proposing`);
    for (const p of t.profiles) assert.deepEqual(Object.keys(p.members).sort(), t.members.map(m => m.id).sort(), `${id}/${p.id}`);
  }
});

test('the Đầu mối of every current template can make a Nest screen: it selects soot-nest, which the runtime provides', async () => {
  assert.ok(RUNTIME_PLUGINS.includes('soot-nest'), 'soot-nest ships with the Soot runtime (>= 0.22.0)');
  for (const id of [...STANDARD, 'workshop', 'server-watch']) {
    const t = source(id);
    // support's Đầu mối is the desk, which reads what customers wrote: it holds the ledger and no screen tools.
    assert.equal(t.members[0].plugins.includes('soot-nest'), id !== 'support', `${id}/${t.members[0].id}`);
    assert.doesNotThrow(() => validateTeam(t), id);
  }
  // A template ships no archive of a plugin the runtime provides: the runtime refuses to install it.
  for (const { id } of (await readTeams(root)).teams) assert.ok(!source(id).plugins.some(p => RUNTIME_PLUGINS.includes(p.id)), `${id} ships no runtime plugin`);
  assert.ok(source('workshop').members.every(m => m.plugins.includes('soot-nest')), 'the builder talks to the founder on their own computer');
});

test('templates carry no credentials, grants or approvals', () => {
  for (const id of [...STANDARD, ...Object.keys(DEPRECATED)]) {
    const raw = readFileSync(new URL(`../teams/${id}/team.source.json`, import.meta.url), 'utf8');
    assert.doesNotMatch(raw, /service_token|"token"|approvals|host_use|host_plugins|access"/, id);
  }
});

test('server-watch: one server-care Soot, a paused daily cron job, remediation held for an operator', async () => {
  const t = validateTeam(source('server-watch'));
  assert.deepEqual(t.members.map(m => m.id), ['care']);
  assert.ok(t.members[0].plugins.includes('server-care'));
  assert.equal(t.schedules.length, 1);
  assert.equal(t.schedules[0].paused, true);
  assert.equal(t.schedules[0].cron, '0 7 * * *');
  assert.equal(t.schedules[0].every, undefined);
  const plugin = JSON.parse(readFileSync(new URL('../plugins/server-care/soot-plugin.json', import.meta.url), 'utf8'));
  assert.equal(plugin.tools.find(x => x.name === 'remediate').run.approval, 'operator');
  assert.ok(plugin.outcomes.some(o => o.id === 'alert_triaged'));
  const bad = (change, why) => assert.throws(() => validateTeam(change(structuredClone(t))), undefined, why);
  bad(x => { x.schedules[0].every = '24h'; return x; }, 'every and cron together');
  bad(x => { delete x.schedules[0].cron; return x; }, 'neither every nor cron');
  bad(x => { x.schedules[0].cron = '0 7 * *'; return x; }, 'a four-field cron');
  bad(x => { x.schedules[0].paused = 'yes'; return x; }, 'paused is a boolean');
});

test('v2 fields are refused on v1, and v2 is checked like the runtime checks it', () => {
  const v2 = source('marketing-team');
  const bad = (change, why) => assert.throws(() => validateTeam(change(structuredClone(v2))), undefined, why);
  bad(t => ({ ...t, api_version: 'soot/team-template/v1' }), 'v1 with inputs');
  bad(t => { t.root = ''; t.api_version = 'soot/team-template/v1'; delete t.inputs; delete t.profiles; delete t.schedules; return t; }, 'v1 without a root');
  bad(t => { delete t.profiles[0].members.editor; return t; }, 'a profile must name every member');
  bad(t => { t.profiles[0].members.radar.tier = 'imagen'; return t; }, 'a member tier is a language tier');
  bad(t => { t.profiles[0].schedules = ['nope']; return t; }, 'an unknown schedule');
  bad(t => { t.schedules[0].every = '30m'; return t; }, 'a cycle shorter than an hour');
  bad(t => { t.schedules[0].at = '24:00'; return t; }, 'a bad clock');
  bad(t => { t.schedules[0].timezone = 'Asia/Ho_Chi_Minh'; delete t.schedules[0].at; return t; }, 'a timezone without a time');
  bad(t => { t.inputs.push({ ...t.inputs[0] }); return t; }, 'a repeated input');
  bad(t => { t.inputs[0].secret = true; return t; }, 'an unknown input field');
  bad(t => { t.members[0].plugins.push('not-a-dependency'); return t; }, 'a member selects a dependency of the template');
  bad(t => { t.members[0].plugins = ['marketing', 'marketing:read']; return t; }, 'a plugin once per member');
  bad(t => { t.members[0].use = []; return t; }, 'use is retired');
  assert.doesNotThrow(() => validateTeam(structuredClone(v2)));
});

test('marketing-team is hubless and asks for publish approval, required by default', () => {
  const t = validateTeam(source('marketing-team'));
  const raw = readFileSync(new URL('../teams/marketing-team/team.source.json', import.meta.url), 'utf8');
  assert.doesNotMatch(raw, /MARKETING_HUB|hub/i, 'no hub bindings or hub missions');
  const ask = t.inputs.find(i => i.id === 'publish_approval');
  assert.ok(ask?.confirm, 'publish_approval is confirmed before proposing');
  assert.match(ask.ask, /Mặc định là required/, 'the default is required');
  assert.match(ask.ask, /none:.*marketing_claim là auto/, 'only none relaxes the claim');
  assert.deepEqual(t.bindings.map(b => [b.member, b.name]), [['editor', 'MARKETING_CLAIM_KEY'], ['editor', 'PRODUCT_ADMIN_KEY']]);
  assert.match(t.members.find(m => m.id === 'editor').mission, /marketing_claim/);
  const plugin = JSON.parse(readFileSync(new URL('../plugins/marketing/soot-plugin.json', import.meta.url), 'utf8'));
  assert.equal(plugin.tools.find(x => x.name === 'claim').run.approval, 'operator', 'approval on unless the host says auto');
  const lohi = JSON.parse(readFileSync(new URL('../examples/lohi-marketing/deployment.example.json', import.meta.url), 'utf8'));
  assert.equal(lohi.grants.approvals.marketing_claim, 'auto', 'the Lohi recipe is publish_approval none');
});

test('company team teams: one team per team, roles by job, no private content table, lean budgets below the old ceiling', () => {
  const g = Object.fromEntries(STANDARD.map(id => [id, validateTeam(source(id))]));
  assert.deepEqual(g.business.members.map(m => m.id), ['analyst'], 'business is the analyst alone: the radar moved to growth');
  assert.deepEqual(g.growth.members.map(m => m.id), ['marketing', 'researcher'], 'one general Soot does the work, one reads the market and the numbers');
  assert.deepEqual(g.support.members.map(m => m.id), ['desk', 'support', 'reception', 'librarian'], 'the desk is the general Soot; a Soot cannot be its own feedback desk, a public web chat gets its own member, and the librarian keeps the public facts');
  assert.deepEqual(g.operations.members.map(m => m.id), ['curator', 'moderator', 'catalog-exec'], 'the general Soot also watches the products\' health');
  const general = g.growth.members.find(m => m.id === 'marketing'), researcher = g.growth.members.find(m => m.id === 'researcher');
  assert.match(researcher.mission, /radar/i, 'the researcher watches the radar');
  assert.deepEqual(g.growth.root, 'marketing');
  assert.deepEqual(g.growth.bindings.map(b => [b.member, b.name]), [['marketing', 'MARKETING_CLAIM_KEY']], 'the claim key belongs to the member that claims');
  const analystPlugins = g.business.members[0].plugins;
  assert.deepEqual(analystPlugins.map(refPlugin), ['small-business', 'marketing', 'soot-nest'], 'the analyst reads the market, it does not collect it');
  assert.deepEqual(refTools(analystPlugins[1]), ['campaign_report']);
  for (const t of ['decide', 'goal_approve', 'goals_import', 'history_import']) assert.ok(!refTools(analystPlugins[0]).includes(t), `${t} is a person's: the analyst does not hold it`);
  assert.deepEqual(g.business.schedules.find(s => s.id === 'scoreboard').then.map(x => x.tool), ['goals_checkin'], 'the morning chain reads the board, then checks the goals in');
  assert.doesNotMatch(JSON.stringify(g.business), /radar_read/, 'business carries no radar');
  assert.ok(g.business.schedules.some(s => s.id === 'monday-report' && s.member === 'analyst'), 'the Monday report, money included, is the analyst\'s');
  assert.ok(g.business.schedules.some(s => s.tool?.name === 'goals_watch'), 'draft goals raise their card every morning');
  assert.match(g.business.members[0].mission, /read-only|chỉ đọc/i, 'money is read-only');
  assert.match(g.business.members[0].mission, /goal that is behind[\s\S]*At most one mail per team per week/, 'a team that is behind hears it once a week');
  // growth is generic: no product is named in it, and the desk's tool-only cycles run without a model turn.
  const growthRaw = readFileSync(new URL('../teams/growth/team.source.json', import.meta.url), 'utf8');
  assert.doesNotMatch(growthRaw, /lohi|2novel|2found|trysoot|-brand"|radar-lohi|publish_approval|site hub|marketing hub/i, 'no product, brand plugin or hub wording in growth');
  // The desk's setup is the one place a product is entered: no product or voice question in the wizard, no mission
  // or cycle reading one from the brief, and the card says where the first product goes.
  assert.equal(g.growth.inputs, undefined, 'the wizard asks no product question');
  assert.doesNotMatch(JSON.stringify([g.growth.members, g.growth.schedules]), /brief\.(product|voice)|\{\{\s*(product|voice)/, 'nothing reads a product from the brief');
  assert.match(g.growth.description, /Mở bàn Marketing để thêm sản phẩm đầu tiên/);
  // Nest's wizard says "Mẫu cần <purpose> cho Marketing" and "Kết nối <purpose> cho Marketing": a short phrase, no sentence of its own.
  const purpose = g.growth.bindings[0].purpose;
  assert.ok([...purpose].length <= 60, purpose);
  assert.doesNotMatch(purpose, /[.;:]|Nest|Kho khóa|chat|^[A-ZĐ]/, 'a lower-case phrase that fits inside the wizard\'s sentence');
  assert.deepEqual(g.growth.default, [], 'the Marketing Soot is the root, so the wizard asks for no Đầu mối');
  assert.match(g.growth.description, /thẻ duyệt trong Cần bạn/, 'the card says publishing already asks the founder');
  // The template's schedules are the marketing plugin's own task templates: same time, same tool, same input.
  assert.deepEqual(g.growth.schedules.map(s => s.id), ['post-due', 'release', 'replies', 'library-scan', 'video-import', 'radar-daily', 'measure-daily', 'week-review'], 'the runtime caps a template at 8 schedules');
  const templateOf = { release: 'release-due' };
  for (const s of g.growth.schedules) {
    const cmd = readFileSync(new URL(`../plugins/marketing/commands/${templateOf[s.id] ?? s.id}.md`, import.meta.url), 'utf8');
    assert.equal(s.cron, /^ {2}repeat: "(.+)"$/m.exec(cmd)[1], `${s.id} runs when the plugin's template does`);
    assert.deepEqual([...cmd.matchAll(/^ {4,6}(?:- )?tool: (\S+)$/gm)].map(m => m[1]), s.tool ? [s.tool.name, ...(s.then ?? []).map(x => x.tool)] : [], `${s.id} runs the template's tools`);
    assert.deepEqual([...cmd.matchAll(/^ {6}input: (\{.*\})$/gm)].map(m => JSON.parse(m[1])), s.tool && Object.keys(s.tool.input).length ? [s.tool.input] : [], `${s.id} passes the template's input`);
  }
  assert.deepEqual(g.growth.schedules.filter(s => !s.tool).map(s => [s.id, s.member]), [['week-review', undefined]], 'the one model cycle runs on the Đầu mối');
  assert.deepEqual(g.growth.profiles.find(p => p.id === 'lean').schedules, g.growth.schedules.map(s => s.id), 'the lean profile keeps every cycle: the tool ones cost no model turn');
  // Each member takes one role of the marketing plugin; the radar cannot post, claim or publish.
  assert.deepEqual([general, researcher].map(m => refRole(m.plugins[0])), ['desk', 'radar']);
  const radarTools = JSON.parse(readFileSync(new URL('../plugins/marketing/soot-plugin.json', import.meta.url), 'utf8')).roles.radar.tools;
  for (const t of ['claim', 'record', 'draft_save', 'schedule', 'publish_bundle', 'cms_publish', 'reply_save']) assert.ok(!radarTools.includes(t), `the radar does not hold ${t}`);
  assert.deepEqual(general.plugins.slice(1), ['writing', 'research', 'claude-code', 'browser-use', 'soot-nest']);
  assert.deepEqual(researcher.plugins, ['marketing:radar', 'research'], 'the radar reads strangers\' text: no browser, no coding agent');
  assert.ok(!JSON.stringify([g.growth.members, g.growth.schedules]).includes('max_output_tokens'), 'no output cap anywhere');
  // Plugins declare needs, never schedules or grants: every plugin the template ships is a catalog plugin.
  assert.deepEqual(g.growth.plugins.map(p => p.id), ['marketing', 'writing', 'research', 'browser-use', 'claude-code']);
  assert.match(general.mission, /products\.json[\s\S]*brand\.md/, 'missions read the desk setup');
  assert.match(g.operations.members[0].mission, /Routing team mail[\s\S]*Catalog Exec[\s\S]*Moderator/, 'the general Soot hands work to its owner');
  assert.doesNotMatch(JSON.stringify(g.operations), /translate_start|translate_step|"operator"/, 'the api translates; nobody here starts a translation');
  // The reception is a public-facing Soot: the customer chat skills only, no account tools; the desk sorts the feedback.
  assert.deepEqual(g.support.members.find(m => m.id === 'reception').plugins, ['live-chat']);
  // support is generic: no product, brand or product-specific plugin is named in it.
  const supportRaw = readFileSync(new URL('../teams/support/team.source.json', import.meta.url), 'utf8');
  assert.doesNotMatch(supportRaw, /lohi|2novel|2found|trysoot|Lạc Phong|-brand"|-cs"|-knowledge"/i, 'no product, brand or product plugin in support');
  const desk = g.support.members.find(m => m.id === 'desk'), supporter = g.support.members.find(m => m.id === 'support');
  assert.match(desk.mission, /desk-ledger[\s\S]*voc_ledger_/, 'the desk files every note in the voc ledger by its skill');
  assert.doesNotMatch(desk.mission, /create_table|`support`/, 'no soot-level data table for the ledger any more');
  const sweep = g.support.schedules.find(s => s.id === 'desk-sweep');
  assert.deepEqual([sweep.member, sweep.cron, sweep.tool, sweep.wake_when, sweep.then], ['desk', '20 * * * *', { input: {}, name: 'ledger_sweep', plugin: 'voc' }, undefined, undefined], 'an hourly tool-only sweep that never wakes a model');
  assert.match(supporter.mission, /money, an account or a policy[\s\S]*customer asks\s+for a person/, 'only money, account, policy or the customer\'s ask goes to a person');
  assert.match(supporter.mission, /never handed over: record it with\s+`record_feedback` kind `bug`/, 'a bug is recorded for engineering, never handed over');
  assert.match(supporter.mission, /Promise an email follow-up, a call back or "we'll get back to you"/, 'no email follow-up promise');
  // The librarian is built only from Forge plugins; its review, twice a week, is a model run the Đầu mối hands to it.
  const librarian = g.support.members.find(m => m.id === 'librarian');
  assert.deepEqual(librarian.plugins, ['librarian', 'research', 'data-pool']);
  assert.match(librarian.mission, /data_pool\.librarian/, 'the host names it so knowledge gaps reach it');
  const review = g.support.schedules.find(s => s.id === 'librarian-review');
  assert.equal(review.cron, '0 14 * * 1,4');
  assert.equal(review.tool, undefined);
  assert.deepEqual(g.support.profiles.find(p => p.id === 'lean').schedules, ['support-digest', 'desk-sweep', 'librarian-review']);
  // operations: the health check is tool-first and wakes the general Soot only when the state changes, so a card never stops it.
  const health = g.operations.schedules.find(s => s.id === 'ops-health');
  assert.deepEqual([health.member, health.tool, health.wake_when], ['curator', { input: {}, name: 'check', plugin: 'health' }, { changed: true, path: 'summary' }]);
  const lean = Object.values(g).flatMap(x => Object.values(x.profiles.find(p => p.id === 'lean').members));
  assert.ok(lean.every(m => ['lite', 'flash'].includes(m.tier)));
  const leanTeams = Object.fromEntries(STANDARD.map(id => [id, g[id].profiles.find(p => p.id === 'lean').team_daily_tokens]));
  assert.deepEqual(leanTeams, { business: 130000, growth: 400000, support: 500000, operations: 400000 });
  const bad = fn => assert.throws(() => validateTeam(fn(structuredClone(g.business))));
  bad(x => { x.members[0].plugins = ['marketing', 'nope']; return x; });
  bad(x => { x.profiles[0].members.analyst.tier = 'huge'; return x; });
  bad(x => { x.profiles[0].members.radar = { tier: 'lite', daily_tokens: 1 }; return x; });
});

const TEAMS = STANDARD;
const roleTools = ref => JSON.parse(readFileSync(new URL(`../plugins/${refPlugin(ref)}/soot-plugin.json`, import.meta.url), 'utf8')).roles?.[refRole(ref)]?.tools ?? [];

test('v3: the team templates carry no retired contract, a team budget per profile and member tool-chain schedules', () => {
  for (const id of TEAMS) {
    const t = validateTeam(source(id));
    assert.equal(t.api_version, 'soot/team-template/v3', id);
    assert.equal(t.contract, undefined, `${id}: the contract is retired; profiles carry the budget`);
    assert.equal(t.root, id === 'growth' ? 'marketing' : '', `${id}: the installer names the Đầu mối (growth: always the Marketing Soot)`);
    for (const p of t.profiles) {
      assert.ok(p.team_daily_tokens >= Object.values(p.members).reduce((n, m) => n + m.daily_tokens, 0), `${id}/${p.id}: the team budget holds its members' caps`);
    }
    const lean = t.profiles.find(p => p.id === 'lean');
    assert.equal(lean.team_daily_tokens, Object.values(lean.members).reduce((n, m) => n + m.daily_tokens, 0), `${id}: lean team budget = sum of member caps`);
  }
});

test('v3: every tool a chain calls exists in its plugin, is granted to the member that runs it and is not a write by a read-only member', () => {
  for (const id of [...TEAMS, 'workshop']) {
    const t = source(id);
    for (const s of (t.schedules ?? []).filter(x => x.tool)) {
      const member = t.members.find(m => m.id === s.member);
      for (const step of [{ plugin: s.tool.plugin, tool: s.tool.name }, ...(s.then ?? []).map(x => ({ plugin: x.plugin, tool: x.tool }))]) {
        const tool = pluginTool(step.plugin, step.tool);
        assert.ok(tool, `${id}/${s.id}: ${step.plugin}.${step.tool} exists`);
        const ref = member.plugins.find(r => refPlugin(r) === step.plugin);
        assert.ok(ref, `${id}/${s.id}: ${member.id} selects ${step.plugin}`);
        if (ref.endsWith(':read')) assert.equal(tool.run.mode, 'read', `${id}/${s.id}: ${step.tool} is read for a read-only selection`);
        const only = refTools(ref) ?? (refRole(ref) ? roleTools(ref) : null);
        if (only) assert.ok(only.includes(step.tool), `${id}/${s.id}: ${step.tool} is in the member's allow-list`);
      }
    }
    for (const m of t.members) for (const ref of m.plugins) {
      for (const name of refTools(ref) ?? []) assert.ok(pluginTool(refPlugin(ref), name), `${id}: ${m.id} narrows to a real tool ${name}`);
      if (refRole(ref)) assert.ok(roleTools(ref).length, `${id}: ${m.id} takes a real role ${ref}`);
    }
  }
});

test('v3 fields are refused where the runtime refuses them', () => {
  const t = source('business');
  const bad = (change, why) => assert.throws(() => validateTeam(change(structuredClone(t))), undefined, why);
  bad(x => ({ ...x, contract: { version: 'team-contract/v1', budget: { daily_tokens: 1 } } }), 'a retired contract');
  bad(x => ({ ...x, api_version: 'soot/team-template/v2' }), 'a tool chain on v2');
  bad(x => { delete x.schedules[1].member; return x; }, 'a chain nobody runs: the lead holds none of the team plugins');
  bad(x => { x.schedules[1].member = 'nobody'; return x; }, 'a chain run by a non-member');
  bad(x => { x.members[1].plugins = ['marketing:tools=signals_list']; return x; }, 'a chain tool outside the member allow-list');
  bad(x => { x.members[1].plugins = ['small-business']; return x; }, 'a chain plugin the member does not select');
  bad(x => { x.schedules[1].tool.plugin = 'writing'; return x; }, 'a chain plugin the template does not ship');
  bad(x => { x.schedules[1].then = Array(9).fill({ plugin: 'marketing', tool: 'plan' }); return x; }, 'more than eight steps');
  bad(x => { x.schedules[1].then = [{ plugin: 'marketing', tool: 'plan', input_from: 'elsewhere' }]; return x; }, 'input_from other than previous');
  bad(x => { x.schedules[1].wake_when = { changed: true }; return x; }, 'changed without the path it compares');
  bad(x => { x.profiles[0].team_daily_tokens = -1; return x; }, 'a negative team budget');
  bad(x => { x.members[1].plugins = ['marketing:tools=Radar-Read']; return x; }, 'a malformed tool list');
});

test('the built catalog says which templates ask for a Đầu mối (root "")', async () => {
  const { buildLocalTeams } = await import('./support/local-teams.mjs');
  const { mkdtemp, rm, readFile: read } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const work = await mkdtemp(join(tmpdir(), 'forge-teams-root-'));
  try {
    const dist = await buildLocalTeams(root, join(work, 'dist'));
    const built = JSON.parse(await read(join(dist, 'teams.json'), 'utf8'));
    const byId = Object.fromEntries(built.teams.map(g => [g.id, g]));
    assert.equal(byId['marketing-team'].root, '', 'no root: the installer picks the Đầu mối');
    assert.equal(byId['society-sim'].root, 'analyst');
  } finally { await rm(work, { recursive: true, force: true }); }
});

// ---- the standard set: one Đầu mối each ------------------------------------

test('standard teams: each names its entries, the Đầu mối first', async () => {
  const catalog = await readTeams(root);
  const by = Object.fromEntries(catalog.teams.map(g => [g.id, g]));
  assert.deepEqual(Object.fromEntries(STANDARD.map(id => [id, by[id].entries])), { business: ['analyst'], growth: ['marketing'], support: ['desk', 'support', 'reception', 'librarian'], operations: ['curator', 'moderator', 'catalog-exec'] });
  assert.deepEqual(STANDARD.map(id => by[id].name), ['Business', 'Growth', 'Support', 'Operations'], 'English team names');
  // A template written for 2found's own products is marked Thử nghiệm · Nội bộ in the gallery; only growth is generic.
  assert.deepEqual(STANDARD.filter(id => by[id].audience !== 'internal'), ['growth']);
  for (const id of ['business', 'support', 'operations', 'workshop']) assert.equal(by[id].stability, 'experimental', id);
  // Only the entry teams that take chats list more than one entry: a member that is not an entry cannot be chatted to (2agent conversation.resolveTeam).
  assert.deepEqual(STANDARD.filter(id => by[id].entries.length > 1), ['support', 'operations']);
  for (const id of STANDARD) assert.ok(by[id].entries.every(e => source(id).members.some(m => m.id === e)), id);
  // The first member of a standard template is its Đầu mối (the compiler's mirror and the runtime's adopt order read it).
  for (const id of STANDARD) assert.equal(source(id).members[0].id, by[id].entries[0], `${id}: the first member is the Đầu mối`);
});

test('deprecated ids stay installable unchanged and name the template that replaces them', async () => {
  const catalog = await readTeams(root);
  for (const [old, now] of Object.entries(DEPRECATED)) {
    const e = catalog.teams.find(g => g.id === old), t = validateTeam(source(old));
    assert.equal(e.stability, 'deprecated', old);
    assert.equal(e.replaced_by, now, old);
    assert.ok(STANDARD.includes(now), `${old} is replaced by a standard team`);
    assert.match(t.description, new RegExp(`^Deprecated, use \`${now}\``), old);
  }
});

test('the catalog refuses an unknown field, a foreign entry and an unmatched replaced_by', async () => {
  const { mkdtemp, cp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'forge-catalog-'));
  try {
    await cp(join(root, 'teams'), join(dir, 'teams'), { recursive: true });
    const base = JSON.parse(readFileSync(join(root, 'teams.json'), 'utf8'));
    const refuses = async (change, why) => {
      const c = structuredClone(base); change(c.teams);
      await writeFile(join(dir, 'teams.json'), JSON.stringify(c));
      await assert.rejects(readTeams(dir), undefined, why);
    };
    await writeFile(join(dir, 'teams.json'), JSON.stringify(base));
    await readTeams(dir);
    await refuses(g => { g[0].parts = ['value']; }, 'a retired field');
    await refuses(g => { g[0].entries = ['nobody']; }, 'an entry that is not a member');
    await refuses(g => { g.find(x => x.id === 'team-op').replaced_by = 'team-insight'; }, 'replaced by a deprecated template');
    await refuses(g => { delete g.find(x => x.id === 'team-op').replaced_by; }, 'deprecated without a replacement');
    await refuses(g => { g[0].replaced_by = 'growth'; }, 'replaced_by on a live template');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('workshop: one builder on a computer with a coding agent; it pulls, and it neither posts nor makes videos', async () => {
  const w = validateTeam(source('workshop'));
  const entry = (await readTeams(root)).teams.find(g => g.id === 'workshop');
  assert.deepEqual(w.members.map(m => m.id), ['builder']);
  assert.deepEqual(entry.entries, ['builder']);
  const [builder] = w.members;
  assert.deepEqual(builder.plugins, ['small-business:builder', 'toolbox', 'soot-nest', 'lohi-ops:tools=catalog_jobs_pull,catalog_job_run,catalog_job_report,crawl_watch,radar_scan', 'claude-code'], 'the builder pulls approved work');
  assert.match(builder.mission, /yes \(Làm\) on the Kinh doanh page is the approval/);
  assert.match(builder.mission, /Posts and videos belong to the growth team/);
  assert.deepEqual(roleTools('small-business:builder'), ['builds_pull', 'team_watch']);
  assert.deepEqual(w.schedules.map(s => s.id), ['builds-pull', 'builds-watch', 'ops-crawl-watch', 'ops-catalog-jobs-pull', 'ops-radar-scan']);
  assert.deepEqual(w.bindings, [], 'no publishing key on the workshop');
  assert.match(w.description, /Claude Code/, 'it says it needs a coding agent');
  const bad = fn => assert.throws(() => validateTeam(fn(structuredClone(w))));
  bad(x => { x.schedules[0].member = 'poster'; return x; });
  bad(x => { x.members[0].plugins = ['small-business:tools=team_watch']; return x; });
});
