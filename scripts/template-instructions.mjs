import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { skillFrontmatter } from './catalog.mjs';

// What a template's own words tell an assistant to do must be something it may do.
//
// A plugin is named whole ("id"), read-only ("id:read"), narrowed to tools ("id:tools=a,b") or by one of its roles ("id:desk").
export const refPlugin = u => u.split(':')[0];
export const refTools = u => (u.split(':')[1] ?? '').startsWith('tools=') ? u.split(':')[1].slice(6).split(',') : null;
/** The plugin role a reference names ("marketing:desk" gives "desk"), or null. */
export const refRole = u => { const s = u.split(':')[1]; return s && s !== 'read' && !s.startsWith('tools=') ? s : null; };

/** The team of a template as members with their plugins: an assistant has all the team's unless `only` holds it to some. */
export const templateMembers = team => ({
  plugins: [...new Set(team.plugins.map(refPlugin))].map(id => ({ id })),
  members: team.soots.map(s => ({ id: s.id, plugins: s.only ?? team.plugins, mission: s.mission })),
});

// A member's mission names skills; a skill names more skills and the tools it uses. Every plugin tool named by the
// mission, or by any skill it reaches, must be granted to that member: its plugin selected whole, as ":read" (and the
// tool a read), by "tools=", or by a role that lists it. Naming a tool the member lacks makes a scheduled run fail with "Tool not found".
// Only the plugins the team has count: a skill that says "when available" about another plugin's tool (email,
// image-gen) is an optional ability, not an instruction the team cannot follow.

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = '[A-Za-z0-9_]';

/** `{id: {tools: Map(name -> mode), skills: Map(name -> text), roles: Map(role -> tool names)}}` for every plugin folder. */
export function loadPlugins(root) {
  const plugins = new Map();
  const base = join(root, 'plugins');
  for (const id of readdirSync(base).sort()) {
    const manifest = join(base, id, 'soot-plugin.json');
    if (!existsSync(manifest)) continue;
    const declared = JSON.parse(readFileSync(manifest, 'utf8'));
    const roles = new Map(Object.entries(declared.roles ?? {}).map(([role, r]) => [role, r.tools ?? []]));
    const tools = new Map((declared.tools ?? []).map(t => [t.name, t.run?.mode ?? 'write']));
    const skills = new Map();
    const dir = join(base, id, 'skills');
    for (const folder of existsSync(dir) ? readdirSync(dir).sort() : []) {
      const file = join(dir, folder, 'SKILL.md');
      if (!existsSync(file)) continue;
      const body = readFileSync(file, 'utf8');
      skills.set(skillFrontmatter(body).name || folder, body);
    }
    plugins.set(id, { tools, skills, roles });
  }
  return plugins;
}

const underscored = id => id.replace(/-/g, '_');
const stripFences = text => text.replace(/```[\s\S]*?```/g, ' ');
const spans = text => [...stripFences(text).matchAll(/`([^`\n]+)`/g)].map(m => m[1]);
/** The first word of each "→" step of a backticked span: "due → claim → record" gives due, claim, record. */
const firstWords = span => span.split(/→|->/).map(s => /^\s*([a-z][a-z0-9_-]*)/.exec(s)?.[1]).filter(Boolean);

/**
 * Plugin tools a text names, as "plugin.tool". `bare` is the plugins whose tools a backticked bare name (`check`,
 * `due → claim`) may mean: the plugin a skill belongs to, or the plugins a member selects for its mission.
 */
export function toolsNamed(text, plugins, bare) {
  const found = new Set();
  for (const [id, plugin] of plugins) {
    const names = [...plugin.tools.keys()].sort((a, b) => b.length - a.length);
    if (!names.length) continue;
    const prefixes = [...new Set([id, underscored(id)])].map(esc).join('|');
    const re = new RegExp(`(?<![A-Za-z0-9_-])(?:${prefixes})_(${names.map(esc).join('|')})(?!${word})`, 'g');
    for (const m of text.matchAll(re)) found.add(`${id}.${m[1]}`);
  }
  for (const id of bare) {
    const names = new Set(plugins.get(id)?.tools.keys() ?? []);
    for (const span of spans(text)) for (const w of firstWords(span)) if (names.has(w)) found.add(`${id}.${w}`);
  }
  return found;
}

/** Names from `names` that a text mentions as whole words ("marketing-edit", not "marketing-edit-2"); a name that is also an
 *  everyday word ("start", "health") counts only between backticks. */
export function wordsNamed(text, names) {
  const quoted = new Set(spans(text));
  return [...names].filter(n => /[-_]/.test(n) ? new RegExp(`(?<![A-Za-z0-9_-])${esc(n)}(?![A-Za-z0-9_-])`).test(text) : quoted.has(n));
}

export function granted(member, plugin, tool, plugins) {
  const ref = member.plugins.find(r => refPlugin(r) === plugin);
  if (!ref) return false;
  const only = refTools(ref);
  if (only) return only.includes(tool);
  if (refRole(ref)) return (plugins.get(plugin)?.roles?.get(refRole(ref)) ?? []).includes(tool);
  if (ref.endsWith(':read')) return plugins.get(plugin)?.tools.get(tool) === 'read';
  return true;
}

/**
 * Problems in one member's instructions, as `{member, source, tool|skill, kind}` rows:
 * - `ungranted`: a tool named by the mission (`source: "mission"`) or by a reached skill (`source: <skill>`).
 * - `unselected_skill`: a skill named whose plugin the member does not select.
 * - `unknown`: a `<plugin>_x` or `<plugin>-x` name that is neither a tool nor a skill (a typo, or a retired name).
 */
export function instructionProblems(team, allPlugins) {
  const plugins = new Map(team.plugins.filter(d => allPlugins.has(d.id)).map(d => [d.id, allPlugins.get(d.id)]));
  const rows = [];
  for (const member of team.members) {
    const selected = member.plugins.map(refPlugin);
    const visible = new Map(); // skill name -> plugin id, for the plugins the member selects
    for (const id of selected) for (const name of plugins.get(id)?.skills.keys() ?? []) visible.set(name, id);
    const everySkill = new Map();
    for (const [id, plugin] of plugins) for (const name of plugin.skills.keys()) everySkill.set(name, id);
    const row = (source, extra) => rows.push({ member: member.id, source, ...extra });

    for (const tool of toolsNamed(member.mission, plugins, selected)) {
      const [plugin, name] = [tool.slice(0, tool.indexOf('.')), tool.slice(tool.indexOf('.') + 1)];
      if (!granted(member, plugin, name, plugins)) row('mission', { kind: 'ungranted', tool });
    }
    // The mission's reach: its skills, then the skills those name, each read once.
    const queue = wordsNamed(member.mission, everySkill.keys()).map(s => [s, 'mission']), seen = new Set();
    while (queue.length) {
      const [skill, from] = queue.shift();
      if (seen.has(skill)) continue;
      seen.add(skill);
      if (!visible.has(skill)) { row(from, { kind: 'unselected_skill', skill }); continue; }
      const plugin = visible.get(skill), text = plugins.get(plugin).skills.get(skill);
      for (const tool of toolsNamed(text, plugins, [plugin])) {
        const [p, name] = [tool.slice(0, tool.indexOf('.')), tool.slice(tool.indexOf('.') + 1)];
        if (!granted(member, p, name, plugins)) row(skill, { kind: 'ungranted', tool });
      }
      for (const next of wordsNamed(text, everySkill.keys())) if (next !== skill) queue.push([next, skill]);
    }
    // A mission naming a "<selected plugin>-x" skill or "<selected plugin>_x" tool that nothing defines.
    for (const span of spans(member.mission)) for (const w of firstWords(span)) {
      const own = selected.find(id => w.startsWith(`${id}-`) || w.startsWith(`${underscored(id)}_`));
      if (!plugins.has(own) || everySkill.has(w)) continue;
      const tool = toolsNamed(w, plugins, []);
      if (!tool.size && !plugins.get(own).tools.has(w)) row('mission', { kind: 'unknown', name: w });
    }
  }
  return rows;
}
