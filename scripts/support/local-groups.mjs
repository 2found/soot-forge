// Builds the group release (group archives with their pinned plugin dependencies and groups.json) into a directory, the
// way scripts/build.mjs does, for tests and for `company.mjs --groups`. Only the plugins the groups depend on are archived.
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archivePlugin } from '../archive.mjs';
import { materialize, readCatalog } from '../catalog.mjs';
import { buildGroups, readGroups } from '../groups.mjs';

/**
 * `ledByFirstMember` builds the same groups from a mirror in which a team led by the host's lead (root "") is led by its
 * first member instead. Workaround for a runtime bug (L6 branch loop-l6-b): `soot company check` builds a team's group
 * before the lead joins it, so a lead-led team has no entries and the check refuses it with company_invalid ("entries must
 * name 1 to 32 members"); `company create` loads the lead first and is not affected.
 */
const MIRRORED = ['marketing', 'writing', 'browser-use', 'small-business', 'research', 'health', 'lohi-ops', 'lohi-brand', '2novel-brand', '2found-brand', 'soot-brand'];
const COMPANY_TEAMS = ['business', 'growth', 'operations']; // support is external in the company (its live-chat plugin is not mirrored); finance is retired, the analyst's money review covers it
export async function buildLocalGroups(root, dist, version = '0.0.0', { ledByFirstMember = false } = {}) {
  await mkdir(dist, { recursive: true });
  if (ledByFirstMember) {
    const mirror = await mkdtemp(join(tmpdir(), 'forge-mirror-'));
    try {
      await cp(join(root, 'groups'), join(mirror, 'groups'), { recursive: true });
      const list = JSON.parse(await readFile(join(root, 'groups.json'), 'utf8'));
      list.groups = list.groups.filter(g => COMPANY_TEAMS.includes(g.id)); // the company's teams; the others need plugins the mirror leaves out
      await writeFile(join(mirror, 'groups.json'), JSON.stringify(list));
      const catalog = JSON.parse(await readFile(join(root, 'catalog.json'), 'utf8'));
      catalog.plugins = catalog.plugins.filter(p => MIRRORED.includes(p.id)); delete catalog.retired;
      await writeFile(join(mirror, 'catalog.json'), JSON.stringify(catalog));
      await mkdir(join(mirror, 'plugins'));
      for (const id of MIRRORED) await cp(join(root, 'plugins', id), join(mirror, 'plugins', id), { recursive: true, filter: f => !/node_modules/.test(f) });
      const groups = JSON.parse(await readFile(join(mirror, 'groups.json'), 'utf8'));
      for (const g of groups.groups) {
        const file = join(mirror, g.source), t = JSON.parse(await readFile(file, 'utf8'));
        if (t.root === '' && t.members?.length) { t.root = t.members[0].id; t.default = t.default.filter(id => id !== t.root); }
        await writeFile(file, JSON.stringify(t, null, 2) + '\n');
      }
      return await buildLocalGroups(mirror, dist, version);
    } finally { await rm(mirror, { recursive: true, force: true }); }
  }
  const catalog = await readCatalog(root), groups = await readGroups(root);
  const needed = new Set();
  for (const g of groups.groups) for (const p of JSON.parse(await readFile(join(root, g.source), 'utf8')).plugins) needed.add(p.id);
  const work = await mkdtemp(join(tmpdir(), 'forge-local-groups-'));
  try {
    const projected = [];
    for (const plugin of catalog.plugins.filter(p => needed.has(p.id))) {
      const directory = await materialize(plugin, root, work);
      const name = `${plugin.id}-plugin_${version}.tar.gz`;
      await archivePlugin(directory, join(dist, name), plugin.id);
      const sha256 = createHash('sha256').update(await readFile(join(dist, name))).digest('hex');
      projected.push({ ...plugin, archive: { url: `https://github.com/2found/soot-forge/releases/download/v${version}/${name}`, sha256 } });
    }
    await buildGroups(root, dist, work, version, projected);
  } finally { await rm(work, { recursive: true, force: true }); }
  return dist;
}
