// sb-calc-flow against fixtures whose answers are known in advance (hidden truth).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCalc, jsBlocks } from './calc-load.mjs';

const c = loadCalc(['parseTable', 'profileTable', 'normRows', 'cashForecast', 'arAging', 'stockVelocity', 'matchTransfers', 'thresholdWatch', 'addDays'], true);

test('both calc skills load together and declare no name twice', () => {
  const names = [...jsBlocks('sb-calc').concat(jsBlocks('sb-calc-flow')).join('\n').matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test('normRows reads a bank statement into signed amounts and keeps the bad rows out', () => {
  const t = c.parseTable('Ngày giao dịch;Ghi nợ;Ghi có;Nội dung\n01/12/2026;;800.000;SP1001 thanh toan\n02/12/2026;150.000;;Phi van chuyen\n02/12/2026;150.000;;Phi van chuyen\n30/12/2026;;1.000;sai ngay\nabc;;5.000;khong doc duoc');
  const p = c.profileTable(t);
  const r = c.normRows(t.rows, p, { today: '2026-12-19' });
  assert.deepEqual(r.items.map(i => i.amount), [800000, -150000]);
  assert.equal(r.duplicates.length, 1);
  assert.equal(r.future.length, 1);
  assert.equal(r.unparsable.length, 1);
});

const inflows = [
  { date: '2026-12-24', amount: 8000000, kind: 'payout', party: 'Shopee' },
  { date: '2026-12-28', amount: 3000000, kind: 'cod', party: 'Giao hang' },
  { date: null, amount: 5000000, kind: 'payout', party: 'TikTok Shop' },
];
const outflows = [
  { date: '2026-12-25', amount: 6000000, label: 'tien thue' },
  { date: '2027-01-05', amount: 9000000, label: 'nha cung cap' },
];
const history = [['2026-11-01', '2026-11-03'], ['2026-11-08', '2026-11-12'], ['2026-11-15', '2026-11-15'], ['2026-11-22', '2026-11-28']].map(([expected, received]) => ({ expected, received }));

test('cash forecast: weekly balances, undated money outside the totals, a low case', () => {
  const r = c.cashForecast({ today: '2026-12-21', opening: 10000000, horizonDays: 30, inflows, outflows, history });
  assert.equal(r.bandBasis, 'history');
  assert.ok(r.band > 0.36 && r.band < 0.37, String(r.band));
  assert.equal(r.undated.length, 1);
  assert.deepEqual(r.weeks.map(w => w.from), ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18']);
  assert.deepEqual(r.weeks.slice(0, 3).map(w => w.base), [12000000, 15000000, 6000000]); // the 5M with no date is not in it
  const lowIn1 = Math.round(8000000 * (1 - r.band));
  assert.equal(r.weeks[0].low, 10000000 + lowIn1 - 6000000);
  assert.equal(r.lowest.from === '2027-01-04' || r.lowest.low <= r.weeks[0].low, true);
  assert.equal(r.firstShort, null);
});

test('cash forecast: no opening balance is a question, never zero', () => {
  const r = c.cashForecast({ today: '2026-12-21', opening: null, inflows, outflows, history });
  assert.equal(r.needsOpening, true);
  assert.equal(r.weeks, undefined);
});

test('cash forecast: few receipts widen the band to 30% and say why', () => {
  const r = c.cashForecast({ today: '2026-12-21', opening: 1000000, inflows, outflows, history: [] });
  assert.equal(r.band, 0.3);
  assert.equal(r.bandBasis, 'few_receipts');
  assert.ok(r.firstShort, 'a 6M rent on 1M cash goes short');
});

test('payday mode: enough only when the low case covers it', () => {
  const tight = c.cashForecast({ today: '2026-12-21', opening: 10000000, horizonDays: 30, inflows, outflows, history, payday: { date: '2026-12-31', amount: 12000000 } });
  assert.equal(tight.payday.base, 3000000);
  assert.equal(tight.payday.enough, 'tight');
  assert.equal(tight.payday.shortBase, 0);
  assert.ok(tight.payday.shortLow > 1000000 && tight.payday.shortLow < 1200000, String(tight.payday.shortLow));
  const yes = c.cashForecast({ today: '2026-12-21', opening: 10000000, inflows, outflows, history, payday: { date: '2026-12-31', amount: 5000000 } });
  assert.equal(yes.payday.enough, 'yes');
  const no = c.cashForecast({ today: '2026-12-21', opening: 10000000, inflows, outflows, history, payday: { date: '2026-12-31', amount: 20000000 } });
  assert.equal(no.payday.enough, 'no');
  assert.equal(no.payday.shortBase, 5000000);
});

test('receivables: COD and payouts age by the owner terms, a probable payment stays open', () => {
  const items = [
    { id: 'N1', party: 'Chi Lan', kind: 'debt', date: '2026-11-01', due: '2026-11-30', amount: 4500000 },
    { id: 'C1', party: 'Giao hang', kind: 'cod', date: '2026-12-05', amount: 6200000 },
    { id: 'P1', party: 'Shopee', kind: 'payout', date: '2026-12-15', amount: 3100000 },
    { id: 'N2', party: 'Anh Minh', kind: 'debt', date: '2026-08-01', due: '2026-09-15', amount: 2000000 },
    { id: 'N3', party: 'Co Hoa', kind: 'debt', date: '2026-12-01', amount: 1000000 },
  ];
  const credits = [{ line: 12, date: '2026-12-12', amount: 4500000, note: 'chi lan ck' }, { line: 13, date: '2026-12-13', amount: 999, note: 'khac' }];
  const r = c.arAging(items, '2026-12-21', { terms: { cod: 7, payout: 14 }, credits });
  assert.equal(r.total, 16800000);
  assert.deepEqual(r.buckets, { notDue: 4100000, d1_30: 10700000, d31_60: 0, d61_90: 0, d90plus: 2000000 });
  assert.deepEqual(r.maybePaid.map(x => x.id), ['N1']);
  assert.equal(r.maybePaid[0].maybePaid.line, 12);
  assert.equal(r.total, items.reduce((s, i) => s + i.amount, 0), 'nothing is closed by the function');
  assert.deepEqual(r.warnings, ['no_terms:debt']);
  assert.equal(r.byParty[0].party, 'Giao hang');
  const none = c.arAging(items.slice(1, 3), '2026-12-21', {});
  assert.deepEqual(none.buckets.d1_30 + none.buckets.d31_60 + none.buckets.d90plus, 0, 'no terms means nothing is overdue');
  assert.deepEqual(none.warnings.sort(), ['no_terms:cod', 'no_terms:payout']);
});

function day(n) { return c.addDays('2026-11-24', n); }
test('stock velocity: reorder, out, slow, dead, overstock, not in stock, and a short history', () => {
  const sales = [];
  for (let i = 0; i < 28; i++) {
    sales.push({ date: day(i), sku: 'A', qty: i < 21 ? 2 : 3 }); // 63 units, 21 in the last 7 days
    sales.push({ date: day(i), sku: 'F', qty: 1 });
    if (i < 14) sales.push({ date: day(i), sku: 'D', qty: 1 });
  }
  sales.push({ date: day(0), sku: 'B', qty: 1 }, { date: day(3), sku: 'E', qty: 4 });
  const stock = [{ sku: 'A', name: 'Binh', onHand: 30, leadDays: 7 }, { sku: 'B', onHand: 200 }, { sku: 'C', onHand: 50 }, { sku: 'D', onHand: 0 }, { sku: 'F', onHand: 150 }];
  const r = c.stockVelocity({ today: '2026-12-21', sales, stock });
  const by = Object.fromEntries(r.items.map(i => [i.sku, i]));
  assert.equal(by.A.status, 'reorder');
  assert.equal(by.A.v7, 3);
  assert.equal(by.A.v28, 2.25);
  assert.equal(by.A.daysLeft, 10);
  assert.equal(by.A.orderQty, 121);
  assert.equal(by.B.status, 'slow');
  assert.equal(by.C.status, 'dead');
  assert.equal(by.D.status, 'out');
  assert.equal(by.F.status, 'overstock');
  assert.deepEqual(r.noStock, ['E']);
  const short = c.stockVelocity({ today: '2026-12-21', sales: sales.filter(s => s.date >= '2026-12-17'), stock });
  assert.ok(short.items.every(i => i.status === 'unknown'));
  assert.ok(short.warnings.some(w => w.startsWith('sales_history_short')));
});

test('transfer matching: id, then amount and date, never a guess, and personal lines are not revenue', () => {
  const orders = [
    { id: 'SP1001', date: '2026-11-03', amount: 800000 },
    { id: 'SP1002', date: '2026-11-05', amount: 1200000 },
    { id: 'SP1003', date: '2026-11-05', amount: 500000 },
    { id: 'SP1004', date: '2026-11-06', amount: 500000 },
  ];
  const credits = [
    { line: 2, date: '2026-11-04', amount: 800000, note: 'SP1001 thanh toan' },
    { line: 3, date: '2026-11-06', amount: 1200000, note: 'Nguyen A chuyen khoan' },
    { line: 4, date: '2026-11-06', amount: 500000, note: 'ck' },
    { line: 5, date: '2026-11-07', amount: 2000000, note: 'me gui' },
    { line: 6, date: '2026-11-08', amount: 777000, note: 'ck' },
    { line: 7, date: '2026-11-09', amount: 100000, note: 'memory card' },
  ];
  const debits = [{ line: 8, date: '2026-11-10', amount: 3000000, note: 'tien nha' }, { line: 9, date: '2026-11-11', amount: 15000000, note: 'ABC' }, { line: 10, date: '2026-11-12', amount: 300000, note: 'phi' }];
  const r = c.matchTransfers({ credits, debits, orders, personal: ['mẹ', 'tiền nhà'] });
  assert.deepEqual(r.sure.map(x => x.order), ['SP1001']);
  assert.deepEqual(r.maybe.map(x => x.order), ['SP1002']);
  assert.deepEqual(r.ambiguous.map(x => x.orders), [['SP1003', 'SP1004']]);
  assert.deepEqual(r.unmatched.map(x => x.line), [6, 7], '"me" inside "memory" is not the owner\'s mother');
  assert.deepEqual(r.personal.map(x => x.line), [5, 8]);
  assert.deepEqual(r.askLarge.map(x => x.line), [9]);
  assert.equal(r.totals.sure + r.totals.maybe, 2000000);
  assert.equal(r.totals.personalIn, 2000000);
  assert.ok(r.personal.every(p => !('note' in p)), 'a personal line keeps no text');
});

test('tax threshold: a running total with bands, a projection from closed months, no tax amount', () => {
  const rev = [70, 75, 80, 85, 90, 70, 75, 80, 85, 90, 70].map(x => x * 1000000);
  const months = rev.map((revenue, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, revenue, closed: true }));
  const T = 1000000000;
  const nov = c.thresholdWatch({ today: '2026-12-02', threshold: T, months, factsAsOf: '2026-12-19' });
  assert.equal(nov.ytd, 870000000);
  assert.equal(nov.pct, 87);
  assert.equal(nov.status, 'yellow');
  assert.equal(nov.projected, Math.round(870000000 / 11 * 12));
  assert.equal(nov.monthsLeft, 2);
  assert.equal(nov.staleFacts, false);
  const dec = c.thresholdWatch({ today: '2026-12-19', threshold: T, months: months.concat({ month: '2026-12', revenue: 50000000, closed: false }), factsAsOf: '2026-12-19' });
  assert.equal(dec.ytd, 920000000);
  assert.equal(dec.status, 'red');
  assert.equal(dec.closedMonths, 11);
  const few = c.thresholdWatch({ today: '2026-04-10', threshold: T, months: months.slice(0, 2), factsAsOf: '2026-12-19' });
  assert.equal(few.projected, null);
  assert.equal(few.projectionReason, 'few_closed_months');
  assert.equal(few.status, 'green');
  assert.deepEqual(few.missingMonths, ['2026-03']);
  const gap = c.thresholdWatch({ today: '2026-12-02', threshold: T, months: months.filter(m => m.month !== '2026-03'), factsAsOf: '2026-12-19' });
  assert.deepEqual(gap.missingMonths, ['2026-03']);
  const old = c.thresholdWatch({ today: '2027-07-01', threshold: T, months: [], factsAsOf: '2026-12-19' });
  assert.equal(old.staleFacts, true);
  const other = c.thresholdWatch({ today: '2026-12-02', threshold: T, months: months.concat({ month: '2025-12', revenue: 999000000, closed: true }), factsAsOf: '2026-12-19' });
  assert.equal(other.ytd, 870000000, 'another year does not count');
  for (const r of [nov, dec, few, gap, old, other]) assert.deepEqual(Object.keys(r).filter(k => /tax|owed|due/i.test(k)), []);
});

test('the flow skill lists its globals, and none of them is a name a script would use for its own', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const text = readFileSync(fileURLToPath(new URL('../skills/sb-calc-flow/SKILL.md', import.meta.url)), 'utf8').replace(/\s+/g, ' ');
  const names = [...jsBlocks('sb-calc-flow').join('\n').matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  assert.deepEqual(names.filter(n => !text.includes(n)), []);
  assert.deepEqual(names.filter(n => ['t', 'r', 'p', 'rows', 'res', 'out', 'tbl', 'prof', 'sum', 'items', 'today', 'TODAY'].includes(n)), []);
});
