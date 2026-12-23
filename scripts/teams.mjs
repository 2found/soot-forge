import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { archivePlugin } from './archive.mjs';
import { safePath, RUNTIME_PLUGINS } from './catalog.mjs';

export async function readTeams(root) {
  const catalog = JSON.parse(await readFile(join(root, 'teams.json'), 'utf8'));
  if (catalog.version !== 1 || catalog.repository !== '2found/soot-forge' || !Array.isArray(catalog.teams) || catalog.teams.length > 64 || Object.keys(catalog).some(k => !['version', 'repository', 'teams'].includes(k))) throw new Error('Invalid team catalog');
  const ids = new Set();
  for (const entry of catalog.teams) {
    if (!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(entry.id) || ids.has(entry.id) || Object.keys(entry).some(k => !['id','name','description','source','stability','audience','entries','replaced_by'].includes(k)) || !stability(entry)) throw new Error('Invalid team entry'); ids.add(entry.id);
    if (entry.source !== `teams/${entry.id}/team.source.json`) throw new Error('Invalid team source');
    const template = JSON.parse(await readFile(join(root, safePath(entry.source)), 'utf8'));
    validateTeam(template);
    if (entry.id !== template.id || entry.name !== template.name || entry.description !== template.description) throw new Error('Team catalog metadata mismatch');
    // entries: the members that take chats, the first being the Đầu mối.
    if (entry.entries !== undefined && (!Array.isArray(entry.entries) || !entry.entries.length || new Set(entry.entries).size !== entry.entries.length || entry.entries.some(e => !template.members.some(m => m.id === e)))) throw new Error(`Invalid entries of team ${entry.id}`);
  }
  // A deprecated template names the live template that replaces it; the old id stays installable so installs keep updating.
  for (const entry of catalog.teams) {
    if ((entry.stability === 'deprecated') !== (entry.replaced_by !== undefined)) throw new Error(`Team ${entry.id}: replaced_by goes with stability deprecated`);
    if (entry.replaced_by !== undefined && !catalog.teams.some(g => g.id === entry.replaced_by && g.stability !== 'deprecated')) throw new Error(`Team ${entry.id} is replaced by an unknown or deprecated team`);
  }
  return catalog;
}
const stability = e => (e.stability === undefined && e.audience === undefined) || (e.stability === 'experimental' && e.audience === 'internal') || (e.stability === 'deprecated' && [undefined, 'internal'].includes(e.audience));
// A member selects a plugin whole ("id"), read-only ("id:read") or narrowed to named tools ("id:tools=a,b") or by one of the plugin's roles ("id:desk"), as the runtime's PluginRef reads it.
const PLUGIN_REF = /^[a-z0-9][a-z0-9_-]{0,47}(:read|:tools=[a-z0-9_]{1,64}(,[a-z0-9_]{1,64})*|:[a-z0-9][a-z0-9_-]{0,63})?$/;
export const refPlugin = u => u.split(':')[0];
export const refTools = u => (u.split(':')[1] ?? '').startsWith('tools=') ? u.split(':')[1].slice(6).split(',') : null;
/** The plugin role a reference names ("marketing:desk" gives "desk"), or null. */
export const refRole = u => { const s = u.split(':')[1]; return s && s !== 'read' && !s.startsWith('tools=') ? s : null; };
export function validateTeam(t) {
  const ident = v => typeof v === 'string' && /^[a-z0-9][a-z0-9_-]{0,47}$/.test(v);
  const keys = (v, allowed) => { if (!v || Array.isArray(v) || typeof v !== 'object' || Object.keys(v).some(k => !allowed.includes(k))) throw new Error('Invalid team fields'); };
  const text = (v, max) => typeof v === 'string' && v.trim() && Buffer.byteLength(v) <= max && !v.includes('\0');
  // The team contract is retired: the runtime read only its budget. A profile's team_daily_tokens is the budget and a
  // created team shares tables through teams.<id>.shares.
  if (t && t.contract !== undefined) throw new Error('contract is retired: set profiles[].team_daily_tokens');
  keys(t,['api_version','id','name','description','root','members','default','plugins','bindings','inputs','profiles','schedules']);
  const v3 = t.api_version === 'soot/team-template/v3';
  const v2 = t.api_version === 'soot/team-template/v2' || v3;
  if ((t.api_version !== 'soot/team-template/v1' && !v2) || !ident(t.id) || !text(t.name,80) || !text(t.description,400) || !Array.isArray(t.members) || !t.members.length || t.members.length > 32 || !Array.isArray(t.plugins) || t.plugins.length > 32 || !Array.isArray(t.default) || !Array.isArray(t.bindings) || t.bindings.length > 128) throw new Error('Invalid team bounds');
  const plugins = new Set();
  for (const p of t.plugins) { keys(p,['id','archive','sha256']); if (!ident(p.id) || plugins.has(p.id) || !/^[a-f0-9]{64}$/.test(p.sha256) || p.archive !== `dependencies/${p.id}.tar.gz`) throw new Error('Invalid team dependency'); plugins.add(p.id); }
  const members = new Set();
  for (const m of t.members) {
    keys(m,['id','name','role','soul','mission','plugins','channels']);
    if (!ident(m.id) || m.id === 'self' || members.has(m.id) || !text(m.name,80) || !text(m.role,300) || !text(m.soul,8192) || !text(m.mission,16384) || !Array.isArray(m.plugins) || m.plugins.length > 32 || m.plugins.some(u => typeof u !== 'string' || !PLUGIN_REF.test(u) || !(plugins.has(refPlugin(u)) || RUNTIME_PLUGINS.includes(refPlugin(u)))) || new Set(m.plugins.map(refPlugin)).size !== m.plugins.length) throw new Error('Invalid team member'); members.add(m.id);
    if (m.channels && (!Array.isArray(m.channels) || m.channels.length > 8 || new Set(m.channels.map(c => c.id)).size !== m.channels.length)) throw new Error('Invalid channels');
    for (const c of m.channels ?? []) { keys(c,['id','name']); if (!ident(c.id) || !text(c.name,80)) throw new Error('Invalid channel'); }
  }
  if ((!members.has(t.root) && !(v2 && t.root === '')) || new Set(t.default).size !== t.default.length || t.default.some(id => id === t.root || !members.has(id))) throw new Error('Invalid team roster');
  for (const b of t.bindings) { keys(b,['member','name','purpose']); if (!members.has(b.member) || !text(b.name,80) || !text(b.purpose,500)) throw new Error('Invalid binding requirement'); }
  validateV2(t, v2, v3, members, plugins, ident, keys, text);
  return t;
}
// v2 adds what a lead asks for (inputs), the budgets it offers (profiles) and
// the cycles the team's lead runs (schedules); the runtime re-checks all of it.
const TIERS = ['flash', 'lite', 'pro', 'max'];
function validateV2(t, v2, v3, members, plugins, ident, keys, text) {
  if (!v2) { if (t.inputs || t.profiles || t.schedules) throw new Error('inputs, profiles and schedules need soot/team-template/v2'); return; }
  const list = (v, max) => v === undefined || (Array.isArray(v) && v.length <= max);
  if (!list(t.inputs,16) || !list(t.profiles,8) || !list(t.schedules,8)) throw new Error('Invalid team v2 bounds');
  const seen = new Set();
  for (const i of t.inputs ?? []) { keys(i,['id','label','ask','confirm']); if (!ident(i.id) || seen.has(i.id) || !text(i.label,80) || !text(i.ask,300) || (i.confirm !== undefined && typeof i.confirm !== 'boolean')) throw new Error(`Invalid input ${i.id}`); seen.add(i.id); }
  const schedules = new Set();
  for (const s of t.schedules ?? []) {
    keys(s,['id','name','every','at','timezone','text','cron','paused','input','output_schema',...(v3 ? ['member', 'tool', 'then', 'wake_when'] : [])]);
    if (!ident(s.id) || schedules.has(s.id) || !text(s.name,80) || !text(s.text,4096)) throw new Error(`Invalid schedule ${s.id}`);
    // The runtime takes exactly one of every (hours) or cron (five fields).
    if ((s.every === undefined) === (s.cron === undefined)) throw new Error(`Invalid schedule ${s.id}: give every or cron`);
    if (s.cron !== undefined) {
      if (typeof s.cron !== 'string' || s.cron.trim().split(/\s+/).length !== 5 || s.at !== undefined || (s.timezone !== undefined && !text(s.timezone,64))) throw new Error(`Invalid schedule ${s.id}`);
    } else {
      const hours = /^(\d+)h$/.exec(s.every)?.[1];
      if (!hours || +hours < 1 || +hours > 744 || (s.at !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.at)) || (s.timezone !== undefined && (s.at === undefined || !text(s.timezone,64)))) throw new Error(`Invalid schedule ${s.id}`);
    }
    if ((s.paused !== undefined && typeof s.paused !== 'boolean') || (s.input !== undefined && (!s.input || typeof s.input !== 'object' || Array.isArray(s.input))) || (s.output_schema !== undefined && (!s.output_schema || typeof s.output_schema !== 'object' || Array.isArray(s.output_schema)))) throw new Error(`Invalid schedule ${s.id}`);
    if (v3) validateChain(s, members, plugins, keys, text);
    schedules.add(s.id);
  }
  const profiles = new Set();
  for (const p of t.profiles ?? []) {
    keys(p,['id','label','cadence','members','schedules',...(v3 ? ['team_daily_tokens'] : [])]);
    if (p.team_daily_tokens !== undefined && (!Number.isInteger(p.team_daily_tokens) || p.team_daily_tokens < 0 || p.team_daily_tokens > 2 ** 40)) throw new Error(`Invalid profile ${p.id} team budget`);
    if (!ident(p.id) || profiles.has(p.id) || !text(p.label,80) || !text(p.cadence,300) || !p.members || typeof p.members !== 'object' || Object.keys(p.members).length !== members.size) throw new Error(`Invalid profile ${p.id}: name every member once`);
    profiles.add(p.id);
    for (const [id, m] of Object.entries(p.members)) { keys(m,['tier','daily_tokens']); if (!members.has(id) || !Number.isInteger(m.daily_tokens) || m.daily_tokens < 1 || m.daily_tokens > 2 ** 32 || (m.tier !== undefined && !TIERS.includes(m.tier))) throw new Error(`Invalid profile ${p.id} member ${id}`); }
    if ((p.schedules ?? []).some(id => !schedules.has(id))) throw new Error(`Profile ${p.id} names an unknown schedule`);
  }
  if (v3) checkChainGrants(t);
}
// v3: a schedule may run a member's tool chain without a model turn. The chain runs with that member's own grants, so
// the member selects every plugin (and, when narrowed, every tool) the chain calls; a v3 chain without a member is refused
// here because no member is named to hold the team's plugins (the Lead is in no team).
const TOOL = /^[a-z0-9][a-z0-9_]{0,63}$/;
function validateChain(s, members, plugins, keys, text) {
  const bad = why => { throw new Error(`Invalid schedule ${s.id}: ${why}`); };
  if (s.tool === undefined) { if (s.member !== undefined || s.then !== undefined || s.wake_when !== undefined) bad('member, then and wake_when need a tool'); return; }
  keys(s.tool, ['plugin', 'name', 'input']);
  if (typeof s.member !== 'string' || !members.has(s.member)) bad('a tool chain names the member that runs it');
  if (s.tool.input !== undefined && (!s.tool.input || typeof s.tool.input !== 'object' || Array.isArray(s.tool.input))) bad('tool input is an object');
  if (s.then !== undefined && (!Array.isArray(s.then) || s.then.length > 8)) bad('then is at most 8 steps');
  const steps = [{ plugin: s.tool.plugin, tool: s.tool.name }];
  for (const step of s.then ?? []) {
    keys(step, ['plugin', 'tool', 'label', 'input_from', 'input']);
    if (step.input_from !== undefined && step.input_from !== 'previous') bad('input_from is previous');
    if (step.input !== undefined && (!step.input || typeof step.input !== 'object' || Array.isArray(step.input))) bad('step input is an object');
    if (step.label !== undefined && !text(step.label, 80)) bad('step label');
    steps.push(step);
  }
  for (const step of steps) if (!plugins.has(step.plugin) || !TOOL.test(step.tool)) bad(`${step.plugin}.${step.tool} is not a tool of a template plugin`);
  if (s.wake_when !== undefined) {
    keys(s.wake_when, ['notify', 'path', 'equals', 'changed']);
    if ((s.wake_when.notify !== undefined && typeof s.wake_when.notify !== 'boolean') || (s.wake_when.changed !== undefined && typeof s.wake_when.changed !== 'boolean') || ((s.wake_when.equals !== undefined || s.wake_when.changed) && !s.wake_when.path)) bad('wake_when');
  }
}
// Selections a chain needs, checked once the roster is known (validateTeam).
function checkChainGrants(t) {
  for (const s of t.schedules ?? []) {
    if (!s.tool) continue;
    const refs = t.members.find(m => m.id === s.member).plugins;
    for (const step of [{ plugin: s.tool.plugin, tool: s.tool.name }, ...(s.then ?? []).map(x => ({ plugin: x.plugin, tool: x.tool }))]) {
      const ref = refs.find(r => refPlugin(r) === step.plugin);
      if (!ref) throw new Error(`Schedule ${s.id}: member ${s.member} does not select plugin ${step.plugin}`);
      const only = refTools(ref);
      if (only && !only.includes(step.tool)) throw new Error(`Schedule ${s.id}: member ${s.member} selects only ${only.join(',')} of ${step.plugin}, not ${step.tool}`);
    }
  }
}
// Release teams pin the exact plugin archives emitted by this same release.
// Source templates contain no credentials and no install hooks.
export async function buildTeams(root, dist, work, version, plugins) {
  const catalog = await readTeams(root), teams = [], sums = [];
  for (const entry of catalog.teams) {
    const template = JSON.parse(await readFile(join(root, entry.source), 'utf8'));
    const dir = join(work,'teams',entry.id); await mkdir(join(dir,'dependencies'),{recursive:true});
    for (const dep of template.plugins) {
      const plugin = plugins.find(p => p.id === dep.id); if (!plugin) throw new Error(`Missing team dependency ${dep.id}`);
      const bytes = await readFile(join(dist,`${dep.id}-plugin_${version}.tar.gz`));
      dep.sha256 = createHash('sha256').update(bytes).digest('hex');
      if (dep.sha256 !== plugin.archive.sha256) throw new Error('Dependency digest mismatch');
      await writeFile(join(dir,dep.archive),bytes);
    }
    await writeFile(join(dir,'team.json'),JSON.stringify(validateTeam(template),null,2)+'\n');
    const filename = `${entry.id}-team_${version}.tar.gz`; await archivePlugin(dir,join(dist,filename),entry.id);
    const sha256 = createHash('sha256').update(await readFile(join(dist,filename))).digest('hex');
    const archive = { url:`https://github.com/2found/soot-forge/releases/download/v${version}/${filename}`,sha256 };
    // root: "" asks the installer for the team's Đầu mối (a member role).
    const {inputs,profiles,schedules} = template;
    teams.push({...entry,root:template.root,members:template.members.map(({id,name,role,channels})=>({id,name,role,...(channels?{channels}:{})})),...(inputs?{inputs}:{}),...(profiles?{profiles}:{}),...(schedules?{schedules}:{}),archive,install:`soot teams template add ${archive.url} --sha256 ${sha256}`});
    sums.push(`${sha256}  ${filename}`);
  }
  await writeFile(join(dist,'teams.json'),JSON.stringify({...catalog,teams},null,2)+'\n');
  return sums;
}
