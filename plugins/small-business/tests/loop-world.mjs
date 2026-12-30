import { run } from '../tools/sb.mjs';
import { fakeStore } from './fake-store.mjs';

export const T0 = Date.parse('2026-11-09T01:30:00Z'); // Monday 08:30 in Asia/Ho_Chi_Minh
export const DAY = 86_400_000;
/** The owner on the Kinh doanh page, as the host says it. */
export const PAGE = { miniapp: { soot: 'lead', miniapp: 'overview', mode: 'view' }, viewer: { kind: 'operator', id: 'owner' } };

/** The tools the host gives the scoreboard's address and key. */
const BOARD_TOOLS = ['scoreboard_sync', 'board_read'];

/**
 * One team: an in-memory plugin store and a clock. `board` ({url, key}) is what the person entered in Cài đặt; only the
 * board tools get it, as the host fills them. The plugin asks for no env; `env` is the host's own facts.
 */
export function world({ env = {}, args = [], board = null, fetchImpl = fetch } = {}) {
  const w = { now: T0, args, board, env: { ...env } };
  w.store = fakeStore({ clock: () => w.now });
  w.call = (name, input = {}, extra = {}) => {
    const own = BOARD_TOOLS.includes(name) ? w.board : null;
    return run(name, { input, ...extra }, {
      args: own ? [...w.args, `SCOREBOARD_URL=${own.url}`] : w.args, env: { ...w.env, ...(own ? { SCOREBOARD_KEY: own.key } : {}) },
      store: w.store, now: w.now, fetchImpl, apiTimeoutMs: 500,
    });
  };
  w.rows = table => w.store.data[table];
  return w;
}

export const ITEM = {
  content: {
    title: 'Giày chạy bộ nam được tìm nhiều', kind: 'content', query: 'giày chạy bộ nam',
    evidence_refs: ['source:google', 'metric:signups'], signal_count: 3, est_effort: 'S', est_value: 'medium', confidence: 0.6,
    awareness: 'problem', target_outcome: 'signups', expected_delta: 20, check_after_days: 7,
  },
  product: {
    title: 'Hoàn tiền tự động trong 7 ngày', kind: 'product', query: 'hoàn tiền trong 7 ngày', summary: 'Cho khách tự yêu cầu hoàn tiền trong ứng dụng để giảm số cuộc chuyển người.',
    evidence_refs: ['reason:refund', 'gap:hoan-tien'], signal_count: 5, est_effort: 'M', est_value: 'high', confidence: 0.7,
    pain: 'Khách muốn hoàn tiền phải chờ người trả lời nhiều ngày', target_outcome: 'support_handoffs', expected_delta: -3, check_after_days: 30,
  },
};
