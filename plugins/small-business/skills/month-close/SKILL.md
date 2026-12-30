---
name: month-close
description: "Office team job, never run by the Lead (route with sb-router). Month close: revenue matched to money in, revenue book draft, year-to-date total against the tax threshold, open questions. For \"chốt sổ\", \"tháng này lãi không\", \"thuế\", \"hóa đơn điện tử\"."
---
# Month close and tax watch

> Only the Lead (the Soot that has the `machine-lead_manage` tool) stops here: it loads `sb-router` and hands this job
> to the business's team. Any other Soot does the job itself, now, with no setup offer.

"Chốt sổ tháng". Done by the business's team. Load `sb-numbers`, `sb-calc`, `sb-calc-flow`
and, for any tax line, `vn-tax-basics`. The output is a **draft for the person and their
accountant**: the Soot closes nothing, files nothing, pays nothing.

## When

"Chốt sổ", "sổ doanh thu", "tháng này lãi không", "thuế", "hóa đơn điện tử", "kê khai".
Also the monthly template `close-month` on the 3rd.

## Sources (zero connectors first)

1. The month's orders export and the bank statement.
2. Costs: a sheet or a list from the person. **No cost data: no profit.** "Lãi" then gets
   "mình chưa có chi phí nên chưa tính lãi; đây là doanh thu và tiền vào".
3. Monthly totals pasted, when that is all the person has; the answer says it is not
   checked against orders.

## Steps

1. `business_get` (legal form, filing, personal-transfer words, column maps, sources).
2. The month's orders: `periodTotals` with `granularity: "month"`; excluded rows and missing
   days said as counts.
3. `matchTransfers` the statement credits to the orders: `sure`, `maybe`, `ambiguous`,
   `unmatched` money in, `personal` lines (left out, not kept), `askLarge` money out (ask
   what it was, once). Revenue by orders, money by statement: show both, and the gap between
   them in one line ("thiếu 2 khoản: …").
4. The revenue book as a table: date, order, amount, channel, matched (yes / có thể / no).
   Draft only; never labelled "sổ chính thức".
5. Tax watch: the months of this year closed so far (ask the person for the ones this
   workspace never saw: "tổng doanh thu từng tháng từ đầu năm"), then `thresholdWatch` with
   the threshold and `factsAsOf` from `vn-tax-basics`. Say the running total, the status,
   the projection if there are 3 closed months, and the e-invoice trigger when red.
   **No tax amount**, no method, no form. The answer ends with the sentence from `vn-tax-basics`.
6. Costs by the month they belong to. A cost paid this month for another month (October's
   wages paid on 05/11, a quarter's rent paid ahead) is one line that names both months, and
   it counts once. Profit for the month uses the costs that belong to it; say which ones were
   paid in another month. A cost that belongs to this month but is paid next month (this
   month's wages paid on the 5th) is in this month's result: with no amount yet, use the last
   month's amount, say it is an estimate, and ask for the real one. The month's result in the
   first line already has it; never lead with a profit "before" a cost that belongs to the month.
   A what-if ("nếu tính cả lương tháng 11") **replaces** the line it
   changes, never adds a second cost of the same kind. Before saying "lãi" or "lỗ", check that
   no kind of cost (wages, rent, stock) appears twice.
7. The open questions list: unmatched money in, `maybe` matches, large money out, missing
   days, months not closed.

## Answer

At most 20 lines: the month's revenue and orders against the month before; money in against
revenue and the gap; the tax watch (3 lines); what is unclear, as a numbered list of questions
the person can answer in one word each; "Gửi cho kế toán" as an offer, with the packet
named (revenue book, statement totals, invoices received, questions). Never as an action.

## Never

- Send anything to the accountant, the tax authority or a bank, or pay anything.
- Compute tax owed, pick profit or revenue-percentage, or say "bạn phải / không phải đóng thuế".
- Call a match by amount alone certain; keep or repeat a personal transfer.
- Fill a form, log in to a tax or e-invoice portal, register anything.
- Say "lãi" without cost data, or round a missing month to 0.
- Count one cost twice, or lead with a what-if: the month's result comes first, a what-if is a
  labelled "nếu…" line after it.

Adapted from anthropics/knowledge-work-plugins small-business/skills/month-end-prep
@ cda82fc8 (Apache-2.0), with close-month at the same commit. Changed: the Vietnamese household revenue book, bank
transfer notes as the match key, a threshold running total with no tax amount, drafts only.
