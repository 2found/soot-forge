// Builds the team release (team archives with their pinned plugin dependencies and teams.json) into a directory, the
// way scripts/build.mjs does for tests. Only the plugins the teams depend on are archived.
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archivePlugin } from '../archive.mjs';
import { materialize, readCatalog } from '../catalog.mjs';
import { buildTeams, readTeams } from '../teams.mjs';

export async function buildLocalTeams(root, dist, version = '0.0.0') {
  await mkdir(dist, { recursive: true });
  const catalog = await readCatalog(root), teams = await readTeams(root);
  const needed = new Set();
  for (const g of teams.teams) for (const p of JSON.parse(await readFile(join(root, g.source), 'utf8')).plugins) needed.add(p.id);
  const work = await mkdtemp(join(tmpdir(), 'forge-local-teams-'));
  try {
    const projected = [];
    for (const plugin of catalog.plugins.filter(p => needed.has(p.id))) {
      const directory = await materialize(plugin, root, work);
      const name = `${plugin.id}-plugin_${version}.tar.gz`;
      await archivePlugin(directory, join(dist, name), plugin.id);
      const sha256 = createHash('sha256').update(await readFile(join(dist, name))).digest('hex');
      projected.push({ ...plugin, archive: { url: `https://github.com/2found/soot-forge/releases/download/v${version}/${name}`, sha256 } });
    }
    await buildTeams(root, dist, work, version, projected);
  } finally { await rm(work, { recursive: true, force: true }); }
  return dist;
}
