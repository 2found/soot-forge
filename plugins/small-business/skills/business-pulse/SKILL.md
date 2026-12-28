---
name: business-pulse
description: "Office team job, never run by the Lead (route with sb-router). How the shop is doing: revenue, orders and average order value by channel against the same days last week, from an export, a pasted table or four numbers. For \"tuần này bán sao\", \"doanh số\", \"bán được bao nhiêu\". Read only."
---
# Business pulse

> Only the Lead (the Soot that has the `machine-lead_manage` tool) stops here: it loads `sb-router` and hands this job
> to the office team. Any other Soot does the job itself, now, with no setup offer.

The one-page answer to "tuần này bán sao". Done by the office team's Soot, never
by the Lead. Load `sb-numbers` first (rules, formats, where numbers come from),
then `sb-calc` in `run_js` for the arithmetic.

## When

"Tuần này bán sao", "doanh số", "bán được bao nhiêu", "đơn hôm nay", "shop ế quá",
"catch me up on sales". A hand-off message from the Lead names the period and the
files. No period said: "tuần này" is the calendar week, Monday (`weekStart(today)`)
to the last day the file has rows for or yesterday, whichever is earlier, against the
same weekdays of last week; say the two date ranges in one line. When today is Monday
or the file has no row this week, use the last full Monday to Sunday week against the
week before, and say so. A week the file stops in the middle of is partial: say which
day it stops at, because an export that ended early looks like a bad week.

## Sources (zero connectors first)

0. The product's scoreboard, when it has one: `small-business_board_read` (the last 7 full
   days, or `from`/`to` for the period asked). `available: true` makes it the answer's
   source: each number with its label, this period against `previous`, and the board's own
   words for what it counts (a board's "revenue" may be top-ups, not orders). Skip the
   export steps below unless the person asks for a channel or an order the board does not
   carry. `stale: true` or `available: false`: say so in one line and use 1 to 4.
1. A file the person sent: orders export (a platform, a POS, a sheet). `office_inspect`
   reads xlsx; pass its rows to `parseTable`.
2. A pasted table.
3. Four numbers, asked in one message: revenue this week so far, revenue the same
   days last week, number of orders each, anything worrying. Label the answer
   "số bạn đưa, chưa đối chiếu" and skip any section with no number.
4. A photo of a notebook: read it, label "đọc từ ảnh, kiểm lại".

A connected sheet or storefront speeds the same read; never required.

## Steps

1. `small-business_business_get` for channels, currency, timezone, the saved column
   map for orders (`sources.orders.columns`) and `fy_end`. The profile voice is in your
   run header. No record: go on.
2. `run_js`: `load("skill:sb-calc")`, then `parseTable` and `profileTable`. Use the saved
   map when it exists; when `competing` is not empty ask once, naming the headers.
   Then `periodTotals` with `granularity: "week"` or `day`, `today` from the clock,
   and the `ranges` the question needs (this week to date, the same days last week).
   Save a new column map with `small-business_business_save` (`sources.orders`:
   kind, ref, columns, `read_at`).
3. Read `excluded`, `missing`, `warnings` before writing: returned or cancelled
   orders, "đang giao" orders, future-dated rows, repeated rows, missing weeks, a
   status vocabulary the code did not know. Each one that moves the answer is
   said in one line, with a count.
4. Compare like with like: the same weekdays, the same channels. A week the file
   does not cover is "không có dữ liệu", never 0. Tuần Tết is never compared with
   a normal week.

## Answer

Numbers first, in this order, at most 15 lines:

- Revenue, orders, average order value for the period, each with the change against
  the comparison period (`changeOf`) and the source line.
- By channel, one line each.
- What the data could not say: gaps, excluded rows, status words not understood.
- **One priority**, with a name and a number ("Tiktok Shop giảm 32%, 41 đơn trên 60").
- At most three next steps, each a sentence the person can say back
  ("so với tuần trước từng sản phẩm", "xem tiền sàn chưa về").

Revenue is not cash: if the person asks about money in the bank, say it is a different
question and offer `cash-forecast`.

## Never

- Add returned, cancelled, in-transit or pending orders to revenue, or net them out silently.
- Call a missing period zero; compare against a partial week without saying so.
- Write adjectives where a number belongs ("tốt", "ổn", "đáng lo").
- Send, post or change anything. This job reads.

Adapted from anthropics/knowledge-work-plugins small-business/skills/business-pulse
@ cda82fc8 (Apache-2.0). Changed: sales only (no ledger, pipeline or inbox legs in this
version), VND and Vietnamese platform exports, zero-connector first, status-aware
revenue, Soot tools.
