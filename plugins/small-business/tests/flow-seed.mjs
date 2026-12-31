// The map of a made-up shoe shop, and what its team runs now, in the shape of the runtime's `attention` query.
// Moments are counted from the real now: the page says "hôm qua", "mai".
const lan = { kind: 'soot', id: 'giay-lan', name: 'Lan' }, bin = { kind: 'soot', id: 'giay-bin', name: 'Bin' }, chi = { kind: 'soot', id: 'giay-chi', name: 'Chi' };
const me = { kind: 'person' }, buyer = { kind: 'customer', name: 'Khách' }, ship = { kind: 'service', name: 'Bên giao hàng' }, studio = { kind: 'team', name: 'Đội video' };

export const MAP = {
  title: 'Tiệm giày Nắng vận hành thế nào', summary: 'Nhập mẫu dễ bán, khách tìm thấy mình trên mạng, đặt qua tin nhắn, nhận hàng trong ba ngày.',
  product: { name: 'Website tiệm', plugins: ['shop-site'] },
  flows: [
    { id: 'nhap-hang', group: 'Có hàng', name: 'Nhập thêm mẫu bán chạy', when: { kind: 'clock', text: 'Sáng thứ Hai' }, does: 'Đếm mẫu sắp hết, soạn đơn nhập', you: 'Chốt mẫu và số lượng', result: 'Kho đủ cỡ cho tuần tới', by: [bin], repeats: ['t-stock'] },
    { id: 'hang-dong', group: 'Có hàng', name: 'Đẩy mẫu nằm lâu', when: { kind: 'clock', text: 'Ngày 1 mỗi tháng' }, does: 'Tìm mẫu 60 ngày chưa bán, đưa vào bài tuần đó', you: 'Chọn mức giảm', result: 'Vốn quay lại', by: [bin, chi], repeats: ['t-slow'] },
    { id: 'bai-tuan', group: 'Khách tìm thấy mình', name: 'Bài viết trong tuần', when: { kind: 'clock', text: 'Thứ Hai, cho cả tuần' }, does: 'Viết ba bài từ câu khách hay hỏi, đăng đúng giờ', you: 'Duyệt cả gói một lần', result: 'Trang luôn có bài mới', by: [chi], repeats: ['t-posts', 't-publish'], touches: [{ place: 'connection', how: 'send', name: 'Facebook' }], gap: 'Chưa đo được bài nào ra đơn. Cần gắn mã cho link trong bài.' },
    { id: 'video', group: 'Khách tìm thấy mình', name: 'Video thử giày', when: { kind: 'clock', text: 'Hai video mỗi tuần' }, does: 'Chọn mẫu, viết kịch bản, dựng video', you: 'Xem rồi duyệt', result: 'Người xem thấy giày trên chân thật', by: [chi, studio], touches: [{ place: 'connection', how: 'send', name: 'TikTok' }] },
    { id: 'khach-dat', group: 'Bán và giao', name: 'Khách đặt một đôi giày', when: { kind: 'customer', text: 'Khách nhắn cỡ và mẫu muốn mua' }, does: 'Tư vấn cỡ, báo giá, tạo đơn, gửi mã theo dõi', you: 'Duyệt khi giảm quá 10%', result: 'Khách nhận giày trong ba ngày', by: [lan, ship],
      steps: [{ who: lan, do: 'tư vấn cỡ, kiểm còn hàng, báo giá' }, { who: me, do: 'duyệt nếu giảm quá 10%' }, { who: buyer, do: 'chuyển khoản hoặc chọn trả khi nhận' }, { who: lan, do: 'tạo đơn, gửi mã theo dõi' }, { who: ship, do: 'giao trong ba ngày' }],
      repeats: ['t-orders'], more: [{ label: 'Tiền', text: 'Tiền bán giày, nguồn thu chính' }] },
    { id: 'doi-tra', group: 'Bán và giao', name: 'Đổi cỡ, trả hàng', when: { kind: 'customer', text: 'Giày chật hoặc bị lỗi' }, does: 'Xem đơn, hướng dẫn gửi lại, gửi đôi mới', you: 'Đồng ý khi phải hoàn tiền', result: 'Khách có đôi vừa chân', by: [lan], gap: 'Lý do trả chưa được ghi lại nên chưa biết mẫu nào hay chật.' },
    { id: 'tien-ve', group: 'Thu tiền và học', name: 'Tiền về đủ', when: { kind: 'clock', text: '08:00 mỗi ngày' }, does: 'So đơn đã giao với tiền đã về', you: 'Gọi bên giao hàng khi thiếu quá 7 ngày', result: 'Không đơn nào quên thu', by: [bin], repeats: ['t-money'] },
    { id: 'tuan-moi', group: 'Thu tiền và học', name: 'Chọn việc tuần tới', when: { kind: 'clock', text: 'Chiều Chủ Nhật' }, does: 'Gom số bán và lời khách thành ba việc', you: 'Bấm Làm hoặc Bỏ từng việc', result: 'Cả đội biết tuần này làm gì', by: [bin], repeats: ['t-week'] },
  ],
};

const ago = h => new Date(Date.now() - h * 3_600_000).toISOString();
const site = (how, calls, ...does) => ({ place: 'plugin', how, plugin: 'shop-site', name: 'Website tiệm', does, calls });
const repeat = (id, title, soot, more) => ({ touches: [], id, title, soot, state: 'active', wakes: true, fires_7d: 7, woke_7d: 0, failed_7d: 0, last_status: 'ok', last: ago(3), ...more });
export const NOW = () => ({
  total: 3, teams: ['giay'], items: [{ id: 'n1', kind: 'approval', title: 'Duyệt gói bài tuần này', soot: 'giay-lan' }],
  runs: { team: 'giay', name: 'Tiệm giày Nắng', ways: [{ id: 'zalo', name: 'Zalo', platform: 'zalo', soot: 'giay-lan' }],
    members: [{ id: 'giay-bin', name: 'Bin', description: 'Kho, tiền và số bán', coordinator: true }, { id: 'giay-lan', name: 'Lan', description: 'Trả lời khách' }, { id: 'giay-chi', name: 'Chi', description: 'Bài viết và video' }],
    connections: [{ id: 'fb', name: 'Facebook tiệm', service: 'facebook' }],
    work: [
      { soot: 'giay-lan', from: 'channel', way: 'zalo', runs: 212, last: ago(0.2), touches: [{ place: 'customer', how: 'send', calls: 205 }, site('read', 188, 'Xem tồn kho', 'Xem đơn'), { place: 'knowledge', how: 'read', calls: 61 }, site('send', 34, 'Tạo đơn'), { place: 'memory', how: 'write', calls: 12 }] },
      { soot: 'giay-bin', from: 'schedule', runs: 9, last: ago(3), touches: [{ place: 'data', how: 'use', calls: 14 }] },
    ],
    repeats: [
      repeat('t-stock', 'Đếm hàng sắp hết', 'giay-bin', { cron: '0 8 * * 1', fires_7d: 1, woke_7d: 1, last: ago(70), touches: [site('read', 6, 'Xem tồn kho', 'Xem đơn'), { place: 'data', how: 'use', calls: 4 }] }), repeat('t-slow', 'Mẫu nằm lâu', 'giay-bin', { cron: '0 9 1 * *', fires_7d: 0, last: undefined, last_status: undefined }),
      repeat('t-posts', 'Viết bài của tuần', 'giay-chi', { cron: '0 9 * * 1', fires_7d: 1, woke_7d: 1, last: ago(69) }), repeat('t-publish', 'Đăng bài đã duyệt', 'giay-chi', { every: '5m', fires_7d: 2016, last: ago(0.05), last_status: 'failed', failed_7d: 1, touches: [site('send', 5, 'Đăng bài')] }),
      repeat('t-orders', 'Theo dõi đơn đang giao', 'giay-lan', { every: '30m', fires_7d: 336, woke_7d: 9, last: ago(0.3), touches: [site('read', 9, 'Xem đơn')] }), repeat('t-money', 'Đối soát tiền giao hàng', 'giay-bin', { cron: '0 8 * * *' }),
      repeat('t-week', 'Việc tuần tới', 'giay-bin', { cron: '0 16 * * 0', fires_7d: 1, woke_7d: 1, last: ago(90) }), repeat('t-review', 'Đọc đánh giá mới', 'giay-lan', { every: '24h', at: '09:00' }),
    ] },
});
