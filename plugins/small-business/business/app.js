// Hồ sơ (small-business). The kit (_kit/miniapp.js) carries the bridge: soot.view reads business_view, soot.action
// runs business_action. Text is set only as text (soot.el); no inline style. The view model carries codes and
// values; the words are here. This is the half of the profile only the back office knows (the team's
// profile, which every assistant of the team reads, is not shown here and holds no money, tax or payroll).
'use strict';
(() => {
const $ = id => document.getElementById(id);
const el = (...a) => soot.el(...a);
const S = { busy: false, data: null, editing: null, typed: null, unread: false, asked: null };

const LEGAL = { 'ho-kinh-doanh': 'Hộ kinh doanh', 'cong-ty': 'Công ty', 'chua-dang-ky': 'Chưa đăng ký', unknown: 'Chưa rõ' };
const FILING = { 'tu-khai': 'Tự khai', 'ke-toan': 'Kế toán dịch vụ', unknown: 'Chưa rõ' };
const OUTPUT = { chat: 'Tin nhắn ngắn', xlsx: 'File Excel', page: 'Một trang' };
const DAY = { mon: 'Thứ hai', tue: 'Thứ ba', wed: 'Thứ tư', thu: 'Thứ năm', fri: 'Thứ sáu', sat: 'Thứ bảy', sun: 'Chủ nhật' };
const SOURCE_KIND = { mcp: 'Kết nối', sheet: 'Bảng tính', file: 'File gửi', pasted: 'Dán vào', none: 'Chưa có' };
const SOURCE = { orders: 'Đơn hàng', bank: 'Sao kê ngân hàng', stock: 'Tồn kho', reviews: 'Đánh giá', debts: 'Công nợ', quotes: 'Báo giá', invoices: 'Hóa đơn', other: 'Khác' };
const money = n => (typeof n === 'number' ? `${n.toLocaleString('vi-VN')} đ` : '');
const say = (text, cls = 'muted') => { $('state').textContent = text; $('state').className = cls; };
const when = s => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');

// The simple fields a person may edit here: key, label, how to show it, how to read what they type (values.js).
const JOB = { 'business-pulse': 'Bán sao', 'cash-forecast': 'Dòng tiền', receivables: 'Công nợ', 'month-close': 'Chốt sổ', 'customer-reply': 'Trả lời khách', 'review-replies': 'Đánh giá', 'stock-plan': 'Hàng tồn', 'quote-builder': 'Báo giá', 'niche-audit': 'Thị trường' };
const EDIT = {
  name: ['Tên', b => b.name, values.name],
  what: ['Bán gì', b => b.what, values.text],
  staff: ['Số người làm cùng', b => (b.staff ?? ''), values.staff],
  payday: ['Ngày trả lương (trong tháng)', b => (b.payday ?? ''), values.payday],
  payroll_monthly: ['Quỹ lương tháng (đ, bạn nói)', b => (b.payroll_monthly ?? ''), values.money],
};

function fieldRow(key, label, text, b) {
  const edit = S.data?.can_act && EDIT[key];
  if (edit && S.editing === key) {
    const input = el('input', { type: 'text', value: S.typed ?? String(edit[1](b) ?? ''), 'aria-label': label });
    const save = el('button', { type: 'button', class: 'primary', onclick: () => saveField(key, input.value) }, 'Lưu');
    return el('div', { class: 'field' }, el('span', { class: 'muted' }, label), input, el('span', { class: 'row' }, save, el('button', { type: 'button', class: 'quiet', onclick: () => { S.editing = S.typed = null; say(''); draw(S.data); } }, 'Thôi')));
  }
  return el('div', { class: 'field' }, el('span', { class: 'muted' }, label), el('span', {}, text || 'Chưa có'),
    edit ? el('button', { type: 'button', class: 'quiet', onclick: () => { S.editing = key; S.typed = null; draw(S.data); } }, 'Sửa') : el('span'));
}

function sourcesBlock(b) {
  const entries = Object.entries(b.sources ?? {});
  if (!entries.length) return el('p', { class: 'muted' }, 'Chưa có nguồn số liệu nào. Gửi file đơn hàng hoặc sao kê cho Lead, đội sẽ nhớ cách đọc.');
  return el('ul', { class: 'list stack tight' }, ...entries.map(([cat, s]) => el('li', { class: 'card stack tight' },
    el('div', { class: 'row between' }, el('strong', {}, SOURCE[cat] ?? cat), el('span', { class: 'badge' }, SOURCE_KIND[s.kind] ?? s.kind)),
    el('p', { class: 'small muted' }, [s.ref ? `Nguồn: ${s.ref}` : '', s.read_at ? `Đọc lần cuối ${when(s.read_at)}` : 'Chưa đọc', s.columns ? `${Object.keys(s.columns).length} cột đã ghi nhớ` : ''].filter(Boolean).join(' · ')))));
}

function revisionsBlock(rev) {
  if (!rev.length) return el('p', { class: 'muted' }, 'Chưa có bản cũ nào.');
  return el('ul', { class: 'list stack tight' }, ...rev.map(r => el('li', { class: 'row between' },
    el('span', {}, `Bản ${r.revision} · ${when(r.at)}${r.by ? ` · ${r.by === 'person' ? 'bạn' : r.by}` : ''}`),
    S.data.can_act ? el('button', { type: 'button', class: 'quiet', onclick: e => restore(e.currentTarget, r.revision) }, 'Khôi phục') : el('span'))));
}

// One press sends the sentence to the team; its answer stands under what was pressed.
async function ask(text) {
  if (S.asked?.busy) return;
  S.asked = { text, busy: true }; draw(S.data);
  const seen = s => { if (s?.conversation_id) S.asked.chat = s.conversation_id; };
  try { const done = await soot.ask(text, { onState: seen }); seen(done); S.asked = { ...S.asked, busy: false, reply: String(done?.reply?.text ?? '').trim() }; await load(); }
  catch (e) { seen(e); S.asked = { ...S.asked, busy: false, failed: e?.code === 'unsupported' ? 'App này chưa nhắn đội từ đây được. Mở trò chuyện và nhắn đội.' : 'Đội chưa trả lời được. Mở trò chuyện để xem vì sao.' }; }
  draw(S.data);
}
const START = 'Giúp tôi bắt đầu với trang Kinh doanh';
function answer(text) {
  const a = S.asked;
  if (!a || a.text !== text) return null;
  if (a.busy) return el('p', { class: 'muted', role: 'status' }, 'Đội đang nghĩ…');
  return el('div', { class: 'reply', role: 'status' }, el('p', { class: a.failed ? 'error' : 'raw' }, a.failed || a.reply || 'Đội đã nhận.'),
    el('button', { type: 'button', onclick: () => soot.open(a.chat ? `soot://conversation/${a.chat}` : 'soot://team') }, 'Mở trò chuyện'));
}
function samplesBlock(out) {
  return el('section', { class: 'stack tight' }, el('h2', {}, 'Hỏi đội'),
    el('ul', { class: 'list samples' }, ...out.samples.map(s => {
      const press = el('button', { type: 'button', class: 'quiet sample', onclick: () => ask(s) }, s);
      press.disabled = !!S.asked?.busy;
      return el('li', {}, press, answer(s));
    })));
}

function draw(out) {
  S.data = out;
  const b = out.business;
  const start = $('start');
  if (!out.exists) {
    start.hidden = false;
    const go = el('button', { type: 'button', class: 'primary', onclick: () => ask(START) }, 'Nhờ đội lập hồ sơ');
    go.disabled = !!S.asked?.busy;
    start.replaceChildren(...[el('h2', {}, 'Chưa có hồ sơ doanh nghiệp'),
      el('p', { class: 'muted' }, 'Đội hỏi bạn vài câu và đọc một file số liệu thật, mất vài phút.'), go, answer(START)].filter(Boolean));
    $('body').replaceChildren(samplesBlock(out));
    return;
  }
  start.hidden = true;
  const legal = [LEGAL[b.legal_form], b.tax_filing ? FILING[b.tax_filing] : ''].filter(Boolean).join(' · ');
  $('body').replaceChildren(
    el('section', { class: 'card stack tight' }, el('h2', {}, 'Chỉ đội này biết'),
      fieldRow('name', EDIT.name[0], b.name, b), fieldRow('what', EDIT.what[0], b.what, b),
      fieldRow('legal', 'Đăng ký và khai thuế', legal, b),
      fieldRow('channels', 'Kênh bán', (b.channels ?? []).join(', '), b),
      fieldRow('staff', EDIT.staff[0], b.staff === undefined ? '' : String(b.staff), b),
      fieldRow('payday', EDIT.payday[0], b.payday ? `Ngày ${b.payday}` : '', b),
      fieldRow('payroll_monthly', EDIT.payroll_monthly[0], money(b.payroll_monthly), b),
      fieldRow('personal', 'Tiền shop và tiền riêng', b.personal_mixed === undefined ? '' : (b.personal_mixed ? 'Chung một tài khoản' : 'Tách riêng'), b),
      fieldRow('tax_code', 'Mã số thuế', b.tax_code_set ? 'Đã có (không hiện ở đây)' : '', b),
      fieldRow('owners', 'Đội làm từng việc', Object.entries(b.owners ?? {}).map(([job, team]) => `${JOB[job] ?? job}: ${team}`).join(' · '), b),
      fieldRow('cadence', 'Bản tin tuần', b.cadence ? `${DAY[b.cadence.day]} lúc ${b.cadence.time}${b.output ? ` · ${OUTPUT[b.output]}` : ''}` : '', b)),
    el('section', { class: 'stack tight' }, el('h2', {}, 'Nguồn số liệu'), sourcesBlock(b)),
    el('section', { class: 'stack tight' }, el('h2', {}, 'Các bản cũ'), revisionsBlock(out.revisions)),
    samplesBlock(out));
}

const REFUSED = {
  personal_data: 'Hồ sơ không giữ số CCCD, số tài khoản hay số điện thoại. Ghi bằng lời, ví dụ "tiền nhà".',
  stale: 'Hồ sơ vừa đổi. Trang đã đọc lại, bạn bấm lại nếu vẫn muốn.',
  invalid_request: 'Giá trị chưa hợp lệ. Kiểm tra lại ô vừa nhập.',
};

/** The plugin's own code of a refusal: `e.code` when it is one we have words for, else the "(code)" an older app leaves at
 * the end of the message. */
const codeOf = (e, words) => (Object.hasOwn(words, e?.code) ? e.code : /\(([a-z0-9_]+)\)\s*$/.exec(e?.message ?? '')?.[1]);
/** What a refusal says to a person: our words for its code, else its own message without the code. */
const refusal = (e, words) => { const code = codeOf(e, words); return Object.hasOwn(words, code) ? words[code] : `Chưa lưu được: ${String(e?.message ?? '').replace(/\s*\([a-z0-9]+(?:_[a-z0-9]+)+\)\s*$/, '')}`; };

async function run(body, done) {
  if (S.busy) return;
  S.busy = true; say('Đang lưu…');
  try { await soot.run('act', body); say(done, 'muted'); S.editing = S.typed = null; }
  catch (err) { say(refusal(err, REFUSED), 'error'); }
  finally { S.busy = false; await load(); }
}
function saveField(key, raw) {
  const read = EDIT[key][2](raw);
  S.typed = raw; // what they typed stays in the field when it is refused
  return read.error ? say(read.error, 'error') : run({ op: 'edit', patch: { [key]: read.value }, revision: S.data.business.revision }, 'Đã lưu.');
}
const restore = (button, revision) => { button.disabled = true; return run({ op: 'restore', revision }, `Đã khôi phục bản ${revision}.`); };

async function load() {
  // Only its own words are cleared: what the last press said stays until the next one.
  try { draw(await soot.view('view')); if (S.unread) say(''); S.unread = false; }
  catch (err) { S.unread = true; say(`Chưa đọc được hồ sơ: ${err.message}`, 'error'); }
}

soot.ready(() => {
  const kept = soot.cached('view');
  if (kept) draw(kept);
  soot.live(load);
});
})();
