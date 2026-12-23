---
name: sb-calc
description: "JavaScript for the small-business jobs, run with run_js and load(\"skill:sb-calc\"): Vietnamese numbers and dates, table parsing and column mapping, period totals. Money and stock functions are in sb-calc-flow. Pure functions; tested in node."
---
# Small-business calculations

Call these from `run_js`. One `load("skill:sb-calc")` at the top of the script
defines every function below as a global; load it once per call. The code is plain
script (no `import`, no `export`, no timers, no `Intl`): the same blocks run in the
plugin's tests against fixtures, so a number from here is a number a test has seen.

The money and stock functions (cash forecast, receivables, stock velocity, transfer
matching, tax-threshold total) are in `sb-calc-flow`, loaded after this one.

Read a file with `read(path)` (UTF-8 text, such as a csv) or call
`tool("office_inspect", {...})` for an xlsx and pass its rows to `parseTable`. Keep
rows inside the script; print only totals, flags and a few example rows.

```text
// run_js example (shown, not loaded: only js blocks are loaded)
load("skill:sb-calc");
const t = parseTable(read("don-hang.csv"));
const p = profileTable(t);
console.log(JSON.stringify({ columns: p.columns, competing: p.competing, convention: p.convention }));
const r = periodTotals(t.rows, p, { granularity: "week", today: "2026-12-21" });
console.log(JSON.stringify({ periods: r.periods, missing: r.missing, excluded: r.counts }));
```

The functions and tables below become globals of your script. A script declares its
own variables with other names (`res`, `tbl`, `prof`, `out`); redeclaring a global
name makes the script fail. Globals: `foldVn pad2 isoOf parseDate addDays diffDays
weekStart monthKey addMonths monthEnd fmtVnd fmtShort VN_UNITS digitsToNumber
parseVnNumber splitLine detectDelimiter isNumberish parseTable TABLE_ROLES
STATUS_WORDS STATUS_ORDER classifyStatus normHeader shapeFit profileTable periodKey
periodEnd periodStart nextPeriod periodTotals changeOf VI_MAP`.

Rules that hold for every function:

- Money is in whole dong. A function never rounds away a flag: read `ambiguous`,
  `competing`, `missing`, `excluded`, `warnings` and `notes` and say them.
- A date is `YYYY-MM-DD`; the caller passes `today`, the functions never read a clock.
- A period with no rows between periods that have rows is `noData`, never 0.

## Text and dates

```js
const VI_MAP = (() => {
  const g = { a: 'àáạảãâầấậẩẫăằắặẳẵ', e: 'èéẹẻẽêềếệểễ', i: 'ìíịỉĩ', o: 'òóọỏõôồốộổỗơờớợởỡ', u: 'ùúụủũưừứựửữ', y: 'ỳýỵỷỹ', d: 'đ' };
  const m = {};
  for (const k in g) for (const ch of g[k]) { m[ch] = k; m[ch.toUpperCase()] = k; }
  return m;
})();

// Lower case, no Vietnamese accents: "Đã giao" -> "da giao".
function foldVn(s) {
  let t = String(s == null ? '' : s);
  if (t.normalize) t = t.normalize('NFC');
  let out = '';
  for (const ch of t) {
    const c = VI_MAP[ch];
    if (c) out += c;
    else if (ch >= '̀' && ch <= 'ͯ') continue;
    else out += ch;
  }
  return out.toLowerCase();
}

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function isoOf(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return y + '-' + pad2(m) + '-' + pad2(d);
}

// A date in any of the forms a Vietnamese export uses, as YYYY-MM-DD, or null.
// order is 'dmy' (default) or 'mdy' for dd/mm/yyyy style dates; year-first dates are always ISO.
function parseDate(v, order) {
  if (v == null || v === '') return null;
  const serial = n => (n > 20000 && n < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000).toISOString().slice(0, 10) : null);
  if (typeof v === 'number') return serial(v);
  const s = String(v).trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) return serial(Number(s));
  let m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T].*)?$/.exec(s);
  if (m) return isoOf(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2}|\d{4})(?:[ T,].*)?$/.exec(s);
  if (m) {
    let y = +m[3];
    if (m[3].length === 2) y += 2000;
    return order === 'mdy' ? isoOf(y, +m[1], +m[2]) : isoOf(y, +m[2], +m[1]);
  }
  return null;
}

function addDays(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
function diffDays(a, b) { return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000); }
// The Monday of the week that holds the day.
function weekStart(iso) { return addDays(iso, -((new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7)); }
function monthKey(iso) { return iso.slice(0, 7); }
function addMonths(key, n) { const y = +key.slice(0, 4), m = +key.slice(5, 7) - 1 + n; return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7); }
function monthEnd(key) { return addDays(addMonths(key, 1) + '-01', -1); }

// 12500000 -> "12.500.000 đ"
function fmtVnd(n) {
  if (n == null || !isFinite(n)) return 'không có số';
  const r = Math.round(Math.abs(n));
  return (n < 0 && r !== 0 ? '-' : '') + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ';
}
// 12500000 -> "12,5 triệu"; 1200000000 -> "1,2 tỷ"; under a million stays in dong.
function fmtShort(n) {
  if (n == null || !isFinite(n)) return 'không có số';
  const a = Math.abs(n), sign = n < 0 ? '-' : '';
  const dec = x => String(Math.round(x * 10) / 10).replace('.', ',');
  if (a >= 1e9) return sign + dec(a / 1e9) + ' tỷ';
  if (a >= 1e6) return sign + dec(a / 1e6) + ' triệu';
  return fmtVnd(n);
}
```

## Vietnamese numbers

`parseVnNumber(text, opts)` answers `{value, ambiguous, alt}`. `value` is null with
`empty` or `invalid` when there is nothing to read. It reads `1.250.000`,
`1,25tr`, `1tr250`, `850k`, `1,2 tỷ`, `12,5 triệu`, `5 củ`, `850.000đ`,
`(1.200.000)` (negative), `-300k`. `1.250` is 1250 (VND has no decimals); with a
unit it is `ambiguous` (`1,250 triệu`) and `alt` holds the other reading. Pass
`{thousands: "."}` or `{thousands: ","}` (from `profileTable`) when the column's
convention is known.

```js
const VN_UNITS = { ty: 1e9, ti: 1e9, trieu: 1e6, tr: 1e6, cu: 1e6, nghin: 1e3, ngan: 1e3, k: 1e3 };

function digitsToNumber(raw, o, hasUnit) {
  const t = raw.replace(/\s+/g, '');
  if (!/^\d[\d.,]*$/.test(t)) return null;
  const dots = (t.match(/\./g) || []).length, commas = (t.match(/,/g) || []).length;
  const th = o && o.thousands;
  if (th === '.' || th === ',') {
    const dec = th === '.' ? ',' : '.';
    const v = Number(t.split(th).join('').split(dec).join('.'));
    return isFinite(v) ? { value: v } : null;
  }
  if (!dots && !commas) return { value: Number(t) };
  if (dots && commas) {
    const dec = t.lastIndexOf('.') > t.lastIndexOf(',') ? '.' : ',';
    const thou = dec === '.' ? ',' : '.';
    const v = Number(t.split(thou).join('').replace(dec, '.'));
    return isFinite(v) ? { value: v } : null;
  }
  const sep = dots ? '.' : ',';
  if (dots + commas > 1) { const v = Number(t.split(sep).join('')); return isFinite(v) ? { value: v } : null; }
  const parts = t.split(sep), a = parts[0], b = parts[1];
  const asThousands = Number(a + b), asDecimal = Number(a + '.' + b);
  if (b.length === 3 && a.charAt(0) !== '0') {
    if (hasUnit || (o && o.decimals)) return { value: asThousands, ambiguous: true, alt: asDecimal };
    return { value: asThousands };
  }
  return { value: asDecimal };
}

function parseVnNumber(input, opts) {
  const o = opts || {};
  if (typeof input === 'number') return isFinite(input) ? { value: input, ambiguous: false } : { value: null, ambiguous: false, invalid: true };
  let s = foldVn(input == null ? '' : input).trim();
  if (!s) return { value: null, ambiguous: false, empty: true };
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
  if (/^[-−–]/.test(s)) { neg = !neg; s = s.slice(1).trim(); } else if (s.charAt(0) === '+') s = s.slice(1).trim();
  if (/[-−]$/.test(s)) { neg = !neg; s = s.slice(0, -1).trim(); }
  s = s.replace(/(?:vnd|vn|dong|d|₫)\.?$/, '').trim();
  const re = /^\s*(\d[\d.,]*)\s*(trieu|tr|ty|ti|cu|nghin|ngan|k)?/;
  let rest = s, total = 0, prev = 0, first = true, ambiguous = false, alt = 0;
  while (rest.trim()) {
    const m = re.exec(rest);
    if (!m) return { value: null, ambiguous: false, invalid: true };
    const numStr = m[1], unit = m[2];
    rest = rest.slice(m[0].length);
    if (unit) {
      const r = digitsToNumber(numStr, o, true);
      if (!r) return { value: null, ambiguous: false, invalid: true };
      total += r.value * VN_UNITS[unit];
      alt += (r.ambiguous ? r.alt : r.value) * VN_UNITS[unit];
      if (r.ambiguous) ambiguous = true;
      prev = VN_UNITS[unit];
    } else if (first) {
      const r = digitsToNumber(numStr, o, false);
      if (!r) return { value: null, ambiguous: false, invalid: true };
      total += r.value;
      alt += r.ambiguous ? r.alt : r.value;
      if (r.ambiguous) ambiguous = true;
    } else {
      if (!prev || !/^\d+$/.test(numStr)) return { value: null, ambiguous: false, invalid: true };
      total += Number('0.' + numStr) * prev;
      alt += Number('0.' + numStr) * prev;
    }
    first = false;
  }
  if (first) return { value: null, ambiguous: false, invalid: true };
  total = Math.round(total * 1000) / 1000;
  alt = Math.round(alt * 1000) / 1000;
  const out = { value: neg ? -total : total, ambiguous };
  if (ambiguous) out.alt = neg ? -alt : alt;
  return out;
}

```

## Tables: parse and map the columns

`parseTable(textOrRows)` takes pasted text (tab, `|`, `;` or comma separated, a
markdown table, quoted csv) or an array of arrays such as an `office_inspect`
sheet. It answers `{header, rows, delimiter, headerless, warnings}`.

`profileTable(table)` guesses which column is the date, amount, order id, status,
sku, quantity, transfer note and so on, from the header words (Vietnamese and
English, with or without accents) and the shape of the values. It answers
`{columns: {role: index}, competing, unmapped, convention, notes}`.

- `competing` lists roles where two columns fit equally well (two date columns):
  ask the owner **once**, naming both headers, then put the answer in
  `columns` and save the map with `business_save`.
- `convention.thousands` is `"."`, `","` or null; `convention.dateOrder` is
  `dmy` or `mdy` (`dateAssumed` is true when every date was ambiguous).

```js
function splitLine(line, d) {
  let t = line;
  if (d === '|') { t = t.trim(); if (t.charAt(0) === '|') t = t.slice(1); if (t.charAt(t.length - 1) === '|') t = t.slice(0, -1); }
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t.charAt(i);
    if (q) { if (c === '"') { if (t.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && cur.trim() === '') { q = true; cur = ''; }
    else if (c === d) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map(x => x.trim());
}

function detectDelimiter(lines) {
  const sample = lines.slice(0, 60);
  for (const d of ['\t', '|', ';', ',']) {
    const counts = sample.map(l => splitLine(l, d).length);
    const tally = {};
    for (const c of counts) tally[c] = (tally[c] || 0) + 1;
    let modal = 0, best = 0;
    for (const k in tally) if (tally[k] > best) { best = tally[k]; modal = +k; }
    if (modal >= 2 && best / counts.length >= 0.8) return d;
  }
  return null;
}

function isNumberish(v) { return v !== '' && v != null && (typeof v === 'number' || (/^[\s(+\-−\d]/.test(String(v)) && parseVnNumber(v).value != null)); }

function parseTable(input) {
  const warnings = [];
  let cells, delimiter = 'array';
  if (Array.isArray(input)) {
    cells = input.filter(r => Array.isArray(r) && r.some(c => c !== '' && c != null)).map(r => r.map(c => (c == null ? '' : typeof c === 'number' ? c : String(c).trim())));
  } else {
    const text = String(input == null ? '' : input).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    let lines = text.split('\n').filter(l => l.trim() !== '');
    lines = lines.filter(l => !/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l));
    delimiter = detectDelimiter(lines);
    if (delimiter) cells = lines.map(l => splitLine(l, delimiter));
    else if (lines.length && lines.filter(l => /\S {2,}\S/.test(l)).length / lines.length >= 0.8) { delimiter = '  '; cells = lines.map(l => l.trim().split(/ {2,}/)); }
    else { delimiter = null; cells = lines.map(l => [l.trim()]); }
  }
  if (!cells.length) return { header: [], rows: [], delimiter, headerless: true, warnings: ['empty'] };
  const first = cells[0];
  const headerless = first.some(c => parseDate(c) != null || isNumberish(c));
  const width = Math.max(...cells.map(r => r.length));
  const header = headerless ? first.map((_, i) => 'cột ' + (i + 1)) : first.map((h, i) => String(h) || 'cột ' + (i + 1));
  const body = (headerless ? cells : cells.slice(1)).map(r => { const row = r.slice(); while (row.length < width) row.push(''); return row; });
  while (header.length < width) header.push('cột ' + (header.length + 1));
  const ragged = cells.filter(r => r.length !== first.length).length;
  if (ragged) warnings.push('ragged_rows:' + ragged);
  return { header, rows: body, delimiter, headerless, warnings };
}

const TABLE_ROLES = {
  date: { shape: 'date', exact: ['ngay', 'date', 'thoi gian', 'time', 'ngay dat', 'ngay dat hang', 'ngay tao', 'ngay tao don', 'ngay giao dich', 'order date', 'created at', 'transaction date', 'booking date', 'ngay hach toan', 'thoi gian dat hang'], words: ['ngay', 'date', 'thoi gian', 'created'] },
  due: { shape: 'date', exact: ['han thanh toan', 'ngay den han', 'due date', 'han tra', 'han'], words: ['han thanh toan', 'den han', 'due'] },
  amount: { shape: 'number', exact: ['so tien', 'amount', 'tong tien', 'tong cong', 'gia tri', 'thanh tien', 'doanh thu', 'total', 'revenue', 'tong gia tri don hang', 'tong thanh toan', 'gia tri don hang', 'tong so tien', 'tong tien thanh toan'], words: ['tien', 'amount', 'total', 'tong', 'doanh thu', 'gia tri', 'thanh toan'] },
  credit: { shape: 'number', exact: ['ghi co', 'tien vao', 'credit', 'deposit', 'so tien ghi co', 'phat sinh co', 'thu'], words: ['ghi co', 'tien vao', 'credit', 'phat sinh co'] },
  debit: { shape: 'number', exact: ['ghi no', 'tien ra', 'debit', 'withdrawal', 'so tien ghi no', 'phat sinh no', 'chi'], words: ['ghi no', 'tien ra', 'debit', 'phat sinh no'] },
  balance: { shape: 'number', exact: ['so du', 'balance', 'so du cuoi', 'so du sau giao dich'], words: ['so du', 'balance'] },
  price: { shape: 'number', exact: ['don gia', 'gia', 'price', 'unit price', 'gia ban'], words: ['don gia', 'price', 'gia ban'] },
  cost: { shape: 'number', exact: ['gia von', 'gia nhap', 'cost', 'unit cost'], words: ['gia von', 'gia nhap', 'cost'] },
  qty: { shape: 'number', exact: ['so luong', 'sl', 'qty', 'quantity', 'so luong ban'], words: ['so luong', 'qty', 'quantity', 'sl'] },
  stock: { shape: 'number', exact: ['ton kho', 'ton', 'stock', 'so luong ton', 'on hand', 'ton cuoi', 'ton hien tai'], words: ['ton kho', 'ton', 'stock', 'on hand'] },
  order_id: { shape: 'id', exact: ['ma don', 'ma don hang', 'order id', 'order sn', 'so don', 'id don hang', 'order number', 'order no', 'ma so don'], words: ['ma don', 'order id', 'order sn', 'order no', 'so don'] },
  tracking: { shape: 'id', exact: ['ma van don', 'van don', 'tracking', 'tracking number', 'ma van chuyen', 'tracking id'], words: ['van don', 'tracking'] },
  sku: { shape: 'id', exact: ['sku', 'ma sp', 'ma hang', 'ma san pham', 'sku san pham', 'ma sku'], words: ['sku', 'ma sp', 'ma hang', 'ma san pham'] },
  status: { shape: 'status', exact: ['trang thai', 'trang thai don hang', 'status', 'order status', 'tinh trang'], words: ['trang thai', 'status', 'tinh trang'] },
  product: { shape: null, exact: ['ten san pham', 'san pham', 'product', 'product name', 'ten hang', 'mat hang'], words: ['san pham', 'product', 'ten hang', 'mat hang'] },
  note: { shape: null, exact: ['noi dung', 'noi dung chuyen khoan', 'noi dung giao dich', 'dien giai', 'mo ta', 'ghi chu', 'note', 'description', 'memo', 'loi nhan'], words: ['noi dung', 'dien giai', 'ghi chu', 'note', 'description', 'memo'] },
  customer: { shape: null, exact: ['khach hang', 'ten khach hang', 'customer', 'nguoi mua', 'buyer', 'nguoi nhan', 'ten nguoi mua'], words: ['khach hang', 'customer', 'nguoi mua', 'buyer'] },
  channel: { shape: null, exact: ['kenh', 'nguon', 'channel', 'platform', 'san', 'nen tang', 'kenh ban'], words: ['kenh', 'channel', 'platform', 'nen tang'] },
};

const STATUS_WORDS = {
  returned: ['hoan tra', 'tra hang', 'hoan hang', 'returned', 'return', 'refund', 'refunded', 'hoan tien', 'da hoan tien', 'tra lai'],
  cancelled: ['huy', 'da huy', 'cancel', 'cancelled', 'canceled', 'that bai', 'failed', 'khach huy'],
  in_transit: ['dang giao', 'dang van chuyen', 'van chuyen', 'shipping', 'in transit', 'shipped', 'da ban giao', 'dang giao hang', 'cho lay hang'],
  pending: ['cho xac nhan', 'cho thanh toan', 'pending', 'dang xu ly', 'chua thanh toan', 'chua giao', 'cho giao', 'processing', 'unpaid'],
  completed: ['hoan thanh', 'da giao', 'giao thanh cong', 'thanh cong', 'completed', 'complete', 'delivered', 'da nhan', 'da hoan tat', 'done', 'da thanh toan', 'paid', 'da giao hang'],
};
const STATUS_ORDER = ['returned', 'cancelled', 'in_transit', 'pending', 'completed'];

// completed | returned | cancelled | in_transit | pending | unknown
function classifyStatus(s) {
  const t = ' ' + foldVn(s).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  if (t.trim() === '') return 'unknown';
  for (const k of STATUS_ORDER) for (const w of STATUS_WORDS[k]) if (t.indexOf(' ' + w + ' ') >= 0) return k;
  return 'unknown';
}

function normHeader(h) { return foldVn(h).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }

function shapeFit(shape, vals) {
  const v = vals.filter(x => x !== '' && x != null);
  if (!v.length) return null; // an empty column says nothing against its header
  if (shape === 'date') return v.filter(x => parseDate(x) != null || parseDate(x, 'mdy') != null).length / v.length;
  if (shape === 'number') return v.filter(x => isNumberish(x)).length / v.length;
  if (shape === 'status') { const known = v.filter(x => classifyStatus(x) !== 'unknown').length / v.length; return new Set(v.map(x => String(x))).size <= 20 ? Math.max(known, 0.6) : 0; }
  if (shape === 'id') { const distinct = new Set(v.map(x => String(x))).size / v.length; const len = v.reduce((a, x) => a + String(x).length, 0) / v.length; return len >= 2 && len <= 40 && distinct >= 0.5 ? 1 : 0.2; }
  return null;
}

// Header words say what a column is; the values must agree. Two columns that fit one role equally well are
// reported in `competing` and left unmapped until the owner picks one.
function profileTable(table) {
  const header = table.header, rows = table.rows, cols = header.length;
  const colVals = c => rows.slice(0, 400).map(r => r[c]);
  const best = [];
  for (let c = 0; c < cols; c++) {
    const h = ' ' + normHeader(header[c]) + ' ';
    const vals = colVals(c);
    let pick = null;
    for (const role in TABLE_ROLES) {
      const spec = TABLE_ROLES[role];
      const hn = h.trim();
      let hs = 0;
      if (!table.headerless) {
        if (spec.exact.indexOf(hn) >= 0) hs = 6;
        else if (spec.words.some(w => h.indexOf(' ' + w + ' ') >= 0)) hs = 3;
        if (role === 'date' && TABLE_ROLES.due.words.some(w => h.indexOf(' ' + w + ' ') >= 0)) hs = 0; // "ngày đến hạn" is the due date
      }
      const f = spec.shape ? shapeFit(spec.shape, vals) : null;
      const vs = f === null ? 0 : f >= 0.8 ? 3 : f >= 0.5 ? 1 : -4;
      const need = spec.shape ? 4 : 3;
      const score = hs + vs;
      if (hs > 0 && score >= need && (!pick || score > pick.score)) pick = { role, col: c, score };
    }
    if (pick) best.push(pick);
  }
  const columns = {}, competing = [], used = new Set();
  const byRole = {};
  for (const b of best) (byRole[b.role] = byRole[b.role] || []).push(b);
  for (const role in byRole) {
    const list = byRole[role].sort((x, y) => y.score - x.score);
    // Two dates (đặt, giao) are a real question even when only one header is a plain "ngày đặt".
    if (list.length > 1 && list[0].score - list[1].score <= (role === 'date' ? 3 : 1)) competing.push({ role, columns: list.map(x => x.col), headers: list.map(x => header[x.col]) });
    else { columns[role] = list[0].col; used.add(list[0].col); }
  }
  // Values alone: the one date column, the one money column left over.
  const free = [];
  for (let c = 0; c < cols; c++) if (!used.has(c) && !competing.some(k => k.columns.indexOf(c) >= 0)) free.push(c);
  const notes = [];
  if (!('date' in columns) && !competing.some(k => k.role === 'date')) {
    const d = free.filter(c => shapeFit('date', colVals(c)) >= 0.8);
    if (d.length === 1) { columns.date = d[0]; used.add(d[0]); notes.push('date_guessed_by_value'); }
    else if (d.length > 1) competing.push({ role: 'date', columns: d, headers: d.map(c => header[c]) });
  }
  const hasMoney = ['amount', 'credit', 'debit'].some(r => r in columns) || competing.some(k => k.role === 'amount');
  if (!hasMoney) {
    const n = free.filter(c => !used.has(c) && shapeFit('number', colVals(c)) >= 0.8);
    if (n.length === 1) { columns.amount = n[0]; used.add(n[0]); notes.push('amount_guessed_by_value'); }
    else if (n.length > 1) competing.push({ role: 'amount', columns: n, headers: n.map(c => header[c]) });
  }
  // Number format: which separator groups thousands, and the order of a dd/mm date.
  let dot = 0, comma = 0, single = { '.': 0, ',': 0 };
  for (const role of ['amount', 'credit', 'debit', 'balance', 'price', 'cost']) {
    if (!(role in columns)) continue;
    for (const v of colVals(columns[role])) {
      const s = String(v == null ? '' : v).trim();
      if (/^[-(]?\d{1,3}(\.\d{3}){2,}(,\d{1,2})?\)?$/.test(s)) dot++;
      else if (/^[-(]?\d{1,3}(,\d{3}){2,}(\.\d{1,2})?\)?$/.test(s)) comma++;
      else if (/^[-(]?\d{1,3}\.\d{3}\)?$/.test(s)) single['.']++;
      else if (/^[-(]?\d{1,3},\d{3}\)?$/.test(s)) single[',']++;
    }
  }
  let thousands = null;
  if (dot && !comma) thousands = '.'; else if (comma && !dot) thousands = ','; else if (!dot && !comma) { if (single['.'] && !single[',']) thousands = '.'; else if (single[','] && !single['.']) thousands = ','; }
  if (dot && comma) notes.push('mixed_number_formats');
  let dateOrder = 'dmy', dateAssumed = true;
  if ('date' in columns) {
    let sawFirstBig = false, sawSecondBig = false, iso = false;
    for (const v of colVals(columns.date)) {
      const s = String(v == null ? '' : v).trim();
      if (/^\d{4}[-\/.]/.test(s)) { iso = true; continue; }
      const m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d{2,4}/.exec(s);
      if (m) { if (+m[1] > 12) sawFirstBig = true; if (+m[2] > 12) sawSecondBig = true; }
    }
    if (sawSecondBig && !sawFirstBig) { dateOrder = 'mdy'; dateAssumed = false; } else if (sawFirstBig) dateAssumed = false; else if (iso) dateAssumed = false;
  }
  const unmapped = [];
  for (let c = 0; c < cols; c++) if (!used.has(c) && !competing.some(k => k.columns.indexOf(c) >= 0)) unmapped.push(c);
  return { columns, competing, unmapped, convention: { thousands, dateOrder, dateAssumed }, headers: header, rows: rows.length, notes };
}
```

## Period totals

`periodTotals(rows, profile, opts)` totals revenue and orders by `week` (Monday
start), `month` or `day`, or over `opts.ranges` (`[{key, from, to}]`). `profile`
is the answer of `profileTable`; `opts.columns` overrides a role once the owner
chose between two competing columns. Options: `today` (required), `granularity`,
`channel` (a label for a one-channel file; with a `channel` column each row
carries its own), `amountRole` (`amount` by default).

- Only completed orders count when the file has a status column: returned,
  cancelled, in transit and pending orders are listed in `excluded`, never added or
  subtracted silently. A status the function does not know is listed under
  `unknown`; when more than half the rows are unknown it counts them all and
  warns `status_vocabulary_unknown` so the owner can map the words.
- A row whose date is after `today`, a row with no readable date or amount, and a
  repeated row (same cells, same order id) are listed in `excluded` with their
  line number in the file (1 is the header) and never counted.
- `missing` lists periods inside the data's coverage with no row at all;
  those periods have `noData: true` and `revenue: null`. A range outside the
  coverage has `status: "outside_coverage"`.
- `changeOf(current, previous)` answers `{abs, pct}`, with `pct` null when the
  earlier number is 0 or unknown.

```js
function periodKey(iso, g) { return g === 'month' ? monthKey(iso) : g === 'day' ? iso : weekStart(iso); }
function periodEnd(key, g) { return g === 'month' ? monthEnd(key) : g === 'day' ? key : addDays(key, 6); }
function periodStart(key, g) { return g === 'month' ? key + '-01' : key; }
function nextPeriod(key, g) { return g === 'month' ? addMonths(key, 1) : addDays(key, g === 'day' ? 1 : 7); }

function periodTotals(rows, profile, opts) {
  const o = opts || {};
  const cols = Object.assign({}, profile.columns, o.columns || {});
  const conv = profile.convention || {};
  const g = o.granularity || 'week';
  const today = o.today;
  if (!today) throw new Error('periodTotals needs today (YYYY-MM-DD)');
  const money = o.amountRole || 'amount';
  const excluded = { future: [], unparsable: [], duplicates: [], cancelled: [], returned: [], in_transit: [], pending: [], unknown: [] };
  const warnings = [];
  const hasStatus = 'status' in cols;
  let unknownShare = 0;
  if (hasStatus) unknownShare = rows.filter(r => classifyStatus(r[cols.status]) === 'unknown').length / Math.max(1, rows.length);
  const countUnknown = hasStatus && unknownShare > 0.5;
  if (countUnknown) warnings.push('status_vocabulary_unknown');
  if (!hasStatus) warnings.push('no_status_column');
  const seen = new Set();
  const kept = [];
  const coverage = { from: null, to: null, rows: 0 };
  const all = [];
  rows.forEach((r, i) => {
    const line = i + 2;
    const d = parseDate(r[cols.date], conv.dateOrder);
    const a = money in cols ? parseVnNumber(r[cols[money]], { thousands: conv.thousands }) : { value: null };
    if (!d || a.value == null) { excluded.unparsable.push({ line, reason: !d ? 'date' : 'amount' }); return; }
    if (d > today) { excluded.future.push({ line, date: d }); return; }
    all.push(d);
    if (!coverage.from || d < coverage.from) coverage.from = d;
    if (!coverage.to || d > coverage.to) coverage.to = d;
    const key = r.join('\u0001');
    if (seen.has(key)) { excluded.duplicates.push({ line, order: 'order_id' in cols ? r[cols.order_id] : null }); return; }
    seen.add(key);
    const cls = hasStatus ? classifyStatus(r[cols.status]) : 'completed';
    if (cls === 'unknown' && countUnknown) { /* counted */ }
    else if (cls !== 'completed') { excluded[cls].push({ line, status: String(r[cols.status]) }); return; }
    kept.push({ line, date: d, amount: Math.round(a.value), order: 'order_id' in cols ? String(r[cols.order_id]) : null, channel: 'channel' in cols ? String(r[cols.channel]) : (o.channel || '') });
  });
  coverage.rows = all.length;
  const total = list => {
    const ids = new Set(), byChannel = {};
    let revenue = 0, lines = 0;
    for (const k of list) {
      revenue += k.amount; lines++;
      if (k.order) ids.add(k.order);
      const ch = k.channel || '';
      byChannel[ch] = byChannel[ch] || { revenue: 0, orders: 0, ids: new Set(), lines: 0 };
      byChannel[ch].revenue += k.amount; byChannel[ch].lines++;
      if (k.order) byChannel[ch].ids.add(k.order);
    }
    const orders = ids.size || lines;
    const by = {};
    for (const ch in byChannel) { const c = byChannel[ch]; const n = c.ids.size || c.lines; by[ch] = { revenue: c.revenue, orders: n, aov: n ? Math.round(c.revenue / n) : null }; }
    return { revenue, orders, aov: orders ? Math.round(revenue / orders) : null, byChannel: by };
  };
  const counts = {};
  for (const k in excluded) counts[k] = excluded[k].length;
  if ('order_id' in cols) {
    const byOrder = {};
    for (const k of kept) if (k.order) (byOrder[k.order] = byOrder[k.order] || []).push(k.amount);
    const repeated = Object.keys(byOrder).filter(id => byOrder[id].length > 1 && byOrder[id].every(a => a === byOrder[id][0]));
    if (repeated.length) warnings.push('amount_may_repeat_per_line:' + repeated.length);
  }
  const out = { granularity: g, coverage, excluded, counts, warnings, periods: [], missing: [], ranges: [] };
  if (!all.length) { out.warnings.push('no_rows'); return out; }
  const has = new Set(all.map(d => periodKey(d, g)));
  const keptBy = {};
  for (const k of kept) (keptBy[periodKey(k.date, g)] = keptBy[periodKey(k.date, g)] || []).push(k);
  for (let key = periodKey(coverage.from, g); key <= periodKey(coverage.to, g); key = nextPeriod(key, g)) {
    const from = periodStart(key, g), to = periodEnd(key, g);
    const p = { key, from, to, partial: coverage.from > from || coverage.to < to };
    if (!has.has(key)) { p.noData = true; p.revenue = null; p.orders = null; p.aov = null; out.missing.push(key); }
    else Object.assign(p, total(keptBy[key] || []));
    out.periods.push(p);
  }
  for (const rg of o.ranges || []) {
    const inside = kept.filter(k => k.date >= rg.from && k.date <= rg.to);
    const anyRow = all.some(d => d >= rg.from && d <= rg.to);
    const r = { key: rg.key, from: rg.from, to: rg.to };
    if (rg.to < coverage.from || rg.from > coverage.to) { r.status = 'outside_coverage'; r.revenue = null; r.orders = null; r.aov = null; }
    else if (!anyRow) { r.status = 'no_data'; r.revenue = null; r.orders = null; r.aov = null; }
    else Object.assign(r, { status: 'ok' }, total(inside));
    out.ranges.push(r);
  }
  return out;
}

function changeOf(current, previous) {
  if (current == null || previous == null) return { abs: null, pct: null };
  return { abs: current - previous, pct: previous === 0 ? null : Math.round((current - previous) / previous * 1000) / 10 };
}
```

Adapted from anthropics/knowledge-work-plugins small-business/shared @ cda82fc8
(Apache-2.0). Changed: the prose rules of absent-is-not-zero and currency-and-locale
became deterministic code with Vietnamese number, date and header parsing and
platform export columns, run by `run_js` and by the plugin's tests.
