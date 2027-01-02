// Ý tưởng: what the team tries, what each try may still use, and the handover of what sold. The tool `board` answers
// codes and numbers, already sorted; the words are here. Text is set only as text (soot.el).
'use strict';
(() => {
const $ = id => document.getElementById(id), el = (...a) => soot.el(...a);
const VI = {
  trying: 'Đang thử', sold: 'Có người trả tiền', listed: 'Chờ tới lượt', handed: 'Đã giao cho đội vận hành', dropped: 'Đã dừng',
  slots: (n, max) => `${n}/${max} chỗ`, buyer: 'Người mua', stop: 'Dừng khi', last: 'Vừa làm', next: 'Bước tiếp theo', none: 'Chưa có bước nào.',
  time: n => (n ? `Còn ${n} ngày` : 'Hết hạn'), ai: (a, b) => `AI: ${a} / ${b} token`, aiUnknown: b => `AI: chưa đọc được số đã dùng, tối đa ${b} token`,
  over: { time: 'Đã hết hạn. Đội sẽ dừng ở ca tới, trừ khi bạn cho thêm.', tokens: 'Đã dùng hết mức AI. Đội sẽ dừng ở ca tới, trừ khi bạn cho thêm.' },
  more: m => `Cho thêm ${m.days} ngày và ${short(m.tokens)} token`, drop: 'Dừng ý tưởng này', sure: 'Dừng hẳn', keep: 'Giữ lại',
  hand: 'Giao cho đội vận hành', again: 'Mở lại phần tạo đội', wait: 'Đội đang viết bản bàn giao. Xong thì nút giao hiện ở đây.', brief: 'Bản bàn giao', open: 'Xem trang',
  paid: (n, sums) => `${n} lần trả tiền, ${sums}`,
  parts: { product: 'Sản phẩm', buyers: 'Người mua', proof: 'Bằng chứng', numbers: 'Con số', missing: 'Còn thiếu' },
  empty: 'Chưa có ý tưởng nào.', emptyHow: 'Nhắn cho đội bạn rành việc gì, hoặc muốn bán cho ai. Đội tìm ý tưởng kèm bằng chứng rồi thử, mỗi ý tưởng có hạn chót và mức AI tối đa.',
  failed: 'Chưa làm được. Thử lại sau ít phút.', changed: 'Ý tưởng này vừa đổi. Trang đã đọc lại.', unread: 'Chưa đọc được sổ ý tưởng.',
  given: 'Đội này do bạn tạo để nhận một sản phẩm đã có người trả tiền. Đây là bản bàn giao từ đội thử ý tưởng. Đọc hết, rồi nói bạn sẽ làm gì trước.',
};
const EN = {
  trying: 'On trial', sold: 'Somebody paid', listed: 'Waiting their turn', handed: 'Handed to an operations team', dropped: 'Stopped',
  slots: (n, max) => `${n} of ${max} places`, buyer: 'Buyer', stop: 'Stop when', last: 'Just done', next: 'Next step', none: 'No step yet.',
  time: n => (n ? `${n} days left` : 'Time is up'), ai: (a, b) => `AI: ${a} of ${b} tokens`, aiUnknown: b => `AI: what was used cannot be read now, ${b} tokens at most`,
  over: { time: 'Its time is up. The team stops it in the next round unless you give more.', tokens: 'Its AI limit is used. The team stops it in the next round unless you give more.' },
  more: m => `Give ${m.days} more days and ${short(m.tokens)} tokens`, drop: 'Stop this idea', sure: 'Stop it', keep: 'Keep it',
  hand: 'Hand to an operations team', again: 'Open the new team again', wait: 'The team is writing the handover. The button comes here when it is ready.', brief: 'Handover', open: 'See the page',
  paid: (n, sums) => `${n} ${n === 1 ? 'payment' : 'payments'}, ${sums}`,
  parts: { product: 'Product', buyers: 'Buyers', proof: 'Proof', numbers: 'Numbers', missing: 'Still missing' },
  empty: 'No ideas yet.', emptyHow: 'Tell the team what you know well, or who you want to sell to. It finds ideas with proof and tries them, each with a last day and an AI limit.',
  failed: 'That did not work. Try again in a few minutes.', changed: 'This idea just changed. The page was read again.', unread: 'The ideas cannot be read now.',
  given: 'You were made to take over a product somebody already paid for. This is the handover from the team that tried it. Read it all, then say what you will do first.',
};
let W = VI, data = null, asking = '', busy = false;
const lang = () => (soot.locale?.startsWith('en') ? 'en' : 'vi');
const short = n => (n >= 1e6 ? `${(n / 1e6).toLocaleString(lang(), { maximumFractionDigits: 1 })} ${lang() === 'vi' ? 'triệu' : 'million'}` : Math.round(n).toLocaleString(lang()));
const money = p => new Intl.NumberFormat(lang(), { style: 'currency', currency: p.currency }).format(p.amount);
const day = at => new Date(at).toLocaleDateString(lang(), { day: 'numeric', month: 'numeric' });
const say = text => { $('state').textContent = text; };
const line = (label, value) => value && el('p', { class: 'small' }, el('span', { class: 'muted' }, `${label}: `), value);
const button = (text, onclick, cls = '') => el('button', { type: 'button', class: cls, onclick, ...(busy ? { disabled: '' } : {}) }, text);

async function press(op, id) {
  if (busy) return null;
  busy = true; draw();
  try { const { output } = await soot.run('press', { op, id }); asking = ''; say(''); return output; }
  catch (err) { say(err.code === 'changed' || /changed/.test(err.message) ? W.changed : W.failed); return null; }
  finally { busy = false; await load(); }
}
/** The new team starts from the template for a product that exists; the form is the person's yes. */
async function hand(idea) {
  const out = await press('hand', idea.id);
  if (!out) return;
  const told = [W.given, ...Object.entries(W.parts).map(([key, label]) => `${label}: ${out.brief[key]}`)].join('\n\n');
  const query = new URLSearchParams({ template: 'product', name: out.name, ...(out.url ? { site: out.url } : {}), purpose: told });
  soot.open(`soot://new/team?${query}`);
}

function card(idea) {
  const trying = idea.state === 'trying', sold = idea.state === 'sold';
  const stop = asking === idea.id
    ? [button(W.sure, () => press('drop', idea.id)), button(W.keep, () => { asking = ''; draw(); }, 'quiet')]
    : [button(W.drop, () => { asking = idea.id; draw(); }, 'quiet')];
  return el('article', { class: 'card idea' },
    el('div', { class: 'head' }, el('h3', {}, idea.name), idea.sales > 0 && el('strong', {}, W.paid(idea.sales, idea.paid.map(money).join(' + ')))),
    el('p', {}, idea.why), line(W.buyer, idea.buyer), trying && line(W.stop, idea.stop_when),
    trying && el('p', { class: 'small' }, `${W.time(idea.days_left)} · ${data.tokens_known ? W.ai(short(idea.tokens_used), short(idea.token_limit)) : W.aiUnknown(short(idea.token_limit))}`),
    idea.must_stop && el('p', { class: 'error' }, W.over[idea.must_stop]),
    idea.last ? line(`${W.last} ${day(idea.last.at)}`, idea.last.did) : trying && el('p', { class: 'small muted' }, W.none), !idea.must_stop && trying && line(W.next, idea.next),
    sold && !idea.brief && el('p', { class: 'small muted' }, W.wait),
    idea.brief && el('details', {}, el('summary', {}, W.brief), el('dl', {}, ...Object.entries(W.parts).map(([key, label]) => el('div', {}, el('dt', {}, label), el('dd', {}, idea.brief[key]))))),
    data.can_act && el('div', { class: 'acts' }, sold && idea.brief && button(W.hand, () => hand(idea), 'primary'), trying && idea.must_stop && button(W.more(data.more), () => press('more', idea.id)),
      idea.url && button(W.open, () => soot.open(idea.url), 'quiet'), ...stop));
}
const row = (idea, text, act) => el('li', {}, el('strong', {}, idea.name), el('span', { class: 'small muted' }, text), act && el('div', { class: 'acts' }, act));
const section = (title, note, ...inside) => el('section', {}, el('div', { class: 'head' }, el('h2', {}, title), note && el('span', { class: 'small muted' }, note)), ...inside);

function draw() {
  const d = data;
  if (!d) return;
  const any = d.trying.length + d.sold.length + d.listed.length + d.handed.length + d.dropped.length;
  const open = [...document.querySelectorAll('details[open]')].map(x => x.dataset.of);
  $('body').replaceChildren(...(any ? [
    d.sold.length && section(W.sold, '', ...d.sold.map(card)),
    section(W.trying, W.slots(d.trying.length, d.max_trying), ...d.trying.map(card)),
    d.listed.length && section(W.listed, '', el('ul', { class: 'plain' }, ...d.listed.map(i => row(i, i.why)))),
    d.handed.length && section(W.handed, '', el('ul', { class: 'plain' }, ...d.handed.map(i => row(i, W.paid(i.sales, i.paid.map(money).join(' + ')), d.can_act && button(W.again, () => hand(i), 'quiet'))))),
    d.dropped.length && el('details', {}, el('summary', {}, `${W.dropped} (${d.dropped_total})`), el('ul', { class: 'plain' }, ...d.dropped.map(i => row(i, i.learned ?? '')))),
  ] : [el('div', { class: 'empty' }, el('strong', {}, W.empty), el('p', { class: 'muted' }, W.emptyHow))]).filter(Boolean));
  document.querySelectorAll('details').forEach((x, i) => { x.dataset.of = String(i); x.open = open.includes(String(i)); });
}
async function load() { try { data = await soot.view('board', {}); if ($('state').textContent === W.unread) say(''); } catch { if (!data) say(W.unread); } draw(); }

soot.ready(() => { W = lang() === 'en' ? EN : VI; data = soot.cached('board', {}) ?? null; draw(); });
soot.live(load);
})();
