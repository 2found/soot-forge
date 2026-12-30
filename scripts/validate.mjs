import { mkdir, mkdtemp, rm, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readCatalog, materialize, run, checkRetiredTarget, checkRuntimeSkills, missingTemplates } from './catalog.mjs';
import { archivePlugin } from './archive.mjs';
import { readCards } from './cards.mjs';
import { readmeWithTable } from './plugin-table.mjs';
import { readFileSync } from 'node:fs';
import { readGeneral, deriveVersion } from './general.mjs';

const args = process.argv.slice(2);
let remote = false, soot = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--remote' && !remote) remote = true;
  else if (args[i] === '--soot' && soot === null && args[i + 1] && !args[i + 1].startsWith('--')) soot = resolve(args[++i]);
  else throw new Error('Usage: node scripts/validate.mjs [--remote] [--soot /path/to/soot]');
}
const root = resolve(import.meta.dirname, '..');
const catalog = await readCatalog(root);
const cards = await readCards(root, catalog);
await readGeneral(root, catalog);
const { readme, next } = await readmeWithTable(root);
if (readme !== next) throw new Error('README.md: the plugin table is stale; run node scripts/plugin-table.mjs');
// The release tag is cut before the build runs, so a version General cannot derive must fail here.
deriveVersion(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version);
const work = await mkdtemp(join(tmpdir(), 'soot-forge-validate-'));
try {
  const directories = (await readdir(join(root, 'plugins'), { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name);
  const bundled = catalog.plugins.filter(plugin => plugin.source.kind === 'bundled');
  if (directories.some(id => !bundled.some(plugin => plugin.id === id))) throw new Error('Every bundled plugin must be listed in catalog.json');
  for (const plugin of catalog.plugins) {
    if (plugin.source.kind === 'github' && !remote) continue;
    const directory = await materialize(plugin, root, work);
    checkRuntimeSkills(plugin, directory);
    if (await missingTemplates(directory, JSON.parse(readFileSync(join(directory, 'soot-plugin.json'), 'utf8')))) {
      console.warn(`Warning: ${plugin.id} promises scheduled work and has no task template: add commands/<name>.md with a repeat, so a team can start it`);
    }
    // A runtime that provides a deprecated plugin refuses to install it; only an older runtime would.
    if (soot && plugin.stability !== 'deprecated') {
      const archive = join(work, `${plugin.id}.tar.gz`);
      await archivePlugin(directory, archive, plugin.id);
      const deployment = join(work, 'deployment.json');
      // A runtime refuses a deployment with no Soot, so a probe Soot that selects nothing stands in.
      await mkdir(join(work, 'soots', 'probe'), { recursive: true });
      await writeFile(join(work, 'soots', 'probe', 'soot.json'), JSON.stringify({ name: 'Probe' }));
      await writeFile(deployment, JSON.stringify({ plugins_dir: `library-${plugin.id}`, soots: ['soots/probe/soot.json'] }));
      await run(soot, ['add', archive, '--config', deployment, '--json'], { timeout: 30_000, maxBuffer: 1024 * 1024 });
    }
    console.log(`Validated ${plugin.id} (${plugin.source.kind})${plugin.stability === 'deprecated' ? `, deprecated: ships with the Soot runtime ≥ ${plugin.runtime_provides}` : ''}`);
  }
  for (const entry of catalog.retired ?? []) {
    // The loop above materialized every plugin it checked; an unchecked external target is skipped with it.
    if (catalog.plugins.find(plugin => plugin.id === entry.into).source.kind !== 'bundled' && !remote) continue;
    checkRetiredTarget(entry, JSON.parse(readFileSync(join(work, 'plugins', entry.into, 'soot-plugin.json'), 'utf8')));
    console.log(`Retired ${entry.id} → ${entry.into}`);
  }
  for (const card of cards.templates) console.log(`Validated template ${card.id} (${card.team.soots.length} assistants, ${card.team.plugins.join(', ')})`);
  console.log(`Catalog valid: ${catalog.plugins.length} entries; external content ${remote ? 'checked' : 'skipped (use --remote)'}`);
} finally { await rm(work, { recursive: true, force: true }); }
