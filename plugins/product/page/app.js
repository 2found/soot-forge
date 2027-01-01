// Sản phẩm (product): the versions with their items, the releases of each repository, and the repositories with how their code is
// merged and released. soot.view('view') reads product_view, soot.run('act') runs product_action.
'use strict';
(() => {
const W = words, { S, $, el, say, button, can, closeForm, mark, refocus } = ui;
const TABS = { versions, releases, repos };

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
  $('body').replaceChildren(...[setup.draw(), ...TABS[S.tab].draw()].filter(Boolean));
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
/** The watch asks the factory every ten minutes; a page somebody looks at asks sooner, while work is on its way. */
const OLD = 2 * 60_000, UNDER_WAY = ['sent', 'asking', 'landed'];
let asked = 0;
async function freshen() {
  const d = S.data, now = Date.now();
  if (!d?.can_act || S.busy || S.form || !d.items.some(i => UNDER_WAY.includes(i.state)) || now - Math.max(asked, Date.parse(d.factory.at) || 0) < OLD) return;
  asked = now;
  try { await soot.run('act', { op: 'sync' }); await ui.load(true); } catch { /* the line at the top still says when it was asked last */ }
}
soot.ready(() => { const kept = soot.cached('view'); if (kept?.setup && kept.repos?.every(r => 'factory' in r) && kept.versions?.every(v => v.releases)) { S.data = kept; ui.draw(); } soot.live(() => ui.load(true).then(freshen)); });
})();
