// Git & phát hành of one repository: which way its code goes, whether work merges by itself, whether a release goes out by itself.
// The page asks; the factory puts a card in Cần bạn, and the yes there changes it.
'use strict';
const settings = (() => {
const W = words, { S, el, button, can, needs, facts, act, openForm, isOpen, cancel, field, choose, pick } = ui;
const FLOWS = ['trunk', 'develop', 'staging', 'review'], two = f => W.TWO.includes(f);
const asked = r => r.factory?.asked.open.find(a => a.do === 'settings');

function open(r) {
  const s = { ...r.factory.settings, ...asked(r)?.set }, live = s.production || s.base || 'main';
  // A repository that has no way yet starts from the one most use; what nobody chose is left as the team has it.
  const start = s.flow ? {} : { flow: 'develop', base: 'develop', production: live };
  openForm('settings', r.place, { on: 'thu', at: '17:00', tag: '', approve: '', when: '', version: '', by: '', check: s.flow ? '' : (r.checks ?? []).join('\n'), ...s, ...start, more: false });
}
/** Another way brings its own branch for work and its own answer to "does it merge by itself". */
function changeFlow(flow) {
  const d = S.draft;
  if (two(flow) && (!d.base || d.base === d.production)) d.base = 'develop';
  d.merge = flow === 'review' ? 'ask' : 'auto';
}

const list = (words, none) => [...(none ? [['', none]] : []), ...Object.entries(words)];
function form(r) {
  const d = S.draft, p = r.factory, isNew = !p.settings.flow, main = d.production || 'main', base = two(d.flow) ? d.base || 'develop' : 'develop';
  const save = () => {
    const { flow, merge, approve, when, on, at, version, tag, by } = d, check = !d.check || d.check === 'none' ? '' : d.check.split('\n').map(x => x.trim()).filter(Boolean).join('\n'), production = d.production.trim();
    return act({ op: 'settings_ask', place: p.place, settings: { flow, base: two(flow) ? d.base.trim() : production, production, merge, approve, when, ...(when === 'weekly' ? { on, at } : {}), version, tag: tag.trim(), by, check: check || (p.settings.check ? 'none' : '') } },
      out => (out.asked ? 'Đã đề nghị. Bạn đồng ý trong việc chờ bạn thì cài đặt mới đổi.' : 'Không có gì khác với cài đặt đang dùng.'));
  };
  const more = el('details', {}, el('summary', {}, 'Lịch, đánh số, nơi dựng và lệnh kiểm tra'), el('div', { class: 'form' },
    el('div', { class: 'pair' }, choose('when', 'Khi nào ra', list(W.WHEN, isNew && 'Như mặc định: mỗi ngày một bản'), ui.draw), ...(d.when === 'weekly' ? [choose('on', 'Vào', Object.entries(W.DAYS)), field('at', 'Lúc', 'input', { type: 'time' })] : [])),
    el('div', { class: 'pair' }, choose('version', 'Đánh số', list(W.NUMBER, isNew && 'Như mặc định: 1.4.0')), field('tag', 'Chữ đứng trước số ở tag git', 'input', { maxlength: '32', placeholder: 'v' }), choose('by', 'Dựng bản ở', list(W.BY, isNew && 'Như mặc định: GitHub'))), field('check', 'Lệnh phải đạt trước khi gộp (mỗi dòng một lệnh)', 'textarea', { maxlength: '2000', placeholder: 'pnpm test' }), el('p', { class: 'small muted' }, 'Xưởng chạy các lệnh này trên máy của nó, bằng quyền của bạn.')));
  more.open = d.more; more.addEventListener('toggle', () => { d.more = more.open; });
  return el('div', { class: 'form' },
    pick('flow', '1. Mã đi đường nào?', FLOWS.map(f => [f, W.FLOW[f].way(base, main), W.FLOW[f].tag, W.FLOW[f].says(base, main)]), { changed: changeFlow }),
    el('div', { class: 'pair' }, two(d.flow) ? field('base', 'Nhánh làm việc', 'input', { maxlength: '100', placeholder: 'develop' }) : null, field('production', two(d.flow) ? 'Nhánh khách dùng' : 'Tên nhánh', 'input', { maxlength: '100', placeholder: 'main' })),
    pick('merge', '2. Pull request tự gộp?', Object.entries(W.MERGE), { note: 'Kho không có trên GitHub thì không có pull request: việc xong thành một commit trên nhánh làm việc.' }),
    pick('approve', '3. Được tự phát hành cho khách?', Object.entries(W.APPROVE), { note: `Chung cho mọi kho của đội này.${d.approve ? '' : ' Không chọn thì giữ như đội đang đặt.'}` }),
    d.approve === 'auto' && d.when === 'manual' ? el('p', { class: 'warn' }, 'Lịch đang là chỉ khi có người bấm, nên bản sẽ không tự ra.') : null,
    more, el('p', { class: 'small muted' }, 'Trong khoảng hai phút sẽ có một việc chờ bạn. Bạn đồng ý ở đó thì mới đổi.'),
    el('div', { class: 'buttons' }, button('Đề nghị đổi', 'primary', save), cancel()));
}

function waiting(r) {
  const a = asked(r), set = a.set, was = r.factory.settings, short = { merge: { auto: 'có', ask: 'không' }, approve: { auto: 'có', ask: 'hỏi trước', review: 'người duyệt xem' }, version: { semver: 'theo mức thay đổi', date: 'theo ngày' }, on: W.DAYS, by: W.BY, when: W.WHEN };
  const word = (k, v) => (k === 'flow' ? W.FLOW[v]?.way(set.base ?? was.base, set.production ?? was.production) : short[k]?.[v]) ?? (k === 'check' && v === 'none' ? 'không có' : v);
  return el('div', { class: 'ask' }, el('div', { class: 'row' }, el('span', { class: 'badge warning' }, a.waits ? 'Đang chờ bạn đồng ý' : 'Đang gửi tới xưởng'), el('span', { class: 'grow small muted' }, `đề nghị lúc ${W.time(a.at)}`), ...can(a.waits ? needs() : null, button('Rút lại', 'quiet', () => act({ op: 'ask_withdraw', place: r.factory.place, what: 'settings' }, 'Đã rút lại.')))),
    el('p', { class: 'small' }, `Đổi ${Object.entries(set).map(([k, v]) => `${W.NAME[k]}: ${word(k, v)}`).join('; ')}.`));
}
/** A repository whose RELEASE.md does not say these settings: one press has the factory write them there. */
function inFile(r) {
  const p = r.factory, i = S.data.items.find(x => x.title === W.fileTitle(p.place) && !['live', 'done', 'dropped'].includes(x.state));
  if (p.file || !p.settings.flow) return null;
  if (i && !['planned', 'stopped'].includes(i.state)) return el('p', { class: 'small muted' }, `RELEASE.md: ${i.ref} đang ghi các cài đặt này vào kho.`);
  return el('div', { class: 'row' }, el('p', { class: 'grow small muted' }, 'RELEASE.md trong kho chưa có các cài đặt này, nên người và agent làm ngoài xưởng không biết.'),
    ...can(button('Ghi vào RELEASE.md', '', () => act({ op: 'file_write', place: p.place }, out => (out.sent?.length ? `Đã giao xưởng, việc ${out.ref}.` : out.failed?.[0]?.note ?? 'Chưa giao được.')))));
}
/** The settings of one repository, or its form, inside its card on Kho mã. */
function draw(r) {
  const p = r.factory;
  if (!p) return null; // repos.js says how to connect it
  if (p.folder) return el('div', { class: 'git' }, el('h3', {}, 'Git và phát hành'), el('p', { class: 'muted' }, 'Thư mục này không có git nên không có gì để đặt.'));
  const mine = isOpen('settings', r.place), no = p.asked.refused?.do === 'settings' ? p.asked.refused : null;
  return el('div', { class: 'git', 'data-row': `g-${r.place}` }, el('div', { class: 'row' }, el('h3', { class: 'grow' }, 'Git và phát hành'), ...(mine ? [] : can(button(p.settings.flow ? 'Đổi' : 'Chọn', p.settings.flow ? '' : 'primary', () => open(r), { 'data-key': 'settings' })))),
    no ? el('p', { class: 'warn' }, `Lần trước chưa đổi được: ${W.REFUSED[no.why] ?? 'xem ở máy có xưởng'}.`) : null, mine ? form(r) : [asked(r) ? waiting(r) : null, facts(W.settingLines(p.settings, p.pr, p.file)), inFile(r)]);
}
return { draw, open, waits: () => S.data.repos.filter(r => asked(r)?.waits).length };
})();
