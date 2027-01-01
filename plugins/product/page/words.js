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
  /** With the number of the release it goes or went out in. */
  const IN = { landed: v => `Đã gộp, chờ bản ${v}`, live: v => `Đã ra ở bản ${v}` };
  /** Finished work whose code is not in, and where a pull request or a commit stands. */
  const UNMERGED = ['Xong, chờ gộp', 'warning'], PROOF = { waits: 'chưa gộp', open: 'đang chờ gộp', closed: 'đã đóng, chưa gộp', in: 'đã gộp' };
  const GOING = { fixing: 'đang được sửa gấp', frozen: 'đã chốt, sắp ra', releasing: 'đang ra' };
  const BLOCKED = {
    no_factory: 'chưa xưởng nào được làm trong kho này', no_github: 'kho cần có trên GitHub', no_production: 'trên GitHub chưa có nhánh khách dùng', no_workflow: 'chưa có workflow phát hành',
    ci_blocked: 'GitHub đang không chạy được workflow', twobuild_old: '2build trên máy xưởng cần cập nhật', remote_unread: 'máy xưởng chưa đọc được kho trên mạng', other_tags: 'các bản trước đánh số kiểu khác, chọn cách đánh số tiếp trong việc chờ bạn',
  };
  /** Where the release that has the work of a version stands. */
  const RELEASE = { ask: 'xong việc, chưa đề nghị', asked: 'đã đề nghị, trong khoảng hai phút sẽ có một việc chờ bạn trả lời', waits: 'đang chờ bạn', after: 'ra sau bản đang trên đường', blocked: 'chưa ra được', going: 'đang ra' };
  /** Why the factory could not do what was asked here. */
  const REFUSED = {
    folder: 'thư mục này không có git', needs_flow: 'chưa chọn mã đi đường nào', same_branch: 'nhánh làm việc và nhánh khách dùng đang là một', no_reviewer: 'xưởng chưa có người duyệt',
    release_empty: 'chưa có gì mới để phát hành', release_busy: 'đang có bản khác trên đường ra', release_no_flow: 'chưa chọn mã đi đường nào', not_understood: 'xưởng không hiểu đề nghị này, có thể cần cập nhật Soot trên máy xưởng',
  };
  Object.assign(REFUSED, {
    taken: 'kho hoặc tên này đang thuộc đội khác, hoặc trên máy xưởng đã có thư mục trùng tên', no_source: 'máy xưởng không thấy thư mục này, hoặc địa chỉ kho chưa đúng', not_ours: 'xưởng không có kho này của đội',
    in_use: 'còn Soot trên máy xưởng đang được giao kho này, cho nó thôi làm trong kho này trước',
  });
  /** Where the copy at the factory stands, and why it could not be fetched. */
  const COPY = { ready: ['Xưởng đã nối', 'success'], cloning: ['Đang tải về máy xưởng', ''], failed: ['Chưa tải được', 'warning'] };
  const WHY_COPY = {
    clone_auth: 'Địa chỉ sai, hoặc kho riêng tư mà máy xưởng chưa đăng nhập GitHub.', auth_refused: 'Máy xưởng chưa đăng nhập được vào kho này.', clone_not_found: 'Không thấy kho ở địa chỉ này.', network: 'Máy xưởng chưa vào được mạng.',
    clone_interrupted: 'Máy xưởng tắt giữa lúc tải.', not_cloned: 'Bản tải về không còn trên máy xưởng.',
    folder_missing: 'Không còn thấy thư mục này trên máy xưởng.', pull_failed: 'Lần tải gần nhất không được, xưởng đang dùng bản trước đó.',
  };
  /** What the assistant is asked to do with a request (skills/product). */
  const WRITE = 'Viết rõ yêu cầu dưới đây để xưởng làm được mà không phải hỏi lại, theo phần “Writing a request out” của skill product. Trả lời bằng miniapp_reply {title, detail, done_when, questions}. Không gửi việc, không ghi đề xuất mới.';
  const FROM = { person: 'Bạn', soot: 'Trợ lý của đội', business: 'Bạn chọn ở Kinh doanh', voc: 'Khách phản ánh', factory: 'Bạn nhắn ở phòng xưởng' };
  const HOW = { factory: 'Xưởng triển khai', ci: 'Kho mã tự triển khai khi có bản mới', person: 'Người của đội tự triển khai', none: 'Không cần triển khai' };
  const MISSING = { repos: 'kho mã', source: 'địa chỉ kho', deploy: 'cách triển khai', version: 'bản đang chạy' };

  // ---------- git and release settings ----------
  /** The ways code travels: its branches as people say them, the name the Soot app has for it, and what happens. `b` work, `p` live. */
  const FLOW = {
    trunk: { way: (b, p) => `Chỉ ${p}`, name: 'Vào thẳng bản chính', tag: 'Đơn giản nhất', says: (b, p) => `Việc xong vào ${p} bằng pull request, phát hành cũng từ ${p}.` },
    develop: { way: (b, p) => `${b} → ${p}`, name: 'Gom lại rồi ra', tag: 'Thông dụng nhất', says: (b, p) => `Việc xong vào ${b} bằng pull request, phát hành từ ${p}.` },
    staging: { way: (b, p) => `${b} → staging → ${p}`, name: 'Thử trước rồi mới ra', says: (b, p) => `Như trên, thêm một bước thử ở staging trước khi vào ${p}.` },
    review: { way: (b, p) => `Pull request vào ${p}`, name: 'Người xem rồi mới gộp', says: (b, p) => `Mỗi việc là một pull request vào ${p}, phát hành từ ${p}. Hợp với kho làm chung với người khác.` },
  };
  const TWO = ['develop', 'staging'];
  const DAYS = { mon: 'thứ Hai', tue: 'thứ Ba', wed: 'thứ Tư', thu: 'thứ Năm', fri: 'thứ Sáu', sat: 'thứ Bảy', sun: 'Chủ nhật' };
  const MERGE = { auto: 'Có, đạt kiểm tra là tự gộp', ask: 'Không, chờ người gộp' };
  const APPROVE = { ask: 'Không, hỏi bạn trước', review: 'Người duyệt của xưởng xem thay bạn', auto: 'Có, tới lịch là tự ra' };
  const WHEN = { each: 'Mỗi khi có việc gộp xong', daily: 'Nhiều nhất mỗi ngày một bản', weekly: 'Mỗi tuần một bản', manual: 'Chỉ khi có người bấm' };
  const BY = { ci: 'GitHub', local: 'Máy của xưởng' };
  const NUMBER = { semver: 'Theo mức thay đổi, như 1.4.0', date: 'Theo ngày ra' };
  const whenLine = s => (s.when === 'weekly' ? `Mỗi tuần, ${DAYS[s.on] ?? ''} ${s.at ?? ''}`.trim() : WHEN[s.when] ?? '');
  /** RELEASE.md of the repository against these settings, as the factory last read it. */
  const FILE = { same: 'RELEASE.md ghi đúng như trên', waits: 'RELEASE.md vừa đổi và đang chờ bạn đồng ý', broken: 'RELEASE.md có phần cài đặt viết sai, xưởng chưa dùng được' };
  /** The item that writes them there (tools/lib/release-file.mjs). */
  const fileTitle = place => `RELEASE.md của ${place}: ghi cài đặt git và phát hành`;
  /** Settings as lines [name, value]; `pr`: work goes in through pull requests, `file`: FILE. */
  const settingLines = (s, pr, file) => [
    ['Mã đi đường nào', FLOW[s.flow] ? `${FLOW[s.flow].way(s.base, s.production)} (${FLOW[s.flow].name})` : s.base && `Chưa chọn. Việc xong gộp trên máy xưởng vào ${s.base}`],
    [pr ? 'Pull request tự gộp' : 'Việc xong tự gộp', MERGE[s.merge]], ['Tự phát hành', APPROVE[s.approve]], ['Khi nào ra', whenLine(s)], ['Đánh số', NUMBER[s.version]], ['Dựng bản ở', BY[s.by]], ['Lệnh phải đạt trước khi gộp', s.check?.split('\n').join('; ')], ['Ghi trong kho', FILE[file]],
  ].filter(([, v]) => v);
  const NAME = { flow: 'mã đi đường nào', base: 'nhánh làm việc', production: 'nhánh khách dùng', merge: 'tự gộp', approve: 'tự phát hành', when: 'khi nào ra', on: 'ngày ra', at: 'giờ ra', version: 'cách đánh số', tag: 'chữ đứng trước số', by: 'nơi dựng bản', check: 'lệnh phải đạt trước khi gộp' };;
  return { day, time, KIND, STATE, IN, UNMERGED, PROOF, GOING, RELEASE, BLOCKED, REFUSED, COPY, WHY_COPY, WRITE, FROM, HOW, MISSING, FLOW, TWO, DAYS, MERGE, APPROVE, WHEN, BY, NUMBER, NAME, whenLine, settingLines, fileTitle };
})();
if (typeof module !== 'undefined') module.exports = words;
