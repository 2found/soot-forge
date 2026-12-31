// The words of the Sản phẩm page. The view model carries codes and numbers only.
'use strict';
const words = (() => {
  const day = s => { if (!s) return ''; const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00` : s); return Number.isNaN(+d) ? '' : `${d.getDate()}/${d.getMonth() + 1}`; };
  const time = s => { const d = new Date(s); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}, ${day(s)}`; };
  const KIND = { feature: 'Tính năng', bug: 'Lỗi', video: 'Video', content: 'Nội dung', other: 'Việc khác' };
  const STATE = {
    idea: ['Đề xuất', ''], planned: ['Chưa giao', ''], sent: ['Xưởng đang làm', ''], asking: ['Xưởng hỏi bạn', 'warning'], stopped: ['Bị dừng', 'warning'],
    landed: ['Xong, chờ phát hành', 'success'], live: ['Đã ra', 'success'], done: ['Xong', 'success'], dropped: ['Đã bỏ', ''],
  };
  const FROM = { person: 'Bạn', soot: 'Trợ lý của đội', business: 'Bạn chọn ở Kinh doanh', voc: 'Khách phản ánh', factory: 'Bạn nhắn ở phòng xưởng' };
  const HOW = { factory: 'Xưởng triển khai', ci: 'Kho mã tự triển khai khi có bản mới', person: 'Người của đội tự triển khai', none: 'Không cần triển khai' };
  const MISSING = { repos: 'kho mã', source: 'địa chỉ kho', deploy: 'cách triển khai', version: 'bản đang chạy' };
  return { day, time, KIND, STATE, FROM, HOW, MISSING };
})();
if (typeof module !== 'undefined') module.exports = words;
