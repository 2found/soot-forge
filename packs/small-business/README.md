# Small business

How a small business runs with Soot teams: goals at three levels, a weekly team
rhythm, a scoreboard that feeds the goals, and a five-part company setup. It is
domain knowledge, not part of the Nest: the Nest knows teams, tasks, budgets and
links; this plugin says how a company uses them.

## What it adds

- **Goals** in the plugin's own tables (`goals`, `checkins`, `changes`,
  `state`): direction (months), cycle (`CYCLE_WEEKS` weeks) and team goals,
  statuses draft, active, done and dropped, parent links, a metric and
  guardrails. The tools enforce the rules:
  - one active direction per project (also held by a unique column);
  - a cycle goal needs at least one guardrail;
  - a team goal names its team and hangs under a draft or active cycle goal of
    the same project;
  - at most `MAX_PER_PROJECT` active cycle goals per project and
    `MAX_PER_TEAM` active goals per team and project, in overlapping dates;
  - a goal is proposed as a draft and only `goal_approve` makes it active.
- **Tools**: `goal_list`, `goal_get`, `goal_propose`, `goal_update`,
  `goal_checkin`, `goal_approve` (asks a person by default), `goals_watch`
  (tool-only cards), `goals_checkin` (scoreboard → check-in), `board_read`
  (the scoreboard, read only), `goals_import`
  (one-time move from the old workspace goals, asks a person), and the page
  tools `goal_page_view` / `goal_page_action`.
- **Task templates** (`commands/`): `goals-watch` (daily, tool-only, wakes the
  loop team only on a goal change), `scoreboard-weekly` (per product,
  tool-only, wakes only on a new guardrail breach), `weekly-commitment`,
  `friday-checkin`, `cycle-review` (the coordinator's rhythm) and
  `weekly-digest`. Nothing runs by itself: a template becomes a recurring task
  when the Lead or the person creates one `from_template`.
- **Skills**: `company-setup`, `goals`, `team-rhythm`, `weekly-digest`,
  `lead-guidance`.
- **Page**: the team tab "Mục tiêu": the goals of the chosen project; the
  person approves a draft or closes a goal there.

## Bắt đầu and Việc (layers 2 and 3)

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
  upstream skills to what became of them (adapted, covered by another pack, dropped)
  with the sha256 of each upstream file; `SB_UPSTREAM_DIR=<checkout> node --test
  packs/small-business/tests/upstream.test.mjs` checks the hashes. `niche-audit`
  adapts the 2build skill of the same name. The root NOTICE carries both credits.
- **Facts that go stale.** `vn-tax-basics` is dated 2026-12-19 and re-read every
  quarter by the maintainer (a pull request, never a Soot's own edit). After 6 months
  it tells the person its facts may be old.
- **Routing set.** `tests/routing-set.json` holds 60 sentences (30 plain, 10 without
  diacritics or slang, 10 ambiguous, 5 English, 5 out of scope) with the accepted
  answer; the offline test checks the set and the route table, and a live run of
  the set against a Nest (2026-12-19, deepseek flash on OpenCode Go) scored 58 of 60: the two misses are out-of-scope requests (a website, a contract translation) where the Lead asked or did general work instead of staying silent on the plugin. Passing needs 54.
- **A company that already runs teams.** The record's `owners` maps a job id to a team of
  the company's own (`business-pulse` → the team that reads the numbers, `review-replies` →
  the team that answers reviews, `customer-reply` → support); `sb-router` hands each job to
  its owner first, then `office_team`, then the route table's default, and `start` proposes
  owners instead of a new Văn phòng when the directory already lists teams that do the work.
  `board_read` (read only, roles coordinator, loop and office) reads the product's
  scoreboard for the last 7 full days or a chosen period up to 92 days, and is the first
  source of `business-pulse` for a business that has one.
- Role `office` for the back-office Soot: the record, the goals and nothing that
  sends. Optional slots `sheets`, `mail`, `calendar`, `accounting` name categories;
  the plugin works with none of them connected.

Skills written for the model are in English with Vietnamese trigger phrases and
Vietnamese copy for the person.

## Who may do what

| Caller | May |
|---|---|
| the person (an approved call, or the page) | everything |
| the Lead (a run with no team) | list, get, propose any level as a draft, update (never activate), check in; approve a team goal only when `APPROVE_TEAM_GOALS` is `lead` and the person let `goal_approve` run unasked |
| a team's run | propose team goals for its own team, edit or drop its own drafts, check in on its own team goals |

Roles: `small-business:coordinator` for a team's coordinator,
`small-business:loop` for the loop team's Soot, `small-business:read` for other
members. The Lead keeps the whole plugin.

## Settings

| Key | Scope | Default |
|---|---|---|
| `CYCLE_WEEKS` | Nest | 6 |
| `MAX_PER_PROJECT` | Nest | 3 |
| `MAX_PER_TEAM` | Nest | 3 |
| `OPS_WARN_RATIO` | Nest | 0.3 |
| `APPROVE_TEAM_GOALS` | Nest | `person` (or `lead`) |
| `LOOP_TEAM` | Nest | empty |
| `SCOREBOARD_URL` | product | empty: no automatic check-in |
| `SCOREBOARD_KEY` | product, sensitive | empty |

The scoreboard is contract version 1: `GET SCOREBOARD_URL?from&to` with
`X-API-Key` answers `{version: 1, range: {from, to}, metrics: {key: {value,
previous}}}`. A goal's metric ref `<product>:<key>` (or `small-business:<key>`)
is filled from it.

## Moving from the workspace goals

Export the old goals with `soot goals list --json --limit 200` (no status
filter, so every status; page with `--cursor`) and pass each page to
`goals_import`. It imports parents first, finds a parent imported by an earlier
page by its old id, rewrites parent links and answers the map of old id → new
id; a repeat changes nothing.

## Tests

`node --test packs/small-business/tests/*.test.mjs`
