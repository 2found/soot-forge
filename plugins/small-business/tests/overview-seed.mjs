// Two invented businesses in one Nest, as rows of the plugin's tables: every kind of waiting item, every goal state, every
// stage and every verdict. The page's fixture (tests/fixtures/overview.json) is what overview_view answers over it.
import { world } from './loop-world.mjs';

const DAY = 86_400_000;
export const NOW = Date.parse('2026-12-21T02:00:00Z'); // Monday 09:00 in Asia/Ho_Chi_Minh
export const PROJECTS = [{ id: 'giay-em', name: 'Giày Êm Chân' }, { id: 'lop-ve', name: 'Lớp Vẽ Nhỏ' }];
const ago = d => new Date(NOW - d * DAY).toISOString();
const WEEK = { period_from: '2026-12-14', period_to: '2026-12-20' }, OLD = { period_from: '2026-11-30', period_to: '2026-12-06' };

export async function seed() {
  const w = world(), put = (t, row) => w.store.insert(t, row);
  w.now = NOW;
  await put('state', { key: 'host_product', value: 'giay-em' });
  await put('state', { key: 'sync', value: { at: ago(0), ok: true } });
  // The second product's address refuses its key: the page shows its last numbers and says so.
  await put('state', { key: 'sync:lop-ve', value: { at: ago(0), ok: false, code: 'forbidden' } });
  const number = (product, period, metric, value, previous, more = {}) => put('metrics', { key: `${product}|${period.period_from}..${period.period_to}|${metric}`, product, ...period, metric, value, previous, recorded_at: ago(0), recorded_by: 'insight', ...more });
  await number('giay-em', WEEK, 'revenue_vnd', 48_600_000, 51_200_000, { north_star: true });
  await number('giay-em', WEEK, 'first_payers', 31, 24);
  await number('giay-em', WEEK, 'repeat_orders', 9, 11, { label: 'Đơn mua lại', unit: 'count' });
  await number('giay-em', WEEK, 'refund_pct', 3.2, 2.4, { label: 'Tỉ lệ hoàn hàng', unit: 'percent', good: 'down' });
  await number('giay-em', WEEK, 'support_handoffs', 7, 12);
  await number('giay-em', WEEK, 'signups', 142, 118);
  await number('lop-ve', OLD, 'revenue_vnd', 12_400_000, 11_900_000);
  await number('lop-ve', OLD, 'trial_students', 18, 20, { label: 'Học viên học thử', unit: 'count' });

  const goal = (project, title, row) => put('goals', { project, title, level: 'cycle', status: 'active', revision: 2, starts: '2026-12-01', ends: '2027-01-11', ...row });
  const direction = await goal('giay-em', 'Khách mua đôi thứ hai trong ba tháng', { level: 'direction', why: 'Khách quay lại tốn ít tiền quảng cáo hơn khách mới.', starts: null, ends: null });
  const repeat = await goal('giay-em', 'Đơn mua lại đạt 30 mỗi tuần', { parent: direction, metric_ref: 'small-business:repeat_orders', good: 'up', baseline: 8, target: 30,
    guardrails: [{ ref: 'small-business:refund_pct', good: 'down', limit: 3 }, { ref: 'giay-em:revenue_vnd', good: 'up', limit: 40_000_000 }] });
  await goal('giay-em', 'Gửi lời mời mua lại cho khách cũ', { level: 'team', team: 'marketing', parent: repeat, metric_ref: 'giay-em:repeat_orders', good: 'up', baseline: 8, target: 30 });
  await goal('giay-em', 'Khách mua lần đầu đạt 45 mỗi tuần', { metric_ref: 'giay-em:first_payers', good: 'up', baseline: 20, target: 45 });
  // The older ref spelling: goals written while the numbers lived in the retired plugin.
  await goal('giay-em', 'Dưới 8 cuộc mỗi tuần phải chuyển người', { metric_ref: 'company-loop:support_handoffs', good: 'down', baseline: 14, target: 8 });
  await goal('giay-em', 'Khách biết chính sách đổi cỡ', { metric_ref: 'giay-em:size_policy_views', good: 'up', baseline: 0, target: 200, unit: 'lượt xem' });
  await goal('lop-ve', 'Mở lớp cuối tuần', { metric_ref: 'lop-ve:trial_students', good: 'up', baseline: 18, target: 40, starts: '2027-01-04', ends: '2027-02-14' });
  await goal('lop-ve', 'Doanh thu tuần đạt 15 triệu', { metric_ref: 'lop-ve:revenue_vnd', good: 'up', baseline: 10_000_000, target: 15_000_000, starts: '2026-10-26', ends: '2026-12-06' });
  await goal('lop-ve', 'Ít nhất 30 học viên học thử mỗi tuần', { status: 'draft', revision: 1, why: 'Học thử là bước trước khi đóng học phí.', metric_ref: 'lop-ve:trial_students', good: 'up', baseline: 18, target: 30, starts: '2026-12-21', ends: '2027-01-31', guardrails: [{ ref: 'lop-ve:revenue_vnd', good: 'up', limit: 10_000_000 }] });

  // [ref suffix, product, title, {opportunity}, handoff, decision]
  let n = 0;
  const bet = async (product, kind, title, { opp = {}, handoff, decision, topic } = {}) => {
    const ref = `OP-${(++n).toString(16).toUpperCase().padStart(8, '0')}`;
    await put('opportunities', { ref, product, kind, title, state: decision?.decision ?? 'proposed', evidence_refs: ['metric:signups'], signal_count: 4, est_effort: 'M', est_value: 'high', confidence: 0.6, target_outcome: 'first_payers', expected_delta: 5, check_after_days: 30, digest_week: '2026-W51', ...opp });
    if (decision) await put('decisions', { at: ago(3), stage: 'gate', opportunity_ref: ref, product, by: 'person', target_outcome: 'first_payers', expected_delta: 5, check_after_days: 30, ...decision });
    if (handoff) await put('handoffs', { opportunity: ref, product, ...handoff });
    if (topic) await put('topics', { query: title, opportunity_ref: ref, product, kind: 'content', ...topic });
    return ref;
  };
  const go = { decision: 'go' };
  // A machine that builds has reported here once, so an approved build waits its turn instead of asking the owner to take it.
  await put('handoff_events', { handoff: 'OP-00000001', state: 'asking', at: ago(1), product: 'giay-em' });
  await bet('giay-em', 'product', 'Khách tự đổi cỡ giày trong trang đơn hàng', { opp: { summary: 'Khách chọn cỡ khác ngay trong trang đơn hàng, không phải nhắn cho cửa hàng.' }, decision: go,
    handoff: { state: 'asking', ticket: 'task:t-0000a001', asked: 'needs:t-0000a001:q1', detail: 'Hỏi chủ: Khách được đổi cỡ miễn phí mấy lần cho một đơn? Đề xuất: một lần.\nChi tiết: ExchangePolicy.max_free chưa có trong orders/policy.ts; cần giá trị mặc định.' } });
  await bet('lop-ve', 'product', 'Nhắc lịch học thử trước một ngày', { opp: { summary: 'Gửi tin nhắc trước buổi học thử một ngày để bớt người quên.' }, decision: go,
    handoff: { state: 'asking', ticket: 'bs-0000a002', asked: ago(0.4), detail: 'Confirm the spec: reminders/cron.ts sends at 09:00, retry 3x. AC-4 unclear.' } });
  await bet('giay-em', 'product', 'Lưu cỡ chân của khách cho lần sau', { decision: go, handoff: { state: 'delivered', ticket: 'bs-0000a003', url: 'https://example.com/xem-thu', detail: 'Đã kiểm trên bản thử, chưa phát hành.' } });
  await bet('giay-em', 'product', 'Báo khi cỡ hết hàng có lại', { opp: { summary: 'Khách để lại số, cửa hàng nhắn khi cỡ đó về.' }, decision: go, handoff: { state: 'blocked', ticket: 'bs-0000a004', detail: 'Phiên dựng dừng giữa chừng, chưa làm xong.' } });
  await bet('lop-ve', 'product', 'Chụp lại bộ ảnh lớp học', { opp: { summary: 'Ảnh hiện tại chụp từ lớp cũ, phụ huynh hỏi lại nhiều.' }, decision: go, handoff: { state: 'task', note: 'Bạn chọn giao việc này cho người.' } });
  await bet('giay-em', 'product', 'Thẻ khách quen giảm phí giao hàng', { opp: { summary: 'Khách mua từ đôi thứ hai được miễn phí giao hàng, tự áp dụng khi đặt.', pain: 'Khách cũ: phí giao hàng làm họ chần chừ khi mua đôi thứ hai', goal: repeat, target_outcome: 'repeat_orders', expected_delta: 6, est_effort: 'S' } });
  await bet('lop-ve', 'product', 'Đặt chỗ học thử bằng một nút', { opp: { summary: 'Phụ huynh chọn buổi và để lại số điện thoại trên cùng một trang.', pain: 'Phụ huynh: phải nhắn tin qua lại nhiều lần mới có lịch', target_outcome: 'trial_students', expected_delta: 8, est_effort: 'L' } });
  await bet('giay-em', 'product', 'So sánh hai mẫu giày cạnh nhau', { decision: go, handoff: { state: 'approved' } });
  await bet('giay-em', 'product', 'Ảnh khách đi thật trên trang giày', { decision: go, handoff: { state: 'building', ticket: 'bs-0000a009' } });
  await bet('lop-ve', 'product', 'Gửi tranh của bé cho phụ huynh mỗi tháng', { decision: go, handoff: { state: 'answered', ticket: 'bs-0000a00a', answer: 'approve' } });
  await bet('giay-em', 'content', 'Cách chọn giày chạy bộ cho người mới', { opp: { query: 'cách chọn giày chạy bộ', check_after_days: 7, target_outcome: 'signups', expected_delta: 30 }, decision: { decision: 'go', by: 'soot', check_after_days: 7, target_outcome: 'signups', expected_delta: 30 }, topic: { state: 'written', post: 'P-1', published_at: ago(2) } });
  await bet('giay-em', 'content', 'Giặt giày vải không bị ố', { opp: { query: 'giặt giày vải trắng' }, decision: { decision: 'go', by: 'soot' }, topic: { state: 'handed' } });
  await bet('lop-ve', 'content', 'Bé mấy tuổi thì học vẽ được', { opp: { query: 'bé mấy tuổi học vẽ' }, decision: { decision: 'go', by: 'soot' }, topic: { state: 'queued' } });
  const measured = (at, actual, more = {}) => ({ decision: 'go', at: ago(at), actual_delta: actual, reviewed_at: ago(1), ...more });
  const shipped = { handoff: { state: 'released', released_at: ago(36) } };
  await bet('giay-em', 'product', 'Trang đơn hàng xem được trên điện thoại', { decision: measured(40, 6), ...shipped });
  await bet('giay-em', 'product', 'Giảm giá theo giờ vàng', { decision: measured(41, 1), ...shipped });
  await bet('lop-ve', 'content', 'Màu nước hay màu sáp cho bé', { opp: { query: 'màu nước cho bé' }, decision: measured(42, null, { by: 'soot' }), topic: { state: 'written', post: 'P-2', published_at: ago(39) } });
  // One put off now, one put off before and later dropped: only the newest decision of each can be taken back.
  await bet('giay-em', 'product', 'Bán thêm tất và lót giày', { decision: { decision: 'later', at: ago(6), note: 'Đợi qua Tết.' } });
  const drop = await bet('lop-ve', 'product', 'Lớp vẽ trực tuyến', { opp: { state: 'drop' }, decision: { decision: 'later', at: ago(20) } });
  await put('decisions', { at: ago(8), stage: 'gate', opportunity_ref: drop, product: 'lop-ve', decision: 'drop', by: 'person', target_outcome: 'first_payers', expected_delta: 5, check_after_days: 30 });
  return w;
}
