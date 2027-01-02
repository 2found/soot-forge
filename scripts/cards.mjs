import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { identifier, RUNTIME_PLUGINS, validPluginIcon } from './catalog.mjs';

// What a person sees before they add something: a logo, one line, what it brings and what it still needs.
// `cards/plugins.json` has one card per plugin of catalog.json, in the order of `cards/groups.json`'s shelves,
// `templates/<id>.json` one team each, and
// `cards/logos/` the drawings (`<plugin>.svg`, `team-<template>.svg`). A release carries them as one asset,
// `cards.json`, beside catalog.json: the two catalogs keep their shape, so an older runtime or website reads on.
// A template's `team` is the body of a .sootteam file (2agent docs/contracts/team-share.md): the runtime checks and
// sets it up as it does a file a person opens, and it grants nothing by itself.

export const CARDS_ASSET = 'cards.json';
export const MAX_LOGO = 4096;
/** What the app may ask a person to finish after the team exists. */
export const SETUP = ['documents', 'channel', 'connection', 'task'];
const BLANK_KINDS = ['email', 'link', 'phone', 'address', 'handle', 'person', 'product', 'number'];
const BUILTIN_REFS = ['knowledge'];
/** Ids the runtime keeps for itself (2agent internal/core/config/knowledge.go), and the icons and colours a room may take. */
const RESERVED = ['knowledge', 'feedback', 'auto', 'standalone', 'lead'];
const ICONS = ['megaphone', 'message-circle', 'target', 'chart-column', 'building-2', 'library', 'send', 'sparkles', 'workflow', 'database', 'globe'];
const COLORS = ['slate', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink'];

const plain = (value, at, allowed, required = allowed) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${at}: not an object`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error(`${at}: unknown field ${key}`);
  for (const key of required) if (value[key] === undefined) throw new Error(`${at}: ${key} is missing`);
};
const line = (value, max, at) => {
  if (typeof value !== 'string' || value !== value.trim() || !value || [...value].length > max || /[\x00-\x1f\x7f\u2028\u2029]/.test(value)) throw new Error(`${at}: one line of at most ${max} characters`);
};
const both = (value, max, at) => { plain(value, at, ['vi', 'en']); line(value.vi, max, `${at}.vi`); line(value.en, max, `${at}.en`); };
const lines = (value, most, max, at) => {
  if (!Array.isArray(value) || !value.length || value.length > most) throw new Error(`${at}: 1 to ${most} lines`);
  value.forEach((x, i) => both(x, max, `${at}[${i}]`));
};

/** The recurring templates a plugin ships: commands/<name>.md with a `repeat`. */
export async function repeatingCommands(directory) {
  const dir = join(directory, 'commands');
  if (!existsSync(dir)) return [];
  const out = [];
  for (const file of (await readdir(dir)).sort()) {
    if (file.endsWith('.md') && /^\s+repeat:/m.test((await readFile(join(dir, file), 'utf8')).split('\n---')[0])) out.push(file.slice(0, -3));
  }
  return out;
}

/** The shelves of the list, in order. `machine`: what stands there serves the whole machine, and no team is offered it. */
export function checkGroups(groups) {
  if (!Array.isArray(groups) || !groups.length) throw new Error('cards/groups.json: a list of groups');
  groups.forEach((g, i) => {
    const at = `cards/groups.json[${i}]`;
    plain(g, at, ['id', 'name', 'machine'], ['id', 'name']); both(g.name, 40, `${at}.name`);
    if (!identifier.test(g.id) || groups.findIndex(x => x.id === g.id) !== i) throw new Error(`${at}.id: a name of its own`);
    if (g.machine !== undefined && g.machine !== true) throw new Error(`${at}.machine is true or absent`);
  });
  return groups;
}

/** What a person decides on before the download, read from the manifest: what it asks of the machine, whether it runs outside the
 * sandbox (2agent config.Plugin.Sandboxed) and the tab it fills. The runtime grants nothing by it: it compares the manifest that came. */
export function factsOf(m) {
  const { credentials = {}, env, runtime, chats } = m.needs ?? {}, screen = (m.interface?.miniapps ?? []).find(a => a.slot === 'team.tab');
  const from = Object.fromEntries(Object.entries(credentials).map(([name, need]) => [name, need.from ? { from: need.from } : {}]));
  const tab = m.interface?.tab ?? (screen && { label: screen.label, icon: screen.icon, order: screen.order });
  return {
    needs: { ...(Object.keys(from).length ? { credentials: from } : {}), ...(env?.length ? { env } : {}), ...(runtime?.length ? { runtime } : {}), ...(chats ? { chats } : {}) },
    ...(m.sandbox === 'host' || m.channel || m.programs?.length ? { on_host: true } : {}),
    ...(tab ? { tab } : {}),
  };
}

export function checkPluginCard(card, id, commands, groups) {
  const at = `cards/plugins.json ${id}`;
  plain(card, at, ['group', 'line', 'gives', 'jobs'], ['group', 'line', 'gives']);
  if (groups && !groups.some(g => g.id === card.group)) throw new Error(`${at}.group: ${card.group} is not in cards/groups.json`);
  both(card.line, 90, `${at}.line`); lines(card.gives, 4, 110, `${at}.gives`);
  if (card.jobs !== undefined) plain(card.jobs, `${at}.jobs`, Object.keys(card.jobs));
  for (const [name, title] of Object.entries(card.jobs ?? {})) both(title, 60, `${at}.jobs.${name}`);
  if (!commands) return;
  const named = Object.keys(card.jobs ?? {}).sort();
  if (named.join() !== [...commands].sort().join()) throw new Error(`${at}.jobs must name every recurring command: ${commands.join(', ') || 'none'}`);
}

export function checkTemplate(card, id, plugins, commands = []) {
  const at = `templates/${id}.json`;
  plain(card, at, ['id', 'order', 'name', 'line', 'gives', 'jobs', 'setup', 'answers', 'parts', 'start', 'team'], ['id', 'order', 'name', 'line', 'gives', 'setup', 'team']);
  if (!Number.isInteger(card.order) || card.order < 1) throw new Error(`${at}.order: its place in the list, from 1`);
  if (!identifier.test(id) || card.id !== id) throw new Error(`${at}: id must be the file's name`);
  both(card.name, 40, `${at}.name`); both(card.line, 90, `${at}.line`); lines(card.gives, 4, 110, `${at}.gives`);
  if (card.jobs !== undefined) {
    lines(card.jobs.map(({ run, ...words }) => words), 6, 70, `${at}.jobs`);
    // The plugin command the app makes the task from, so it runs from the team's first minute.
    card.jobs.forEach(({ run }, i) => { if (run !== undefined && !(typeof run === 'string' && card.team.plugins.some(ref => ref.split(':')[0] === run.split('/')[0]) && commands.includes(run))) throw new Error(`${at}.jobs[${i}].run: no recurring command ${run} of the team's plugins`); });
  }
  if (!Array.isArray(card.setup) || !card.setup.length || card.setup.length > SETUP.length) throw new Error(`${at}.setup: 1 to ${SETUP.length} steps`);
  card.setup.forEach((s, i) => {
    plain(s, `${at}.setup[${i}]`, ['do', 'why', 'optional'], ['do', 'why']); both(s.why, 160, `${at}.setup[${i}].why`);
    if (!SETUP.includes(s.do) || card.setup.findIndex(x => x.do === s.do) !== i) throw new Error(`${at}.setup[${i}]: unknown or repeated step ${s.do}`);
    if (s.optional !== undefined && s.optional !== true) throw new Error(`${at}.setup[${i}].optional is true or absent`);
  });
  checkTeam(card.team, `${at}.team`, plugins);
  // A blank the person fills in once may also be a plugin's setting.
  (card.answers ?? []).forEach((a, i) => {
    plain(a, `${at}.answers[${i}]`, ['blank', 'plugin', 'setting']);
    if (!(card.team.blanks ?? []).some(b => b.text === a.blank) || !card.team.plugins.some(ref => ref.split(':')[0] === a.plugin)) throw new Error(`${at}.answers[${i}]: a blank and a plugin of the team`);
  });
  if (card.parts !== undefined) checkParts(card, at);
  if (card.start !== undefined) checkStart(card, at);
}

/** What a person may leave out. A part names what goes with it, and what several parts name goes only when all of them are left out;
 * what no part names always stays. The app cuts the team by these names, so each must be one the team has. `sections` are the
 * `## ` headings of an assistant's mission, "<assistant>/<heading>". */
function checkParts({ parts, setup, jobs = [], team }, at) {
  if (!Array.isArray(parts) || parts.length < 2 || parts.length > 8) throw new Error(`${at}.parts: 2 to 8 parts`);
  const has = {
    soots: team.soots.map(s => s.id), plugins: team.plugins, setup: setup.map(s => s.do), try: team.try ?? [],
    sections: team.soots.flatMap(s => headings(s.mission).map(h => `${s.id}/${h}`)),
  };
  parts.forEach((p, i) => {
    const here = `${at}.parts[${i}]`;
    plain(p, here, ['id', 'name', 'line', 'off', 'jobs', ...Object.keys(has)], ['id', 'name', 'line']);
    if (p.off !== undefined && p.off !== true) throw new Error(`${here}.off is true or absent`);
    if (!identifier.test(p.id) || parts.findIndex(x => x.id === p.id) !== i) throw new Error(`${here}.id: a name of its own`);
    both(p.name, 30, `${here}.name`); both(p.line, 90, `${here}.line`);
    for (const [kind, known] of Object.entries(has)) for (const x of p[kind] ?? []) if (!known.includes(x)) throw new Error(`${here}.${kind}: the team has no ${x}`);
    for (const j of p.jobs ?? []) if (!jobs.some(x => x.vi === j.vi && x.en === j.en)) throw new Error(`${here}.jobs: ${j.vi} is not in ${at}.jobs`);
  });
  if (parts.every(p => p.off)) throw new Error(`${at}.parts: one part is on to begin with`);
  const named = new Set(parts.flatMap(p => p.soots ?? []));
  if (!team.entries.some(e => !named.has(e))) throw new Error(`${at}.parts: an assistant that takes requests must stay`);
}
/** What the app says to the team in the person's name once it is made, when they filled in `blank`: the line holds that blank, and the
 * part it needs, if any, is there. */
function checkStart({ start, parts = [], team }, at) {
  plain(start, `${at}.start`, ['blank', 'line', 'part'], ['blank', 'line']); both(start.line, 200, `${at}.start.line`);
  const blank = (team.blanks ?? []).find(b => b.text === start.blank);
  if (blank?.kind !== 'link' || !start.line.vi.includes(start.blank) || !start.line.en.includes(start.blank)) throw new Error(`${at}.start: its line holds a link the team leaves blank`);
  if (start.part !== undefined && !parts.some(p => p.id === start.part)) throw new Error(`${at}.start.part: the template has no ${start.part}`);
}
const headings = text => [...text.matchAll(/^## (.+)$/gm)].map(m => m[1]);

/** The parts of the runtime's own check this repository can prove without it; the runtime checks the whole file again when it is opened. */
function checkTeam(team, at, plugins) {
  plain(team, at, ['name', 'description', 'icon', 'color', 'entries', 'plugins', 'soots', 'repeats', 'blanks', 'try'], ['name', 'description', 'entries', 'plugins', 'soots', 'repeats']);
  line(team.name, 40, `${at}.name`);
  if (team.icon !== undefined && !ICONS.includes(team.icon) || team.color !== undefined && !COLORS.includes(team.color)) throw new Error(`${at}: the app draws no icon ${team.icon} or colour ${team.color}`);
  const refs = team.plugins, ids = team.soots.map(s => s.id), known = ref => BUILTIN_REFS.includes(ref) || (ref.startsWith('feedback:to=') && (team.entries ?? []).includes(ref.slice(12))) || plugins.includes(ref.split(':')[0]);
  for (const ref of refs) if (RUNTIME_PLUGINS.includes(ref.split(':')[0]) || !known(ref)) throw new Error(`${at}.plugins: ${ref} is not a plugin Soot Forge carries`);
  if (new Set(refs).size !== refs.length || !ids.length || new Set(ids).size !== ids.length) throw new Error(`${at}: a plugin or an assistant is listed twice`);
  if (!team.entries.length || team.entries.some(e => !ids.includes(e))) throw new Error(`${at}.entries names an assistant the team does not have`);
  for (const s of team.soots) {
    plain(s, `${at}.soots.${s.id}`, ['id', 'name', 'description', 'color', 'tier', 'only', 'chat', 'soul', 'mission', 'skills'], ['id', 'name', 'description', 'soul', 'mission', 'skills']);
    if (RESERVED.includes(s.id)) throw new Error(`${at}.soots.${s.id}: the runtime keeps this id for itself`);
    for (const ref of s.only ?? []) if (!refs.includes(ref) && !refs.includes(ref.split(':')[0])) throw new Error(`${at}.soots.${s.id}.only: the team has no ${ref}`);
  }
  for (const r of team.repeats) if (!ids.includes(r.assignee) || !(r.cron || r.every) || !r.text) throw new Error(`${at}.repeats: ${r.title} needs an assistant, a cadence and its text`);
  const prose = JSON.stringify([team.description, team.soots.map(s => [s.description, s.soul, s.mission]), team.repeats.map(r => [r.title, r.text])]);
  for (const b of team.blanks ?? []) if (!/^\([^()[\]]+\)$/.test(b.text) || !BLANK_KINDS.includes(b.kind) || !prose.includes(b.text)) throw new Error(`${at}.blanks: ${b.text} is no blank of the team`);
  if ((team.try ?? []).length > 3) throw new Error(`${at}.try: at most 3`);
  (team.try ?? []).forEach((q, i) => { if (!q.trim() || [...q].length > 200) throw new Error(`${at}.try[${i}]`); });
}

async function logo(root, name) {
  const svg = (await readFile(join(root, 'cards', 'logos', `${name}.svg`), 'utf8')).trim();
  if (svg.length > MAX_LOGO || !validPluginIcon(svg)) throw new Error(`cards/logos/${name}.svg: a plain SVG of at most ${MAX_LOGO} characters`);
  return svg;
}

/** Every card, checked against the catalog: a plugin without one fails, so a new plugin is never shown bare. A plugin kept elsewhere is
 * read from `directories` (id to folder), which a build has; without it its card goes by the catalog's name and says no facts. */
export async function readCards(root, catalog, directories = {}) {
  const groups = checkGroups(JSON.parse(await readFile(join(root, 'cards', 'groups.json'), 'utf8')));
  const ids = catalog.plugins.map(p => p.id), cards = JSON.parse(await readFile(join(root, 'cards', 'plugins.json'), 'utf8')), plugins = {}, settings = {}, used = new Set();
  for (const id of Object.keys(cards)) if (!ids.includes(id)) throw new Error(`cards/plugins.json: ${id} is not in catalog.json`);
  for (const p of catalog.plugins) {
    if (!cards[p.id]) throw new Error(`cards/plugins.json: ${p.id} has no card`);
    const own = p.source.kind === 'bundled' ? join(root, p.source.path) : undefined, folder = directories[p.id] ?? own;
    checkPluginCard(cards[p.id], p.id, own && await repeatingCommands(own), groups);
    const m = folder ? JSON.parse(await readFile(join(folder, 'soot-plugin.json'), 'utf8')) : {};
    settings[p.id] = m.settings ?? {};
    const name = own && m.name?.vi && m.name?.en ? { vi: m.name.vi, en: m.name.en } : { vi: p.name, en: p.name };
    plugins[p.id] = { name, logo: await logo(root, p.id), ...cards[p.id], facts: factsOf(m) }; used.add(`${p.id}.svg`);
  }
  const templates = [];
  for (const file of (await readdir(join(root, 'templates'))).filter(f => f.endsWith('.json')).sort()) {
    const id = file.slice(0, -5), card = JSON.parse(await readFile(join(root, 'templates', file), 'utf8'));
    checkTemplate(card, id, ids, Object.entries(plugins).flatMap(([plugin, c]) => Object.keys(c.jobs ?? {}).map(name => `${plugin}/${name}`)));
    for (const a of card.answers ?? []) { const s = settings[a.plugin][a.setting]; if (s?.scope !== 'team' || s.sensitive) throw new Error(`templates/${file}.answers: ${a.plugin} has no team setting ${a.setting}`); }
    templates.push({ ...card, logo: await logo(root, `team-${id}`) }); used.add(`team-${id}.svg`);
  }
  templates.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  for (const file of await readdir(join(root, 'cards', 'logos'))) if (!used.has(file)) throw new Error(`cards/logos/${file} belongs to nothing`);
  return { groups, plugins, templates };
}

/** The .sootteam file of a team: the digest is over its compact JSON. */
export function teamFile(team) {
  return JSON.stringify({ soot_team: 2, sha256: createHash('sha256').update(JSON.stringify(team)).digest('hex'), team }, null, 2) + '\n';
}

/** The runtime scopes every Soot that reads cards.json knows. A template with a plugin that asks for another goes under `later` with
 * those scopes: an older Soot does not read that list, so it never offers a team it cannot make. */
const KNOWN_SCOPES = ['data.read', 'data.insert', 'files.write', 'jobs.write', 'jobs.read', 'tasks.send', 'tasks.read', 'browser.profiles.read', 'browser.profiles.report'];

/** cards.json, with each template's file inside it, and the same files on their own for `soot teams open`. */
export async function buildCards(root, dist, version, catalog, directories) {
  const { groups, plugins, templates } = await readCards(root, catalog, directories), sums = [], out = [], later = [];
  await mkdir(dist, { recursive: true });
  const put = async (name, text) => { await writeFile(join(dist, name), text); sums.push(`${createHash('sha256').update(text).digest('hex')}  ${name}`); };
  for (const { team, order, ...card } of templates) {
    const file = teamFile(team);
    await put(`${card.id}_${version}.sootteam`, file);
    const scopes = [...new Set(team.plugins.flatMap(ref => plugins[ref.split(':')[0]]?.facts.needs.runtime ?? []))].filter(s => !KNOWN_SCOPES.includes(s));
    (scopes.length ? later : out).push({ ...card, ...(scopes.length ? { scopes } : {}), plugins: team.plugins, soots: team.soots.map(({ id, name, description }) => ({ id, name, description })), file });
  }
  await put(CARDS_ASSET, JSON.stringify({ version: 1, repository: catalog.repository, groups, plugins, templates: out, ...(later.length ? { later } : {}) }) + '\n');
  return sums;
}
