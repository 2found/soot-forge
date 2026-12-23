# Small business

How a small business runs with Soot teams, in three layers:

- **Vận hành**: goals at three levels, a scoreboard that feeds them, a weekly choice of what to do
  next, the build that follows the person's yes, and what came of it. One page: **Kinh doanh**.
- **Bắt đầu**: the first answer from the owner's own data, the business record (page **Hồ sơ**) and
  the Văn phòng team.
- **Việc**: the weekly jobs of a one-person shop or studio.

It is domain knowledge, not part of the Nest: the Nest knows teams, tasks, budgets and links. The
products, their scoreboard addresses and their repositories are settings, never code in this plugin.

## The loop

```text
scoreboard_sync ─▶ goals_checkin        the numbers, into the goals they belong to
scoreboard_sync ─▶ signals ─▶ digest_save    at most five opportunities a week, each tied to a goal when it moves one
      content ─▶ topic_next ─▶ marketing plan ─▶ topic_sync      goes by itself
      product ─▶ one Cần bạn card ─▶ the Kinh doanh page: Làm / Để sau / Bỏ
Làm ─▶ a build session (or a task for a person) ─▶ team_watch: its questions, the finished build
Đã phát hành ─▶ review                   the real change against what was expected
```

Everything but the weekly ranking runs as a tool with no model.

## Goals

Goals live in the plugin's own tables: direction (months), cycle (`CYCLE_WEEKS` weeks) and team
goals; statuses draft, active, done and dropped; parent links, a metric and guardrails. The tools
enforce the rules:

- one active direction per project (also held by a unique column);
- a cycle goal needs at least one guardrail;
- a team goal names its team and hangs under a draft or active cycle goal of the same project;
- at most `MAX_PER_PROJECT` active cycle goals per project and `MAX_PER_TEAM` active goals per team
  and project, in overlapping dates;
- a goal is proposed as a draft and only a person's approval makes it active.

A goal's metric ref is `<product>:<key>` or `small-business:<key>` (the goal's own product);
`company-loop:<key>`, the spelling of the retired plugin, is still read. The product serves the key,
or a Soot records it, and `goals_checkin` does the rest. A task links to its goal with
`link: "small-business:goals:<goal id>"`.

## Tools

| Tool | What it does |
| --- | --- |
| `goal_list`, `goal_get` | the goals and their check-ins |
| `goal_propose`, `goal_update`, `goal_checkin` | propose a draft, change or close, check in by hand |
| `goal_approve` | makes a draft active; asks a person by default |
| `goals_watch` | daily: one card per project while drafts wait, one per material change a Soot made |
| `scoreboard_sync` | reads each product's scoreboard (last 7 full days), one stored row per week; one source failing does not stop the others |
| `metrics_record` | a Soot writes a product's numbers for one period when there is no address |
| `goals_checkin` | the stored board into every goal whose metric it names, once per period; guardrails are read, and a breach raises one card per period |
| `board_read` | read only: one product's numbers, live or stored |
| `signals` | the weekly packet (at most 4.5 KiB): goals with where each stands, number changes, support reasons, opportunities, decisions, launches, topics by awareness, token use per team (`ai_use`) |
| `digest_save` | up to 5 opportunities, all or none; content queues a topic unless one of the last 180 days covers its phrase, product waits for the person. `more_evidence` adds new signals to an opportunity already open; one put off comes back when its signals doubled |
| `opportunities_card` | keeps the one card for the opportunities still waiting |
| `decide` | Go, later or drop from a chat; asks a person. No role holds it |
| `topic_next`, `topic_sync` | the first and last step around marketing's plan: hand out a topic, mark it written |
| `topics_pull`, `topic_report` | the same for a Marketing team on another machine ([Topics](#topics)) |
| `team_watch` | every 30 minutes: each open build's questions, end and stops |
| `builds_pull`, `handoff_events_apply` | the two halves of a build on another machine ([The build](#the-build)) |
| `review` | weekly: the real change of each decision whose time has passed; a hit is at least half of what was expected |
| `overview_view`, `overview_action` | the Kinh doanh page; the view is also the one read for "how is the business doing" |
| `goals_import`, `history_import` | one-time moves; both ask a person |
| `business_get`, `business_save`, `business_view`, `business_action` | the business record and its page |

Every tool that works on one product takes an optional `product`, by default the run's own. With
neither it serves every product, one by one: numbers of different products are never summed.

A content post is measured on its own signal from its publish date (Search Console or campaign
clicks, attributed sign-ups, carried by `topic_sync`); a product change on the scoreboard from its
release. A post with no signal waits two more weeks, then closes as not measured and is never scored.

Outcomes: `opportunity_found`, `requirement_shipped`.

## Task templates

Nothing runs by itself: a template in `commands/` becomes a recurring task when the Lead or the
person creates one `from_template`.

A template marked `product: required` (the scoreboard, the opportunities) is made once for each
product, with that product set on the recurring task: a run without one does not get a product's own
settings, so it would not read that product's address or key.

| Template | When | Steps |
| --- | --- | --- |
| `goals-watch` | daily | `goals_watch` |
| `scoreboard-weekly` | Mon 08:15 | `scoreboard_sync` → `goals_checkin` |
| `opportunities-weekly` | Mon 08:30 | `scoreboard_sync` → `signals`, then the `weekly-opportunities` skill |
| `opportunities-watch` | every 10 minutes, daytime | `opportunities_card` |
| `builds-watch` | every 30 minutes, daytime | `team_watch` |
| `builds-pull` | every 10 minutes, on the computer that builds | `builds_pull` |
| `handoff-events` | every 15 minutes, on the server when another machine builds | `handoff_events_apply` |
| `review-weekly` | Mon 08:00 | `review` |
| `weekly-commitment`, `friday-checkin`, `cycle-review`, `weekly-digest` | the team's rhythm | a skill |
| `monday-pulse`, `receivables-weekly`, `restock-weekly`, `close-month`, `niche-recheck` | the shop's jobs | a skill |

Skills of this layer: `business-setup` (roles, teams and the first goals), `goals`, `team-rhythm`,
`weekly-digest`, `weekly-opportunities` and `lead-guidance`.

## The Kinh doanh page

The team tab piece `overview` (link `nest://piece/overview`) shows, for the project chosen in Nest:
is each product on pace, what only the owner can answer, what is being done, what came of it. Opening
it reads this plugin's tables only: no scoreboard and no model is called. `overview_view` answers

- `products[]`: `period`, `stale`, `source_error`, `direction`, `goals[]` (value, target, progress,
  `state` behind, on_track, reached, unknown, upcoming or ended, guardrails, team goals) and
  `numbers[]` (at most six others);
- `waiting[]`: `kind` question, release, goal_draft, opportunity, stuck or task. A question carries
  `text` (the owner's words, null when the session wrote none) and `raw` (what it wrote);
- `running[]`, `topics`, `results` (verdicts and hit rate) and `history[]` (`reopen: true` when the
  newest decision can be taken back).

It sends codes and numbers; the words are the page's (`page/words.js`). An unknown number is null.
`tests/fixtures/overview.json` is a full answer, written by the code itself:
`UPDATE_FIXTURE=1 node --test plugins/small-business/tests/overview.test.mjs`.

`overview_action` takes `go`, `later`, `drop`, `reopen` (an opportunity), `answer` (`approve`,
`redirect` with a note, `drop`), `shipped`, `task_done`, `to_person`, `retry_build` (a build),
`goal_approve`, `goal_done` and `goal_drop` (with `revision`). Only the page with an operator
viewer may call it; a Soot is refused.

## Bắt đầu and Việc

- **Bắt đầu** (skill `start`, run by the Lead): one correct answer from the
  person's own data first, then the Văn phòng team, a short interview, a profile
  the person approves and a weekly rhythm. Two consents (set up; save the
  profile), never a silent write. A second "bắt đầu" shows the record and offers
  the one thing not done.
- **The business record** (table `business`, one row per project, with
  `business_history` for revisions): legal form, who files tax, payday, channels,
  personal-transfer rules, where each number comes from and which columns map to
  what, the weekly rhythm. Tools `business_get`, `business_save`; the page tools
  `business_view` / `business_action` serve the **Hồ sơ** team tab, where the
  person edits, sees revisions and restores one. Personal data is refused:
  citizen ID numbers, bank account numbers, phone numbers (`personal_data`); a tax
  code is kept only as given and never returned. The customer-safe half lives in
  the project profile, written with `workspace.project.save`.
- **Skills.** `start` (the Lead). `sb-router` (the Lead, for any question about the
  person's own business: picks the team and the job, hands over `Việc: <id>`, never
  does the job). Jobs the Văn phòng team runs: `business-pulse`, `cash-forecast`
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
  the set against a Nest (2026-12-19, deepseek flash on OpenCode Go) scored 58 of 60: the two misses are out-of-scope requests (a website, a contract translation) where the Lead asked or did general work instead of staying silent on the plugin. Passing needs 54.
- **A business that already runs teams.** The record's `owners` maps a job id to a team of
  its own (`business-pulse` → the team that reads the numbers, `review-replies` →
  the team that answers reviews, `customer-reply` → support); `sb-router` hands each job to
  its owner first, then `office_team`, then the route table's default, and `start` proposes
  owners instead of a new Văn phòng when the directory already lists teams that do the work.
  `board_read` (read only, roles coordinator, loop and office) reads the product's
  scoreboard for the last 7 full days or a chosen period up to 92 days (the stored board when
  the product has no address), and is the first source of `business-pulse` for a business that has one.
- Role `office` for the back-office Soot: the record, the goals and nothing that
  sends. Optional slots `sheets`, `mail`, `calendar`, `accounting` name categories;
  the plugin works with none of them connected.

Skills written for the model are in English with Vietnamese trigger phrases and
Vietnamese copy for the person.

## Numbers

A product's board comes from the first of these that it has:

1. its settings `SCOREBOARD_URL` and `SCOREBOARD_KEY`;
2. its line in `SCOREBOARD_URLS`, with its own line in `SCOREBOARD_KEYS`;
3. the single `SCOREBOARD_URL` of the host, with `PRODUCT_ADMIN_KEY`, when that board is the product's;
4. what `metrics_record` stored. Recorded numbers also fill the keys an address does not serve.

A key is sent as `X-API-Key` to its own address only (https, or this machine) and is never logged or
returned. The scoreboard is contract version 1: `GET <address>?from&to` answers

```json
{ "version": 1, "product": "acme", "range": { "from": "2026-11-02", "to": "2026-11-08" },
  "metrics": { "signups": { "label": "Đăng ký mới", "unit": "count", "value": 120, "previous": 96 } } }
```

It may add `cohorts` (`cohort` ISO week, `signups`, `active_w1/w2/w4`, `first_payers`) and `plans`
(`tier`, `started`, `active`, `revenue_vnd`); anything malformed is dropped. Labels, units, `good`
(`up` or `down`) and `target` come from the data, with Vietnamese words for the common keys.

`metrics_record` takes one product and one period of at most 31 days, all or nothing. Aggregates only,
never a person:

```json
{ "product": "acme", "period": { "from": "2026-11-02", "to": "2026-11-08" }, "source": "Bảng Stripe tuần",
  "metrics": [
    { "key": "mrr_usd", "value": 9900, "label": "Doanh thu định kỳ", "unit": "usd", "target": 12000, "north_star": true },
    { "key": "churn_pct", "value": 2.9, "previous": 3.0, "label": "Tỉ lệ rời bỏ", "unit": "percent", "good": "down" }
  ] }
```

## The build

A person's yes on a product opportunity starts the build; Soot starts it and relays. The person
confirms the spec, commits and ships. Building needs a project for the product (`PRODUCT_REPOS`, else
`PRODUCT_REPO`) and `bbs`. Without a project the yes is recorded for a workshop on another machine, or
goes to a person as a task. The page's `Tôi tự làm` gives any build that is not running to a person.

**What a yes does here.** It writes `REQ-<id>.md` beside the tickets
(`$BABYSIT_HOME/requirements/<repo>/`, never the product's working tree), opens a bbs ticket from it
and starts one `bbs:autopilot --auto` session in the checkout, with `AGENT_ROLE=dashboard` so that its
questions are the ticket's approval record. The command line is built from the ticket id alone: no
opportunity text reaches it. The session leaves its change uncommitted; it never commits, lands,
releases, integrates or seals. One build holds a checkout until what it changed is committed
(in a git checkout; read from the files it touched, so other people's unfinished work there does not
count), or the person says it shipped or drops it. Until then the next waits.

**The owner's question.** The requirement tells the session to open each question with `Hỏi chủ:` in
the owner's language, one or two plain sentences with no path, id or command, and to put the technical
part after `Chi tiết:`. The card and the page show the first part; the original stays in `raw`.

| Handoff state | Meaning | Who acts |
| --- | --- | --- |
| `approved` | a yes on a runtime with no project; carries the requirement | the workshop pulls it. If none has taken it (at once when no workshop ever reported, else after a day) the page shows it as stuck |
| `queued` | the checkout holds another build's change, not committed yet | nobody: starts by itself |
| `draft_ready`, `no_repo` | the session could not start; the note says why | the person: fix and try again, or do it themselves |
| `spawned`, `starting`, `building` | the session reads, plans, builds, reviews and tests | nobody |
| `asking` | the spec to confirm, or a question the session may not decide | the person, on the page |
| `answered` | the answer is on its way to the ticket | nobody |
| `blocked` | the session stopped unfinished | the person: try again resumes the same ticket |
| `delivered` | built, reviewed and tested, uncommitted | the person: commit, release, then Đã phát hành |
| `released` | shipped; the time to measure starts | nobody |
| `dropped` | the person stopped it | nobody |
| `task` | given to a person | that person; marking it done starts the time to measure |

**Two machines.** The person decides where the people are (the always-on server); the build runs where
the code is. The server cannot reach the computer, so the computer pulls:

1. The server records the yes as an `approved` handoff.
2. On the workshop, `builds_pull` reads the approved and queued handoffs of the team `BUSINESS_TEAM`
   and starts each session. The yes was the approval: there is no second one.
3. `team_watch` there reads the tickets and inserts events into the server's insert-only
   `handoff_events`; an event that could not be sent goes out on the next run.
4. On the server, `handoff_events_apply` folds the events into the handoffs, each once and in order,
   and raises the cards. It takes the place of `team_watch` there.
5. The person's answer waits on the handoff row; `team_watch` writes it to the ticket while the ticket
   still asks that same question.

The team `BUSINESS_TEAM` shares two tables of this plugin with the workshop's team
(`team.<team>.shares`): `handoffs` to read and `handoff_events` to insert (`can: "request"`). Both
runtimes need this version.

## Topics

A content opportunity needs no yes: it becomes a topic for Marketing. A shipped product change becomes one
only when its opportunity names a search phrase; a fix does not. On the same machine
`topic_next` and `topic_sync` stand around marketing's plan. On two machines Marketing pulls:

1. `topics_pull` hands out the oldest topic and lists what else waits. It is the same topic until it is
   reported, and it goes back to the queue after 48 hours without a report.
2. `topic_report` says `written` (the draft), `published` (the address; later its clicks and sign-ups),
   `covered` (the site already had that post) or `dropped` (nothing in it for a reader, such as an
   internal fix that shipped). The last two close the topic; it is never measured.
3. `handoff_events_apply` folds both queues, so one recurring task on the server serves builds and topics.

The business team shares `topics` to read and `topic_events` to insert (`can: "request"`).

## Who may do what

| Caller | May |
|---|---|
| the person (an approved call, or the page) | everything |
| the Lead (a run with no team) | list, get, propose any level as a draft, update (never activate), check in; approve a team goal only when `APPROVE_TEAM_GOALS` is `lead` and the person let `goal_approve` run unasked |
| a team's run | propose team goals for its own team, edit or drop its own drafts, check in on its own team goals |

| Role | For |
| --- | --- |
| `small-business:coordinator` | a team's coordinator: goals, the record, the page's view |
| `small-business:loop` | the Soot that reads numbers: scoreboard, opportunities, topics, review, watches |
| `small-business:builder` | the workshop's Soot: `builds_pull` and `team_watch` only |
| `small-business:writer` | a Marketing Soot on another machine: `topics_pull` and `topic_report` only |
| `small-business:office` | the Văn phòng Soot: the record, goals read and check-in |
| `small-business:read` | other members |

No role holds `decide`, `goal_approve` or an import. A page's buttons run with the tools of the Soot that
serves the page, so a role with a page's view also carries its action (`overview_action`,
`business_action`); both refuse every call that is not a person's tap on the page. The Lead keeps the whole
plugin. The Soot that records numbers by hand can take `small-business:tools=metrics_record`.

## Settings

| Key | Scope | Default |
|---|---|---|
| `CYCLE_WEEKS` | Nest | 6 |
| `MAX_PER_PROJECT` | Nest | 3 |
| `MAX_PER_TEAM` | Nest | 3 |
| `OPS_WARN_RATIO` | Nest | 0.3 |
| `APPROVE_TEAM_GOALS` | Nest | `person` (or `lead`) |
| `LOOP_TEAM` | Nest | empty |
| `SCOREBOARD_URL` | product | empty |
| `SCOREBOARD_KEY` | product, sensitive | empty |

Host names, all optional. A missing one answers a quiet `skipped`; a refused key is one plain line and
one card.

| Name | Kind | Meaning |
| --- | --- | --- |
| `SCOREBOARD_URL`, `PRODUCT_ADMIN_KEY` | env, credential | the host product's single scoreboard and its key |
| `SCOREBOARD_URLS`, `SCOREBOARD_KEYS` | env, credential | `product=https://…` and `product=key` entries, split by comma or newline; a bad or repeated entry is skipped |
| `NORTH_STAR` | env | the headline number: `key`, or `product=key,…`. Else a recorded metric flagged `north_star`, else `revenue_vnd`, else the first |
| `PRODUCT_REPOS` | env | `product=<project>` entries. A project is an absolute path or a bbs workspace name; a name this machine cannot resolve is `no_repo` with the reason and never falls back to `PRODUCT_REPO` |
| `PRODUCT_REPO` | env, no default | the project of every product with no line of its own |
| `BUSINESS_TEAM` | env | the team that owns `handoffs`, `topics` and their event queues (default `business`) |
| `BBS_BIN`, `BBS_TEAM_AGENT`, `BABYSIT_HOME` | env | the `bbs` binary, the agent CLI (default `claude`), the ticket home (default `~/.babysit`) |
| `RELEASE_TAGS` | env | git tag patterns of a release (default `v*,*-v*`), counted into the 2build baseline |
| `SUPPORT_QUEUE_URL` | env | where a person answers the people waiting; named in the card raised from 5 waiting |
| `CS_RUNTIME_URL`, `CS_RUNTIME_TOKEN` | env, credential | the feedback desk, read only when the contract item `cs.voc` is unavailable |
| `LOOP_SOOT_BIN`, `LOOP_SOOT_CONFIG` | env | the `soot` binary and the absolute path of the workspace's `deployment.json`, for the token use per team |

Runtime scopes: `data.read` and `data.insert`, for the workshop's reads and inserts.

## Storage

Version 4, additive over version 3: `goals`, `checkins`, `changes`, `state`, `business`,
`business_history`, and since version 4 `scoreboard`, `metrics`, `opportunities`, `decisions`,
`handoffs`, `topics`, `handoff_events` (insert-only) and `builds`.

## Moving from the workspace goals

Export the old goals with `soot goals list --json --limit 200` (no status
filter, so every status; page with `--cursor`) and pass each page to
`goals_import`. It imports parents first, finds a parent imported by an earlier
page by its old id, rewrites parent links and answers the map of old id → new
id; a repeat changes nothing.

## Moving from company-loop

The company-loop plugin is retired; its tables and tools are here. A Nest that ran it moves once, with
the old plugin still installed:

1. Stop its recurring tasks and run `company-loop_handoff_events_apply` once, so no event is half folded.
2. With the old Soot still running, `soot export <folder>`, and put that folder's `workspace.json` at
   `~/soot-import/workspace.json` of the user the Nest runs as (`HOME` must be granted). Do the same on
   the workshop: its builds and old goals are in its own export.
3. Call `history_import {export_file: true, dry_run: true}`, read the counts, then call it without
   `dry_run`. It asks a person once and moves the goals, their check-ins and every table; a repeat
   changes nothing. A Soot can also pass rows itself: `goals_import`, then `history_import {tables: …}`,
   at most 5000 rows a call.
4. Delete `~/soot-import`: the export holds the data of every plugin.
5. Point selections, grants and recurring tasks at this plugin, then remove company-loop.

Rows keep their own dates (`at`, `released_at`, `reviewed_at`) and their old order; the store stamps the
creation date itself, so that one is the day of the import. The five parts, `part` and `moat` are not
carried. The answer lists every row it refused and every goal id it could not map. A build that is
running moves with its ticket.

| company-loop | here |
| --- | --- |
| `page_view`, `page_action` | `overview_view`, `overview_action` |
| `health_sync` | `signals` (`ai_use`) |
| `parts_set` | gone |
| skill `company-digest` | `weekly-opportunities` |
| page `nest://piece/company` | `nest://piece/overview` |
| data scope `plugin:company-loop` | `plugin:small-business` |
| every other tool, setting, credential and env name | the same name |

## Tests

`node --test plugins/small-business/tests/*.test.mjs`
