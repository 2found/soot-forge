// Test double: a scoreboard API (the frozen contract, version 1).
import { createServer } from 'node:http';

export const KEY = 'agent-mod-key-for-tests';

export const metric = (value, previous, label) => ({ label: label ?? 'm', unit: 'count', value, previous });
export const boardFor = ({ from, to }, over = {}) => ({
  version: 1, product: 'shop', timezone: 'Asia/Ho_Chi_Minh', range: { from, to }, comparison: { from: '2026-10-26', to: '2026-11-01' },
  metrics: {
    revenue_vnd: { label: 'Doanh thu', unit: 'vnd', value: 1_200_000, previous: 1_000_000 },
    topups: metric(12, 10), payers: metric(9, 8), first_payers: metric(3, 3), subscriptions_started: metric(2, 1), subscriptions_active: metric(14, 13),
    signups: metric(120, 100), active_readers: metric(900, 850), support_threads_new: metric(30, 30), support_handoffs: metric(7, 5),
  },
  support: { by_state: { soot: 20, waiting_human: 3, human: 4, resolved: 3 }, handoff_reasons: [{ reason: 'billing', count: 4 }, { reason: 'refund', count: 3 }] },
  sources: [{ source: 'facebook', signups: 40, first_payers: 1 }, { source: 'google', signups: 30, first_payers: 2 }],
  ...over,
});

/** mode: ok | forbidden | error | bad. Counts calls; checks the key. */
export async function startBoardApi({ key = KEY, port = 0 } = {}) {
  const api = { mode: 'ok', calls: [], over: {} };
  const server = createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    api.calls.push({ path: u.pathname, from: u.searchParams.get('from'), to: u.searchParams.get('to'), key: req.headers['x-api-key'] ?? null, auth: req.headers.authorization ?? null });
    const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (api.mode === 'forbidden' || req.headers['x-api-key'] !== key) return send(403, { error: 'forbidden' });
    if (api.mode === 'error') return send(503, {});
    if (api.mode === 'bad') return send(200, { version: 2 });
    send(200, boardFor({ from: u.searchParams.get('from'), to: u.searchParams.get('to') }, api.over));
  });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  api.url = `http://127.0.0.1:${server.address().port}/admin/analysis/scoreboard`;
  api.origin = `http://127.0.0.1:${server.address().port}`;
  api.close = () => new Promise(r => { server.closeAllConnections?.(); server.close(r); });
  return api;
}
