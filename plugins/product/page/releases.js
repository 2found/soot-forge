// Phát hành: of each repository, what customers use, what is on its way, what gathers for the next release, and those before.
'use strict';
const releases = (() => {
const W = words, { S, el, button, can, needs, fold, act } = ui;
const asked = (p, what) => p.asked.open.find(a => a.do === what);
/** A release that stands until a person looks. */
const stands = r => !!r && (r.waits || !!r.problem);

function going(g) {
  const how = g.problem ? 'đứng giữa chừng, cần bạn xem' : g.waits ? 'chờ bạn đồng ý' : W.GOING[g.state] ?? 'đang trên đường ra';
  return el('div', { class: 'row' }, el('span', { class: 'grow' }, `Bản ${g.version ?? 'kế tiếp'} ${how}.`), ...(stands(g) ? can(needs()) : []));
}
const back = p => button('Rút lại', 'quiet', () => act({ op: 'ask_withdraw', place: p.place, what: 'release' }, 'Đã rút lại.'));
function next(p) {
  const n = p.next, s = p.settings, name = n.version ?? 'kế tiếp', more = n.count - n.lines.length, a = asked(p, 'release'), refused = p.asked.refused?.do === 'release' ? p.asked.refused : null;
  let foot;
  if (n.problem) foot = el('p', { class: 'warn' }, `Chưa ra được: ${W.BLOCKED[n.problem] ?? 'đang vướng, xem việc chờ bạn'}.`);
  else if (asked(p, 'withdraw')) foot = el('p', { class: 'muted' }, n.waits ? 'Đã rút lại. Trong khoảng hai phút, việc chờ bạn sẽ tự đóng.' : 'Đã rút lại. Trong khoảng hai phút là đề nghị lại được.');
  else if (n.waits) foot = el('div', { class: 'row' }, el('span', { class: 'badge warning' }, 'Đang chờ bạn đồng ý'), ...can(needs(), n.asked ? back(p) : null));
  else if (a) foot = el('div', { class: 'row' }, el('span', { class: 'grow muted' }, `Đã đề nghị lúc ${W.time(a.at)}. Trong khoảng hai phút, sẽ có một việc chờ bạn trả lời.`), ...can(back(p)));
  else if (p.going) foot = el('p', { class: 'muted' }, 'Bản này ra sau bản đang trên đường.');
  else foot = el('div', { class: 'row' }, ...can(button(`Đề nghị phát hành ${n.version ?? ''}`.trim(), p.settings.when === 'manual' ? 'primary' : '', () => act({ op: 'release_ask', place: p.place }, 'Đã đề nghị. Bạn đồng ý trong việc chờ bạn thì bản mới ra.'), { 'data-key': 'release' })),
    el('span', { class: 'small muted' }, n.due ? `Theo lịch thì ra ${W.time(n.due)}.` : p.settings.when === 'manual' ? 'Kho này chỉ phát hành khi có người bấm.' : ''));
  return el('div', { class: 'stack' }, el('p', {}, `Bản kế ${name} đang có ${n.count}${n.more ? '+' : ''} thay đổi:`),
    el('ul', { class: 'plain' }, ...n.lines.map(t => el('li', {}, t)), more > 0 ? el('li', { class: 'muted' }, `và ${more} thay đổi nữa`) : null),
    !p.live && !p.releases.length && s.version !== 'date' && n.version ? el('p', { class: 'muted' }, `Kho chưa có thẻ phiên bản nào nên xưởng đếm từ ${n.version}. Khách đang dùng số khác thì bấm vào số này ở tab Phát hành của đội xưởng, chọn Gõ số khác, rồi mới đồng ý.`) : null,
    refused ? el('p', { class: 'warn' }, `Lần trước chưa phát hành được: ${W.REFUSED[refused.why] ?? 'xem ở máy có xưởng'}.`) : null, foot);
}
const before = x => el('li', {}, x.url ? el('a', { href: x.url, onclick: e => { e.preventDefault(); soot.open(x.url); } }, x.version) : x.version, `, ${W.day(x.at)}${x.state === 'rolled_back' ? ', đã lùi lại' : ''}${x.items?.length ? `: ${x.items.join('; ')}` : ''}`);

function card(r) {
  const p = r.factory, s = p.settings, set = label => button(label, '', () => { S.tab = 'repos'; settings.open(r); });
  const top = el('div', { class: 'row' }, el('h2', { class: 'grow' }, r.place), el('span', { class: p.live?.version ? '' : 'muted' }, p.live?.version ? `Khách đang dùng ${p.live.version}${p.live.at ? `, từ ${W.day(p.live.at)}` : ''}` : s.flow ? 'Xưởng chưa phát hành lần nào' : ''));
  if (!s.flow && !p.live && !p.next && !p.going) return el('section', { class: 'repo card', 'data-row': `p-${r.place}`, 'aria-label': r.place }, top, el('p', { class: 'muted' }, p.folder ? 'Thư mục này không có git nên không có bản phát hành.' : 'Chưa chọn mã đi đường nào nên xưởng chưa phát hành kho này.'), p.folder ? null : el('div', { class: 'buttons' }, ...can(set('Chọn cách phát hành'))));
  return el('section', { class: 'repo card', 'data-row': `p-${r.place}`, 'aria-label': r.place }, top, p.going ? going(p.going) : null, p.next ? next(p) : p.going ? null : el('p', { class: 'muted' }, 'Mọi thay đổi đã phát hành.'),
    s.flow ? el('div', { class: 'row small muted' }, el('span', { class: 'grow' }, [`${W.FLOW[s.flow].way(s.base, s.production)}`, W.whenLine(s).toLowerCase().replace('chủ nhật', 'Chủ nhật'), { ask: 'hỏi bạn trước khi ra', review: 'người duyệt của xưởng xem trước khi ra', auto: 'tự ra, không hỏi' }[s.approve]].filter(Boolean).join(' · ')), ...can(set('Đổi cách phát hành'))) : null,
    p.releases.length ? fold(`r-${r.place}`, `Các bản trước (${p.releases.length})`, el('ul', { class: 'plain' }, ...p.releases.map(before))) : null);
}
function draw() {
  const theirs = S.data.repos.filter(r => r.factory), others = S.data.repos.filter(r => !r.factory);
  if (!S.data.repos.length) return [el('div', { class: 'empty' }, el('h2', {}, 'Chưa có kho mã nào'), el('p', {}, 'Có kho mã thì ở đây hiện bản khách đang dùng và bản sắp ra. Việc không cần mã, như video, vẫn giao xưởng được.'), ...can(button('Sang Kho mã', 'primary', () => { S.tab = 'repos'; ui.draw(); })))];
  return [...theirs.map(card), others.length ? el('p', { class: 'muted' }, `Xưởng chưa báo gì về ${others.map(r => r.place).join(', ')}, nên chưa biết bản nào đang chạy.`) : null];
}
return { label: 'Phát hành', draw, asked, waits: () => S.data.repos.filter(r => stands(r.factory?.going) || stands(r.factory?.next)).length, buttons: () => [] };
})();
