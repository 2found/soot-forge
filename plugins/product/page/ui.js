// What every part of the page uses: the state, one way to act, and the small elements. Text is set only as text (soot.el).
'use strict';
const ui = (() => {
const $ = id => document.getElementById(id), el = (...a) => soot.el(...a);
/** `form` {what, ref} is the one open form and `draft` what is typed in it; `sure` the press waiting for its second. */
const S = { data: null, tab: 'versions', open: null, form: null, draft: null, wide: false, busy: false, folds: new Set(), sure: '', shown: '', at: null };
const page = { S, $, el, draw: () => {}, load: async () => {} };

const say = (text, error = false) => { $('state').textContent = text; $('state').className = error ? 'error' : 'muted'; };
const button = (label, cls, run, more = {}) => el('button', { type: 'button', class: cls, 'data-key': label, onclick: run, ...(S.busy ? { disabled: true } : {}), ...more }, label);
/** A press that loses something is pressed twice. */
const sure = (label, again, run) => button(S.sure === label ? again : label, S.sure === label ? 'danger' : 'quiet', () => { if (S.sure === label) { S.sure = ''; return run(); } S.sure = label; page.draw(); }, { 'data-key': label });
const can = (...kids) => (S.data.can_act ? kids : []);
const needs = (cls = 'primary') => button('Mở việc chờ bạn', cls, () => soot.open('soot://needs'));
const facts = list => el('dl', {}, ...list.filter(([, v]) => v).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
function fold(key, title, ...body) {
  const d = el('details', {}, el('summary', {}, title), el('div', { class: 'stackless' }, ...body));
  d.open = S.folds.has(key);
  d.addEventListener('toggle', () => (d.open ? S.folds.add(key) : S.folds.delete(key)));
  return d;
}

/** What a refusal says: the plugin's own words, without the code an older app leaves at the end. */
const refusal = e => `Chưa lưu được: ${String(e?.message ?? '').replace(/\s*\([a-z0-9_]+\)\s*$/, '')}`;
async function act(payload, done) {
  if (S.busy) return false;
  S.at = mark(); S.busy = true; page.draw(); say(payload.op === 'sync' ? 'Đang hỏi xưởng…' : 'Đang lưu…');
  let ok = true;
  try {
    const out = (await soot.run('act', payload))?.output, bad = out?.failed?.[0];
    if (bad) say(bad.note, true); else say(typeof done === 'function' ? done(out ?? {}) : out?.sent?.find(x => x.note)?.note ?? done);
  } catch (e) { ok = false; say(refusal(e), true); }
  S.busy = false;
  if (ok) S.form = S.draft = null;
  S.shown = '';
  await page.load();
  return ok;
}

// ---------- forms ----------
function openForm(what, ref, draft, { wide = false, focus } = {}) {
  Object.assign(S, { sure: '', form: { what, ref: ref ?? null }, draft, wide });
  say(''); page.draw();
  if (focus) $(`f-${focus}`)?.focus();
}
const isOpen = (what, ref = null) => S.form?.what === what && S.form.ref === ref;
const closeForm = () => { S.form = S.draft = null; S.sure = ''; };
const cancel = () => button('Thôi', 'quiet', () => { closeForm(); say(''); page.draw(); });
const field = (key, label, tag = 'input', props = {}) => {
  const n = el(tag, { id: `f-${key}`, ...(tag === 'input' ? { type: 'text' } : {}), ...props });
  n.value = S.draft[key] ?? '';
  n.addEventListener('input', () => { S.draft[key] = n.value; });
  return el('label', {}, label, n);
};
const choose = (key, label, options, changed) => {
  const n = el('select', { id: `f-${key}` }, ...options.map(([v, t]) => el('option', { value: v }, t)));
  n.value = S.draft[key] ?? '';
  n.addEventListener('change', () => { S.draft[key] = n.value; changed?.(); });
  return el('label', {}, label, n);
};
/** One question with its answers in sight: [value, title, tag?, says?]. */
const pick = (key, question, options, { note, changed } = {}) => el('fieldset', {}, el('legend', {}, question), note ? el('p', { class: 'small muted' }, note) : null, ...options.map(([v, title, tag, says]) => {
  const n = el('input', { type: 'radio', name: `f-${key}`, id: `f-${key}-${v}`, value: v });
  n.checked = S.draft[key] === v;
  n.addEventListener('change', () => { S.draft[key] = v; changed?.(v); page.draw(); });
  return el('label', { class: `choice ${n.checked ? 'on' : ''}` }, n, el('span', { class: 'grow' }, el('span', { class: 'what' }, title, tag ? el('span', { class: 'badge' }, tag) : null), says ? el('span', { class: 'small muted' }, says) : null));
}));

// ---------- the keyboard's place ----------
/** What has the focus, by name: a redraw makes every element anew. */
function mark() {
  const a = document.activeElement;
  return a && ($('head').contains(a) || $('body').contains(a)) ? { id: a.id, row: a.closest('[data-row]')?.dataset.row, key: a.dataset.key } : null;
}
function refocus(m) {
  const row = m.row && [...document.querySelectorAll('[data-row]')].find(n => n.dataset.row === m.row), within = row || document;
  const to = (m.id && $(m.id)) || [...within.querySelectorAll('[data-key]')].find(n => n.dataset.key === m.key) || row?.querySelector('button, select');
  (to ?? $('state')).focus({ preventScroll: true });
}
return Object.assign(page, { say, button, sure, can, needs, facts, fold, act, openForm, closeForm, isOpen, cancel, field, choose, pick, mark, refocus });
})();
