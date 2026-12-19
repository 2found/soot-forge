// @ts-check
// Where the team's marketing data lives, drawn under the Thư viện tree ("Nơi lưu"). The desk is told a block from the
// tool ({ok, kind: team|chosen, team, label}); the absolute path is never in that block. It is fetched only when the
// person asks for it (Chép đường dẫn, or opening Đường dẫn), so a path is never drawn unasked. No folder is named in code.
// `u` is the desk's small parts (h, ic, btn, toast, read, soot).
import * as T from './text.js';

const KEY = 'nest://settings/setup?key=MARKETING_ROOT';

/** The words of a root block: its heading and the one line under it. */
export function rootText(/** @type {any} */ root) {
  const team = typeof root?.team === 'string' && root.team ? ` ${root.team.charAt(0).toUpperCase()}${root.team.slice(1)}` : '';
  if (!root?.ok) return { head: root?.kind === 'chosen' ? 'Thư mục marketing' : `Thư mục của đội${team}`, line: 'Không đọc được thư mục này.', bad: true };
  if (root.kind === 'chosen') return { head: 'Thư mục bạn chọn', line: `${root.label ? `${root.label}. ` : ''}Nest không sao lưu thư mục này.`, bad: false };
  return { head: `Thư mục của đội${team}`, line: 'Nằm trong dữ liệu Nest.', bad: false };
}

/** The "Nơi lưu" block. Null when the tool did not send a root (an older tool): the tree then says nothing about it. */
export function rootBlock(/** @type {any} */ root, /** @type {any} */ u) {
  if (!root) return null;
  const { h, ic, btn } = u;
  const x = rootText(root);
  /** @type {string | null} */
  let path = typeof root.path === 'string' ? root.path : null;
  const getPath = async () => {
    if (path) return path;
    const v = await u.read('library', { with_path: true });
    path = typeof v?.root?.path === 'string' ? v.root.path : null;
    return path;
  };
  const code = h('code', null, '');
  const disc = h('details', { class: 'mk-disc sup' }, h('summary', null, ic('right', 's12'), 'Đường dẫn'), h('div', null, code));
  const show = async () => {
    try { code.textContent = (await getPath()) ?? 'Chưa đọc được đường dẫn.'; } catch (e) { code.textContent = 'Chưa đọc được đường dẫn.'; }
  };
  disc.addEventListener('toggle', () => { if (disc.open && !code.textContent) show(); });
  const copy = btn('Chép đường dẫn', async () => {
    let p = null;
    try { p = await getPath(); } catch { p = null; }
    if (!p) { u.toast('Chưa đọc được đường dẫn.', 'err'); return; }
    try { await navigator.clipboard.writeText(p); u.toast('Đã chép.'); return; } catch { /* a sandboxed frame: show it instead */ }
    disc.open = true;
    code.textContent = p;
    u.toast('Chưa chép được. Đường dẫn hiện ở dưới: chọn rồi bấm ⌘C.', 'err');
  }, { cls: 'link', icon: 'copy', k: 'root:copy' });
  const change = btn(x.bad ? 'Mở Kho khóa' : 'Đổi thư mục ở Kho khóa', () => u.soot.open(KEY), { cls: 'link', icon: 'key', k: 'root:set' });
  return h('div', { class: 'mk-root', 'data-k': 'root:block' },
    h('div', { class: 'h' }, ic('folder', 's14'), x.head),
    h('span', { class: x.bad ? 'p err' : 'p' }, x.line),
    h('div', { class: 'a' }, x.bad ? null : copy, change),
    x.bad ? null : disc);
}

/** The same place in a sentence, for the sheet's own messages: "thư mục dữ liệu của đội Marketing". */
export const where = (/** @type {any} */ root) => T.rootWords(root);
