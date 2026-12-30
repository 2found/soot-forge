// An invented shoe shop, as rows of the plugin's tables: every kind of waiting item, every goal state, every
// stage and every verdict. The page's fixture (tests/fixtures/overview.json) is what overview_view answers over it.
import { world } from './loop-world.mjs';

const DAY = 86_400_000;
export const NOW = Date.parse('2026-12-21T02:00:00Z'); // Monday 09:00 in Asia/Ho_Chi_Minh
const ago = d => new Date(NOW - d * DAY).toISOString();
const WEEK = { period_from: '2026-12-14', period_to: '2026-12-20' };

export async function seed() {
  const w = world(), put = (t, row) => w.store.insert(t, row);
  w.now = NOW;
  await put('state', { key: 'sync', value: { at: ago(0), ok: true } });
  const number = (metric, value, previous, more = {}) => put('metrics', { key: `${WEEK.period_from}..${WEEK.period_to}|${metric}`, ...WEEK, metric, value, previous, recorded_at: ago(0), recorded_by: 'insight', ...more });
  await number('revenue_vnd', 48_600_000, 51_200_000, { north_star: true });
  await number('first_payers', 31, 24);
  await number('repeat_orders', 9, 11, { label: 'Đơn mua lại', unit: 'count' });
  await number('refund_pct', 3.2, 2.4, { label: 'Tỉ lệ hoàn hàng', unit: 'percent', good: 'down' });
  await number('support_handoffs', 7, 12);
  await number('signups', 142, 118);
  await number('fitting_visits', 18, 20, { label: 'Khách tới thử giày', unit: 'count' });
  await number('web_orders', 52, 49, { label: 'Đơn qua trang web', unit: 'count' });

  const goal = (title, row) => put('goals', { title, level: 'cycle', status: 'active', revision: 2, starts: '2026-12-01', ends: '2027-01-11', ...row });
  const direction = await goal('Khách mua đôi thứ hai trong ba tháng', { level: 'direction', why: 'Khách quay lại tốn ít tiền quảng cáo hơn khách mới.', starts: null, ends: null });
  const repeat = await goal('Đơn mua lại đạt 30 mỗi tuần', { parent: direction, metric_ref: 'small-business:repeat_orders', good: 'up', baseline: 8, target: 30,
    guardrails: [{ ref: 'small-business:refund_pct', good: 'down', limit: 3 }, { ref: 'small-business:revenue_vnd', good: 'up', limit: 40_000_000 }] });
  await goal('Khách mua lần đầu đạt 45 mỗi tuần', { metric_ref: 'small-business:first_payers', good: 'up', baseline: 20, target: 45 });
  await goal('Dưới 8 cuộc mỗi tuần phải chuyển người', { metric_ref: 'small-business:support_handoffs', good: 'down', baseline: 14, target: 8 });
  await goal('Khách biết chính sách đổi cỡ', { metric_ref: 'small-business:size_policy_views', good: 'up', baseline: 0, target: 200, unit: 'lượt xem' });
  await goal('Khách tới thử giày cuối tuần', { metric_ref: 'small-business:fitting_visits', good: 'up', baseline: 18, target: 40, starts: '2027-01-04', ends: '2027-02-14' });
  await goal('Đơn qua trang web đạt 60 mỗi tuần', { metric_ref: 'small-business:web_orders', good: 'up', baseline: 35, target: 60, starts: '2026-10-26', ends: '2026-12-06' });
  await goal('Ít nhất 30 khách tới thử giày mỗi tuần', { status: 'draft', revision: 1, why: 'Khách thử giày rồi thường mua ngay.', metric_ref: 'small-business:fitting_visits', good: 'up', baseline: 18, target: 30, starts: '2026-12-21', ends: '2027-01-31', guardrails: [{ ref: 'small-business:revenue_vnd', good: 'up', limit: 10_000_000 }] });

  // [ref suffix, title, {opportunity}, handoff, decision]
  let n = 0;
  const bet = async (kind, title, { opp = {}, handoff, decision, topic } = {}) => {
    const ref = `OP-${(++n).toString(16).toUpperCase().padStart(8, '0')}`;
    await put('opportunities', { ref, kind, title, state: decision?.decision ?? 'proposed', evidence_refs: ['metric:signups'], signal_count: 4, est_effort: 'M', est_value: 'high', confidence: 0.6, target_outcome: 'first_payers', expected_delta: 5, check_after_days: 30, digest_week: '2026-W51', ...opp });
    if (decision) await put('decisions', { at: ago(3), stage: 'gate', opportunity_ref: ref, by: 'person', target_outcome: 'first_payers', expected_delta: 5, check_after_days: 30, ...decision });
    if (handoff) await put('handoffs', { opportunity: ref, ...handoff });
    if (topic) await put('topics', { query: title, opportunity_ref: ref, kind: 'content', ...topic });
    return ref;
  };
  const go = { decision: 'go' };
  // A machine that builds has reported here once, so an approved build waits its turn instead of asking the owner to take it.
  await put('handoff_events', { handoff: 'OP-00000001', state: 'asking', at: ago(1) });
  await bet('product', 'Khách tự đổi cỡ giày trong trang đơn hàng', { opp: { summary: 'Khách chọn cỡ khác ngay trong trang đơn hàng, không phải nhắn cho cửa hàng.' }, decision: go,
    handoff: { state: 'asking', ticket: 'task:t-0000a001', asked: 'needs:t-0000a001:q1', detail: 'Hỏi chủ: Khách được đổi cỡ miễn phí mấy lần cho một đơn? Đề xuất: một lần.\nChi tiết: ExchangePolicy.max_free chưa có trong orders/policy.ts; cần giá trị mặc định.' } });
  await bet('product', 'Nhắc lịch thử giày trước một ngày', { opp: { summary: 'Gửi tin nhắc trước buổi thử giày một ngày để bớt người quên.' }, decision: go,
    handoff: { state: 'asking', ticket: 'bs-0000a002', asked: ago(0.4), detail: 'Confirm the spec: reminders/cron.ts sends at 09:00, retry 3x. AC-4 unclear.' } });
  await bet('product', 'Lưu cỡ chân của khách cho lần sau', { decision: go, handoff: { state: 'delivered', ticket: 'bs-0000a003', url: 'https://example.com/xem-thu', detail: 'Đã kiểm trên bản thử, chưa phát hành.' } });
  await bet('product', 'Báo khi cỡ hết hàng có lại', { opp: { summary: 'Khách để lại số, cửa hàng nhắn khi cỡ đó về.' }, decision: go, handoff: { state: 'blocked', ticket: 'bs-0000a004', detail: 'Phiên dựng dừng giữa chừng, chưa làm xong.' } });
  await bet('product', 'Chụp lại bộ ảnh cửa hàng', { opp: { summary: 'Ảnh hiện tại chụp từ mùa trước, khách hỏi lại nhiều.' }, decision: go, handoff: { state: 'task', note: 'Bạn chọn giao việc này cho người.' } });
  await bet('product', 'Thẻ khách quen giảm phí giao hàng', { opp: { summary: 'Khách mua từ đôi thứ hai được miễn phí giao hàng, tự áp dụng khi đặt.', pain: 'Khách cũ: phí giao hàng làm họ chần chừ khi mua đôi thứ hai', goal: repeat, target_outcome: 'repeat_orders', expected_delta: 6, est_effort: 'S' } });
  await bet('product', 'Đặt lịch thử giày bằng một nút', { opp: { summary: 'Khách chọn giờ và để lại số điện thoại trên cùng một trang.', pain: 'Khách mới: phải nhắn tin qua lại nhiều lần mới có lịch thử', target_outcome: 'fitting_visits', expected_delta: 8, est_effort: 'L' } });
  await bet('product', 'So sánh hai mẫu giày cạnh nhau', { decision: go, handoff: { state: 'approved' } });
  await bet('product', 'Ảnh khách đi thật trên trang giày', { decision: go, handoff: { state: 'building', ticket: 'bs-0000a009' } });
  await bet('product', 'Gửi cách chăm giày cho khách mỗi tháng', { decision: go, handoff: { state: 'answered', ticket: 'bs-0000a00a', answer: 'approve' } });
  await bet('content', 'Cách chọn giày chạy bộ cho người mới', { opp: { query: 'cách chọn giày chạy bộ', check_after_days: 7, target_outcome: 'signups', expected_delta: 30 }, decision: { decision: 'go', by: 'soot', check_after_days: 7, target_outcome: 'signups', expected_delta: 30 }, topic: { state: 'written', post: 'P-1', published_at: ago(2) } });
  await bet('content', 'Giặt giày vải không bị ố', { opp: { query: 'giặt giày vải trắng' }, decision: { decision: 'go', by: 'soot' }, topic: { state: 'handed' } });
  await bet('content', 'Bé mấy tuổi thì đi giày cứng được', { opp: { query: 'bé mấy tuổi đi giày cứng' }, decision: { decision: 'go', by: 'soot' }, topic: { state: 'queued' } });
  const measured = (at, actual, more = {}) => ({ decision: 'go', at: ago(at), actual_delta: actual, reviewed_at: ago(1), ...more });
  const shipped = { handoff: { state: 'released', released_at: ago(36) } };
  await bet('product', 'Trang đơn hàng xem được trên điện thoại', { decision: measured(40, 6), ...shipped });
  await bet('product', 'Giảm giá theo giờ vàng', { decision: measured(41, 1), ...shipped });
  await bet('content', 'Giày lưới hay giày da cho bé', { opp: { query: 'giày lưới cho bé' }, decision: measured(42, null, { by: 'soot' }), topic: { state: 'written', post: 'P-2', published_at: ago(39) } });
  // One put off now, one put off before and later dropped: only the newest decision of each can be taken back.
  await bet('product', 'Bán thêm tất và lót giày', { decision: { decision: 'later', at: ago(6), note: 'Đợi qua Tết.' } });
  const drop = await bet('product', 'Tư vấn cỡ giày qua video', { opp: { state: 'drop' }, decision: { decision: 'later', at: ago(20) } });
  await put('decisions', { at: ago(8), stage: 'gate', opportunity_ref: drop, decision: 'drop', by: 'person', target_outcome: 'first_payers', expected_delta: 5, check_after_days: 30 });
  return w;
}
