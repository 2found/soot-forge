#!/usr/bin/env node
// Builds a Lohi marketing workspace from this recipe and does every setup step a
// person does not have to: copies the plugins and Soots, writes deployment.json
// (host settings in `env` once the runtime supports it), generates the claim
// key. What is left for a person is printed at the end.
//
//   node examples/lohi-marketing/setup.mjs <workspace-dir> [--port 7790] [--video|--no-video] [--blog cms|git]
//                                       [--blog-remote <git url>] [--product-repo <abs path>] [--cs-runtime-url <url>]
//   node examples/lohi-marketing/setup.mjs --recurring <workspace-dir> [--url <runtime url>] [--token-env <VAR>]
//
// deployment.json has no schedules: the recipe's recurring work is written to recurring.json next to it, one
// POST /v1/workspace/tasks body per recurring task. `--recurring` creates them on the running runtime with the operator
// token held in <VAR> (default: server.token_env, else SOOT_API_TOKEN; unset, the key a local runtime saved for this
// workspace in SOOT_HOME/connections.json) and skips any schedule_id it already has.
//
// The blog is lohi2.com/blog: `--blog cms` (the default) publishes to the 2found hub CMS, site lohi, with the
// operator credential MARKETING_HUB. `--blog git` is the old blog.lohi2.com repository and needs `--blog-remote`.
//
// The Video Soot is added when the workspace already has the 2build plugin
// (--video insists, --no-video leaves it out).
//
// Safe to run again: existing files are replaced from the recipe, the claim key
// and any credential already stored are never touched, no secret is printed.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDevOnly } from '../../scripts/archive.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const forge = resolve(here, '..', '..');

/** Host settings the Soots need (non-secret). `env` is a workspace field from soot 0.13.12. */
export const HOST_ENV = {
  PRODUCT_API_URL: 'https://api.lohi2.com',
  SOOT_BROWSER_PERSISTENT_SOOTS: 'lohi-editor',
  // The scoreboard contract of the Lohi api (small-business): aggregate numbers, read with the agent_mod key.
  SCOREBOARD_URL: 'https://api.lohi2.com/admin/analysis/scoreboard',
  // Where a person answers the readers waiting for one (Lohi admin support queue); named in the daily Cần bạn card.
  SUPPORT_QUEUE_URL: 'https://lohi2.com/admin/support',
  // Where the blog goes live: `cms` = lohi2.com/blog through the hub CMS (MARKETING_HUB), `git` = blog.lohi2.com (LOHI_BLOG_REMOTE).
  LOHI_BLOG_TARGET: 'cms',
};
// LOHI_BLOG_REMOTE has no default: a workspace set up without `--blog-remote` must never be able to push to the real blog repo.
// PRODUCT_REPO has no default either: an approved opportunity starts a bbs:autopilot session there, which edits that checkout, so a scratch
// workspace never points at the real checkout unless `--product-repo` says so. CS_RUNTIME_URL (`--cs-runtime-url`) is optional.

/**
 * The founder's 2server connection, found without asking: LOHI_REPO, else the kiem-lai checkout
 * that holds this forge (a parent directory with .2server/connection.yaml or .json), else
 * ~/.2server. Returns the file or null. Never read or printed.
 */
export function findConnection({ repo = process.env.LOHI_REPO, start = forge, home = homedir() } = {}) {
  const names = ['connection.yaml', 'connection.json'];
  const roots = [];
  if (repo) roots.push(resolve(repo));
  for (let dir = resolve(start); ; dir = dirname(dir)) { roots.push(dir); if (dirname(dir) === dir) break; }
  for (const dir of roots) for (const n of names) if (existsSync(join(dir, '.2server', n))) return join(dir, '.2server', n);
  for (const n of names) if (existsSync(join(home, '.2server', n))) return join(home, '.2server', n);
  return null;
}

export function claimKeyFile(soot = 'lohi-editor', { home = process.env.SOOT_HOME || join(homedir(), '.soot'), credentialsDir } = {}) {
  return join(credentialsDir || home, 'tool-credentials', soot, 'MARKETING_CLAIM_KEY');
}

/** Creates the claim key once. Returns true when it made one. */
export function ensureClaimKey(file) {
  if (existsSync(file)) return false;
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
  chmodSync(file, 0o600);
  return true;
}

function runtimeKnowsEnv(soot) {
  try {
    const schema = JSON.parse(execFileSync(soot, ['schema', 'deployment'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    return Boolean(schema.properties?.env);
  } catch { return false; }
}

const RECEIPT = '.soot-source.json';
const forgeVersion = JSON.parse(readFileSync(join(forge, 'package.json'), 'utf8')).version;
/** A plugin manifest has no top-level version; the release it came from is in the receipt URL, its data shape in storage.version. */
const releaseOf = dir => { try { return /\/download\/v?([0-9][0-9.]*)\//.exec(JSON.parse(readFileSync(join(dir, RECEIPT), 'utf8')).repository)?.[1] ?? ''; } catch { return ''; } };
const storageOf = dir => { try { const v = JSON.parse(readFileSync(join(dir, 'soot-plugin.json'), 'utf8')).storage?.version; return typeof v === 'number' ? v : 0; } catch { return 0; } };
const newer = (a, b) => a.localeCompare(b, 'en', { numeric: true }) > 0;

/**
 * A plugin Forge already installed (it has the install receipt) is left alone unless the recipe's copy is newer: wiping it
 * would drop the receipt and dev-only files would make `soot updates` say the plugin was edited on this host. Otherwise
 * the plugin is copied as the release archive ships it (scripts/archive.mjs), and a receipt that is there is kept.
 */
export function installPlugin(forgeDir, out, id) {
  const to = join(out, 'plugins', id);
  const from = join(forgeDir, 'plugins', id);
  const receipt = join(to, RECEIPT);
  // Kept only when the installed copy is the recipe's release or newer: an older release, or an older data shape, is replaced.
  if (existsSync(receipt) && !(releaseOf(to) && newer(forgeVersion, releaseOf(to))) && storageOf(from) <= storageOf(to)) return 'kept';
  if (existsSync(to)) for (const name of readdirSync(to)) if (name !== RECEIPT) rmSync(join(to, name), { recursive: true, force: true });
  // The release archive's own rule: a copy with a test file the archive omits is no longer the Forge copy.
  cpSync(from, to, { recursive: true, filter: s => !/[\\/]node_modules([\\/]|$)/.test(s) && !isDevOnly(relative(from, s).split(sep).join('/')) });
  return 'copied';
}

/**
 * Merges a fragment's `schedules` into the recipe's recurring work: an id already there is kept unless the fragment lists it in
 * `replace_schedules`, so an id never doubles.
 */
export function mergeSchedules(list, frag) {
  const replace = frag.replace_schedules ?? [];
  const have = new Set(list.map(x => x.id));
  return [...list.filter(x => !replace.includes(x.id)), ...(frag.schedules ?? []).filter(x => !have.has(x.id) || replace.includes(x.id))];
}

/**
 * A recipe schedule entry as the body of POST /v1/workspace/tasks: a recurring task assigned to its Soot, the old id kept as
 * repeat.schedule_id. A deployment has no `schedules`; recurring work lives in the runtime's workspace store.
 */
export const recurringTask = ({ id, name, soot, team, project, every, cron, at, timezone, paused, text, tool, then, wake_when, input, output_schema }) => ({
  title: name || id, assignee_kind: 'soot', assignee: soot, ...(project ? { project } : {}),
  repeat: {
    schedule_id: id, ...(every ? { every } : {}), ...(cron ? { cron } : {}), ...(at ? { at } : {}), ...(timezone ? { timezone } : {}), ...(team ? { team } : {}), ...(paused ? { state: 'paused' } : {}),
    how: { text, ...(tool ? { tool } : {}), ...(then ? { then } : {}), ...(wake_when ? { wake_when } : {}), ...(input ? { input } : {}), ...(output_schema ? { output_schema } : {}) },
  },
});

/**
 * An optional local plugin of this recipe: copied (without tests) when the recipe has it, its fragment merged in: grants into the host,
 * schedules into `recurring` (returned; the input list is not changed).
 */
export function installLocalPlugin(out, id, { host, recurring = [], from = join(here, 'plugins', id) }) {
  if (!existsSync(join(from, 'soot-plugin.json'))) return { installed: false, recurring };
  rmSync(join(out, 'plugins', id), { recursive: true, force: true });
  cpSync(from, join(out, 'plugins', id), { recursive: true, filter: s => !/[\\/](tests|node_modules)([\\/]|$)/.test(s) });
  const file = join(from, 'deployment.fragment.json');
  if (!existsSync(file)) return { installed: true, recurring };
  const frag = JSON.parse(readFileSync(file, 'utf8'));
  host.grants = { ...host.grants, plugins: { ...host.grants?.plugins, ...(frag.grants?.plugins ?? {}) }, approvals: { ...host.grants?.approvals, ...(frag.grants?.approvals ?? {}) } };
  return { installed: true, soot_plugins: frag.soot_plugins, recurring: mergeSchedules(recurring, frag) };
}

export function build(dir, { port = 7790, video, blog = 'cms', blogRemote, productRepo, csRuntimeUrl, soot = 'soot', home, env = runtimeKnowsEnv(soot), connection = findConnection() } = {}) {
  if (!['cms', 'git'].includes(blog)) throw new Error('--blog is cms or git.');
  const out = resolve(dir);
  // The Video Soot selects the 2build plugin, which comes from 2found/2build, not
  // from this setup. Without it the whole workspace would fail to load, so the
  // Soot is added only when the plugin is there (asked for, or by default).
  const has2build = existsSync(join(out, 'plugins', '2build', 'soot-plugin.json'));
  if (video && !has2build) throw new Error('Video Soot cần plugin 2build: chạy `soot add 2found/soot-forge/plugins/2build` trong workspace rồi chạy lại setup (hoặc bỏ --video).');
  video ??= has2build;
  const host = JSON.parse(readFileSync(join(here, 'deployment.example.json'), 'utf8'));
  host.server = { ...host.server, listen: `127.0.0.1:${port}` };
  if (!video) {
    host.soots = host.soots.filter(f => !f.includes('lohi-video'));
    delete host.tool_hosts?.['lohi-video'];
  }
  // `toolbox` (the Video Soot's bash) is provided by the Soot runtime: selected in its soot.json, never installed.
  const plugins = ['marketing', 'browser-use', 'small-business'];
  const hostEnv = { ...HOST_ENV, LOHI_BLOG_TARGET: blog, ...(blogRemote && blog === 'git' ? { LOHI_BLOG_REMOTE: blogRemote } : {}), ...(productRepo ? { PRODUCT_REPO: productRepo } : {}), ...(csRuntimeUrl ? { CS_RUNTIME_URL: csRuntimeUrl } : {}), ...(connection ? { LOHI_CONNECTION: connection } : {}) };
  // The weekly numbers read the token use per team from this workspace's own soot CLI: it needs the deployment file's absolute path.
  hostEnv.LOOP_SOOT_CONFIG = join(out, 'deployment.json');
  if (env) host.env = hostEnv;
  mkdirSync(join(out, 'plugins'), { recursive: true });
  mkdirSync(join(out, 'soots'), { recursive: true });
  for (const id of plugins) installPlugin(forge, out, id);
  rmSync(join(out, 'plugins', 'lohi-blog'), { recursive: true, force: true });
  cpSync(join(here, 'plugins', 'lohi-blog'), join(out, 'plugins', 'lohi-blog'), { recursive: true, filter: s => !/[\\/]tests([\\/]|$)/.test(s) });
  // The slot for the Ops publisher plugin (`lohi-ops`, built apart): when the recipe ships plugins/lohi-ops it is copied like lohi-blog
  // and its optional deployment.fragment.json ({grants: {plugins, approvals}, soot_plugins: {<soot>: [refs]}, schedules, replace_schedules}) is
  // merged in. Absent: nothing changes.
  const ops = installLocalPlugin(out, 'lohi-ops', { host, recurring: JSON.parse(readFileSync(join(here, 'recurring.example.json'), 'utf8')).schedules });
  // Each Soot is a folder (soots/<id>/soot.json + MISSION.md); the shared Lohi brief soots/SOUL.md goes into each one.
  const soul = join(here, 'soots', 'SOUL.md');
  const addSoot = (from, id) => {
    cpSync(from, join(out, 'soots', id), { recursive: true });
    cpSync(soul, join(out, 'soots', id, 'SOUL.md'));
  };
  for (const f of host.soots) addSoot(join(here, dirname(f)), basename(dirname(f)));
  // A local plugin may bring its own Soots (plugins/<id>/soots/<soot>/): they join the workspace's soots/.
  const pluginSoots = join(out, 'plugins', 'lohi-ops', 'soots');
  if (ops.installed && existsSync(pluginSoots)) {
    for (const id of readdirSync(pluginSoots)) {
      if (!existsSync(join(pluginSoots, id, 'soot.json'))) continue;
      addSoot(join(pluginSoots, id), id);
      if (!host.soots.includes(`soots/${id}/soot.json`)) host.soots.push(`soots/${id}/soot.json`);
    }
    rmSync(pluginSoots, { recursive: true, force: true });
  }
  if (ops.soot_plugins) for (const [id, refs] of Object.entries(ops.soot_plugins)) {
    const file = join(out, 'soots', id, 'soot.json');
    const soot = JSON.parse(readFileSync(file, 'utf8'));
    soot.plugins = [...soot.plugins.filter(r => !refs.some(x => x.split(':')[0] === r.split(':')[0])), ...refs];
    writeFileSync(file, JSON.stringify(soot, null, 2) + '\n');
  }
  writeFileSync(join(out, 'deployment.json'), JSON.stringify(host, null, 2) + '\n');
  // The recurring work is not deployment config: recurring.json holds one POST /v1/workspace/tasks body per task (see --recurring).
  const recurring = ops.recurring.map(recurringTask);
  writeFileSync(join(out, 'recurring.json'), JSON.stringify(recurring, null, 2) + '\n');
  const key = claimKeyFile('lohi-editor', { home, credentialsDir: host.ai?.credentials_dir });
  if (ops.installed) plugins.push('lohi-ops');
  return { out, plugins, video, blog, env, hostEnv, connection: Boolean(connection), recurring: recurring.length, keyMade: ensureClaimKey(key), key };
}

/**
 * Creates the workspace's recurring tasks (recurring.json) on a running runtime with its operator token. A task whose
 * schedule_id the runtime already lists (GET /v1/workspace/tasks?repeat=1) is skipped, so a second run creates nothing twice.
 */
export async function createRecurring(dir, { url, token, fetchImpl = fetch } = {}) {
  const out = resolve(dir);
  const tasks = JSON.parse(readFileSync(join(out, 'recurring.json'), 'utf8'));
  const base = (url || `http://${JSON.parse(readFileSync(join(out, 'deployment.json'), 'utf8')).server.listen}`).replace(/\/+$/, '');
  const call = async (path, init = {}) => {
    const res = await fetchImpl(base + path, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${res.status} ${body.message ?? body.error ?? ''}`.trim());
    return body;
  };
  const have = new Set();
  for (let offset = 0; ;) {
    const page = await call(`/v1/workspace/tasks?repeat=1&limit=200&offset=${offset}`);
    for (const t of page.tasks ?? []) if (t.repeat?.schedule_id) have.add(t.repeat.schedule_id);
    if (!page.next_offset) break;
    offset = page.next_offset;
  }
  const r = { created: [], skipped: [], failed: [] };
  for (const t of tasks) {
    const id = t.repeat.schedule_id;
    if (have.has(id)) { r.skipped.push(id); continue; }
    try { await call('/v1/workspace/tasks', { method: 'POST', body: JSON.stringify(t) }); r.created.push(id); } catch (e) { r.failed.push({ id, error: e.message }); }
  }
  return r;
}

/** The key a local runtime saved for this workspace (SOOT_HOME or ~/.soot, connections.json), or null. Never printed. */
export function localConnection(dir, home = process.env.SOOT_HOME || join(homedir(), '.soot')) {
  try {
    const item = JSON.parse(readFileSync(join(home, 'connections.json'), 'utf8')).connections?.[realpathSync(join(resolve(dir), 'deployment.json'))];
    return item?.token ? { url: item.url || undefined, token: item.token } : null;
  } catch { return null; }
}

export const personSteps = ({ productRepo, blog = 'cms', out = '<workspace>' } = {}) => [
  `Sau lần khởi động đầu: tạo việc lặp lại (lịch chạy của các Soot, trong recurring.json) bằng \`node examples/lohi-marketing/setup.mjs --recurring ${out}\` (runtime trên máy này thì không cần token; runtime nơi khác thì để token vận hành trong SOOT_API_TOKEN hoặc chỉ biến bằng --token-env), hoặc nhờ Lead tạo các việc lặp lại trong ${out}/recurring.json. Chạy lại không tạo trùng.`,
  'Đăng nhập X, Facebook, Reddit trong app Soot khi Cần bạn hiện thẻ (mỗi nền tảng một lần bấm).',
  'Đăng nhập Google trong app Soot cho Search Console (tuỳ chọn; không có thì chọn chủ đề theo danh mục). Chưa đăng nhập thì trang Marketing ghi đúng "GSC chưa nối".',
  'Số TikTok/YouTube (tuỳ chọn): cài yt-dlp một lần (`brew install yt-dlp`); chưa cài thì trang Marketing ghi "chưa có số TikTok".',
  blog === 'cms'
    ? 'Đăng blog lên lohi2.com/blog: nhập MARKETING_HUB cho Soot Ops trong app Soot (Cài đặt → Kết nối), token người đăng của site lohi; thiếu hay bị từ chối thì Soot báo đúng một thẻ Cần bạn.'
    : 'Đăng blog (kho git): máy cần git qua SSH tới kho kiem-lai, go, 2server, gcloud đã đăng nhập; thiếu gì Soot báo đúng một thẻ Cần bạn.',
  'Chiến dịch và bảng số sản phẩm (tuỳ chọn): khoá API vai trò agent_mod của Lohi, nhập PRODUCT_ADMIN_KEY trong app Soot.',
  'Cơ hội hằng tuần: mở trang Kinh doanh, bấm Làm / Để sau / Bỏ cho từng cơ hội sản phẩm (nội dung thì Soot tự chạy). ' + (productRepo ? 'Bấm Làm thì Soot mở một phiên bbs:autopilot trong kho sản phẩm (cần bbs và Orca trên máy này); nó hỏi bạn ở trang Kinh doanh, để thay đổi chưa commit, còn commit và phát hành là việc của bạn.' : 'Muốn Soot tự dựng bằng bbs:autopilot thì chạy setup với --product-repo; cần bbs và Orca trên máy này.'),
];

if (import.meta.url === `file://${process.argv[1]}` && process.argv.includes('--recurring')) {
  // node setup.mjs --recurring <workspace-dir> [--url http://127.0.0.1:7790] [--token-env SOOT_API_TOKEN]
  const args = process.argv.slice(2);
  const flagValue = name => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const dir = flagValue('--recurring');
  if (!dir || dir.startsWith('--')) { console.error('usage: node setup.mjs --recurring <workspace-dir> [--url <runtime url>] [--token-env <VAR>]'); process.exit(2); }
  let name = flagValue('--token-env');
  try { name ??= JSON.parse(readFileSync(join(resolve(dir), 'deployment.json'), 'utf8')).server?.token_env || 'SOOT_API_TOKEN'; } catch { name ??= 'SOOT_API_TOKEN'; }
  // No token in the variable: a local runtime keeps its key in the user's connection store, under its deployment.json.
  const saved = !process.env[name] && !args.includes('--token-env') ? localConnection(dir) : null;
  if (!process.env[name] && !saved) { console.error(`${name} is empty${args.includes('--token-env') ? '' : ' and no local runtime key was found'}: export the runtime's operator token in it (never on the command line), or name another variable with --token-env.`); process.exit(2); }
  try {
    const r = await createRecurring(dir, { url: flagValue('--url') || saved?.url, token: process.env[name] || saved.token });
    console.log(`Việc lặp lại: đã tạo ${r.created.length}, bỏ qua ${r.skipped.length} (đã có)${r.failed.length ? `, lỗi ${r.failed.length}: ${r.failed.map(f => `${f.id} (${f.error})`).join('; ')}` : ''}.`);
    process.exit(r.failed.length ? 1 : 0);
  } catch (e) { console.error(`Việc lặp lại: không tạo được (${e.message}).`); process.exit(1); }
} else if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flagValue = name => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const dir = args.find((a, i) => !a.startsWith('--') && !['--port', '--blog', '--blog-remote', '--product-repo', '--cs-runtime-url'].includes(args[i - 1]));
  if (!dir) { console.error('usage: node setup.mjs <workspace-dir> [--port 7790] [--video|--no-video] [--blog cms|git] [--blog-remote <git url>] [--product-repo <abs path>] [--cs-runtime-url <url>]'); process.exit(2); }
  for (const f of ['--product-repo', '--cs-runtime-url']) {
    const v = flagValue(f);
    if (args.includes(f) && (!v || v.startsWith('--'))) { console.error(`${f} needs a value.`); process.exit(2); }
  }
  const productRepo = flagValue('--product-repo');
  if (productRepo && !isAbsolute(productRepo)) { console.error('--product-repo needs an absolute path.'); process.exit(2); }
  const csRuntimeUrl = flagValue('--cs-runtime-url');
  const blogRemote = flagValue('--blog-remote');
  const blog = flagValue('--blog') ?? 'cms';
  if (!['cms', 'git'].includes(blog)) { console.error('--blog is cms or git.'); process.exit(2); }
  if (blog === 'git' && !blogRemote) console.error('Ghi chú: --blog git không có --blog-remote; blog-ready sẽ báo một thẻ Cần bạn.');
  if (args.includes('--blog-remote') && (!blogRemote || blogRemote.startsWith('--'))) { console.error('--blog-remote needs a git address.'); process.exit(2); }
  const port = Number(args[args.indexOf('--port') + 1]) || 7790;
  if (args.includes('--video') && args.includes('--no-video')) { console.error('Chọn một: --video hoặc --no-video.'); process.exit(2); }
  let r;
  try {
    r = build(dir, { port, video: args.includes('--no-video') ? false : args.includes('--video') || undefined, blog, blogRemote, productRepo, csRuntimeUrl });
  } catch (e) { console.error(e.message); process.exit(2); }
  console.log(`Workspace: ${r.out}`);
  console.log(`Plugins: ${r.plugins.join(', ')}, lohi-blog (kèm ${r.keyMade ? 'khoá ký lượt đăng vừa tự sinh' : 'khoá ký lượt đăng đã có'}, không in ra).`);
  if (!r.env) console.log(`Runtime chưa có \`env\`: khởi động với ${Object.entries(r.hostEnv).map(([k, v]) => `${k}=${v}`).join(' ')}`);
  if (r.video) console.log('Video Soot: có (plugin 2build đã cài).');
  else if (args.includes('--no-video')) console.log('Không có Video Soot (--no-video).');
  else console.log('Video Soot: chưa thêm vì workspace chưa có plugin 2build. Muốn làm video: `soot add 2found/soot-forge/plugins/2build` rồi chạy lại setup.');
  console.log(r.connection ? 'Kết nối 2server: đã tìm thấy và ghi vào env (LOHI_CONNECTION).' : 'Kết nối 2server: chưa thấy .2server/connection.yaml; blog-ready sẽ báo một thẻ Cần bạn.');
  if (blog === 'cms') console.log(`Blog: lohi2.com/blog qua CMS của hub (LOHI_BLOG_TARGET=cms). Nhập MARKETING_HUB cho lohi-editor trong app Soot; chưa có thì blog-ready báo một thẻ Cần bạn.${blogRemote ? ' --blog-remote bị bỏ qua.' : ''}`);
  else console.log(blogRemote ? 'Blog: kho git blog.lohi2.com (LOHI_BLOG_TARGET=git); đã ghi LOHI_BLOG_REMOTE theo --blog-remote.' : 'Blog: kho git (LOHI_BLOG_TARGET=git) chưa chọn (không có --blog-remote); Soot sẽ không đăng blog và blog-ready báo một thẻ Cần bạn.');
  console.log(productRepo ? 'Kho sản phẩm: đã ghi PRODUCT_REPO theo --product-repo (khi bạn bấm Go, Soot mở một phiên bbs:autopilot sửa trong kho này và để thay đổi chưa commit).' : 'Kho sản phẩm: chưa chọn (không có --product-repo); bấm Go cho cơ hội sản phẩm sẽ ghi thành việc cho người làm, không mở phiên dựng.');
  console.log(`Việc lặp lại: ${r.recurring} việc trong recurring.json, tạo sau lần khởi động đầu (bước 1 dưới đây).`);
  console.log('Việc chỉ người làm được:');
  personSteps({ productRepo, blog, out: r.out }).forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
}
