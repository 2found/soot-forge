// Hồ sơ (small-business). The kit (_kit/miniapp.js) carries the bridge: soot.view reads business_view, soot.action
// runs business_action. Text is set only as text (soot.el); no inline style. The view model carries codes and
// values; the words are here. This is the half of the profile only the back office knows (the Nest's project
// profile, which every assistant reads, is not shown here and holds no money, tax or payroll).
'use strict';
(() => {
const $ = id => document.getElementById(id);
const el = (...a) => soot.el(...a);
const S = { busy: false, data: null, editing: null };

const LEGAL = { 'ho-kinh-doanh': 'Hộ kinh doanh', 'cong-ty': 'Công ty', 'chua-dang-ky': 'Chưa đăng ký', unknown: 'Chưa rõ' };
const FILING = { 'tu-khai': 'Tự khai', 'ke-toan': 'Kế toán dịch vụ', unknown: 'Chưa rõ' };
const OUTPUT = { chat: 'Tin nhắn ngắn', xlsx: 'File Excel', page: 'Một trang' };
const DAY = { mon: 'Thứ hai', tue: 'Thứ ba', wed: 'Thứ tư', thu: 'Thứ năm', fri: 'Thứ sáu', sat: 'Thứ bảy', sun: 'Chủ nhật' };
const SOURCE_KIND = { mcp: 'Kết nối', sheet: 'Bảng tính', file: 'File gửi', pasted: 'Dán vào', none: 'Chưa có' };
const SOURCE = { orders: 'Đơn hàng', bank: 'Sao kê ngân hàng', stock: 'Tồn kho', reviews: 'Đánh giá', debts: 'Công nợ', quotes: 'Báo giá', invoices: 'Hóa đơn', other: 'Khác' };
const money = n => (typeof n === 'number' ? `${n.toLocaleString('vi-VN')} đ` : '');
const say = (text, cls = 'muted') => { $('state').textContent = text; $('state').className = cls; };
const when = s => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');

// The simple fields a person may edit here: key, label, how to show it, how to read what they type.
const JOB = { 'business-pulse': 'Bán sao', 'cash-forecast': 'Dòng tiền', receivables: 'Công nợ', 'month-close': 'Chốt sổ', 'customer-reply': 'Trả lời khách', 'review-replies': 'Đánh giá', 'stock-plan': 'Hàng tồn', 'quote-builder': 'Báo giá', 'niche-audit': 'Thị trường' };
const EDIT = {
  name: ['Tên', b => b.name, v => v.trim()],
  what: ['Bán gì', b => b.what, v => v.trim()],
  staff: ['Số người làm cùng', b => (b.staff ?? ''), v => Number.parseInt(v, 10)],
  payday: ['Ngày trả lương (trong tháng)', b => (b.payday ?? ''), v => Number.parseInt(v, 10)],
  payroll_monthly: ['Quỹ lương tháng (đ, bạn nói)', b => (b.payroll_monthly ?? ''), v => Number.parseInt(String(v).replace(/[.\s]/g, ''), 10)],
};

function fieldRow(key, label, text, b) {
  const edit = S.data?.can_act && EDIT[key];
  if (edit && S.editing === key) {
    const input = el('input', { type: 'text', value: String(edit[1](b) ?? ''), 'aria-label': label });
    const save = el('button', { type: 'button', class: 'primary', onclick: () => saveField(key, input.value) }, 'Lưu');
    return el('div', { class: 'field' }, el('span', { class: 'muted' }, label), input, el('span', { class: 'row' }, save, el('button', { type: 'button', class: 'quiet', onclick: () => { S.editing = null; draw(S.data); } }, 'Thôi')));
  }
  return el('div', { class: 'field' }, el('span', { class: 'muted' }, label), el('span', {}, text || 'Chưa có'),
    edit ? el('button', { type: 'button', class: 'quiet', onclick: () => { S.editing = key; draw(S.data); } }, 'Sửa') : el('span'));
}

function sourcesBlock(b) {
  const entries = Object.entries(b.sources ?? {});
  if (!entries.length) return el('p', { class: 'muted' }, 'Chưa có nguồn số liệu nào. Gửi file đơn hàng hoặc sao kê cho Lead, Văn phòng sẽ nhớ cách đọc.');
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

function draw(out) {
  S.data = out;
  const b = out.business;
  $('scope').textContent = out.project ? `Sản phẩm ${out.project}` : 'Chưa chọn sản phẩm';
  const start = $('start');
  if (!out.exists) {
    start.hidden = false;
    start.replaceChildren(el('strong', {}, 'Chưa có hồ sơ doanh nghiệp'),
      el('span', { class: 'muted' }, 'Hồ sơ do Lead lập trong vài phút, sau khi bạn gửi một file số liệu thật. Nói với Lead:'),
      el('code', { class: 'sample' }, 'Giúp tôi bắt đầu với Doanh nghiệp nhỏ'));
    $('body').replaceChildren(el('section', { class: 'stack tight' }, el('h2', {}, 'Vài câu bạn có thể nói với Lead'),
      el('ul', { class: 'list stack tight' }, ...out.samples.map(s => el('li', {}, el('code', { class: 'sample' }, s))))));
    return;
  }
  start.hidden = true;
  const legal = [LEGAL[b.legal_form], b.tax_filing ? FILING[b.tax_filing] : ''].filter(Boolean).join(' · ');
  $('body').replaceChildren(
    el('section', { class: 'card stack tight' }, el('h2', {}, 'Chỉ Văn phòng biết'),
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
    el('section', { class: 'stack tight' }, el('h2', {}, 'Vài câu bạn có thể nói với Lead'),
      el('ul', { class: 'list stack tight' }, ...out.samples.map(s => el('li', {}, el('code', { class: 'sample' }, s))))));
}

const REFUSED = {
  personal_data: 'Hồ sơ không giữ số CCCD, số tài khoản hay số điện thoại. Ghi bằng lời, ví dụ "tiền nhà".',
  stale: 'Hồ sơ vừa đổi. Trang đã đọc lại, bạn bấm lại nếu vẫn muốn.',
  invalid_request: 'Giá trị chưa hợp lệ. Kiểm tra lại ô vừa nhập.',
};

async function run(body, done) {
  if (S.busy) return;
  S.busy = true; say('Đang lưu…');
  try { await soot.run('act', { ...(S.data?.project ? { project: S.data.project } : {}), ...body }); say(done, 'muted'); S.editing = null; }
  catch (err) { say(REFUSED[err.code] ?? `Chưa lưu được: ${err.message}`, 'error'); }
  finally { S.busy = false; await load(); }
}
const saveField = (key, raw) => { const v = EDIT[key][2](raw); return run({ op: 'edit', patch: { [key]: Number.isNaN(v) ? null : v }, revision: S.data.business.revision }, 'Đã lưu.'); };
const restore = (button, revision) => { button.disabled = true; return run({ op: 'restore', revision }, `Đã khôi phục bản ${revision}.`); };

async function load() {
  const project = soot.project?.id;
  try { draw(await soot.view('view', { args: project ? { project } : {} })); if (!S.busy) say(''); }
  catch (err) { say(`Chưa đọc được hồ sơ: ${err.message}`, 'error'); }
}

soot.ready(() => {
  const kept = soot.cached('view', { args: soot.project?.id ? { project: soot.project.id } : {} });
  if (kept) draw(kept);
  soot.on('context', load);
  soot.live(load);
});
})();
