import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { identifier, RUNTIME_PLUGINS, validPluginIcon } from './catalog.mjs';

// What a person sees before they add something: a logo, one line, what it brings and what it still needs.
// `cards/plugins.json` has one card per plugin of catalog.json, `templates/<id>.json` one team each, and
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

export function checkPluginCard(card, id, commands) {
  const at = `cards/plugins.json ${id}`;
  plain(card, at, ['line', 'gives', 'jobs'], ['line', 'gives']);
  both(card.line, 90, `${at}.line`); lines(card.gives, 4, 110, `${at}.gives`);
  if (card.jobs !== undefined) plain(card.jobs, `${at}.jobs`, Object.keys(card.jobs));
  for (const [name, title] of Object.entries(card.jobs ?? {})) both(title, 60, `${at}.jobs.${name}`);
  if (!commands) return;
  const named = Object.keys(card.jobs ?? {}).sort();
  if (named.join() !== [...commands].sort().join()) throw new Error(`${at}.jobs must name every recurring command: ${commands.join(', ') || 'none'}`);
}

export function checkTemplate(card, id, plugins) {
  const at = `templates/${id}.json`;
  plain(card, at, ['id', 'order', 'name', 'line', 'gives', 'jobs', 'setup', 'team'], ['id', 'order', 'name', 'line', 'gives', 'setup', 'team']);
  if (!Number.isInteger(card.order) || card.order < 1) throw new Error(`${at}.order: its place in the list, from 1`);
  if (!identifier.test(id) || card.id !== id) throw new Error(`${at}: id must be the file's name`);
  both(card.name, 40, `${at}.name`); both(card.line, 90, `${at}.line`); lines(card.gives, 4, 110, `${at}.gives`);
  if (card.jobs !== undefined) lines(card.jobs, 4, 70, `${at}.jobs`);
  if (!Array.isArray(card.setup) || !card.setup.length || card.setup.length > SETUP.length) throw new Error(`${at}.setup: 1 to ${SETUP.length} steps`);
  card.setup.forEach((s, i) => {
    plain(s, `${at}.setup[${i}]`, ['do', 'why', 'optional'], ['do', 'why']); both(s.why, 160, `${at}.setup[${i}].why`);
    if (!SETUP.includes(s.do) || card.setup.findIndex(x => x.do === s.do) !== i) throw new Error(`${at}.setup[${i}]: unknown or repeated step ${s.do}`);
    if (s.optional !== undefined && s.optional !== true) throw new Error(`${at}.setup[${i}].optional is true or absent`);
  });
  checkTeam(card.team, `${at}.team`, plugins);
}

/** The parts of the runtime's own check this repository can prove without it; the runtime checks the whole file again when it is opened. */
function checkTeam(team, at, plugins) {
  plain(team, at, ['name', 'description', 'icon', 'color', 'entries', 'plugins', 'soots', 'repeats', 'blanks', 'try'], ['name', 'description', 'entries', 'plugins', 'soots', 'repeats']);
  line(team.name, 40, `${at}.name`);
  if (team.icon !== undefined && !ICONS.includes(team.icon) || team.color !== undefined && !COLORS.includes(team.color)) throw new Error(`${at}: the app draws no icon ${team.icon} or colour ${team.color}`);
  const refs = team.plugins, ids = team.soots.map(s => s.id), known = ref => BUILTIN_REFS.includes(ref) || (ref.startsWith('feedback:to=') && ids.includes(ref.slice(12))) || plugins.includes(ref.split(':')[0]);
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

/** Every card, checked against the catalog: a plugin without one fails, so a new plugin is never shown bare. */
/** What people call a plugin: its manifest's own name in both languages, else the catalog's. */
async function nameOf(root, p) {
  const said = p.source.kind === 'bundled' ? JSON.parse(await readFile(join(root, p.source.path, 'soot-plugin.json'), 'utf8')).name : undefined;
  return said?.vi && said?.en ? { vi: said.vi, en: said.en } : { vi: p.name, en: p.name };
}

export async function readCards(root, catalog) {
  const ids = catalog.plugins.map(p => p.id), cards = JSON.parse(await readFile(join(root, 'cards', 'plugins.json'), 'utf8')), plugins = {}, used = new Set();
  for (const id of Object.keys(cards)) if (!ids.includes(id)) throw new Error(`cards/plugins.json: ${id} is not in catalog.json`);
  for (const p of catalog.plugins) {
    if (!cards[p.id]) throw new Error(`cards/plugins.json: ${p.id} has no card`);
    checkPluginCard(cards[p.id], p.id, p.source.kind === 'bundled' ? await repeatingCommands(join(root, p.source.path)) : undefined);
    plugins[p.id] = { name: await nameOf(root, p), logo: await logo(root, p.id), ...cards[p.id] }; used.add(`${p.id}.svg`);
  }
  const templates = [];
  for (const file of (await readdir(join(root, 'templates'))).filter(f => f.endsWith('.json')).sort()) {
    const id = file.slice(0, -5), card = JSON.parse(await readFile(join(root, 'templates', file), 'utf8'));
    checkTemplate(card, id, ids);
    templates.push({ ...card, logo: await logo(root, `team-${id}`) }); used.add(`team-${id}.svg`);
  }
  templates.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  for (const file of await readdir(join(root, 'cards', 'logos'))) if (!used.has(file)) throw new Error(`cards/logos/${file} belongs to nothing`);
  return { plugins, templates };
}

/** The .sootteam file of a team: the digest is over its compact JSON. */
export function teamFile(team) {
  return JSON.stringify({ soot_team: 2, sha256: createHash('sha256').update(JSON.stringify(team)).digest('hex'), team }, null, 2) + '\n';
}

/** cards.json, with each template's file inside it, and the same files on their own for `soot teams open`. */
export async function buildCards(root, dist, version, catalog) {
  const { plugins, templates } = await readCards(root, catalog), sums = [], out = [];
  await mkdir(dist, { recursive: true });
  const put = async (name, text) => { await writeFile(join(dist, name), text); sums.push(`${createHash('sha256').update(text).digest('hex')}  ${name}`); };
  for (const { team, order, ...card } of templates) {
    const file = teamFile(team);
    await put(`${card.id}_${version}.sootteam`, file);
    out.push({ ...card, plugins: team.plugins, soots: team.soots.map(({ id, name, description }) => ({ id, name, description })), file });
  }
  await put(CARDS_ASSET, JSON.stringify({ version: 1, repository: catalog.repository, plugins, templates: out }) + '\n');
  return sums;
}
