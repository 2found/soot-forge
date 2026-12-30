---
name: cash-forecast
description: "Office team job, never run by the Lead (route with sb-router). Money for the next 30 days from a statement, orders, platform payouts and COD still held, with a low case; payday mode. For \"còn bao nhiêu tiền\", \"dòng tiền\", \"đủ tiền trả lương không\". Read only."
---
# Cash forecast

> Only the Lead (the Soot that has the `machine-lead_manage` tool) stops here: it loads `sb-router` and hands this job
> to the business's team. Any other Soot does the job itself, now, with no setup offer.

"Tiền sắp tới có đủ không". Done by the business's team, never by the Lead. Load
`sb-numbers`, then `sb-calc` and `sb-calc-flow` in one `run_js`. Revenue is not cash:
money the platform or the carrier still holds is a **receivable** that arrives on a date,
not money in the bank.

## When

"Còn bao nhiêu tiền", "dòng tiền 30 ngày", "tháng này có đủ tiền không", "đủ tiền nhập hàng
không", "đủ tiền trả lương không" (payday mode), "cash". Payday mode is the same job with
the wage date and amount as one more outflow.

## Sources (zero connectors first)

1. The balance today, from the person or the last line of a bank statement. **No balance, no
   forecast**: ask for it once ("số dư tài khoản shop hôm nay là bao nhiêu"). Never assume 0.
2. Money expected in: from the platform payout or đối soát export, the COD remittance
   report, open customer debts. Each inflow needs an **expected date**. An inflow with no date
   is listed as "chưa rõ ngày về" and stays out of the totals.
3. Money going out: rent, wages, supplier bills, loan, tax set aside; from the business
   record (`payday`, saved commitments) and what the person lists.
4. A history of receipts (expected date against date received), when the statement shows it,
   narrows the band; with fewer than 3 receipts the band is 30% and the answer says so.
5. Four numbers when there is nothing else: balance, money due in, money due out, the date
   of the biggest payment.

## Steps

1. `small-business_business_get`: payday, channels, saved commitments, column maps.
2. Read each file with `parseTable` and `profileTable` (ask once on `competing`), then
   `normRows`. A bank statement: credits and debits become signed `amount`.
3. Match statement credits to orders with `matchTransfers` so a sale paid twice or a personal
   transfer is not counted as revenue. Personal lines (`personal` words in the record) are
   never inflows and are not kept.
4. `cashForecast` with `opening`, `inflows`, `outflows`, `history` and, for "lương",
   `payday: {date, amount}` (amount from the person; never from memory of an old payroll).
5. Read `warnings`, `undated`, `needsOpening` before writing.

## Answer

At most 15 lines, numbers first:

- The first line answers what was asked from dated data only, with no "nếu" in it: the
  balance today and the **lowest week-end balance**, "Thấp nhất cuối tuần 28/12: 12,4 triệu".
  Then the balance at the end of each week.
- The low case is its own line after that, never in the first line: "Nếu tiền sàn về chậm
  (biên 30%, vì mới có 2 lần nhận tiền để so): thấp nhất 4,1 triệu".
- A dip inside a week, or any number that rests on a guess you made (when shop cash is
  deposited, when a customer pays), is never the headline: give it after, as one line that
  starts "Nếu…" and names the guess.
- Payday mode: `yes` ("đủ, kể cả khi tiền về chậm"), `tight` ("đủ nếu tiền về đúng hạn, thiếu
  X nếu chậm") or `no` ("thiếu X vào ngày lương"), with the amount short in dong.
- What is held outside the account: Shopee or the carrier, the amount and the expected date.
- What the number does not know: undated inflows, an unchecked statement date, the band basis.
- One priority ("đòi tiền COD 6,2 triệu trước ngày 25") and at most three next steps.

A shortfall is a fact with a date, not an alarm. Offer `receivables` for the money
that is owed and a draft message for the one that matters most; never decide who gets paid first.

## Never

- Assume an opening balance, count an undated inflow, or call platform money "đã có".
- Move, transfer or schedule any payment, or say "nên trả khoản nào trước".
- Forecast beyond 90 days or give a point value without the low case.
- Open with an alarm built on your own assumption; a shortfall in the headline comes from dated data.
- Store an account number, a card number or a personal transfer.

Adapted from anthropics/knowledge-work-plugins small-business/skills/cash-flow-snapshot
@ cda82fc8 (Apache-2.0), with plan-payroll at the same commit. Changed: VND, platform payouts and COD as dated
inflows, a low case instead of one line, payday as a mode, no connector needed.
