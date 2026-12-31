#!/usr/bin/env node
// The table of plugins in README.md, made from what each plugin says of itself: its card, its interface, its commands and
// its needs. `node scripts/plugin-table.mjs` writes it between the markers, `--check` says whether it is current.
import { existsSync } from 'node:fs';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readCatalog } from './catalog.mjs';

const START = '<!-- plugin table: node scripts/plugin-table.mjs -->', END = '<!-- /plugin table -->';
/** Names every program inherits from the machine: nobody has to set them. */
const AMBIENT = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LC_ALL', 'TMPDIR', 'TERM'];

const code = names => names.map(n => `\`${n}\``).join(', ');

/** "Business: Overview, Profile", "Customer chats", or a page in the app's Data area. */
function tabOf(ui = {}) {
  // A mini app that carries its tab's own name is not said twice.
  const pages = (ui.miniapps ?? []).map(m => m.label.en).filter(p => p !== ui.tab?.label.en);
  if (ui.tab) return pages.length ? `**${ui.tab.label.en}**: ${pages.join(', ')}` : `**${ui.tab.label.en}**`;
  return (ui.miniapps ?? []).map(m => (m.slot === 'data.tab' ? `**${m.label.en}**, in Data` : `**${m.label.en}**`)).join(', ');
}

function needsOf({ credentials = {}, env = [], runtime = [] } = {}) {
  // The host fills the team's folder and Python by itself.
  const asked = Object.keys(credentials).filter(k => !['workspace', 'python'].includes(credentials[k].from) && !credentials[k].default);
  const must = asked.filter(k => !credentials[k].optional), may = asked.filter(k => credentials[k].optional);
  const settings = env.filter(n => !AMBIENT.includes(n));
  return [must.length && code(must), may.length && `optional: ${code(may)}`, settings.length && `settings: ${code(settings)}`, runtime.length && `granted: ${code(runtime)}`]
    .filter(Boolean).join('; ');
}

async function repeatsOf(dir) {
  if (!existsSync(dir)) return '';
  const out = [];
  for (const file of (await readdir(dir)).filter(f => f.endsWith('.md')).sort()) {
    const every = (await readFile(join(dir, file), 'utf8')).split('\n---')[0].match(/^\s+repeat: "?([^"\n]+)"?$/m)?.[1];
    if (every) out.push(`${file.slice(0, -3)} \`${every}\``);
  }
  return out.join('<br>');
}

export async function pluginTable(root) {
  const catalog = await readCatalog(root), cards = JSON.parse(await readFile(join(root, 'cards', 'plugins.json'), 'utf8'));
  const cell = s => (s || '–').replaceAll('|', '\\|');
  const rows = [];
  for (const p of [...catalog.plugins].sort((a, b) => a.id.localeCompare(b.id))) {
    const line = cards[p.id].line.en;
    if (p.source.kind !== 'bundled') { rows.push(`| [${p.id}](https://github.com/${p.source.repository}) | ${cell(line)} (in its own repository) | – | – | – |`); continue; }
    const dir = join(root, p.source.path), file = join(dir, 'soot-plugin.json');
    const m = existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : {};
    rows.push(`| [${p.id}](${p.source.path}/README.md) | ${cell(line)} | ${cell(tabOf(m.interface))} | ${cell(await repeatsOf(join(dir, 'commands')))} | ${cell(needsOf(m.needs))} |`);
  }
  return ['| Plugin | What it does | Tab in the team | Scheduled commands (cron) | Needs |', '| --- | --- | --- | --- | --- |', ...rows].join('\n');
}

/** README.md with the current table in it. */
export async function readmeWithTable(root) {
  const readme = await readFile(join(root, 'README.md'), 'utf8'), from = readme.indexOf(START), to = readme.indexOf(END);
  if (from < 0 || to < from) throw new Error('README.md has lost the markers of the plugin table');
  return { readme, next: `${readme.slice(0, from)}${START}\n${await pluginTable(root)}\n${readme.slice(to)}` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(import.meta.dirname, '..'), { readme, next } = await readmeWithTable(root);
  if (process.argv.includes('--check')) {
    if (readme !== next) { console.error('README.md: the plugin table is stale; run node scripts/plugin-table.mjs'); process.exit(1); }
  } else await writeFile(join(root, 'README.md'), next);
}
