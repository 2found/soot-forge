---
name: sb-calc-flow
description: "JavaScript for money and stock jobs, loaded after sb-calc in the same run_js: normalise rows, cash forecast with a band, receivables aging with COD and platform payouts, stock velocity, transfer matching, tax-threshold running total. Pure functions; tested in node."
---
# Small-business calculations: money and stock

Load `sb-calc` first, then this skill, once each, in the same script:

```text
// shown, not loaded
load("skill:sb-calc");
load("skill:sb-calc-flow");
const tbl = parseTable(read("sao-ke.csv"));
const prof = profileTable(tbl);
const rows = normRows(tbl.rows, prof, { today: "2026-12-21" });
console.log(JSON.stringify({ n: rows.items.length, bad: rows.unparsable.length, dup: rows.duplicates.length }));
```

Everything in `sb-calc` applies here: whole dong, `YYYY-MM-DD`, the caller passes `today`,
absent is not zero. Do not redeclare these globals: `normRows flowSum flowSd cashForecast
arAging stockVelocity matchTransfers thresholdWatch`. Print totals, flags and a few example
lines, never the table.

## Rows into items

`normRows(rows, profile, {today, columns, amountRole})` turns table rows into items
`{line, date, amount, id, status, note, sku, qty, party, channel}` using the mapped columns.
`status` is the class from `classifyStatus` (`completed` when the file has no status column).
Rows that cannot be read go to `unparsable`, a repeated row to `duplicates`, a date after
`today` to `future`: none of them is an item. A bank statement with separate credit and
debit columns gives `amount` positive for money in and negative for money out.

```js
function flowSum(a) { let s = 0; for (const x of a) s += x; return s; }
function flowSd(a) { if (a.length < 2) return 0; const m = flowSum(a) / a.length; return Math.sqrt(flowSum(a.map(x => (x - m) * (x - m))) / (a.length - 1)); }

function normRows(rows, profile, opts) {
  const o = opts || {};
  const cols = Object.assign({}, profile.columns, o.columns || {});
  const conv = profile.convention || {};
  const out = { items: [], unparsable: [], duplicates: [], future: [] };
  const seen = new Set();
  const has = r => r in cols;
  rows.forEach((r, i) => {
    const line = i + 2;
    const d = has('date') ? parseDate(r[cols.date], conv.dateOrder) : null;
    let a = null;
    if (has(o.amountRole || 'amount')) { const p = parseVnNumber(r[cols[o.amountRole || 'amount']], { thousands: conv.thousands }); a = p.value; }
    else if (has('credit') || has('debit')) {
      const c = has('credit') ? parseVnNumber(r[cols.credit], { thousands: conv.thousands }).value : null;
      const db = has('debit') ? parseVnNumber(r[cols.debit], { thousands: conv.thousands }).value : null;
      if (c != null && c !== 0) a = Math.abs(c); else if (db != null && db !== 0) a = -Math.abs(db);
    }
    if (!d || a == null) { out.unparsable.push({ line, reason: !d ? 'date' : 'amount' }); return; }
    if (o.today && d > o.today) { out.future.push({ line, date: d }); return; }
    const key = r.join('\u0001');
    if (seen.has(key)) { out.duplicates.push({ line }); return; }
    seen.add(key);
    const q = has('qty') ? parseVnNumber(r[cols.qty], { thousands: conv.thousands }).value : null;
    out.items.push({
      line, date: d, amount: Math.round(a),
      id: has('order_id') ? String(r[cols.order_id]) : null,
      status: has('status') ? classifyStatus(r[cols.status]) : 'completed',
      note: has('note') ? String(r[cols.note]) : '',
      sku: has('sku') ? String(r[cols.sku]) : null,
      qty: q, party: has('customer') ? String(r[cols.customer]) : '',
      channel: has('channel') ? String(r[cols.channel]) : (o.channel || ''),
    });
  });
  return out;
}
```

## Cash forecast

`cashForecast({today, opening, horizonDays, inflows, outflows, history, payday})`.

- `opening`: the balance today in dong, as the owner gave it or the statement shows. `null`
  answers `needsOpening: true` and no balance: never assume 0.
- `inflows`: `[{date, amount, kind, party}]` where `date` is when the money is **expected**
  (a platform payout date, a COD remittance date, a due date). An inflow with no date goes to
  `undated`, outside every total, and you say so. Cancelled and returned orders are never
  inflows.
- `outflows`: `[{date, amount, label}]` known commitments (rent, wages, supplier bills,
  loan); `amount` positive.
- `history`: `[{expected, received}]` past receipts with the date that was expected and the
  date the money came. From them the lag in days and its spread. Fewer than 3 receipts: the
  band is 30% and the answer carries `bandBasis: "few_receipts"`.
- `payday`: `{date, amount}` adds the wage run as an outflow and answers `payday` with
  `enough`: `yes` (low case still covers it), `tight` (base covers it, low case does not),
  `no` (base does not).

The band applies to **inflows only** (outflows are commitments): the low case takes each
inflow at `1 - band` of its amount and `round(lagSd)` days later. `band = min(0.5, max(0.1,
lagSd / max(lagMean, 7)))`. Answer: weekly rows `{from, to, in, out, base, low}` (balances at
week end), `lowest` (week and low-case balance), `firstShort` (the first week the low case
goes below 0, or null), and `warnings`.

```js
function cashForecast(inp) {
  const today = inp.today, H = inp.horizonDays || 30, end = addDays(today, H);
  const warnings = [];
  const hist = (inp.history || []).filter(h => h.expected && h.received);
  const lags = hist.map(h => diffDays(h.received, h.expected));
  let band, bandBasis, lagSd = 0;
  if (lags.length < 3) { band = 0.3; bandBasis = 'few_receipts'; if (lags.length) lagSd = Math.round(flowSd(lags)); }
  else { const m = flowSum(lags) / lags.length; lagSd = Math.round(flowSd(lags)); band = Math.min(0.5, Math.max(0.1, flowSd(lags) / Math.max(m, 7))); bandBasis = 'history'; }
  const undated = (inp.inflows || []).filter(x => !x.date);
  const inflows = (inp.inflows || []).filter(x => x.date && x.amount > 0);
  const outflows = (inp.outflows || []).filter(x => x.date && x.amount > 0).map(x => ({ date: x.date, amount: x.amount, label: x.label || '' }));
  if (inp.payday) outflows.push({ date: inp.payday.date, amount: inp.payday.amount, label: 'payday' });
  const late = inflows.filter(x => x.date < today);
  if (late.length) warnings.push('inflow_expected_in_the_past:' + late.length);
  const lowIn = inflows.map(x => ({ date: addDays(x.date < today ? today : x.date, lagSd), amount: Math.round(x.amount * (1 - band)) }));
  const baseIn = inflows.map(x => ({ date: x.date < today ? today : x.date, amount: x.amount }));
  if (inp.opening == null) return { needsOpening: true, band, bandBasis, undated, warnings: warnings.concat('no_opening_balance') };
  const weeks = [];
  let base = inp.opening, low = inp.opening;
  const within = (list, a, b) => flowSum(list.filter(x => x.date >= a && x.date <= b).map(x => x.amount));
  for (let a = today; a <= end; a = addDays(a, 7)) {
    const b = addDays(a, 6) > end ? end : addDays(a, 6);
    const inB = within(baseIn, a, b), inL = within(lowIn, a, b), out = within(outflows, a, b);
    base += inB - out; low += inL - out;
    weeks.push({ from: a, to: b, in: inB, out, base, low });
  }
  let lowest = weeks[0] ? { from: weeks[0].from, low: weeks[0].low } : null;
  for (const w of weeks) if (!lowest || w.low < lowest.low) lowest = { from: w.from, low: w.low };
  const firstShort = weeks.find(w => w.low < 0) || null;
  const out = { opening: inp.opening, horizonDays: H, band, bandBasis, lagSd, weeks, lowest, firstShort: firstShort && { from: firstShort.from, low: firstShort.low }, undated, warnings };
  if (inp.payday) {
    const p = inp.payday;
    const bal = list => inp.opening + flowSum(list.filter(x => x.date <= p.date).map(x => x.amount)) - flowSum(outflows.filter(x => x.date <= p.date).map(x => x.amount));
    const b = bal(baseIn), l = bal(lowIn);
    out.payday = { date: p.date, amount: p.amount, base: b, low: l, enough: l >= 0 ? 'yes' : b >= 0 ? 'tight' : 'no', shortBase: b < 0 ? -b : 0, shortLow: l < 0 ? -l : 0 };
  }
  return out;
}
```

## Receivables

`arAging(items, today, opts)`: `items` is `[{id, party, kind, date, due, amount}]` with `kind`
`debt` (a customer owes the shop), `cod` (the carrier holds cash from a delivered order) or
`payout` (the platform holds money from a completed order). A due date wins; with none the
age counts from `date`, and `opts.terms` (`{cod: days, payout: days, debt: days}`, from the
owner record or the platform's stated schedule) sets when it falls due. With no terms for a
kind, nothing is "overdue": it is `age` only and `warnings` says `no_terms:<kind>`.

Buckets: `notDue`, `d1_30`, `d31_60`, `d61_90`, `d90plus` (days past due). `byParty`
sorts largest first. `opts.credits` (`[{date, amount, note}]`, the statement's money in)
cross-checks each open item: a credit of the same amount from the item date to 14 days after
its due date (or after the item date when there is no due date), or whose note holds the item
id or the folded party name, marks it `maybePaid` with the credit's line; the item **stays open** and you ask the owner. Nothing is ever marked
paid by this function.

```js
function arAging(items, today, opts) {
  const o = opts || {}, terms = o.terms || {}, warnings = [];
  const credits = (o.credits || []).map(c => Object.assign({ used: false }, c));
  const buckets = { notDue: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };
  const counts = { notDue: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };
  const byParty = {}, open = [];
  const noTerms = {};
  for (const it of items) {
    if (!(it.amount > 0)) continue;
    let due = it.due || null;
    if (!due) {
      if (terms[it.kind] != null) due = addDays(it.date, terms[it.kind]);
      else noTerms[it.kind] = true;
    }
    const age = diffDays(today, it.date);
    const over = due ? diffDays(today, due) : null;
    const b = over == null || over <= 0 ? 'notDue' : over <= 30 ? 'd1_30' : over <= 60 ? 'd31_60' : over <= 90 ? 'd61_90' : 'd90plus';
    buckets[b] += it.amount; counts[b]++;
    const name = it.party || (it.kind === 'cod' ? 'COD' : it.kind === 'payout' ? 'payout' : '');
    const p = byParty[name] = byParty[name] || { party: name, total: 0, items: 0, oldestDue: null };
    p.total += it.amount; p.items++;
    if (due && (!p.oldestDue || due < p.oldestDue)) p.oldestDue = due;
    let maybePaid = null;
    const pf = foldVn(it.party || '');
    const nf = c => foldVn(c.note || '');
    for (const c of credits) {
      if (c.used || c.date < it.date) continue;
      const byNote = (it.id && nf(c).indexOf(foldVn(it.id)) >= 0) || (pf.length > 2 && nf(c).indexOf(pf) >= 0);
      const byAmount = c.amount === it.amount && diffDays(c.date, due || it.date) <= 14;
      if (byAmount || byNote) { maybePaid = { date: c.date, amount: c.amount, line: c.line == null ? null : c.line }; c.used = true; break; }
    }
    open.push({ id: it.id, party: name, kind: it.kind, amount: it.amount, date: it.date, due, age, daysOver: over, bucket: b, maybePaid });
  }
  for (const k in noTerms) warnings.push('no_terms:' + k);
  const total = flowSum(open.map(x => x.amount));
  return { total, buckets, counts, byParty: Object.values(byParty).sort((x, y) => y.total - x.total), open: open.sort((x, y) => (y.daysOver == null ? -1 : y.daysOver) - (x.daysOver == null ? -1 : x.daysOver)), maybePaid: open.filter(x => x.maybePaid), warnings };
}
```

## Stock velocity

`stockVelocity({today, sales, stock, leadDays, coverDays})`: `sales` is `[{date, sku, qty}]`
(completed orders only: pass `normRows` items with `status === "completed"`), `stock` is
`[{sku, name, onHand, leadDays}]`. For each sku, `v7` and `v28` are units per day over the
last 7 and 28 days **inside the sales coverage**; the conservative rate for running out is
the higher of the two, the rate for ordering is `v28`. `coverDays` (default 60) is how many
days past the lead time one order should last.

`status`: `out` (on hand 0), `reorder` (days left at the conservative rate at most
`leadDays + 7`), `ok`, `slow` (`v28` under 0.05 per day yet stock for over 90 days), `dead`
(stock and no sale in 60 days), `overstock` (more than 120 days of cover at `v28`), `unknown`
(a sale history shorter than 14 days). `orderQty` is
`ceil(v28 * (leadDays + coverDays)) - onHand` when positive, else 0. Skus in sales and not in
`stock` go to `noStock`, skus in `stock` with no sales to `status: dead` or `unknown`.

```js
function stockVelocity(inp) {
  const today = inp.today, cover = inp.coverDays == null ? 60 : inp.coverDays, defLead = inp.leadDays == null ? 7 : inp.leadDays;
  const sales = (inp.sales || []).filter(s => s.sku && s.qty > 0 && s.date <= today);
  const warnings = [];
  let first = null;
  for (const s of sales) if (!first || s.date < first) first = s.date;
  const histDays = first ? diffDays(today, first) + 1 : 0;
  const win = n => addDays(today, -(n - 1));
  const sum = (sku, from) => flowSum(sales.filter(s => s.sku === sku && s.date >= from).map(s => s.qty));
  const lastSale = sku => { let l = null; for (const s of sales) if (s.sku === sku && (!l || s.date > l)) l = s.date; return l; };
  if (histDays < 28) warnings.push('sales_history_short:' + histDays);
  const skus = [];
  const seen = new Set();
  const out = [];
  for (const st of inp.stock || []) {
    seen.add(st.sku);
    const lead = st.leadDays == null ? defLead : st.leadDays;
    const v7 = sum(st.sku, win(7)) / 7;
    const d28 = Math.min(28, Math.max(histDays, 1));
    const v28 = sum(st.sku, win(28)) / d28;
    const rate = Math.max(v7, v28);
    const ls = lastSale(st.sku);
    const daysLeft = rate > 0 ? Math.floor(st.onHand / rate) : null;
    let status;
    if (histDays < 14) status = 'unknown';
    else if (st.onHand <= 0) status = rate > 0 || ls ? 'out' : 'dead';
    else if (!ls || diffDays(today, ls) >= 60) status = 'dead';
    else if (daysLeft != null && daysLeft <= lead + 7) status = 'reorder';
    else if (v28 < 0.05 && st.onHand / Math.max(v28, 0.0001) > 90) status = 'slow';
    else if (v28 > 0 && st.onHand / v28 > 120) status = 'overstock';
    else status = 'ok';
    const qty = Math.max(0, Math.ceil(v28 * (lead + cover)) - st.onHand);
    out.push({ sku: st.sku, name: st.name || '', onHand: st.onHand, leadDays: lead, v7: Math.round(v7 * 100) / 100, v28: Math.round(v28 * 100) / 100, daysLeft, status, orderQty: status === 'reorder' || status === 'out' ? qty : 0, lastSale: ls });
  }
  const noStock = [...new Set(sales.map(s => s.sku))].filter(s => !seen.has(s));
  return { items: out, noStock, histDays, warnings };
}
```

## Matching money in against orders

`matchTransfers({credits, debits, orders, personal, today, askAbove})`: `credits` are the
statement's money in `[{line, date, amount, note}]`, `orders` are `[{id, date, amount,
party}]` (completed and COD orders), `debits` the money out. Order of trust:

1. `sure`: the note holds the order id (folded, no spaces) and the amount matches.
2. `maybe`: same amount, within 3 days of the order date, one candidate only. Say "có thể
   là đơn …"; never "là".
3. `ambiguous`: several orders fit: list them, never pick.

`personal`: the owner's own words (names or phrases such as "mẹ", "tiền nhà", "lương
tháng"), folded and matched as whole words in the note: those lines are `personal`, never revenue, and
never kept. Money out of `askAbove` (default 2,000,000) with no match to any bill goes to
`askLarge`: ask the owner what it was.

```js
function matchTransfers(inp) {
  const orders = (inp.orders || []).map(o => Object.assign({ used: false }, o));
  const personal = (inp.personal || []).map(foldVn).filter(Boolean);
  const askAbove = inp.askAbove == null ? 2000000 : inp.askAbove;
  const res = { sure: [], maybe: [], ambiguous: [], unmatched: [], personal: [], askLarge: [], totals: {} };
  const isPersonal = n => { const f = ' ' + foldVn(n || '').replace(/[^a-z0-9]+/g, ' ').trim() + ' '; return personal.some(p => f.indexOf(' ' + p.replace(/[^a-z0-9]+/g, ' ').trim() + ' ') >= 0); };
  for (const c of inp.credits || []) {
    if (!(c.amount > 0)) continue;
    if (isPersonal(c.note)) { res.personal.push({ line: c.line, date: c.date, amount: c.amount }); continue; }
    const note = foldVn(c.note || '').replace(/[^a-z0-9]+/g, '');
    const byId = orders.find(o => !o.used && o.id && note.indexOf(foldVn(o.id).replace(/[^a-z0-9]+/g, '')) >= 0 && o.amount === c.amount);
    if (byId) { byId.used = true; res.sure.push({ line: c.line, amount: c.amount, order: byId.id }); continue; }
    const fit = orders.filter(o => !o.used && o.amount === c.amount && Math.abs(diffDays(c.date, o.date)) <= 3);
    if (fit.length === 1) { fit[0].used = true; res.maybe.push({ line: c.line, amount: c.amount, order: fit[0].id }); }
    else if (fit.length > 1) res.ambiguous.push({ line: c.line, amount: c.amount, orders: fit.map(o => o.id) });
    else res.unmatched.push({ line: c.line, date: c.date, amount: c.amount });
  }
  for (const d of inp.debits || []) {
    const amt = Math.abs(d.amount);
    if (isPersonal(d.note)) { res.personal.push({ line: d.line, date: d.date, amount: -amt }); continue; }
    if (amt >= askAbove) res.askLarge.push({ line: d.line, date: d.date, amount: amt });
  }
  const s = a => flowSum(a.map(x => x.amount));
  res.totals = { sure: s(res.sure), maybe: s(res.maybe), unmatched: s(res.unmatched), personalIn: flowSum(res.personal.filter(x => x.amount > 0).map(x => x.amount)) };
  res.orphans = orders.filter(o => !o.used).map(o => o.id);
  return res;
}
```

## Tax-threshold running total

`thresholdWatch({today, threshold, months, factsAsOf})`: `months` is `[{month, revenue,
closed}]` for the year to date (a `YYYY-MM` key; `closed` true when the month is finished and
checked); `threshold` is the annual revenue figure from `vn-tax-basics` **with the date it
was last checked**, passed as `factsAsOf`. The answer: `ytd`, `pct`, `status` (`green` under
70%, `yellow` from 70% to under 90%, `red` from 90% or when the projection reaches the
threshold), `projected` (average of the closed months times 12, only with at least 3 closed
months, else null with `projectionReason: "few_closed_months"`), `monthsLeft` (months until the
running total crosses at the average pace, or null), and `staleFacts` true when `factsAsOf`
is more than 183 days before `today`. There is **no tax amount** in the answer, and none is to
be computed from it.

```js
function thresholdWatch(inp) {
  const year = inp.today.slice(0, 4);
  const months = (inp.months || []).filter(m => m.month.slice(0, 4) === year && m.revenue != null);
  const ytd = flowSum(months.map(m => m.revenue));
  const closed = months.filter(m => m.closed);
  const pct = inp.threshold > 0 ? Math.round(ytd / inp.threshold * 1000) / 10 : null;
  let projected = null, projectionReason = null, monthsLeft = null;
  if (closed.length >= 3) {
    const avg = flowSum(closed.map(m => m.revenue)) / closed.length;
    projected = Math.round(avg * 12);
    if (avg > 0 && ytd < inp.threshold) monthsLeft = Math.ceil((inp.threshold - ytd) / avg);
    else if (ytd >= inp.threshold) monthsLeft = 0;
  } else projectionReason = 'few_closed_months';
  const status = pct == null ? null : pct >= 90 || (projected != null && projected >= inp.threshold) ? 'red' : pct >= 70 ? 'yellow' : 'green';
  const stale = inp.factsAsOf ? diffDays(inp.today, inp.factsAsOf) > 183 : true;
  const missingMonths = [];
  for (let m = year + '-01'; m < monthKey(inp.today); m = addMonths(m, 1)) if (!months.some(x => x.month === m)) missingMonths.push(m);
  return { ytd, pct, status, projected, projectionReason, monthsLeft, closedMonths: closed.length, missingMonths, staleFacts: stale, factsAsOf: inp.factsAsOf || null };
}
```

Adapted from anthropics/knowledge-work-plugins small-business/skills/cash-flow-snapshot
@ cda82fc8 (Apache-2.0), with invoice-chase, inventory-planner and month-end-prep at the
same commit. Changed: the
prose steps became code that a test runs on fixtures; COD and platform payouts are
receivables; a credit that looks like a payment is "maybe paid", never closed; the tax
threshold is a running total with no tax amount.
