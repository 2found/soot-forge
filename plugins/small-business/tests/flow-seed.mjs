// The map of a made-up shoe shop, and what its team runs now, in the shape of the runtime's `attention` query.
// Moments are counted from the real now: the page says "hôm qua", "mai".
const lan = { kind: 'soot', id: 'giay-lan', name: 'Lan' }, bin = { kind: 'soot', id: 'giay-bin', name: 'Bin' }, chi = { kind: 'soot', id: 'giay-chi', name: 'Chi' };
const me = { kind: 'person' }, buyer = { kind: 'customer', name: 'Khách' }, ship = { kind: 'service', name: 'Bên giao hàng' }, studio = { kind: 'team', name: 'Đội video' };

export const MAP = {
  title: 'Tiệm giày Nắng vận hành thế nào', summary: 'Nhập mẫu dễ bán, khách tìm thấy mình trên mạng, đặt qua tin nhắn, nhận hàng trong ba ngày.',
  loop: 'Mẫu bán chạy và lời khách quyết định lần nhập sau',
  stages: [
    { id: 'co-hang', name: 'Có hàng', about: 'Đủ mẫu, đủ cỡ, không đọng vốn.' }, { id: 'tim-thay', name: 'Khách tìm thấy mình', about: 'Bài viết, video và đánh giá.' },
    { id: 'ban', name: 'Bán và giao', about: 'Từ câu hỏi đầu tiên tới lúc nhận giày.' }, { id: 'hoc', name: 'Thu tiền và học', about: 'Tiền về đủ, tuần sau làm tốt hơn.' },
  ],
  flows: [
    { id: 'nhap-hang', stage: 'co-hang', name: 'Nhập thêm mẫu bán chạy', why: 'Hết cỡ là mất khách.', start: { kind: 'clock', text: 'Sáng thứ Hai', repeats: ['t-stock'] },
      steps: [{ who: bin, do: 'Đếm mẫu sắp hết, tính số cần nhập', uses: 'Đơn bốn tuần gần nhất', gives: 'Danh sách nhập', repeats: ['t-stock'] }, { who: me, do: 'Chốt mẫu và số lượng' }, { who: bin, do: 'Soạn đơn gửi nhà cung cấp' }], end: { text: 'Kho đủ cỡ cho tuần tới', where: ['Trang sản phẩm'] }, next: ['khach-dat'] },
    { id: 'hang-dong', stage: 'co-hang', name: 'Đẩy mẫu nằm lâu', start: { kind: 'clock', text: 'Ngày 1 mỗi tháng' }, steps: [{ who: bin, do: 'Tìm mẫu 60 ngày chưa bán', repeats: ['t-slow'] }, { who: me, do: 'Chọn mức giảm' }, { who: chi, do: 'Đưa vào bài tuần đó' }], end: { text: 'Vốn quay lại' } },
    { id: 'bai-tuan', stage: 'tim-thay', name: 'Bài viết trong tuần', start: { kind: 'clock', text: 'Thứ Hai, viết cho cả tuần' }, steps: [{ who: chi, do: 'Viết ba bài từ câu khách hay hỏi', repeats: ['t-posts'] }, { who: me, do: 'Duyệt cả gói một lần' }, { who: chi, do: 'Đăng đúng giờ', repeats: ['t-publish'] }], end: { text: 'Trang luôn có bài mới', where: ['Facebook', 'Website'] }, next: ['khach-dat'], gap: 'Chưa đo được bài nào ra đơn. Cần gắn mã cho link trong bài.' },
    { id: 'video', stage: 'tim-thay', name: 'Video thử giày', start: { kind: 'clock', text: 'Hai video mỗi tuần' }, steps: [{ who: chi, do: 'Chọn mẫu, viết kịch bản' }, { who: studio, do: 'Dựng video, phụ đề' }, { who: me, do: 'Xem rồi duyệt' }], end: { text: 'Người xem thấy giày trên chân thật', where: ['TikTok'] } },
    { id: 'khach-dat', stage: 'ban', name: 'Khách đặt một đôi giày', why: 'Trả lời trong một phút, kể cả nửa đêm.', start: { kind: 'customer', text: 'Nhắn cỡ và mẫu muốn mua' },
      steps: [{ who: lan, do: 'Tư vấn cỡ, kiểm còn hàng, báo giá', uses: 'Kho và bảng cỡ' }, { who: me, do: 'Duyệt giảm giá', when: 'chỉ khi quá 10%' }, { who: buyer, do: 'Chuyển khoản hoặc chọn trả khi nhận' }, { who: lan, do: 'Tạo đơn, gửi mã theo dõi', repeats: ['t-orders'] }, { who: ship, do: 'Giao trong ba ngày' }], end: { text: 'Khách nhận giày, có mã theo dõi', where: ['Zalo', 'Website'] }, money: 'Tiền bán giày', next: ['doi-tra', 'tien-ve'] },
    { id: 'doi-tra', stage: 'ban', name: 'Đổi cỡ, trả hàng', start: { kind: 'customer', text: 'Giày chật hoặc bị lỗi' }, steps: [{ who: lan, do: 'Xem đơn, hướng dẫn gửi lại' }, { who: me, do: 'Đồng ý hoàn tiền', when: 'chỉ khi hoàn tiền' }, { who: lan, do: 'Gửi đôi mới, báo khách' }], end: { text: 'Khách có đôi vừa chân', where: ['Zalo'] }, gap: 'Lý do trả chưa được ghi lại nên chưa biết mẫu nào hay chật.' },
    { id: 'tien-ve', stage: 'hoc', name: 'Tiền về đủ', start: { kind: 'clock', text: '08:00 mỗi ngày' }, steps: [{ who: bin, do: 'So đơn đã giao với tiền đã về', repeats: ['t-money'] }, { who: me, do: 'Gọi bên giao hàng', when: 'chỉ khi thiếu quá 7 ngày' }], end: { text: 'Không đơn nào quên thu' }, next: ['tuan-moi'] },
    { id: 'tuan-moi', stage: 'hoc', name: 'Chọn việc tuần tới', start: { kind: 'clock', text: 'Chiều Chủ Nhật' }, steps: [{ who: bin, do: 'Gom số bán và lời khách thành ba việc', repeats: ['t-week'] }, { who: me, do: 'Bấm Làm hoặc Bỏ từng việc' }], end: { text: 'Cả đội biết tuần này làm gì' }, next: ['nhap-hang'] },
  ],
};

const ago = h => new Date(Date.now() - h * 3_600_000).toISOString();
const repeat = (id, title, soot, more) => ({ id, title, soot, state: 'active', wakes: true, fires_7d: 7, woke_7d: 0, failed_7d: 0, last_status: 'ok', last: ago(3), ...more });
export const NOW = () => ({
  total: 3, teams: ['giay'], items: [{ id: 'n1', kind: 'approval', title: 'Duyệt gói bài tuần này', soot: 'giay-lan' }],
  runs: { team: 'giay', name: 'Tiệm giày Nắng', ways: [{ id: 'zalo', name: 'Zalo', platform: 'zalo', soot: 'giay-lan' }],
    members: [{ id: 'giay-bin', name: 'Bin', description: 'Kho, tiền và số bán', coordinator: true }, { id: 'giay-lan', name: 'Lan', description: 'Trả lời khách' }, { id: 'giay-chi', name: 'Chi', description: 'Bài viết và video' }],
    repeats: [
      repeat('t-stock', 'Đếm hàng sắp hết', 'giay-bin', { cron: '0 8 * * 1', fires_7d: 1, woke_7d: 1, last: ago(70) }), repeat('t-slow', 'Mẫu nằm lâu', 'giay-bin', { cron: '0 9 1 * *', fires_7d: 0, last: undefined, last_status: undefined }),
      repeat('t-posts', 'Viết bài của tuần', 'giay-chi', { cron: '0 9 * * 1', fires_7d: 1, woke_7d: 1, last: ago(69) }), repeat('t-publish', 'Đăng bài đã duyệt', 'giay-chi', { every: '5m', fires_7d: 2016, last: ago(0.05), last_status: 'failed', failed_7d: 1 }),
      repeat('t-orders', 'Theo dõi đơn đang giao', 'giay-lan', { every: '30m', fires_7d: 336, woke_7d: 9, last: ago(0.3) }), repeat('t-money', 'Đối soát tiền giao hàng', 'giay-bin', { cron: '0 8 * * *' }),
      repeat('t-week', 'Việc tuần tới', 'giay-bin', { cron: '0 16 * * 0', fires_7d: 1, woke_7d: 1, last: ago(90) }), repeat('t-review', 'Đọc đánh giá mới', 'giay-lan', { every: '24h', at: '09:00' }),
    ] },
});
