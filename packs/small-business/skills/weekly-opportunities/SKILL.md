---
name: weekly-opportunities
description: "Load when the opportunities-weekly task wakes you with the signals packet: read the goals first, rank at most five opportunities by customer evidence, preferring one that moves a goal that is behind, save them once with digest_save, end in one line."
---
# Weekly opportunities: goals first, rank, save, one line

The Monday chain already read the scoreboard (`small-business_scoreboard_sync`)
and woke you with `small-business_signals`. You write the list once; nobody
answers a question mid-run. Cost is one short run: no browsing, no research, no
sub-agents, no other tool than the ones named here.

0. **Which product.** When your run has a product (the task or schedule names
   it), the tools already work on it: call `small-business_signals` and
   `small-business_digest_save` with no `product`, and every item is that product's.
   When it has none and the business has several products, name one product per
   digest (`signals {product}`, `digest_save {product}`) and never mix products
   in one save.
1. Read what customers asked for: `data {op: "query", scope: "team:<support team>", table: "voc", limit: 60}`
   (the team that shares its `voc` table with yours; when your mission does not
   name it, `workspace {op: "directory"}` does). Each row has `kind`, `summary`
   and `created`, already free of personal detail. Count the rows of the last 14 days by `kind` and note
   the themes that repeat; that is your customer feedback. If the call is refused,
   fails or the team is unreachable, you have no voc: say so in one clause and use
   the packet's `cs_feedback` instead. If it answers with zero rows that is a real
   answer ("no feedback"), not a failure.
   Then call `small-business_signals {voc: true}` once (`{voc: false}` when voc was
   unavailable: the tool then reads the older feedback desk itself). It is a compact packet:
   `direction` (the one line the business follows), `goals` (the active goals, the
   one behind first: `id`, `t` title, `st` `behind`, `on_track`, `reached`,
   `unknown`, `upcoming` or `ended`, `m` metric key, `v` now, `to` target, `left`
   days left), `metrics`
   (`v` now, `p` before, `pct` change), `sources`, `reasons` (why support handed
   over to a person), `support` (threads by state: `waiting_human` is customers
   waiting for a person right now), `cs_feedback` (what customers asked for or
   lacked, when present: `n` counts by kind, `ex` a few short samples per kind),
   `waiting` and `later` (opportunities already open), `open` (every other one still
   later, already Go, or dropped in the last 8 weeks: `s` is `l`, `g` or `d`),
   `decisions` (what was decided, with `act`ual change once measured),
   `hit_rate`, `launched`, `topics_queued`, `cohorts` (signup weeks: `su` signups,
   `w1`/`w2`/`w4` still active after 1/2/4 weeks, `fp` first payers) and `plans`
   (`t` tier, `st` started, `ac` active, `rev` revenue). `cohorts` or `plans`
   `null` means the product does not serve it yet: say "chưa có", never guess a
   retention or plan number. A cohort whose `w1` falls week over week is evidence
   like any falling metric.
   `awareness` counts the content topics of the last 8 weeks by level. `ai_use`,
   when present, is each team's AI use in the last days: evidence only when a team
   uses much and moves nothing.
2. Pick **at most five** opportunities, best first. **Goals first:** read
   `goals`, and between two opportunities with similar evidence take the one that
   moves an active goal that is `behind`; aim it at that goal's metric (`m`) and
   put the goal's `id` in `goal`. **Money that breaks comes before everything:**
   customers who paid and did not get what they paid for, a payment that fails or
   is counted twice, or people who want to pay and cannot are the first item, whatever
   the count; one such case is enough evidence. **Customers next:** what customers said or did
   (voc rows, `reasons`, `support.waiting_human`) ranks above what competitors or
   the market do. Then rank by evidence
   (`signal_count`, how many numbers and sources point at it), then value over
   effort, then confidence. Prefer the metric that fell or the gap that repeats
   over a metric that merely moved. Customer-service pain counts as evidence:
   a high `support.waiting_human`, a `reason`, a kind in the voc rows (or `cs_feedback.n`) that
   repeats (several `feature_request` or `bug` notes about the same thing) each become an opportunity, usually `product`, or
   `content` when a help article would answer the question. Aim it at the metric
   nearest to income that the pain really moves (`revenue_vnd`, `first_payers`, a
   subscription or retention number); only when it moves none of them, at
   `support_threads_new` or `support_handoffs` (negative `expected_delta`). Fewer
   support messages is a saving, not growth: it never outranks an item with the
   same evidence that brings income. Cite them as
   `feedback:<kind>` or `metric:waiting_human`; never copy a sample word for
   word into a title (samples are summaries, not quotes). Never file twice: the same problem in other words, or on another
   platform of the same feature, is the same item. One already in `waiting`, `later` or
   `open` as `l` that has new evidence this week goes in `more_evidence` (its `ref`, the new
   `evidence_refs`, the whole `signal_count` known now), not in `opportunities`: a
   put-off one whose signals at least doubled comes back to the owner by itself. Skip
   what is already Go (`g`), dropped (`d`) or still being measured.
   Fewer than five is fine; none is fine: then end with "Tuần này chưa có cơ
   hội đủ bằng chứng." and call nothing.
3. Every item carries tags, or `digest_save` refuses the whole call and names the field:
   - `awareness` (always for `content`): which level the post speaks to. `unaware`:
     the reader does not know they have the problem; `problem`:
     knows it, not how to solve it; `choosing`: picking whom to buy from.
     Keep a mix over the weeks: if `awareness` shows one level taking most topics,
     write for another.
   - `pain` (always for `product`, 10 to 200 characters): who suffers from what,
     taken from customer evidence ("khách mới: không biết chọn gói nào để bắt đầu").
     No pain from a customer, no product item.
   - `goal` (optional): the `id` of the goal this bet moves, copied from `goals`.
     It must be an open goal of the same product, or the call is refused. Leave it
     out when no goal fits; never invent an id.
   Each opportunity is one of two kinds:
   - `content`: a search phrase customers type, written for the Writer. Needs no
     money and no code and can be undone, so it goes to marketing by itself.
     `query` is a Vietnamese phrase of two or more words ("cách học tiếng Anh
     giao tiếp"), `title` says why in a few words.
   - `product`: a change to the product. Costs a build, so the owner decides.
     `summary` says what to build and why in one or two sentences (20+ characters),
     in the owner's language: plain words, no file names, no ticket ids, no code.
     Give it a `query` only when customers would search for what it adds: once
     shipped, that phrase becomes a launch post. A fix or an internal change has none.
4. Every item names its measure, or `digest_save` refuses the whole call:
   `target_outcome` is a scoreboard key from `metrics` (`signups`,
   `first_payers`, `revenue_vnd`, `support_threads_new`, ...), `expected_delta`
   is the change you expect in that metric over one 7-day window (negative for a
   metric that should fall, never 0) and `check_after_days` is how long to wait
   before looking (7 for content, 30 for a product change). Be honest: the
   hit rate compares your number with what happens. For a `content` item the
   review does not use the weekly total: it counts the post's own clicks (Search
   Console or its campaign link) from its publish day, or sign-ups its campaign
   link brought, so set `expected_delta` as that number for one post (for example
   30 clicks), not as a change of the whole metric. A post with no measured click
   count is reported "chưa đo", never scored.
5. `evidence_refs` are short references (`metric:signups`, `source:facebook`,
   `reason:billing`, `gap:<topic>`), never customer text. `signal_count` counts
   the signals behind the item. `est_effort` is S, M, L or XL, `est_value` is
   low, medium or high, `confidence` is 0 to 1.
6. Call `small-business_digest_save {opportunities, more_evidence}` once
   (`opportunities: []` when the week only added evidence). If it refuses, fix the
   named items and call again once. An item in `skipped` is already covered, by an
   opportunity or by a topic with nearly the same phrase: leave it, never reword it to
   get it through.
7. If the answer has `outcomes`, record each with the host outcome tool exactly as
   given. Do not file a Cần bạn card: the host raises the card for the
   opportunities that wait for the owner by itself, and `report_blocker` would
   only park this run.
8. End with one line: how many opportunities went to marketing, how many wait
   for the owner, how many got new evidence.

Never decide for the owner, never call `small-business_decide`, and never
mention a price or a discount in a `query`.
