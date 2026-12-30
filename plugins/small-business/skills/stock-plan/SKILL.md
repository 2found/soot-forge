---
name: stock-plan
description: "Office team job, never run by the Lead (route with sb-router). What to reorder and when, from sales and the stock list: days left, slow and dead stock, a draft order. For \"hết hàng\", \"nhập thêm gì\", \"tồn kho\", \"hàng ế\". Draft only."
---
# Stock plan

> Only the Lead (the Soot that has the `machine-lead_manage` tool) stops here: it loads `sb-router` and hands this job
> to the business's team. Any other Soot does the job itself, now, with no setup offer.

Done by the business's team. Load `sb-numbers`, then `sb-calc` and `sb-calc-flow`.

## When

"Hết hàng", "nhập thêm gì", "tồn kho", "hàng nào ế", "còn bao nhiêu ngày bán", "restock".
Also the weekly template `restock-weekly`.

## Sources (zero connectors first)

1. Sales: the orders export with sku (or product name) and quantity. At least 28 days is a
   plan; fewer than 14 days is "chưa đủ để nói", and the answer lists only what is on hand.
2. Stock: a sheet or the platform/POS export (KiotViet, Sapo), or a pasted list sku, name,
   on hand, lead time in days.
3. Lead time and minimum order from the person or the record, per supplier when different.
   Not given: ask once and use 7 days with the warning "mình giả định 7 ngày giao hàng".

## Steps

1. `business_get` (channels, column maps, any saved lead times).
2. `parseTable`, `profileTable`, `normRows` for sales (completed orders only, via `status`)
   and for stock; map the sku or the product name, and say which key you used.
3. `stockVelocity({today, sales, stock, leadDays, coverDays: 60})`.
4. Read `status` per item: `out`, `reorder`, `ok`, `slow`, `dead`, `overstock`, `unknown`.
   `noStock` lists skus sold with no stock row: ask rather than guess.
5. A seasonal spike inside the last 28 days (Tết, 11/11, 12/12, a livestream) is not the
   normal rate: say so and ask whether to plan on it. Tết ordering has its own lead time.
6. Draft the order per supplier: sku, name, `orderQty`, and a short message in the person's
   voice for the supplier. A draft; the person decides and sends.

## Answer

At most 15 lines: what is out and what is running out (name, days left, lead time, quantity to
order); what is slow or dead and for how long; cash tied up in overstock when the cost is
known; the draft order below. **One priority** and at most three next steps.

## Never

- Place an order, message a supplier, change a price or write off stock.
- Name a supplier or a vendor the person has not named.
- Plan from fewer than 14 days of sales, or count returns and cancelled orders as sales.
- Treat a missing sku as zero stock.

Adapted from anthropics/knowledge-work-plugins small-business/skills/inventory-planner
@ cda82fc8 (Apache-2.0), with restock at the same commit. Changed: velocity from Vietnamese platform exports,
conservative stock-out rate, a minimum history, Tết lead times, drafts only.
