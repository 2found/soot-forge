import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { refPack, refTools } from './groups.mjs';
import { skillFrontmatter } from './catalog.mjs';

// AC2: what a group member's own words tell it to do must be something it may do.
//
// A member's mission names skills; a skill names more skills and the tools it uses. Every pack tool named by the
// mission, or by any skill it reaches, must be granted to that member: its pack selected whole, as ":read" (and the
// tool a read), or by "tools=". Naming a tool the member lacks makes a scheduled run fail with "Tool not found".
// Only the packs the team ships count: a skill that says "when available" about another pack's tool (email, artifacts,
// micro-fish) is an optional ability, not an instruction the team cannot follow.

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = '[A-Za-z0-9_]';

/** `{id: {tools: Map(name -> mode), skills: Map(name -> text)}}` for every pack folder. */
export function loadPacks(root) {
  const packs = new Map();
  const base = join(root, 'packs');
  for (const id of readdirSync(base).sort()) {
    const manifest = join(base, id, 'pack.json');
    if (!existsSync(manifest)) continue;
    const tools = new Map((JSON.parse(readFileSync(manifest, 'utf8')).tools ?? []).map(t => [t.name, t.run?.mode ?? 'write']));
    const skills = new Map();
    const dir = join(base, id, 'skills');
    for (const folder of existsSync(dir) ? readdirSync(dir).sort() : []) {
      const file = join(dir, folder, 'SKILL.md');
      if (!existsSync(file)) continue;
      const body = readFileSync(file, 'utf8');
      skills.set(skillFrontmatter(body).name || folder, body);
    }
    packs.set(id, { tools, skills });
  }
  return packs;
}

const underscored = id => id.replace(/-/g, '_');
const stripFences = text => text.replace(/```[\s\S]*?```/g, ' ');
const spans = text => [...stripFences(text).matchAll(/`([^`\n]+)`/g)].map(m => m[1]);
/** The first word of each "→" step of a backticked span: "due → claim → record" gives due, claim, record. */
const firstWords = span => span.split(/→|->/).map(s => /^\s*([a-z][a-z0-9_-]*)/.exec(s)?.[1]).filter(Boolean);

/**
 * Pack tools a text names, as "pack.tool". `bare` is the packs whose tools a backticked bare name (`check`,
 * `due → claim`) may mean: the pack a skill belongs to, or the packs a member selects for its mission.
 */
export function toolsNamed(text, packs, bare) {
  const found = new Set();
  for (const [id, pack] of packs) {
    const names = [...pack.tools.keys()].sort((a, b) => b.length - a.length);
    if (!names.length) continue;
    const prefixes = [...new Set([id, underscored(id)])].map(esc).join('|');
    const re = new RegExp(`(?<![A-Za-z0-9_-])(?:${prefixes})_(${names.map(esc).join('|')})(?!${word})`, 'g');
    for (const m of text.matchAll(re)) found.add(`${id}.${m[1]}`);
  }
  for (const id of bare) {
    const names = new Set(packs.get(id)?.tools.keys() ?? []);
    for (const span of spans(text)) for (const w of firstWords(span)) if (names.has(w)) found.add(`${id}.${w}`);
  }
  return found;
}

/** Names from `names` that a text mentions as whole words ("marketing-edit", not "marketing-edit-2"). */
export function wordsNamed(text, names) {
  return [...names].filter(n => new RegExp(`(?<![A-Za-z0-9_-])${esc(n)}(?![A-Za-z0-9_-])`).test(text));
}

export function granted(member, pack, tool, packs) {
  const ref = member.packs.find(r => refPack(r) === pack);
  if (!ref) return false;
  const only = refTools(ref);
  if (only) return only.includes(tool);
  if (ref.endsWith(':read')) return packs.get(pack)?.tools.get(tool) === 'read';
  return true;
}

/**
 * Problems in one member's instructions, as `{member, source, tool|skill, kind}` rows:
 * - `ungranted`: a tool named by the mission (`source: "mission"`) or by a reached skill (`source: <skill>`).
 * - `unselected_skill`: a skill named whose pack the member does not select.
 * - `unknown`: a `<pack>_x` or `<pack>-x` name that is neither a tool nor a skill (a typo, or a retired name).
 */
export function instructionProblems(group, allPacks) {
  const scheduleIds = new Set((group.schedules ?? []).map(x => x.id)); // `research-radar` is a schedule, not a skill
  const packs = new Map(group.packs.filter(d => allPacks.has(d.id)).map(d => [d.id, allPacks.get(d.id)]));
  const rows = [];
  for (const member of group.members) {
    const selected = member.packs.map(refPack);
    const visible = new Map(); // skill name -> pack id, for the packs the member selects
    for (const id of selected) for (const name of packs.get(id)?.skills.keys() ?? []) visible.set(name, id);
    const everySkill = new Map();
    for (const [id, pack] of packs) for (const name of pack.skills.keys()) everySkill.set(name, id);
    const row = (source, extra) => rows.push({ member: member.id, source, ...extra });

    for (const tool of toolsNamed(member.mission, packs, selected)) {
      const [pack, name] = [tool.slice(0, tool.indexOf('.')), tool.slice(tool.indexOf('.') + 1)];
      if (!granted(member, pack, name, packs)) row('mission', { kind: 'ungranted', tool });
    }
    // The mission's reach: its skills, then the skills those name, each read once.
    const queue = wordsNamed(member.mission, everySkill.keys()).map(s => [s, 'mission']), seen = new Set();
    while (queue.length) {
      const [skill, from] = queue.shift();
      if (seen.has(skill)) continue;
      seen.add(skill);
      if (!visible.has(skill)) { row(from, { kind: 'unselected_skill', skill }); continue; }
      const pack = visible.get(skill), text = packs.get(pack).skills.get(skill);
      for (const tool of toolsNamed(text, packs, [pack])) {
        const [p, name] = [tool.slice(0, tool.indexOf('.')), tool.slice(tool.indexOf('.') + 1)];
        if (!granted(member, p, name, packs)) row(skill, { kind: 'ungranted', tool });
      }
      for (const next of wordsNamed(text, everySkill.keys())) if (next !== skill) queue.push([next, skill]);
    }
    // A mission naming a "<selected pack>-x" skill or "<selected pack>_x" tool that nothing defines.
    for (const span of spans(member.mission)) for (const w of firstWords(span)) {
      const own = selected.find(id => w.startsWith(`${id}-`) || w.startsWith(`${underscored(id)}_`));
      if (!own || everySkill.has(w) || scheduleIds.has(w)) continue;
      const tool = toolsNamed(w, packs, []);
      if (!tool.size && !packs.get(own).tools.has(w)) row('mission', { kind: 'unknown', name: w });
    }
  }
  return rows;
}
