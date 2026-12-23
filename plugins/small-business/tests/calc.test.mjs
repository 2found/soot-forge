// sb-calc as the jobs run it: Vietnamese numbers and dates, table parsing, column mapping and period totals,
// against fixtures whose truth is written down here, with the traps a real export holds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCalc, jsBlocks } from './calc-load.mjs';

const c = loadCalc(['parseVnNumber', 'parseDate', 'parseTable', 'profileTable', 'periodTotals', 'classifyStatus', 'weekStart', 'fmtVnd', 'fmtShort', 'changeOf', 'foldVn', 'addDays']);

test('the blocks use nothing the sandbox lacks', () => {
  const code = jsBlocks('sb-calc').join('\n');
  assert.ok(!/\b(import|export|require|setTimeout|Intl|toLocaleString|fetch)\b/.test(code.replace(/\/\/.*$/gm, '').replace(/'[^']*'/g, '')));
  assert.ok(code.length < 100 * 1024);
});

test('parseVnNumber reads the ways an owner writes money', () => {
  const v = s => c.parseVnNumber(s).value;
  assert.equal(v('1.250.000'), 1250000);
  assert.equal(v('1,25tr'), 1250000);
  assert.equal(v('1tr250'), 1250000);
  assert.equal(v('850k'), 850000);
  assert.equal(v('1,2 tỷ'), 1200000000);
  assert.equal(v('5 củ'), 5000000);
  assert.equal(v('12,5 triệu'), 12500000);
  assert.equal(v('850.000đ'), 850000);
  assert.equal(v('850.000 VND'), 850000);
  assert.equal(v('(1.200.000)'), -1200000);
  assert.equal(v('-300k'), -300000);
  assert.equal(v('1.250'), 1250, 'VND has no decimals');
  assert.equal(v('1,234,567'), 1234567);
  assert.equal(v('1.234,5'), 1234.5);
  assert.equal(v(42), 42);
  assert.equal(v('abc'), null);
  assert.equal(v(''), null);
  assert.equal(c.parseVnNumber('').empty, true);
  assert.deepEqual([c.parseVnNumber('1,250 triệu').ambiguous, c.parseVnNumber('1,250 triệu').alt], [true, 1250000]);
  assert.equal(c.parseVnNumber('1.250', { thousands: ',' }).value, 1.25, 'the column convention settles it');
});

test('dates: dd/mm/yyyy, ISO, spreadsheet serials; nothing impossible; weeks start on Monday', () => {
  assert.equal(c.parseDate('19/12/2026'), '2026-12-19');
  assert.equal(c.parseDate('2026-12-19 14:03:11'), '2026-12-19');
  assert.equal(c.parseDate('5-1-26'), '2026-01-05');
  assert.equal(c.parseDate('12/19/2026', 'mdy'), '2026-12-19');
  assert.equal(c.parseDate('31/02/2026'), null);
  assert.equal(c.parseDate('hôm qua'), null);
  assert.equal(c.parseDate(46375), '2026-12-19');
  assert.equal(c.weekStart('2026-12-20'), '2026-12-14', 'Sunday belongs to the week that began on Monday');
  assert.equal(c.weekStart('2026-12-14'), '2026-12-14');
});

test('format and status words', () => {
  assert.equal(c.fmtVnd(12500000), '12.500.000 đ');
  assert.equal(c.fmtVnd(-300000), '-300.000 đ');
  assert.equal(c.fmtShort(12500000), '12,5 triệu');
  assert.equal(c.fmtShort(1200000000), '1,2 tỷ');
  assert.equal(c.foldVn('Đã Giao Hàng'), 'da giao hang');
  const st = { 'Hoàn thành': 'completed', 'Đã giao': 'completed', 'Đang giao': 'in_transit', 'Đã hủy': 'cancelled', 'Hoàn trả': 'returned', 'Chờ xác nhận': 'pending', 'Delivered': 'completed', 'blah': 'unknown', '': 'unknown' };
  for (const [k, want] of Object.entries(st)) assert.equal(c.classifyStatus(k), want, k);
});

test('parseTable: csv, tab, markdown, quoted commas, headerless', () => {
  assert.deepEqual(c.parseTable('a;b;c\n1;2;3\n4;5;6').rows, [['1', '2', '3'], ['4', '5', '6']]);
  assert.equal(c.parseTable('Ngày\tSố tiền\n01/12/2026\t850k').delimiter, '\t');
  const md = c.parseTable('| Ngày | Số tiền |\n|---|---|\n| 01/12/2026 | 850k |');
  assert.deepEqual([md.header, md.rows], [['Ngày', 'Số tiền'], [['01/12/2026', '850k']]]);
  const q = c.parseTable('Ngày,Ghi chú,Số tiền\n01/12/2026,"Gốm, bình hoa",1.200.000');
  assert.deepEqual(q.rows[0], ['01/12/2026', 'Gốm, bình hoa', '1.200.000']);
  assert.equal(c.parseTable('01/12/2026,850000\n02/12/2026,900000').headerless, true);
  assert.deepEqual(c.parseTable('').rows, []);
  assert.deepEqual(c.parseTable([['Ngày', 'Tiền'], ['01/12/2026', 5], ['', '']]).rows, [['01/12/2026', 5]]);
});

// A Shopee-style export. Hidden truth: the six weeks starting 2026-11-02 have these completed revenues; the
// week of 2026-11-16 has no rows at all (the missing week); the planted traps are excluded.
const WEEKS = { '2026-11-02': [1200000, 800000, 500000], '2026-11-09': [900000, 1100000], '2026-11-23': [700000, 650000, 450000], '2026-11-30': [1500000], '2026-12-07': [400000, 600000, 300000, 200000], '2026-12-14': [980000, 720000] };
function shopeeCsv() {
  const lines = ['Mã đơn hàng,Ngày đặt hàng,Trạng Thái Đơn Hàng,Tổng giá trị đơn hàng (VND),Tên người nhận'];
  let n = 1000;
  for (const [monday, list] of Object.entries(WEEKS)) {
    list.forEach((amt, i) => {
      const d = c.addDays(monday, i % 7);
      const [y, m, dd] = d.split('-');
      lines.push(`SP${n++},${dd}/${m}/${y} 10:15,Hoàn thành,"${String(amt).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}",Khách ${n}`);
    });
  }
  lines.push('SP2001,10/12/2026 09:00,Đang giao,"2.500.000",Khách A');      // in transit: not revenue
  lines.push('SP2002,11/12/2026 09:00,Đã hủy,"1.100.000",Khách B');         // cancelled
  lines.push('SP2003,12/12/2026 09:00,Hoàn trả,"900.000",Khách C');         // returned
  lines.push('SP2004,05/01/2027 09:00,Hoàn thành,"9.999.000",Khách D');     // future-dated
  lines.push(lines[2]);                                                       // an exact duplicate of a counted order
  lines.push('SP2005,không rõ,Hoàn thành,"100.000",Khách E');                // unreadable date
  return lines.join('\n');
}

test('periodTotals: sums exact, the missing week is no data, every planted trap is excluded and named', () => {
  const t = c.parseTable(shopeeCsv());
  const p = c.profileTable(t);
  assert.deepEqual(p.competing, []);
  assert.equal(p.convention.thousands, '.');
  const r = c.periodTotals(t.rows, p, { granularity: 'week', today: '2026-12-19' });
  const byKey = Object.fromEntries(r.periods.map(x => [x.key, x]));
  for (const [monday, list] of Object.entries(WEEKS)) {
    assert.equal(byKey[monday].revenue, list.reduce((a, b) => a + b, 0), monday);
    assert.equal(byKey[monday].orders, list.length, monday);
  }
  assert.deepEqual(r.missing, ['2026-11-16']);
  assert.equal(byKey['2026-11-16'].revenue, null, 'a missing week is not zero');
  assert.equal(byKey['2026-11-16'].noData, true);
  assert.equal(r.counts.in_transit, 1);
  assert.equal(r.counts.cancelled, 1);
  assert.equal(r.counts.returned, 1);
  assert.equal(r.counts.future, 1);
  assert.equal(r.counts.duplicates, 1);
  assert.equal(r.counts.unparsable, 1);
  assert.equal(r.coverage.to, '2026-12-15', 'the future-dated row does not stretch the coverage');
  assert.ok(r.excluded.future[0].line > 1, 'a line number the owner can find');
});

test('periodTotals: ranges for this week against the same days last week; outside coverage is said', () => {
  const t = c.parseTable(shopeeCsv());
  const p = c.profileTable(t);
  const r = c.periodTotals(t.rows, p, { today: '2026-12-16', ranges: [{ key: 'now', from: '2026-12-14', to: '2026-12-16' }, { key: 'before', from: '2026-12-07', to: '2026-12-09' }, { key: 'old', from: '2025-01-01', to: '2025-01-03' }, { key: 'gap', from: '2026-11-17', to: '2026-11-19' }] });
  const g = Object.fromEntries(r.ranges.map(x => [x.key, x]));
  assert.equal(g.now.revenue, 980000 + 720000);
  assert.equal(g.before.revenue, 400000 + 600000 + 300000);
  assert.equal(g.old.status, 'outside_coverage');
  assert.equal(g.gap.status, 'no_data');
  assert.deepEqual(c.changeOf(g.now.revenue, g.before.revenue), { abs: 400000, pct: 30.8 });
  assert.deepEqual(c.changeOf(5, 0), { abs: 5, pct: null });
  assert.deepEqual(c.changeOf(null, 5), { abs: null, pct: null });
});

test('profileTable: two date columns compete and are not guessed; headers without accents work', () => {
  const t = c.parseTable('Ngay dat,Ngay giao,So tien\n01/12/2026,03/12/2026,1.000.000\n02/12/2026,04/12/2026,2.000.000');
  const p = c.profileTable(t);
  assert.equal(p.competing.length, 1);
  assert.equal(p.competing[0].role, 'date');
  assert.deepEqual(p.competing[0].headers.sort(), ['Ngay dat', 'Ngay giao']);
  assert.equal(p.columns.amount, 2);
  const chosen = c.periodTotals(t.rows, p, { today: '2026-12-19', columns: { date: 0 } });
  assert.equal(chosen.periods.reduce((a, x) => a + (x.revenue || 0), 0), 3000000);
});

test('profileTable: a bank statement and an English sheet; the date order is read from the values', () => {
  const t = c.parseTable('Ngày giao dịch\tGhi nợ\tGhi có\tSố dư\tNội dung\n13/12/2026\t\t2.000.000\t10.000.000\tKH Mai CK don SP1001');
  const p = c.profileTable(t);
  assert.deepEqual([p.columns.date, p.columns.debit, p.columns.credit, p.columns.balance, p.columns.note], [0, 1, 2, 3, 4]);
  const e = c.profileTable(c.parseTable('Order ID,Order Date,Status,Total\nA1,2026-12-01,Delivered,"1,200,000"\nA2,2026-12-02,Delivered,"3,400,000"'));
  assert.deepEqual([e.columns.order_id, e.columns.date, e.columns.status, e.columns.amount, e.convention.thousands], [0, 1, 2, 3, ',']);
  const us = c.profileTable(c.parseTable('Date,Amount\n12/25/2026,1000\n12/26/2026,2000'));
  assert.equal(us.convention.dateOrder, 'mdy');
});

test('periodTotals: a file with no status column counts every row and says so; unknown vocabulary is flagged', () => {
  const t = c.parseTable('Ngày,Doanh thu\n14/12/2026,1.000.000\n15/12/2026,2.000.000');
  const r = c.periodTotals(t.rows, c.profileTable(t), { today: '2026-12-19' });
  assert.ok(r.warnings.includes('no_status_column'));
  assert.equal(r.periods[0].revenue, 3000000);
  const u = c.parseTable('Ngày,Tiền,Trạng thái\n14/12/2026,1.000.000,Xyz\n15/12/2026,2.000.000,Abc');
  const ru = c.periodTotals(u.rows, c.profileTable(u), { today: '2026-12-19' });
  assert.ok(ru.warnings.includes('status_vocabulary_unknown'));
});

test('the globals do not collide with the names a script uses for its own variables, and the skill lists them', () => {
  const body = jsBlocks('sb-calc').join('\n;\n');
  const declared = [...body.matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  const common = ['t', 'r', 'p', 'rows', 'res', 'result', 'out', 'data', 'table', 'tbl', 'prof', 'profile', 'total', 'totals', 'week', 'today', 'TODAY', 'delta', 'num', 'fold', 'fmt', 'x', 'n', 'i', 'c', 's', 'd', 'm', 'h', 'header', 'columns', 'text', 'csv', 'summary', 'ranges', 'excluded'];
  assert.deepEqual(declared.filter(n => common.includes(n)), []);
  const text = readFileSync(fileURLToPath(new URL('../skills/sb-calc/SKILL.md', import.meta.url)), 'utf8');
  for (const n of declared) assert.ok(text.includes(n), `${n} is listed in the skill text`);
  // a script that declares its own names after the load runs
  const run = new Function(`${body}\n;const t = parseTable('a;b\\n1;2'); const r = 1, p = 2, res = periodTotals; return [t.rows.length, r + p, typeof res];`);
  assert.deepEqual(run(), [1, 3, 'function']);
});
