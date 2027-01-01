// What draws the picture posts: satori (layout) and resvg (pixels), pure JavaScript and WebAssembly, so it runs on a
// server with no browser. The packages are not in this plugin: the first draw brings them into the Soot host's cache,
// exactly the ones slides-kit/package-lock.json names, each checked against its sha512, and runs none of their scripts.
import { createHash, randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fail } from './store.mjs';

const LOCK = new URL('../slides-kit/package-lock.json', import.meta.url);
const REGISTRY = 'https://registry.npmjs.org/';
const WEIGHTS = [500, 700, 900];
const SUBSETS = ['vietnamese', 'latin', 'latin-ext'];

const untar = (file, dir) => new Promise((ok, no) => execFile('tar', ['-xzf', file, '-C', dir, '--strip-components=1'], (e) => (e ? no(e) : ok())));

async function bring(dir, packages, fetchImpl) {
  await Promise.all(packages.map(async ([at, p]) => {
    if (!p.resolved?.startsWith(REGISTRY) || !p.integrity?.startsWith('sha512-')) fail('kit_invalid', `The picture kit's lockfile names no checked source for ${at}.`);
    const res = await fetchImpl(p.resolved, { signal: AbortSignal.timeout(90_000) }).catch(() => null);
    if (!res?.ok) fail('kit_unreachable', 'The packages that draw pictures could not be downloaded. Try again in a few minutes.');
    const bytes = Buffer.from(await res.arrayBuffer());
    if (`sha512-${createHash('sha512').update(bytes).digest('base64')}` !== p.integrity) fail('kit_invalid', `${at} is not the file the lockfile names.`);
    const to = join(dir, at), tgz = `${to}.tgz`;
    await mkdir(to, { recursive: true });
    await writeFile(tgz, bytes);
    await untar(tgz, to);
    await rm(tgz);
  }));
}

/** The kit's folder, downloaded when this version is not there yet. Two first draws at once: the later one is thrown away. */
async function kitDir(env, fetchImpl) {
  const text = await readFile(LOCK, 'utf8');
  const cache = env.XDG_CACHE_HOME || (env.HOME ? join(env.HOME, '.cache') : null);
  if (!cache) fail('kit_unreachable', 'No HOME to keep the picture kit in.');
  const dir = join(cache, 'soot-marketing', `slides-${createHash('sha256').update(text).digest('hex').slice(0, 12)}`);
  if (await stat(dir).catch(() => null)) return dir;
  const part = `${dir}.${randomBytes(4).toString('hex')}`;
  try {
    await bring(part, Object.entries(JSON.parse(text).packages).filter(([at]) => at), fetchImpl);
    await rename(part, dir).catch(async (e) => { if (!(await stat(dir).catch(() => null))) throw e; });
  } finally { await rm(part, { recursive: true, force: true }); }
  return dir;
}

/** {draw(node, {width, height, onNode}) -> svg, png(svg) -> Buffer}. */
export async function slidesKit(env, fetchImpl = fetch) {
  const dir = await kitDir(env, fetchImpl), at = (p) => join(dir, 'node_modules', p);
  const load = (p) => import(pathToFileURL(at(p)).href);
  const [{ default: satori }, resvg, wasm] = await Promise.all([load('satori/dist/index.js'), load('@resvg/resvg-wasm/index.mjs'), readFile(at('@resvg/resvg-wasm/index_bg.wasm'))]);
  await resvg.initWasm(wasm);
  const fonts = (await Promise.all(WEIGHTS.flatMap(weight => SUBSETS.map(async s => ({ name: s === 'vietnamese' ? 'Slide' : `Slide ${s}`, weight, style: 'normal', data: await readFile(at(`@fontsource/be-vietnam-pro/files/be-vietnam-pro-${s}-${weight}-normal.woff`)) })))));
  return {
    draw: (node, { width, height, onNode }) => satori(node, { width, height, fonts, onNodeDetected: onNode }),
    png: (svg) => { const r = new resvg.Resvg(svg, { font: { loadSystemFonts: false } }), image = r.render(); try { return Buffer.from(image.asPng()); } finally { image.free(); r.free(); } },
  };
}
