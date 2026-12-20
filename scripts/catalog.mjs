import { lstat, readdir, readFile, cp, mkdir } from 'node:fs/promises';
import { resolve, join, posix } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import Ajv2020 from 'ajv/dist/2020.js';
import { readFileSync } from 'node:fs';

export const run = promisify(execFile);
export const identifier = /^[a-z0-9][a-z0-9_-]{0,63}$/;
// Packs the Soot runtime provides itself: `toolbox` is embedded in its binary and, since runtime 0.22.0, the core
// packs `soot`, `soot-nest` and `nest-lead` (the runtime refuses to install them and ignores a copy on disk). A
// Soot, a group member or a General preset selects them like any pack, but Forge neither carries nor installs them.
export const RUNTIME_PACKS = ['toolbox', 'soot', 'soot-nest', 'nest-lead'];
const repoName = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const commit = /^[0-9a-f]{40}$/;
export const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const skipped = new Set(['.git', '.gitignore', 'node_modules', 'fixtures', 'bin', 'data', 'dist', '__pycache__']);
const checkManifest = new Ajv2020({ strict: false, allErrors: true }).compile(
  JSON.parse(readFileSync(new URL('../schemas/pack.json', import.meta.url), 'utf8')));

function keys(value, allowed, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !allowed.includes(key))) throw new Error(`Invalid ${label} fields`);
}
function text(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x1f\x7f]/.test(value))
    throw new Error(`Invalid ${label}`);
}

// Pack-owned icons mirror the runtime rule (2agent internal/core/config/icons.go):
// either a lowercase lucide name or inline SVG authored by the pack. The SVG is
// drawing markup only: no script, foreignObject, image, use, event handler,
// href, style, external URL or nested root. This checker is deliberately strict
// XML tokenization so a malformed icon is refused before it reaches a runtime.
const ICON_NAME = /^[a-z0-9-]{1,64}$/;
const ICON_SVG_MAX = 8 * 1024;
const ICON_ELEMENTS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'clippath', 'lineargradient', 'radialgradient', 'stop', 'title', 'desc']);
const ICON_ATTRIBUTES = new Set(['id', 'class', 'viewbox', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd', 'points', 'fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'opacity', 'transform', 'transform-origin', 'offset', 'stop-color', 'stop-opacity', 'gradientunits', 'gradienttransform', 'spreadmethod', 'clip-path', 'clip-rule', 'vector-effect', 'color', 'xmlns']);

function iconPaintOK(value) {
  const lower = value.trim().toLowerCase();
  let at = 0;
  while (true) {
    const found = lower.indexOf('url(', at);
    if (found < 0) return true;
    const open = found + 4;
    const close = lower.indexOf(')', open);
    if (close < 0) return false;
    const ref = lower.slice(open, close).trim();
    if (!/^#[a-z0-9_.:-]+$/.test(ref) || ref.includes(' ')) return false;
    at = close + 1;
  }
}

export function validPackIcon(icon) {
  if (typeof icon !== 'string') return false;
  if (ICON_NAME.test(icon)) return true;
  const svg = icon.trim();
  if (svg.length > ICON_SVG_MAX || !svg.startsWith('<svg') || !svg.endsWith('</svg>')) return false;
  const stack = [];
  let roots = 0;
  for (const token of svg.match(/<!--[\s\S]*?-->|<\/?[A-Za-z][^<>]*>/g) ?? []) {
    if (token.startsWith('<!--')) continue;
    if (/^<\//.test(token)) {
      const name = token.slice(2, -1).trim().toLowerCase();
      if (stack.pop() !== name) return false;
      continue;
    }
    const body = token.slice(1, -1).trim();
    const selfClose = body.endsWith('/');
    const source = selfClose ? body.slice(0, -1).trim() : body;
    const space = source.search(/[\s]/);
    const name = (space < 0 ? source : source.slice(0, space)).toLowerCase();
    if (!ICON_ELEMENTS.has(name)) return false;
    if (name === 'svg') {
      roots += 1;
      if (roots !== 1 || stack.length !== 0) return false;
    }
    const attrText = space < 0 ? '' : source.slice(space + 1);
    const attrs = attrText.match(/[A-Za-z_:][A-Za-z0-9_.:-]*(\s*=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g) ?? [];
    if (attrs.join('').replace(/\s/g, '').length !== attrText.replace(/\s/g, '').length) return false;
    for (const attr of attrs) {
      const eq = attr.indexOf('=');
      const rawName = eq < 0 ? attr : attr.slice(0, eq).trim();
      const attrName = rawName.toLowerCase();
      if (eq < 0) return false;
      if (attrName.startsWith('on') || attrName === 'href' || attrName === 'xlink:href' || attrName === 'style' || attrName.includes(':')) return false;
      if (!ICON_ATTRIBUTES.has(attrName)) return false;
      let value = attr.slice(eq + 1).trim();
      const quote = value[0];
      if ((quote === '"' || quote === "'") && value.endsWith(quote)) value = value.slice(1, -1);
      if ((attrName === 'fill' || attrName === 'stroke' || attrName === 'clip-path' || attrName === 'stop-color') && !iconPaintOK(value)) return false;
    }
    if (!selfClose) stack.push(name);
  }
  return roots === 1 && stack.length === 0;
}
export function safePath(path) {
  if (typeof path !== 'string' || !/^[A-Za-z0-9_.\/-]+$/.test(path) ||
      path.startsWith('/') || path.endsWith('/') || posix.normalize(path) !== path ||
      path.split('/').some(part => part === '..' || part.startsWith('.')))
    throw new Error('Pack path must be a clean repository-relative folder');
  return path;
}

export function validateCatalog(catalog) {
  keys(catalog, ['version', 'repository', 'packs', 'retired'], 'catalog');
  if (catalog.version !== 1 || catalog.repository !== '2found/soot-forge' ||
      !Array.isArray(catalog.packs) || catalog.packs.length > 256) throw new Error('Invalid catalog version/repository/packs');
  const ids = new Set();
  for (const pack of catalog.packs) {
    keys(pack, ['id', 'name', 'description', 'tags', 'source', 'stability', 'runtime_provides', 'runtime_skills'], 'pack entry');
    if (typeof pack.id !== 'string' || !identifier.test(pack.id) || ids.has(pack.id)) throw new Error(`Invalid or duplicate pack id: ${pack.id}`);
    if (RUNTIME_PACKS.includes(pack.id)) throw new Error(`Pack ${pack.id} is provided by the Soot runtime; Forge does not carry it`);
    ids.add(pack.id);
    validateRuntimeHandoff(pack);
    text(pack.name, 80, 'name'); text(pack.description, 300, 'description');
    if (!Array.isArray(pack.tags) || pack.tags.length > 8 || new Set(pack.tags).size !== pack.tags.length ||
        pack.tags.some(tag => typeof tag !== 'string' || !identifier.test(tag))) throw new Error(`Invalid tags for ${pack.id}`);
    const source = pack.source;
    keys(source, source?.kind === 'bundled' ? ['kind', 'path'] : ['kind', 'repository', 'path', 'ref', 'version'], 'source');
    safePath(source.path);
    if (source.kind === 'bundled') {
      if (source.path !== `packs/${pack.id}`) throw new Error(`Bundled pack ${pack.id} must live at packs/${pack.id}`);
    } else if (source.kind === 'github') {
      if (typeof source.repository !== 'string' || !repoName.test(source.repository) ||
          source.repository.endsWith('.git') || typeof source.ref !== 'string' || !commit.test(source.ref))
        throw new Error(`External pack ${pack.id} requires owner/repo and a full lowercase commit`);
      // The upstream release the pinned commit belongs to, as bare SemVer (tag v<version>).
      // Installers compare it with a receipt's version; materialize() proves the tag points at ref.
      if (typeof source.version !== 'string' || !stableVersion.test(source.version))
        throw new Error(`External pack ${pack.id} requires source.version as a stable SemVer such as 1.2.3`);
    } else throw new Error(`Unknown source kind for ${pack.id}`);
  }
  validateRetired(catalog.retired ?? [], ids);
  return catalog;
}

// What explains or operates a Soot runtime feature ships with the runtime. A pack
// the runtime now provides stays listed and installable for older runtimes, marked
// `stability: "deprecated"` with `runtime_provides`, the first runtime version that
// carries it (a runtime from then on ignores the installed copy). Once Forge drops
// that support the entry and its folder go and the id joins RUNTIME_PACKS, as
// `soot`, `soot-nest` and `nest-lead` did. A pack that keeps
// its other skills names the moved ones in `runtime_skills` (skill → that version).
function validateRuntimeHandoff(pack) {
  if (pack.stability !== undefined && pack.stability !== 'deprecated') throw new Error(`Pack ${pack.id}: stability is only "deprecated"`);
  if ((pack.stability === 'deprecated') !== (pack.runtime_provides !== undefined))
    throw new Error(`Pack ${pack.id}: runtime_provides goes with stability deprecated`);
  if (pack.runtime_provides !== undefined && (typeof pack.runtime_provides !== 'string' || !stableVersion.test(pack.runtime_provides)))
    throw new Error(`Pack ${pack.id}: runtime_provides must be a stable Soot runtime version such as 0.22.0`);
  if (pack.runtime_skills === undefined) return;
  const skills = pack.runtime_skills;
  if (pack.stability === 'deprecated' || !skills || typeof skills !== 'object' || Array.isArray(skills) ||
      !Object.keys(skills).length || Object.keys(skills).length > 16 ||
      Object.entries(skills).some(([name, version]) => !identifier.test(name) || typeof version !== 'string' || !stableVersion.test(version)))
    throw new Error(`Pack ${pack.id}: runtime_skills maps a skill to the Soot runtime version that provides it, on a pack that is not deprecated`);
}

// The skills runtime_skills names are the pack's own.
export function checkRuntimeSkills(pack, directory) {
  for (const name of Object.keys(pack.runtime_skills ?? {})) {
    try { readFileSync(join(directory, 'skills', name, 'SKILL.md')); }
    catch { throw new Error(`Pack ${pack.id}: runtime_skills names ${name}, which it has no skills/${name}/SKILL.md for`); }
  }
}

// A retired pack was merged into a listed one. Installers move every grant of
// <id> and <id>_<tool> onto the pack and the tool names mapped here, then remove
// the old copy; a tool left out of the map keeps its name.
function validateRetired(retired, ids) {
  if (!Array.isArray(retired) || retired.length > 64) throw new Error('Invalid retired list');
  const seen = new Set();
  for (const entry of retired) {
    keys(entry, ['id', 'into', 'tools'], 'retired entry');
    if (typeof entry.id !== 'string' || !identifier.test(entry.id) || ids.has(entry.id) || seen.has(entry.id))
      throw new Error(`Retired pack ${entry.id} must be a unique id no longer listed`);
    seen.add(entry.id);
    if (!ids.has(entry.into)) throw new Error(`Retired pack ${entry.id} must merge into a listed pack`);
    const map = entry.tools ?? {};
    if (!map || typeof map !== 'object' || Array.isArray(map) || Object.keys(map).length > 64 ||
        Object.entries(map).some(([from, to]) => !identifier.test(from) || typeof to !== 'string' || !identifier.test(to)))
      throw new Error(`Invalid tools map for retired pack ${entry.id}`);
  }
}

// Every tool a retired entry maps to exists in the pack it merged into.
export function checkRetiredTarget(entry, manifest) {
  const tools = new Set((manifest.tools ?? []).map(tool => tool.name));
  for (const to of Object.values(entry.tools ?? {}))
    if (!tools.has(to)) throw new Error(`Retired pack ${entry.id}: ${entry.into} has no tool ${to}`);
}

// `git ls-remote --tags` output for refs/tags/v<version>{,^{}}: the peeled (^{}) line of an
// annotated tag holds the commit; a lightweight tag lists the commit directly.
export function tagCommit(lsRemote, version) {
  const tag = `refs/tags/v${version}`;
  const rows = lsRemote.split('\n').map(line => line.trim().split(/\s+/)).filter(([, name]) => name === tag || name === `${tag}^{}`);
  return (rows.find(([, name]) => name.endsWith('^{}')) ?? rows[0])?.[0];
}

export function sourceLink(pack, catalogRef = 'main') {
  const source = pack.source;
  const repository = source.kind === 'bundled' ? '2found/soot-forge' : source.repository;
  return `https://github.com/${repository}/tree/${source.kind === 'bundled' ? catalogRef : source.ref}/${source.path}`;
}
export function installCommand(pack, catalogRef = 'main') { return `soot add ${sourceLink(pack, catalogRef)}`; }

// Do not follow contributor symlinks, even when they target files in the pack.
// Keep archives bounded and portable. No dependency or contributor scripts run.
export async function validateTree(root) {
  let files = 0, bytes = 0;
  async function walk(path, depth) {
    if (depth > 32) throw new Error('Pack tree is too deep');
    const info = await lstat(path);
    if (info.isSymbolicLink() || (!info.isDirectory() && !info.isFile())) throw new Error(`Pack contains a non-regular file: ${path}`);
    if (info.isFile()) {
      if (++files > 4096 || (bytes += info.size) > 64 * 1024 * 1024) throw new Error('Pack exceeds 4096 files or 64 MiB');
      return;
    }
    for (const name of await readdir(path)) {
      if (skipped.has(name)) continue;
      if (name.startsWith('.') || name === '.env' || name.includes('\\')) throw new Error(`Hidden or non-portable pack file: ${name}`);
      await walk(join(path, name), depth + 1);
    }
  }
  await walk(root, 0);
}

const envName = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const credName = /^[A-Z][A-Z0-9_]{0,63}$/;
const credUse = /\{\{cred:([A-Z][A-Z0-9_]*)\}\}/g;
// A tool whose name says it changes something outside the conversation cannot be a read.
const writeVerb = /(^|_)(create|save|send|publish|delete|remove|unshare|upload|write|edit|update|append|post|deploy|revoke|mint|setup|export|download|convert|render|generate|synthesize|compose|assemble|prepare|action|manage|configure|record|handoff|upsert|mark|scan|queue|react|expert|stimulus|control)(_|$)/;

// The model a pack must satisfy beyond the schema: skills and tools are unique and
// exist, every executable tool declares its mode, every {{cred:NAME}} is declared in
// needs.credentials and every declared one is used, and tools never set run.env.
export function checkPackModel(manifest, expectedID) {
  const problems = [];
  const tools = new Set(), used = new Set();
  for (const tool of manifest.tools ?? []) {
    if (!identifier.test(tool.name) || tools.has(tool.name)) problems.push(`Invalid or duplicate tool: ${tool.name}`);
    tools.add(tool.name);
    const run = tool.run;
    if (!run) continue;
    if (!['read', 'write', 'repair'].includes(run.mode)) problems.push(`Tool ${tool.name} must declare run.mode read, write or repair`);
    else if (run.mode === 'read' && writeVerb.test(tool.name)) problems.push(`Tool ${tool.name} is named like a change but declares run.mode read`);
    if (!identifier.test(run.resource || `${expectedID}_${tool.name}`)) problems.push(`Tool ${tool.name} has an invalid resource`);
    if (run.env?.length) problems.push(`Tool ${tool.name} sets run.env; inherited names belong to needs.env`);
    for (const ref of Object.values(run.secret_env ?? {})) for (const match of ref.matchAll(credUse)) used.add(match[1]);
  }
  const needs = manifest.needs ?? {};
  const declared = new Set(Object.keys(needs.credentials ?? {}));
  for (const name of used) if (!declared.has(name)) problems.push(`Credential ${name} is used by a tool but not declared in needs.credentials`);
  for (const [name, need] of Object.entries(needs.credentials ?? {})) {
    if (!credName.test(name)) problems.push(`Invalid credential name: ${name}`);
    if (!used.has(name)) problems.push(`Credential ${name} is declared but no tool reads {{cred:${name}}}`);
    const from = need.from ?? 'operator';
    if (!['operator', 'workspace', 'data_pool', 'python'].includes(from) && !(from.startsWith('env:') && envName.test(from.slice(4))))
      problems.push(`Credential ${name} has an unknown source: ${from}`);
    if (!need.title || !need.description) problems.push(`Credential ${name} needs a title and a description for the person who supplies it`);
    if ([...(need.title ?? '')].length > 80 || [...(need.description ?? '')].length > 500) problems.push(`Credential ${name}: title is at most 80 and description at most 500 characters`);
  }
  for (const [index, name] of (needs.env ?? []).entries())
    if (!envName.test(name) || needs.env.indexOf(name) !== index) problems.push(`Invalid or duplicate needs.env name: ${name}`);
  const byName = new Map((manifest.tools ?? []).map(tool => [tool.name, tool]));
  for (const area of [manifest.interface?.tool_area, ...(manifest.interface?.tool_areas ?? [])].filter(Boolean)) {
    if (area.view_tool && byName.get(area.view_tool)?.run?.mode !== 'read') problems.push(`Interface view_tool ${area.view_tool} must be a read tool of the pack`);
    if (area.action_tool && !byName.has(area.action_tool)) problems.push(`Interface action_tool ${area.action_tool} is not a tool of the pack`);
  }
  problems.push(...checkPresentation(manifest, byName));
  if (problems.length) throw new Error(`Pack ${expectedID}: ${problems.join('; ')}`);
}

const pieceID = /^[a-z][a-z0-9-]{1,47}$/;
// The runtime's slot registry (config.PieceSlots, 2agent
// docs/contracts/pieces/fixtures/slots.json): whether a pack may declare the
// slot, whether it takes tab (required there) and whether it takes group.
// `rail` is the app's own now: a pack piece there still loads and the runtime
// serves it as a `team.tab` of each team using the pack, so a new piece says
// `team.tab`. `home` is the app's; `tool-area` is named `message`.
// The kit version the runtime serves (2agent config.PieceKit): a piece that
// names another is refused there as kit_unsupported.
const PIECE_KIT = 1;
const PIECE_SLOTS = {
  rail: { pack: true }, home: { pack: false }, 'project.tab': { pack: true, tab: true }, 'team.tab': { pack: true, tab: true },
  'data.tab': { pack: true }, settings: { pack: true, group: true }, message: { pack: false },
};
const programID = /^[a-z][a-z0-9-]{1,31}$/;
const bundleDir = /^[A-Za-z0-9._/-]{1,256}\/$/;
// LocalizedText (pack-manifest-ui): a string or {vi, en?}, each at most max characters.
export function localizedText(value, max) {
  const ok = v => typeof v === 'string' && v.trim() !== '' && [...v].length <= max && !/[\x00-\x1f\x7f]/.test(v);
  if (typeof value === 'string') return ok(value);
  return !!value && typeof value === 'object' && !Array.isArray(value) && ok(value.vi) &&
    (value.en === undefined || ok(value.en)) && Object.keys(value).every(key => key === 'vi' || key === 'en');
}

// soot-pages §1 and pack-manifest-ui §1: pieces and programs name tools of the
// pack with the right mode, so the host refusal (piece_invalid) never reaches an
// installed pack. Presentation only: none of this grants an operation.
function checkPresentation(manifest, byName) {
  const problems = [];
  if (manifest.name !== undefined && !localizedText(manifest.name, 48)) problems.push('name must be a string or {vi, en?} of at most 48 characters');
  if (typeof manifest.description === 'object' && !localizedText(manifest.description, 280)) problems.push('description must be a string or {vi, en?} of at most 280 characters');
  for (const lang of ['vi', 'en']) {
    const words = manifest.keywords?.[lang];
    if (words !== undefined && !(Array.isArray(words) && words.length <= 16 && words.every(w => typeof w === 'string' && w.trim() !== '' && [...w].length <= 32))) problems.push(`keywords.${lang} must be at most 16 words of at most 32 characters`);
  }
  if (manifest.keywords !== undefined && Object.keys(manifest.keywords ?? {}).some(key => key !== 'vi' && key !== 'en')) problems.push('keywords holds only vi and en');
  for (const area of [manifest.interface?.tool_area, ...(manifest.interface?.tool_areas ?? [])].filter(Boolean)) {
    const c = area.capabilities;
    if (c === undefined) continue;
    if (!['none', 'pointer', 'keyboard', 'full', undefined].includes(c.input) || !['none', 'websocket', undefined].includes(c.stream) || !['none', 'frames', undefined].includes(c.pacing)) problems.push(`Tool area ${area.id}: unsupported capabilities`);
    if (area.stream !== undefined && c.stream !== undefined && area.stream !== c.stream) problems.push(`Tool area ${area.id}: stream and capabilities.stream disagree`);
  }
  // channel.platforms (pack-manifest-ui §2), mirroring the host's
  // ChannelPlatform.validate and DecodePlatformUI, so a refused declaration
  // never reaches an installed pack.
  const platforms = new Set();
  for (const pl of manifest.channel?.platforms ?? []) {
    const at = `Platform ${pl?.id}`;
    if (!/^[a-z][a-z0-9-]{1,31}$/.test(pl?.id ?? '') || pl.id === 'web' || platforms.has(pl.id)) problems.push(`${at}: invalid or duplicate id`);
    platforms.add(pl?.id);
    if (!['supervised', 'remote'].includes(pl?.mode)) problems.push(`${at}: mode must be supervised or remote`);
    const prefix = /^[a-z][a-z0-9]{1,15}$/;
    if (pl?.request_prefix != null ? !prefix.test(pl.request_prefix) : !prefix.test(pl?.id ?? '')) problems.push(`${at}: request_prefix must be ^[a-z][a-z0-9]{1,15}$ (required when the id is not one)`);
    const ui = pl?.ui;
    if (ui === undefined) continue;
    const allowed = (o, names) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => names.includes(k));
    if (!allowed(ui, ['label', 'icon', 'guide', 'fields', 'errors'])) { problems.push(`${at}: ui holds only label, icon, guide, fields, errors`); continue; }
    if (!localizedText(ui.label, 48) || !validPackIcon(ui.icon ?? '')) problems.push(`${at}: ui needs a label and an icon (a lowercase icon name or inline SVG)`);
    if (ui.guide !== undefined && !(Array.isArray(ui.guide) && ui.guide.length <= 12 && ui.guide.every(g => localizedText(g, 280)))) problems.push(`${at}: ui.guide is at most 12 localized steps`);
    const keys = new Set();
    if (ui.fields !== undefined && !(Array.isArray(ui.fields) && ui.fields.length <= 12)) problems.push(`${at}: ui.fields is at most 12 fields`);
    for (const f of Array.isArray(ui.fields) ? ui.fields : []) {
      if (!allowed(f, ['key', 'label', 'kind', 'help']) || !/^[a-z][a-z0-9_]{0,47}$/.test(f.key ?? '') || keys.has(f.key) || !['secret', 'text'].includes(f.kind) || !localizedText(f.label, 48) || (f.help !== undefined && !localizedText(f.help, 280))) problems.push(`${at}: ui field ${f?.key}: unique key, kind secret or text, with a label`);
      keys.add(f?.key);
    }
    if (ui.errors !== undefined && !(allowed(ui.errors, Object.keys(ui.errors ?? {})) && Object.entries(ui.errors).every(([code, text]) => /^[a-z][a-z0-9_]{0,63}$/.test(code) && localizedText(text, 400)))) problems.push(`${at}: ui.errors maps lowercase codes to localized text`);
  }
  // interface.pieces (soot-pages v2 §1, nest-extensions §3), mirroring the host's
  // validatePieces: a refused piece (piece_invalid) never reaches an installed pack.
  if (manifest.interface?.pages !== undefined) problems.push('interface.pages is retired: declare interface.pieces (soot-pages v2)');
  const pieces = manifest.interface?.pieces;
  if (pieces !== undefined && !(Array.isArray(pieces) && pieces.length >= 1 && pieces.length <= 8)) problems.push('a pack declares 1 to 8 pieces');
  const seen = new Set(), tabs = new Map();
  for (const piece of Array.isArray(pieces) ? pieces : []) {
    const at = `Piece ${piece.id}`;
    if (!pieceID.test(piece.id ?? '')) problems.push(`${at}: invalid id`);
    else if (seen.has(piece.id)) problems.push(`${at}: duplicate_id`);
    seen.add(piece.id);
    const slot = PIECE_SLOTS[piece.slot];
    if (!slot) problems.push(`${at}: unknown_slot ${piece.slot}`);
    else if (!slot.pack) problems.push(`${at}: slot_not_allowed ${piece.slot}`);
    if (slot?.tab && piece.tab === undefined) problems.push(`${at}: tab_required`);
    if (slot && !slot.tab && piece.tab !== undefined) problems.push(`${at}: tab_not_allowed`);
    if (piece.tab !== undefined) {
      if (!pieceID.test(piece.tab?.id ?? '')) problems.push(`${at}: tab id must match ${pieceID}`);
      else if (!localizedText(piece.tab.label, 48)) problems.push(`${at}: a tab needs a label of at most 48 characters`);
      else {
        const label = JSON.stringify(typeof piece.tab.label === 'string' ? { vi: piece.tab.label } : { vi: piece.tab.label.vi, en: piece.tab.label.en });
        if (tabs.has(piece.tab.id) && tabs.get(piece.tab.id) !== label) problems.push(`${at}: tab_conflict ${piece.tab.id}`);
        tabs.set(piece.tab.id, label);
      }
    }
    if (piece.group !== undefined && (!slot?.group || !['server', 'soot'].includes(piece.group))) problems.push(`${at}: group_not_allowed (group is server or soot, only on a settings piece)`);
    if (piece.order !== undefined && !(Number.isInteger(piece.order) && piece.order >= 0 && piece.order <= 999)) problems.push(`${at}: order is 0 to 999`);
    if (piece.kit !== undefined && piece.kit !== PIECE_KIT) problems.push(`${at}: kit_unsupported ${piece.kit} (the runtime serves kit ${PIECE_KIT})`);
    if (!['operator', 'member'].includes(piece.access)) problems.push(`${at}: access must be operator or member`);
    if (!localizedText(piece.label, 48)) problems.push(`${at}: label must be a string or {vi, en?} of at most 48 characters`);
    if (!validPackIcon(piece.icon ?? '')) problems.push(`${at}: icon must be a lowercase icon name or inline SVG`);
    if (typeof piece.bundle !== 'string' || !bundleDir.test(piece.bundle)) problems.push(`${at}: bundle must be a pack folder ending in /`);
    if (piece.provides !== undefined && !(Array.isArray(piece.provides) && piece.provides.length <= 8 && piece.provides.every(c => typeof c === 'string' && pieceID.test(c)))) problems.push(`${at}: provides is at most 8 capability names`);
    if (Array.isArray(piece.provides) && piece.provides.some(c => typeof c === 'string' && c.startsWith('flow-'))) problems.push(`${at}: provides flow-<id> is refused: use slot project.tab with tab {id, label}`);
    const view = byName.get(piece.data?.view_tool);
    if (!view?.run) problems.push(`${at}: tool_missing view_tool ${piece.data?.view_tool}`);
    else if (view.run.mode !== 'read') problems.push(`${at}: view_not_read ${piece.data.view_tool}`);
    else if (view.run.stdin !== 'context') problems.push(`${at}: stdin_not_context ${piece.data.view_tool}`);
    if (piece.data?.action_tool !== undefined) {
      const action = byName.get(piece.data.action_tool);
      if (!action?.run) problems.push(`${at}: tool_missing action_tool ${piece.data.action_tool}`);
      else if (action.run.stdin !== 'context') problems.push(`${at}: stdin_not_context ${piece.data.action_tool}`);
    }
  }
  // outcomes (host config.validateOutcomes): what a finished unit of work is.
  const outcomes = new Set();
  if ((manifest.outcomes ?? []).length > 32) problems.push('at most 32 outcomes');
  for (const [i, o] of (manifest.outcomes ?? []).entries()) {
    const at = `Outcome ${o?.id ?? i}`;
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(o?.id ?? '') || outcomes.has(o.id)) problems.push(`${at}: invalid or duplicate id`);
    outcomes.add(o?.id);
    if (!localizedText(o?.label, 80)) problems.push(`${at}: label needs vi text`);
    if (typeof o?.unit !== 'string' || !o.unit.trim() || o.unit.length > 32) problems.push(`${at}: unit is 1..32 characters`);
    if (o?.void_window !== undefined && !(/^(\d+h)?(\d+m)?(\d+s)?$/.test(o.void_window) && o.void_window !== '')) problems.push(`${at}: void_window is a duration such as 72h`);
    if (o?.void_on !== undefined && o.void_on !== 'binding_activity') problems.push(`${at}: void_on is binding_activity`);
  }
  const programs = new Set();
  for (const program of manifest.programs ?? []) {
    const at = `Program ${program.id}`;
    if (!programID.test(program.id ?? '') || programs.has(program.id)) problems.push(`${at}: invalid or duplicate id`);
    programs.add(program.id);
    if (!localizedText(program.label, 48)) problems.push(`${at}: label must be a string or {vi, en?} of at most 48 characters`);
    if (!Number.isInteger(program.size_mb) || program.size_mb < 0 || program.size_mb > 100000) problems.push(`${at}: size_mb must be a whole number of MB`);
    if (byName.get(program.check_op)?.run?.mode !== 'read') problems.push(`${at}: check_op ${program.check_op} must be a read tool of the pack`);
    const install = byName.get(program.install_op)?.run?.mode;
    if (install !== 'write' && install !== 'repair') problems.push(`${at}: install_op ${program.install_op} must be a write tool of the pack`);
  }
  return problems;
}

// A piece bundle is a pack folder holding index.html, at most 5 MiB (soot-pages v2 §1).
export async function checkPieceBundles(root, manifest) {
  for (const piece of manifest.interface?.pieces ?? []) {
    const folder = safePath(piece.bundle.replace(/\/$/, ''));
    let bytes = 0;
    async function size(path) {
      const info = await lstat(path);
      if (info.isFile()) { bytes += info.size; return; }
      for (const name of await readdir(path)) if (!skipped.has(name)) await size(join(path, name));
    }
    const index = await lstat(join(root, folder, 'index.html')).catch(() => null);
    if (!index?.isFile()) throw new Error(`Piece ${piece.id}: bundle_missing ${piece.bundle}index.html`);
    await size(join(root, folder));
    if (bytes > 5 * 1024 * 1024) throw new Error(`Piece ${piece.id}: bundle_too_large (${bytes} bytes; at most 5 MiB)`);
  }
}

// Skills are the folders skills/<name>/SKILL.md; the frontmatter `name` is the
// skill's name, used as is (no pack prefix), and it equals the folder name.
export function skillFrontmatter(text) {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  const fields = {};
  if (!match) return fields;
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([A-Za-z_-]+):\s*(.*)$/.exec(line);
    if (!field) continue;
    let value = field[2].trim();
    if (/^".*"$/.test(value)) { try { value = JSON.parse(value); } catch { /* keep the raw text */ } }
    else if (/^'.*'$/.test(value)) value = value.slice(1, -1).replace(/''/g, "'");
    fields[field[1]] = value;
  }
  return fields;
}

// [{name, description, file}] of a pack folder, sorted by name.
export async function readSkills(root) {
  const base = join(root, 'skills');
  const entries = await readdir(base, { withFileTypes: true }).catch(() => []);
  const skills = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) throw new Error(`skills/${entry.name} must be a folder skills/<name>/SKILL.md`);
    const file = `skills/${entry.name}/SKILL.md`;
    const info = await lstat(join(root, file)).catch(() => null);
    if (!info?.isFile() || info.size > 128 * 1024) throw new Error(`Missing/oversized skill: ${file}`);
    const meta = skillFrontmatter(await readFile(join(root, file), 'utf8'));
    skills.push({ name: meta.name ?? entry.name, description: meta.description ?? '', file, folder: entry.name });
  }
  return skills;
}

export function checkSkills(skills, expectedID) {
  const problems = [], seen = new Set();
  for (const skill of skills) {
    if (!identifier.test(skill.name) || seen.has(skill.name)) problems.push(`Invalid or duplicate skill: ${skill.name}`);
    seen.add(skill.name);
    if (skill.name !== skill.folder) problems.push(`Skill ${skill.file}: frontmatter name ${skill.name} must equal its folder`);
    if (!skill.description.trim()) problems.push(`Skill ${skill.file} needs a frontmatter description`);
  }
  if (problems.length) throw new Error(`Pack ${expectedID}: ${problems.join('; ')}`);
}

export async function validatePack(root, expectedID) {
  await validateTree(root);
  const raw = await readFile(join(root, 'pack.json'));
  if (raw.length > 16 * 1024 * 1024) throw new Error('Pack manifest exceeds 16 MiB');
  const manifest = JSON.parse(raw);
  if (!checkManifest(manifest)) throw new Error(`Invalid pack manifest: ${JSON.stringify(checkManifest.errors)}`);
  if (!identifier.test(expectedID)) throw new Error(`Pack folder is not a valid id: ${expectedID}`);
  for (const retired of ['capabilities', 'use']) if (retired in manifest) throw new Error(`Pack ${expectedID} has retired field ${retired}`);
  checkPackModel(manifest, expectedID);
  // from "python": the runtime prepares the interpreter from the pack's own lock.
  if (Object.values(manifest.needs?.credentials ?? {}).some(need => need.from === 'python')) {
    const lock = await lstat(join(root, 'requirements.lock')).catch(() => null);
    if (!lock?.isFile()) throw new Error(`Pack ${expectedID}: a credential from "python" needs a requirements.lock at the pack root`);
  }
  await checkPieceBundles(root, manifest);
  checkSkills(await readSkills(root), expectedID);
  for (const tool of manifest.tools ?? []) {
    if (!tool.run) continue;
    safePath(tool.run.program);
    if (tool.run.directory && tool.run.directory !== '.') safePath(tool.run.directory);
  }
  return manifest;
}

export async function readCatalog(root) {
  const file = await readFile(join(root, 'catalog.json'));
  if (file.length > 256 * 1024) throw new Error('Catalog exceeds 256 KiB');
  return validateCatalog(JSON.parse(file));
}

export async function materialize(pack, root, work) {
  const source = pack.source;
  let directory = resolve(root, source.path);
  if (source.kind === 'github') {
    const repo = join(work, 'repositories', pack.id);
    await mkdir(repo, { recursive: true });
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
    Object.assign(env, { GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' });
    const git = (...args) => run('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'protocol.ext.allow=never', '-c', 'protocol.file.allow=never', ...args], { cwd: repo, env, timeout: 120_000, maxBuffer: 1024 * 1024 });
    await git('init');
    await git('fetch', '--depth=1', '--no-tags', `https://github.com/${source.repository}.git`, source.ref);
    await git('checkout', '--detach', 'FETCH_HEAD');
    const { stdout } = await git('rev-parse', 'HEAD');
    if (stdout.trim() !== source.ref) throw new Error(`External commit mismatch: ${pack.id}`);
    const tags = await git('ls-remote', '--tags', `https://github.com/${source.repository}.git`, `refs/tags/v${source.version}`, `refs/tags/v${source.version}^{}`);
    if (tagCommit(tags.stdout, source.version) !== source.ref)
      throw new Error(`External ${pack.id}: tag v${source.version} does not point at pinned commit ${source.ref}`);
    directory = join(repo, source.path);
  }
  // Validate each ancestor; a symlink at the selected folder's parent can escape
  // the repository even if none of the pack's own descendants is a symlink.
  const repoRoot = source.kind === 'github' ? join(work, 'repositories', pack.id) : resolve(root);
  let ancestor = repoRoot;
  for (const part of source.path.split('/')) {
    ancestor = join(ancestor, part);
    if (!(await lstat(ancestor)).isDirectory()) throw new Error(`Pack path is not a regular directory: ${ancestor}`);
  }
  await validatePack(directory, pack.id);
  const dest = join(work, 'packs', pack.id);
  await mkdir(join(work, 'packs'), { recursive: true });
  await cp(directory, dest, { recursive: true, filter: path => !skipped.has(path.split(/[\\/]/).at(-1)) });
  return dest;
}
