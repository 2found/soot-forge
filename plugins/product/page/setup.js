// Nối với xưởng: the three things this team and the factory need of each other, shown while one is missing. One press writes the
// whole request to the Lead; a person says yes to each card it brings.
'use strict';
const setup = (() => {
const { S, el, button, can, needs, act } = ui;
const PARTS = [['send', 'Trang này được gửi việc cho xưởng'], ['watch', 'Trang tự hỏi xưởng mỗi 10 phút'], ['hear', 'Xưởng nghe được đề nghị từ trang này']];
const missing = () => PARTS.filter(([k]) => S.data.setup[k] !== true);
function draw() {
  if (!S.data.can_act || !missing().length) return null;
  const { ask } = S.data.setup, left = missing(), card = left.length === 1 && left[0][0] === 'watch', lead = button('Nhờ Lead nối giúp', card ? 'quiet' : 'primary', () => soot.open(`soot://new?text=${encodeURIComponent(ask)}`));
  return el('section', { class: 'card', 'aria-label': 'Nối với xưởng' }, el('div', { class: 'row' }, el('div', { class: 'grow' }, el('h2', {}, 'Nối đội này với xưởng'), el('p', { class: 'small muted' }, card ? 'Còn một bước: việc lặp hỏi xưởng chưa chạy. Nếu Lead đã soạn thì việc của nó đang chờ bạn.' : 'Làm một lần. Lead chuẩn bị, bạn đồng ý từng bước trong việc chờ bạn.')),
    el('div', { class: 'buttons' }, ...can(card ? needs() : null, lead, button('Kiểm tra lại', '', () => act({ op: 'sync' }, () => 'Đã kiểm tra.'))))),
  el('ul', { class: 'checks' }, ...PARTS.map(([k, t]) => { const v = S.data.setup[k], done = v === true; return el('li', { class: done ? 'done' : '' }, el('span', { 'aria-hidden': 'true' }, done ? '✓' : '○'), t, el('span', { class: 'small muted' }, done ? '' : v === null ? 'chưa thử' : 'chưa')); })));
}
return { draw, ready: () => S.data.setup.hear };
})();
