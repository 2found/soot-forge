# Small business

How a small business runs with Soot, in three layers:

- **Vận hành**: goals at two levels, a scoreboard that feeds them, a weekly choice of what to do
  next, the person's yes, and what came of it. One page: **Kinh doanh**.
- **Bắt đầu**: the first answer from the owner's own data, the business record (**Kinh doanh › Hồ sơ**) and
  the business's own team.
- **Việc**: the weekly jobs of a one-person shop or studio.

One team runs one business. Its goals, numbers, opportunities and record are the team's own tables, and its
scoreboard is the team's setting: no tool, page or template asks which business a call is about. It is
domain knowledge, not part of Soot itself: Soot knows teams, tasks, budgets and links.

It asks for no permission: no environment variable, no credential, no runtime scope. So the Lead can
make the business's team by itself, and a shop that never connects anything can use all of it. A
business that also builds its own software adds the plugin
[Product loop](../product-loop/README.md) on the computer that has a factory team.

## The loop

```text
scoreboard_sync ─▶ goals_checkin        the numbers, into the goals they belong to
scoreboard_sync ─▶ signals ─▶ digest_save    at most five opportunities a week, each tied to a goal when it moves one
      content ─▶ topic_next ─▶ marketing plan ─▶ topic_sync      goes by itself
      product ─▶ one Cần bạn card ─▶ the Kinh doanh page: Làm / Để sau / Bỏ
Làm ─▶ a task for a person, or a build by Product loop ─▶ handoff_events_apply: its questions, the finished build
Đã phát hành ─▶ review                   the real change against what was expected
```

Everything but the weekly ranking runs as a tool with no model.

## Goals

Goals live in the plugin's own tables: direction (months) and cycle
(`CYCLE_WEEKS` weeks); statuses draft, active, done and dropped; parent links, a metric and guardrails. The tools
enforce the rules:

- one active direction (also held by a unique column);
- a cycle goal needs at least one guardrail;
- a cycle goal hangs under a direction, or under nothing;
- at most `MAX_ACTIVE_GOALS` active cycle goals in overlapping dates;
- a goal is proposed as a draft and only a person's approval makes it active.

A goal's metric ref is `small-business:<key>`. The scoreboard serves the key, or a Soot records it, and
`goals_checkin` does the rest. What one Soot does toward a cycle goal is a task, which links to it with
`link: "small-business:goals:<goal id>"`.

## Tools

| Tool | What it does |
| --- | --- |
| `goal_list`, `goal_get` | the goals and their check-ins |
| `goal_propose`, `goal_update`, `goal_checkin` | propose a draft, change or close, check in by hand |
| `goal_approve` | makes a draft active; always a person |
| `goals_watch` | daily: one card while drafts wait, one per material change a Soot made |
| `scoreboard_sync` | reads the scoreboard (last 7 full days), one stored row per week; an address that is gone is one card |
| `metrics_record` | a Soot writes the numbers of one period when there is no address |
| `goals_checkin` | the stored board into every goal whose metric it names, once per period; guardrails are read, and a breach wakes the team once per period; a goal that falls behind its pace wakes it once, until it caught up; a goal whose last day the numbers cover is closed with its score |
| `board_read` | read only: the numbers of a period, live or stored |
| `signals` | the weekly packet (at most 4.5 KiB): goals with where each stands, number changes, support reasons, opportunities, decisions, launches, topics by awareness |
| `digest_save` | up to 5 opportunities, all or none; content queues a topic unless one of the last 180 days covers its phrase, product waits for the person. `more_evidence` adds new signals to an opportunity already open; one put off comes back when its signals doubled |
| `opportunities_card` | keeps the one card for the opportunities still waiting |
| `decide` | Go, later or drop from a chat; asks a person. No role holds it |
| `topic_next`, `topic_sync` | the first and last step around marketing's plan: hand out a topic, mark it written |
| `handoff_events_apply` | what Product loop reported, into the page and its cards: builds and topics ([The build](#the-build)) |
| `review` | weekly: the real change of each decision whose time has passed; a hit is at least half of what was expected |
| `overview_view`, `overview_action` | the Kinh doanh page; the view is also the one read for "how is the business doing" |
| `headline` | the team's one line on the app's first page: the leading number with its change, and how many goals are behind |
| `business_get`, `business_save`, `business_view`, `business_action` | the business record and its page |

A content post is measured on its own signal from its publish date (Search Console or campaign
clicks, attributed sign-ups, carried by `topic_sync`); a product change on the scoreboard from its
release. A post with no signal waits two more weeks, then closes as not measured and is never scored.

Outcomes: `opportunity_found`, `requirement_shipped`.

## Task templates

Nothing runs by itself: a template in `commands/` becomes a recurring task when the Lead or the
person creates one `from_template`.

A run gets the settings of its team, so each template is made once in the team of the business.

| Template | When | Steps |
| --- | --- | --- |
| `goals-watch` | daily | `goals_watch` |
| `scoreboard-weekly` | Mon 08:15 | `scoreboard_sync` → `goals_checkin` |
| `opportunities-weekly` | Mon 08:30 | `scoreboard_sync` → `signals`, then the `weekly-opportunities` skill |
| `opportunities-watch` | every 10 minutes, daytime | `opportunities_card` |
| `handoff-events` | every 15 minutes, when Product loop is used | `handoff_events_apply` |
| `review-weekly` | Mon 08:00 | `review` |
| `weekly-commitment`, `friday-checkin`, `cycle-review`, `weekly-digest` | the team's rhythm | a skill |
| `monday-pulse`, `receivables-weekly`, `restock-weekly`, `close-month`, `niche-recheck` | the shop's jobs | a skill |

Skills of this layer: `business-setup` (the team, its Soots and the first goals), `goals`, `team-rhythm`,
`weekly-digest`, `weekly-opportunities` and `lead-guidance`.

## The Kinh doanh page

The team tab mini app `overview` (link `soot://miniapp/overview`) shows: is the
business on pace, what only the owner can answer, what is being done, what came of it. Opening
it reads this plugin's tables only: no scoreboard and no model is called. `overview_view` answers

- `period`, `stale`, `has_source`, `source_error`, `direction`, `goals[]` (value, target, progress,
  `state` behind, on_track, reached, unknown, upcoming or ended, guardrails), `ended[]` and
  `numbers[]` (at most six others);
- `waiting[]`: `kind` question, release, goal_draft, opportunity, stuck or task. A question carries
  `text` (the owner's words, null when the session wrote none) and `raw` (what it wrote);
- `running[]`, `topics`, `results` (verdicts and hit rate), `decided` (whether anything was ever decided) and `history[]` (`reopen: true` when the
  newest decision can be taken back).

It sends codes and numbers; the words are the page's (`page/words.js`). An unknown number is null.
`tests/fixtures/overview.json` is a full answer, written by the code itself:
`UPDATE_FIXTURE=1 node --test plugins/small-business/tests/overview.test.mjs`.

`overview_action` takes `go`, `later`, `drop`, `reopen` (an opportunity), `answer` (`approve`,
`redirect` with a note, `drop`), `shipped`, `task_done`, `to_person`, `retry_build` (a build),
`drop` again for chosen work nobody is doing now (built and not released, stopped, or with a person: it keeps the Go in
the log and can be opened again),
`goal_approve`, `goal_done` and `goal_drop` (with `revision`). Only the page with an operator
viewer may call it; a Soot is refused.

## Bắt đầu and Việc

- **Bắt đầu** (skill `start`, run by the Lead): one correct answer from the
  person's own data first, then the business's own team, a short interview, a profile
  the person approves and a weekly rhythm. Two consents (set up; save the
  profile), never a silent write. A second "bắt đầu" shows the record and offers
  the one thing not done.
- **The business record** (table `business`, one row for the team, with
  `business_history` for revisions): legal form, who files tax, payday, channels,
  personal-transfer rules, where each number comes from and which columns map to
  what, the weekly rhythm. Tools `business_get`, `business_save`; the page tools
  `business_view` / `business_action` serve **Hồ sơ** in the team's tab Kinh doanh, where the
  person edits, sees revisions and restores one. Personal data is refused:
  citizen ID numbers, bank account numbers, phone numbers (`personal_data`); a tax
  code is kept only as given and never returned. The customer-safe half lives in
  the team's profile, written with `team.about.save`.
- **How the product runs** (table `flow_map`, one row, with `flow_history`): one frame for every team, a sentence
  per flow: **Khi** it happens → **Đội làm** → **Bạn quyết** → **Kết quả**. The team writes the rows with the skill
  `flow-map` and `flow_save`; **Kinh doanh › Cách vận hành** shows them with what runs now: when each repeat last ran,
  what failed, what waits for the person, which repeats are not there, and what a flow read, changed and sent in 14
  days. The live part comes from the runtime (query source `attention`, field `runs`); without it the rows stand with
  no state. A team fits the page to itself: names and groups, up to four lines of its own per flow (`more`), and a
  mini app of its own opened from a flow (`screen`). The person asks for a change in words, of a flow or of the page.
  `flow_view` / `flow_action` serve the page. No phone, account or ID number is saved in it.
- **Skills.** `start` (the Lead). `sb-router` (the Lead, for any question about the
  person's own business: picks the job, hands over `Việc: <id>`, never
  does the job). Jobs the business's team runs: `business-pulse`, `cash-forecast`
  (payday mode), `receivables` (debts, COD, platform payouts), `month-close` (revenue
  book draft and the tax-threshold watch), `customer-reply`, `review-replies`,
  `stock-plan`, `quote-builder`, and `niche-audit` (a market audit, no business
  needed). Shared: `sb-numbers` (VND and date formats, absent is not zero, revenue is
  not cash, drafts only, personal data), `sb-calc` (JavaScript for `run_js`: Vietnamese
  numbers and dates, tables, period totals), `sb-calc-flow` (cash forecast, aging,
  stock velocity, transfer matching, threshold running total) and `vn-tax-basics`
  (dated and sourced tax facts; no tax amount, ever). The JavaScript is tested in node
  against fixtures with known answers.
- **Templates**: `monday-pulse` (Mon 08:00), `receivables-weekly` (Tue 09:00),
  `restock-weekly` (Thu 09:00), `close-month` (3rd, 09:00), `niche-recheck`
  (quarterly). Each is a draft until the person approves it.
- **Upstream.** The job skills adapt `anthropics/knowledge-work-plugins`
  `small-business/` (Apache-2.0) at commit `cda82fc8`; `upstream.json` maps all 44
  upstream skills to what became of them (adapted, covered by another plugin, dropped)
  with the sha256 of each upstream file; `SB_UPSTREAM_DIR=<checkout> node --test
  plugins/small-business/tests/upstream.test.mjs` checks the hashes. `niche-audit`
  adapts the 2build skill of the same name. The root NOTICE carries both credits.
- **Facts that go stale.** `vn-tax-basics` is dated 2026-12-19 and re-read every
  quarter by the maintainer (a pull request, never a Soot's own edit). After 6 months
  it tells the person its facts may be old.
- **Routing set.** `tests/routing-set.json` holds 60 sentences (30 plain, 10 without
  diacritics or slang, 10 ambiguous, 5 English, 5 out of scope) with the accepted
  answer; the offline test checks the set and the route table, and a live run of
  the set against a runtime (2026-12-19, deepseek flash on OpenCode Go) scored 58 of 60: the two misses are out-of-scope requests (a website, a contract translation) where the Lead asked or did general work instead of staying silent on the plugin. Passing needs 54.
- **A business that already has its team.** `start` adds this plugin to that team and saves
  its id as the record's `office_team`; it never makes a second one. `sb-router` hands every
  job there. An `owners` line in the record (a job id → a team id) sends that one job elsewhere.
  `board_read` (read only, roles coordinator, loop and office) reads the
  scoreboard for the last 7 full days or a chosen period up to 92 days (the stored board when
  there is no address), and is the first source of `business-pulse` for a business that has one.
- Role `office` for the Soot that does the weekly jobs: the record, the goals and nothing that
  sends. Optional slots `sheets`, `mail`, `calendar`, `accounting` name categories;
  the plugin works with none of them connected.

Skills written for the model are in English with Vietnamese trigger phrases and
Vietnamese copy for the person.

## Numbers

The board comes from the first of these that the team has:

1. the settings `SCOREBOARD_URL` and `SCOREBOARD_KEY`;
2. what `metrics_record` stored. Recorded numbers also fill the keys an address does not serve.

A key is sent as `X-API-Key` to its own address only (https, or this machine) and is never logged or
returned. The scoreboard is contract version 1: `GET <address>?from&to` answers

```json
{ "version": 1, "range": { "from": "2026-11-02", "to": "2026-11-08" },
  "metrics": { "signups": { "label": "Đăng ký mới", "unit": "count", "value": 120, "previous": 96 } } }
```

It may add `cohorts` (`cohort` ISO week, `signups`, `active_w1/w2/w4`, `first_payers`) and `plans`
(`tier`, `started`, `active`, `revenue_vnd`); anything malformed is dropped. Labels, units, `good`
(`up` or `down`) and `target` come from the data, with Vietnamese words for the common keys.

`metrics_record` takes one period of at most 31 days, all or nothing. Aggregates only,
never a person:

```json
{ "period": { "from": "2026-11-02", "to": "2026-11-08" }, "source": "Bảng Stripe tuần",
  "metrics": [
    { "key": "mrr_usd", "value": 9900, "label": "Doanh thu định kỳ", "unit": "usd", "target": 12000, "north_star": true },
    { "key": "churn_pct", "value": 2.9, "previous": 3.0, "label": "Tỉ lệ rời bỏ", "unit": "percent", "good": "down" }
  ] }
```

## The build

A person's yes on a product opportunity records an `approved` handoff that carries the requirement. This
plugin starts nothing. Either a person does it (`Tôi tự làm` on the page, then Đã xong), or the plugin
[Product loop](../product-loop/README.md) gives it to the factory on the computer that has one and
reports back into `handoff_events`; `handoff_events_apply` folds those rows, each once and in order, and
raises the cards.

| Handoff state | Meaning | Who acts |
| --- | --- | --- |
| `approved` | a yes nobody has taken yet. Shown as stuck at once when no machine ever reported here, else after a day | the person: do it themselves, or let the workshop pull it |
| `queued` | waits its turn (older builds only) | nobody: starts by itself |
| `draft_ready`, `no_repo` | the build could not start; the note says why (older builds only) | the person: fix and try again, or do it themselves |
| `spawned`, `starting`, `building` | the factory reads, builds, reviews and tests | nobody |
| `asking` | a question, an approval or a start the factory waits for | the person, in Cần bạn: the page shows the question and opens it. A build of the old way is answered on the page |
| `answered` | the answer to a build of the old way is on its way | nobody |
| `blocked` | the work ended unfinished, or could not be given to the factory; the note says why | the person: try again gives it to the factory with what was begun |
| `delivered` | built, reviewed and tested, not released | the person: look, release, then Đã phát hành |
| `released` | shipped; the time to measure starts | nobody |
| `dropped` | the person stopped it | nobody |
| `task` | given to a person | that person; marking it done starts the time to measure |

The team that keeps the goals shares these tables with the team that builds and with Marketing when that is another team
(`teams.<team>.shares`), on one machine as on two: `handoffs` and `topics` to read, `handoff_events` and
`topic_events` to insert (`can: "request"`).

## Topics

A content opportunity needs no yes: it becomes a topic for Marketing. A shipped product change becomes one
only when its opportunity names a search phrase; a fix does not. Where Marketing uses the same tables,
`topic_next` and `topic_sync` stand around its plan. Marketing on another machine uses
Product loop's `topics_pull` and `topic_report`.

## Who may do what

| Caller | May |
|---|---|
| the person (an approved call, or the page) | everything |
| the Lead (a run with no team) | list, get, propose a draft, update (never activate), check in |
| a team's run | list, get, propose a draft, edit or drop drafts, check in on active goals |

| Role | For |
| --- | --- |
| `small-business:coordinator` | the team's coordinator: goals, the record, the page's view |
| `small-business:loop` | the Soot that reads numbers: scoreboard, opportunities, topics, review, watches |
| `small-business:office` | the Soot that does the weekly jobs: the record, goals read and check-in |
| `small-business:read` | other members |

No role holds `decide` or `goal_approve`. A page's buttons run with the tools of the Soot that
serves the page, so a role with a page's view also carries its action (`overview_action`,
`business_action`); both refuse every call that is not a person's tap on the page. The Lead keeps the whole
plugin. The Soot that records numbers by hand can take `small-business:tools=metrics_record`.

## Settings

| Key | Scope | Default |
|---|---|---|
| `CYCLE_WEEKS` | the app | 6 |
| `MAX_ACTIVE_GOALS` | the app | 3 |
| `OPS_WARN_RATIO` | the app | 0.3 |
| `NORTH_STAR` | team | empty: the key of the headline number. Else a recorded metric flagged `north_star`, else `revenue_vnd`, else the first |
| `SUPPORT_QUEUE_URL` | team | empty: where a person answers the people waiting; named in the card raised from 5 waiting |
| `SCOREBOARD_URL` | team | empty |
| `SCOREBOARD_KEY` | team, sensitive | empty |

A team with no address answers a quiet `skipped`; a refused key is one plain line and one card.

## Storage

Version 7: `goals`, `checkins`, `changes`, `state`, `business`, `business_history`, `scoreboard`, `metrics`,
`opportunities`, `decisions`, `handoffs`, `topics`, and the insert-only `handoff_events` and `topic_events`. The host
keeps each team's rows apart; no column names a business. Version 7 drops columns version 6 had, so it does not
update an installed version 6 in place: its rows are exported, the old tables purged and the rows written again.

## Tests

`node --test plugins/small-business/tests/*.test.mjs`
