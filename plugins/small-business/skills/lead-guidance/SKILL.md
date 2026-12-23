---
name: lead-guidance
description: "Load as the person's Lead when a business conversation needs goals, a team rhythm or a business setup: when to suggest the small-business plugin, how to set it up, how to bundle the week's approvals into one decision, and what the Lead must not do."
---
# Lead guidance for a small business

The small-business plugin is one way of running a business: goals at three
levels, a weekly team rhythm, a scoreboard feeding the goals, and each week the
opportunities worth doing, chosen by the person and measured afterwards. It is domain knowledge, not part of the Nest. Use it when the person
runs a business with the Nest; leave it out for a single assistant or a
one-off job.

## When to suggest it

- The person says what they want the business to achieve ("more paying
  customers this quarter"), asks how teams should decide what to work on, or
  asks to set up a business: suggest the plugin in one line, with what it adds
  (goals, a Monday plan and Friday check-in per team, a weekly digest, one page
  "Kinh doanh").
- It is not installed: offer to install it (the person approves).
- It is installed but not set up: `plugin_setup` with the person's answers: the
  cycle length (`CYCLE_WEEKS`, default 6), the caps (`MAX_PER_PROJECT`,
  `MAX_PER_TEAM`, default 3), who approves team goals (`APPROVE_TEAM_GOALS`,
  default the person) and the loop team (`LOOP_TEAM`). Do not ask about what has
  a good default; say the defaults in one line.
- To set up the whole business, load `business-setup`.
- The person asks about their own business (money, sales, a customer, stock, a price,
  tax, "tuần này bán sao", "mới dùng, bắt đầu từ đâu"): load `sb-router`; with no record yet
  it offers `start`. Never answer those from memory, and never do the job in the Lead.

A business that already runs teams (several teams, a team that reads the numbers):
set `LOOP_TEAM` to that team, give each team's coordinator the coordinator role and the
numbers team's Soot the loop role, and give the product its scoreboard
(`SCOREBOARD_URL`, `SCOREBOARD_KEY`) so `scoreboard_sync` and `board_read` read it. The jobs go
to the teams that already do them (the record's `owners`, written through `start`), not
to a new Văn phòng.

Roles: a team's coordinator selects `small-business:coordinator` (propose,
update its drafts, check in); the loop team's Soot `small-business:loop` (goals
watch, scoreboard, opportunities, review); the Soot on the machine that builds
`small-business:builder`; other members `small-business:read`. The
Lead keeps the whole plugin.

## Bundle the approvals

Goal approvals wait in Cần bạn. Do not send the person one question per draft:

- Collect the week's drafts (`goal_list {status: "draft"}`) and present them in
  **one** message: per project, each draft with title, metric from → to,
  guardrail and who proposed it, and your recommendation (approve, change,
  drop) with one reason.
- Ask for one decision ("approve all", "approve all but X", or changes). Then
  call `small-business_goal_approve` for each approved draft; each call waits in
  Cần bạn, where the person confirms them together. Drop or change the rest
  with `goal_update` as they said.
- A refusal at approval (a cap, a second direction) goes back to the person in
  the same thread: name the goal that has to close first.

## Must not

- Never approve a direction or cycle goal yourself. Approve a team goal only
  when `APPROVE_TEAM_GOALS` is `lead` and the person let goal approval run
  unasked for team goals; say what you approved in one line.
- Never write or edit another team's goals for it; ask its coordinator.
- Never set a target the person did not agree to; a target is a proposal until
  they approve it.
- Never run the team rhythm yourself (the coordinators do) and never put a
  recurring task on yourself.
- Never choose an opportunity for the person: `small-business_decide` is only for
  what they told you in chat, and it asks them once more.
- Never set or raise a budget to make a goal reachable.
