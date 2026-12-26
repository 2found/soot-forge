// A requirement the owner said yes to becomes a file in the ticket home (never in the product repo), a bbs ticket and one
// `bbs:autopilot` session on the product checkout. The yes approved the idea; the session asks the owner to confirm the
// spec through the ticket's approval record (AGENT_ROLE=dashboard), which team_watch reads and their page answers. The
// session edits the checkout and never commits: a person reviews the uncommitted change and ships it. One uncommitted build
// at a time per checkout, so a second yes waits as `queued` until the first is committed or shipped. When bbs or Orca is not
// there the build is `draft_ready` with the reason, never a silent drop.
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { inList, short } from './base.mjs';
import { runBbs, shq } from './bbs.mjs';
import { projectOf } from './products.mjs';
import { committed, startedIn } from './checkout.mjs';

export const reqName = ref => `REQ-${ref}.md`;
/** The Orca terminal the session runs in (`bbs team spawn` only opens and names it; no bbs:team project is involved). */
export const sessionIdOf = ref => `loop-${ref.toLowerCase()}`;
/** States in which a build has, or is about to have, uncommitted work in its checkout. */
export const HOLDING = ['draft_ready', 'spawned', 'starting', 'building', 'asking', 'answered', 'blocked', 'delivered'];
/** What a build says right after its session was started again on the ticket of an earlier try (team_watch gives it time to write a new status). */
export const RESTARTED = 'Đã mở lại phiên dựng trên ticket cũ; phiên mới tiếp tục từ chỗ đã lưu.';
export const isTicketId = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/.test(v);

/** Where the requirement lives: the ticket home, never the product working tree. */
export function requirementDir(env, repo) {
  const home = env.BABYSIT_HOME || (env.HOME ? join(env.HOME, '.babysit') : null);
  if (!home || !isAbsolute(home)) return null;
  return join(home, 'requirements', basename(repo).replace(/[^\w.-]+/g, '_') || 'product');
}

/** What happens next, in the owner's words: who asks them what, where the change lands, and that shipping is theirs. */
export const nextText = (ticket, repo) =>
  `Bước tiếp: phiên autopilot của ticket ${ticket} đọc yêu cầu rồi hỏi bạn xác nhận đặc tả; câu hỏi hiện ở trang Kinh doanh và bạn trả lời ngay tại đó. Phiên dựng sửa thẳng trong ${repo}, tự review và QA, rồi để thay đổi chưa commit. Nó không commit và không phát hành: xong thì bạn xem, commit và phát hành.`;

/**
 * A project is an absolute path, or a bbs registry workspace by name (`ws`, or `ws/<repo folder>` when it lists several):
 * the name is the same on every machine, bbs knows where it is on this one. {repo} or {why}.
 */
export async function resolveProject(env, project) {
  if (project.startsWith('/')) return { repo: project };
  const [ws, name, ...rest] = project.split('/');
  if (!/^[\w.-]+$/.test(ws) || rest.length) return { why: `"${short(project, 60)}" không phải đường dẫn tuyệt đối hay tên workspace bbs.` };
  const r = await runBbs(env, ['config', 'workspace', 'show', ws]);
  if (r.missing) return { why: `Máy này chưa có bbs nên không tìm được workspace ${ws}.` };
  if (!r.ok) return { why: `bbs không có workspace ${ws} trên máy này.` };
  const paths = r.stdout.split('\n').map(l => /^\s+\S+\s{2}(\/.*?)(?:\s{2}role=\S+)?$/.exec(l)?.[1]).filter(Boolean);
  const hit = name ? paths.filter(p => basename(p) === name) : paths;
  if (hit.length === 1) return { repo: hit[0] };
  return { why: name ? `Workspace ${ws} không có kho ${name} trên máy này.` : `Workspace ${ws} có ${paths.length} kho trên máy này; ghi rõ ${ws}/<tên thư mục kho>.` };
}

/**
 * Who holds a checkout: the other build with uncommitted work there, or null. Autopilot edits the checkout it runs in, so two
 * sessions would mix their changes. A build a person took over (a task that kept its ticket and repo) still has its changes
 * there. A delivered build whose changes are all committed (checkout.mjs) is only waiting for a release and holds nothing.
 */
export async function holderOf(store, repo, key) {
  const rows = await store.query('builds', [inList('state', [...HOLDING, 'task'])], { desc: true, limit: 100 });
  for (const b of rows.filter(b => b.repo === repo && b.handoff !== key && !b.team_id && (b.state !== 'task' || !!b.ticket))) {
    if (b.state !== 'delivered' || !(await committed(repo, b.checkout))) return b.handoff;
  }
  return null;
}

const agentOf = env => env.BBS_TEAM_AGENT || 'claude';
/**
 * Open the ticket's autopilot session in its Orca terminal: {ok, run} when it opened, {running, run} when that terminal is
 * still there (bbs never opens a second), else {why} (and `run`, the command, when there is one to run by hand).
 */
export async function openSession(env, { ref, ticket, repo }) {
  // bbs knows how each agent CLI is told to run a skill unattended, and refuses here when it would stop on a prompt nobody sees.
  const wc = await runBbs(env, ['team', 'worker-command', '--agent', agentOf(env), '--skill', 'autopilot', '--prompt', `--auto builder ${ticket}`, '--dir', repo], { cwd: repo });
  const line = wc.ok ? wc.stdout.trim().split('\n').pop() : '';
  if (wc.missing || !line) return { why: short(wc.stderr, 200) || 'không có bbs' };
  // AGENT_ROLE=dashboard: nobody watches this terminal, so every question becomes the ticket's approval record.
  const run = `AGENT_ROLE=dashboard BABYSIT_TICKET=${ticket} ${line}`;
  const sp = await runBbs(env, ['team', 'spawn', sessionIdOf(ref), '--dir', repo, '--command', run], { cwd: repo, timeoutMs: 60_000 });
  if (sp.ok) return { ok: true, run };
  return /already registered and running/.test(sp.stderr) ? { running: true, run, why: 'phiên cũ vẫn mở' } : { run, why: short(sp.stderr, 140) };
}

/**
 * Write the requirement (never over a file a person may have edited), open the ticket and start its autopilot session.
 * Pure of the plugin store: it returns the row to keep, `{state, repo, requirement_path, ticket, command, note}`; `holder`
 * (repo -> the build already there, or null) is how the caller says a checkout is taken.
 * The repo is the product's project (`product`), resolved on this machine; one that cannot be is `no_repo` with the reason.
 * `ticket` is the one an earlier try opened: a rerun continues it and never opens a second.
 */
export async function launchBuild({ ref, requirement, product = null, ticket = null }, { env, holder = null }) {
  const none = { requirement_path: null, team_id: null, ticket: null, command: null, detail: null };
  const project = projectOf(env, product);
  const found = project ? await resolveProject(env, project) : { why: 'Chưa đặt PRODUCT_REPOS hay PRODUCT_REPO.' };
  const repo = found.repo ?? '';
  if (!repo.startsWith('/') || !existsSync(repo) || !statSync(repo).isDirectory()) {
    return { ...none, repo: repo || project || null, state: 'no_repo', note: `Chưa tìm được kho mã của sản phẩm${product ? ` ${product}` : ''} trên máy này. ${found.why ?? `Không có thư mục ${repo}.`} Sửa PRODUCT_REPOS (hoặc PRODUCT_REPO) rồi bấm Thử lại, hoặc giao việc này cho người.` };
  }
  // A requirement a person already put in the repo is used as it is; a new one goes beside the tickets, so a Go never dirties the working tree.
  const inRepo = join(repo, 'docs', 'requirements', reqName(ref));
  const dir = requirementDir(env, repo);
  if (!existsSync(inRepo) && !dir) {
    return { ...none, repo, state: 'no_repo', note: 'Không có thư mục ticket (BABYSIT_HOME hoặc HOME) để ghi yêu cầu.' };
  }
  const reqPath = existsSync(inRepo) ? inRepo : join(dir, reqName(ref));
  try {
    if (!existsSync(reqPath)) { mkdirSync(dirname(reqPath), { recursive: true }); writeFileSync(reqPath, requirement, { flag: 'wx' }); }
  } catch (e) {
    return { ...none, repo, state: 'no_repo', note: `Không ghi được ${reqName(ref)}: ${short(e.message, 100)}` };
  }
  if (!isTicketId(ticket)) ticket = null;
  const resumed = !!ticket;
  const base = { ...none, repo, requirement_path: reqPath, ticket };
  const busy = holder ? await holder(repo) : null;
  if (busy) return { ...base, state: 'queued', note: `Kho mã đang có một thay đổi khác chưa commit (${busy}). Việc này chờ tới lượt: Soot tự bắt đầu khi thay đổi kia đã được commit hoặc phát hành.` };
  const again = 'Sửa xong bấm Thử lại ở trang Kinh doanh.';
  if (!ticket) {
    const r = await runBbs(env, ['ticket', 'ensure', '--from-input-file', reqPath, '--no-branch'], { cwd: repo });
    if (r.missing) return { ...base, state: 'draft_ready', note: 'Đã ghi yêu cầu, nhưng máy này chưa có bbs (2build) nên chưa dựng được. Cài 2build rồi bấm Thử lại ở trang Kinh doanh.' };
    ticket = /^TICKET=(\S+)$/m.exec(r.stdout)?.[1] ?? null;
    if (!r.ok || !isTicketId(ticket)) return { ...base, state: 'draft_ready', note: `Chưa mở được ticket (${short(r.stderr, 140) || 'bbs ticket ensure không trả mã ticket'}). ${again}` };
    base.ticket = ticket;
  }
  const next = nextText(ticket, repo);
  // A resumed ticket keeps the record of its first start: its half-done work is already in the checkout.
  const start = resumed ? {} : { checkout: await startedIn(repo) };
  let s = await openSession(env, { ref, ticket, repo });
  // The session of the earlier try stopped but its terminal is still open: close that one, the ticket keeps its work.
  if (s.running && resumed) {
    await runBbs(env, ['team', 'retire', sessionIdOf(ref)], { cwd: repo });
    s = await openSession(env, { ref, ticket, repo });
  }
  if (!s.run) return { ...base, state: 'draft_ready', note: `Chưa chạy được ${agentOf(env)} trong kho mã (${s.why}). ${again}` };
  const command = `cd ${shq(repo)} && ${s.run}`;
  if (!s.ok) return { ...base, ...start, command, state: 'draft_ready', note: `Chưa mở được terminal trong Orca (${s.why}). Mở Orca rồi bấm Thử lại, hoặc tự chạy lệnh dưới đây trong một terminal. ${next}` };
  return { ...base, ...start, command, state: 'spawned', ...(resumed ? { detail: RESTARTED } : {}), note: `Đã ghi yêu cầu và mở phiên autopilot. ${next}` };
}
