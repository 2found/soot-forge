// The words and number formats of the Kinh doanh page. The view model carries codes and numbers only.
'use strict';
const words = (() => {
  const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
  const known = v => typeof v === 'number' && Number.isFinite(v);

  /** A number with its unit, short enough for one glance: 13980000 vnd is "13,98 triệu ₫". */
  function num(v, unit) {
    if (!known(v)) return '–';
    if (unit === 'vnd' || unit === 'đồng/tuần') {
      const a = Math.abs(v);
      if (a >= 1e9) return `${nf2.format(v / 1e9)} tỷ ₫`;
      if (a >= 1e6) return `${nf2.format(v / 1e6)} triệu ₫`;
      return `${nf.format(v)} ₫`;
    }
    if (unit === 'percent' || unit === '%') return `${nf.format(v)}%`;
    return nf.format(v);
  }
  const signed = (v, unit) => (known(v) ? `${v > 0 ? '+' : ''}${num(v, unit)}` : '–');

  /** Change against the week before: {text, tone}. No comparison is no text, never 0%. */
  function change(value, previous, good) {
    if (!known(value) || !known(previous) || previous === 0) return null;
    const pct = Math.round(((value - previous) / Math.abs(previous)) * 100);
    if (pct === 0) return { text: 'như tuần trước', tone: 'muted' };
    const better = good === 'down' ? pct < 0 : pct > 0;
    return { text: `${pct > 0 ? 'tăng' : 'giảm'} ${Math.abs(pct)}%`, tone: better ? 'up' : 'down' };
  }

  const day = s => { const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00` : s); return Number.isNaN(+d) ? '' : `${d.getDate()}/${d.getMonth() + 1}`; };
  const period = p => (p ? `Số tuần ${day(p.from)} – ${day(p.to)}` : '');

  const GOAL = { reached: ['Đã đạt', 'success'], on_track: ['Đúng nhịp', 'success'], behind: ['Đang chậm', 'warning'], unknown: ['Chưa có số', ''], upcoming: ['Sắp chạy', ''], ended: ['Hết hạn', 'warning'] };
  const STAGE = { queued: 'Chờ đến lượt', building: 'Đang dựng', answered: 'Đang dựng', measuring: 'Đang đo' };
  const VERDICT = { hit: ['Trúng', 'success'], miss: ['Trượt', 'error'], unmeasured: ['Không đo được', ''] };
  const DECISION = { go: 'Làm', later: 'Để sau', drop: 'Bỏ' };
  const LEVEL = { direction: 'Hướng đi', cycle: 'Mục tiêu chu kỳ' };
  const EFFORT = { S: 'việc nhỏ', M: 'việc vừa', L: 'việc lớn', XL: 'việc rất lớn' };
  const SOURCE = {
    forbidden: 'Khoá đọc bảng số bị từ chối. Nhập lại khoá trong Cài đặt của plugin.',
    unreachable: 'Chưa nối được tới bảng số. Số dưới đây là lần đọc gần nhất.',
    bad_url: 'Địa chỉ bảng số chưa đúng. Sửa trong Cài đặt của plugin.',
    bad_board: 'Bảng số trả về dữ liệu không đọc được. Số dưới đây là lần đọc gần nhất.',
    failed: 'Bảng số báo lỗi. Số dưới đây là lần đọc gần nhất.',
  };
  /** What the first open sends to the team, in the owner's words. */
  const ASK = {
    goal: 'Đề xuất cho mình một mục tiêu sáu tuần tới cho sản phẩm của đội: đo bằng số nào, đang ở đâu, đích là bao nhiêu. Thiếu thông tin thì hỏi mình ngắn gọn. Xong thì để mục tiêu ở tab Kinh doanh cho mình duyệt.',
    numbers: 'Mình muốn nối số đang theo dõi vào tab Kinh doanh. Hỏi mình từng câu ngắn: số nào, đang ghi ở đâu, rồi nối giúp mình.',
  };
  /** The owner's short words for the team's talk, and the whole instruction as data. */
  const REVISE = (title, id, note) => ({ text: `Sửa mục tiêu “${title}”: ${note}`, data: { goal: id, instruction: `Sửa mục tiêu đang chờ mình duyệt "${title}" (${id}): ${note}\nGiữ nguyên phần còn lại, sửa ngay bản nháp đó rồi để mình duyệt.` } });
  const ASKING = 'Đội đang nghĩ…', ASKED = 'Đội đã nhận.';
  const ASK_FAILED = 'Đội chưa trả lời được. Mở trò chuyện để xem vì sao.', ASK_OLD = 'App này chưa nhắn đội từ đây được. Mở trò chuyện và nhắn đội.';
  const REFUSED = {
    goal_cap: 'Đã đủ số mục tiêu đang chạy hoặc sắp chạy. Đóng hoặc bỏ một mục tiêu trước.',
    goal_direction_exists: 'Đã có một hướng đi đang chạy. Bấm Đổi hướng đi ở phần Mục tiêu để đóng hướng đi cũ trước.',
    goal_guardrail_required: 'Mục tiêu này cần ít nhất một ngưỡng an toàn. Nhờ Lead thêm rồi duyệt lại.',
    stale: 'Mục này vừa đổi. Trang đã đọc lại, bạn xem rồi bấm lại nếu vẫn muốn.',
    forbidden: 'Chỉ người chủ mới bấm được ở trang này.',
  };
  return { known, num, signed, change, day, period, GOAL, STAGE, VERDICT, DECISION, LEVEL, EFFORT, SOURCE, REFUSED, ASK, ASKING, ASKED, ASK_FAILED, ASK_OLD, REVISE };
})();
if (typeof module !== 'undefined') module.exports = words;
