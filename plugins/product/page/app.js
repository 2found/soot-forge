// Sản phẩm (product): the versions with their items, the releases of each repository, and the repositories with how their code is
// merged and released. soot.view('view') reads product_view, soot.run('act') runs product_action.
'use strict';
(() => {
const W = words, { S, $, el, say, button, can, needs, act, closeForm, mark, refocus } = ui;
const TABS = { versions, releases, repos };

/** The page is as old as the last look at the factory: say so when nothing looks by itself. */
function unwatched() {
  if (S.data.watching || !S.data.can_act || !(S.data.items.length || S.data.repos.length)) return null;
  return el('section', { class: 'card', 'aria-label': 'Chưa tự cập nhật' }, el('div', { class: 'row' }, el('div', { class: 'grow' }, el('div', {}, 'Trang này chưa tự cập nhật từ xưởng'), el('div', { class: 'small muted' }, 'Bật việc lặp “Theo dõi việc sản phẩm ở xưởng” ở Cần bạn thì mỗi 10 phút trang tự hỏi xưởng một lần.')),
    el('div', { class: 'buttons' }, needs(''), button('Hỏi xưởng ngay', '', () => act({ op: 'sync' }, out => (out.news ? 'Đã cập nhật.' : 'Xưởng chưa có gì mới.'))))));
}
function head() {
  const { product, factory: f } = S.data;
  const tab = ([id, t]) => { const n = t.waits(); return button(t.label, '', () => { S.tab = id; closeForm(); say(''); ui.draw(); }, { 'aria-pressed': String(S.tab === id), ...(n ? { 'aria-label': `${t.label}, ${n} chờ bạn` } : {}) }); };
  const tabs = Object.entries(TABS).map(x => { const b = tab(x), n = x[1].waits(); if (n) b.append(el('span', { class: 'badge warning', 'aria-hidden': 'true' }, String(n))); return b; });
  $('head').replaceChildren(el('div', { class: 'top' }, el('div', { class: 'grow' }, el('h1', {}, product.name),
    f.ok === false ? el('p', { class: 'small error' }, f.note) : el('p', { class: 'small muted' }, [product.version_now ? `Khách đang dùng ${product.version_now}` : '', f.at ? `hỏi xưởng lúc ${W.time(f.at)}` : ''].filter(Boolean).join(' · '))),
  ...can(...TABS[S.tab].buttons())), el('nav', { class: 'tabs', 'aria-label': 'Phần' }, ...tabs));
}
ui.draw = () => {
  if (!S.data) return;
  if (S.form && !S.draft) S.form = null;
  const at = S.busy ? null : S.at ?? mark();
  if (S.sure && !S.form) S.sure = '';
  head();
  $('body').replaceChildren(...[unwatched(), ...TABS[S.tab].draw()].filter(Boolean));
  if (at) { S.at = null; refocus(at); }
};
/** Read again. By itself (`live`) it leaves a page nobody changed, and a form somebody types in, as they stand. */
ui.load = async (live = false) => {
  try {
    const data = await soot.view('view'), now = JSON.stringify(data);
    if ($('state').textContent === 'Đang đọc…') say('');
    if (live && (now === S.shown || S.busy)) return;
    S.data = data;
    if (live && S.form) return;
    S.shown = now;
    ui.draw();
  } catch (e) { say(`Chưa đọc được trang: ${e.message}`, true); }
};
soot.ready(() => { const kept = soot.cached('view'); if (kept?.repos?.every(r => 'factory' in r)) { S.data = kept; ui.draw(); } soot.live(() => ui.load(true)); });
})();
