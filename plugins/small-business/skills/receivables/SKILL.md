---
name: receivables
description: "Office team job, never run by the Lead (route with sb-router). Who owes the shop: customer debts, COD held by the carrier, platform payouts not yet paid, aged, with reminder drafts. For \"ai còn nợ\", \"tiền chưa về\", \"COD\", \"đối soát\". Never sends."
---
# Receivables

> Only the Lead (the Soot that has the `machine-lead_manage` tool) stops here: it loads `sb-router` and hands this job
> to the business's team. Any other Soot does the job itself, now, with no setup offer.

"Tiền chưa về". Done by the business's team. Load `sb-numbers`, then `sb-calc` and
`sb-calc-flow`. Three kinds of money owed to the shop, kept apart: a **debt** (a customer
promised to pay), **COD** (the carrier collected cash and has not handed it over) and a
**payout** (the platform completed the order and has not paid out yet).

## When

"Ai còn nợ", "tiền chưa về", "COD chưa trả", "đối soát Shopee", "công nợ", "khách chưa thanh
toán", "chase invoices".

## Sources (zero connectors first)

1. The platform's payout or đối soát export, the carrier's COD report, the debt sheet.
2. A pasted list: who, how much, since when.
3. The bank statement (to cross-check "có thể đã trả"), when the person has it.
4. With nothing: ask for the three biggest amounts owed, by name and date, and say the answer
   covers only those.

## Steps

1. `small-business_business_get`: terms the owner stated (`cod`, `payout`, `debt` days),
   channels, column maps.
2. Parse and normalise (`parseTable`, `profileTable`, `normRows`). Build the items with
   `kind`, `date`, `due` when the file has one, `amount`, `party`, `id`.
3. `arAging(items, today, {terms, credits})` with the statement credits when there is one.
   No terms for a kind: say "chưa có hạn nên chưa gọi là quá hạn" and show age only.
4. A `maybePaid` item stays open. Ask the person once ("khoản 4,5 triệu của chị Lan, có tiền
   vào 12/12 cùng số tiền: đã trả chưa?"). Only the person closes an item.
5. Draft one reminder per overdue **party** for the largest items, in the person's voice
   (profile), polite and specific: amount, since when, how to pay, no threat. A COD gap is a
   claim to the carrier, written as a note the person sends. The draft goes in the answer;
   nothing is sent.

## Answer

At most 15 lines: the total owed and by kind; the buckets (chưa đến hạn, quá hạn 1–30, 31–60,
61–90, trên 90); the top 3 parties with amount and days over; the `maybePaid` items; one
priority; the drafts as a short list "nháp nhắc nợ cho X, Y" (the text below the numbers).

Money owed is not cash and not revenue: say it once if the person mixes them.

## Never

- Send a reminder, message or email, or mark an item paid.
- Threaten, shame, name a debt to anyone but the person, or draft a message to a party
  not in the list.
- Treat a payout as overdue when the platform's schedule has not passed, or invent a term.
- Keep a phone number, an account number or an address.

Adapted from anthropics/knowledge-work-plugins small-business/skills/invoice-chase
@ cda82fc8 (Apache-2.0). Changed: COD and platform payouts as receivables, owner-stated
terms instead of a standard net 30, "có thể đã trả" cross-check, drafts only.
