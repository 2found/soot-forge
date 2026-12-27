---
name: lead-guidance
description: "Load as the person's Lead when a business conversation needs goals, a team rhythm or a business setup: when to suggest the small-business plugin, how to set it up, how to keep teams true to the business, how to bundle the week's approvals into one decision, and what the Lead must not do."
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
watch, scoreboard, opportunities, review); the Văn phòng Soot
`small-business:office`; other members `small-business:read`. The Lead keeps the whole
plugin.

## Keep the teams true

Teams drift from the business without any error showing. Look at these when a product is
added, renamed or closed, and once a month:

- **The products.** A list of products written into missions goes stale. The facts, voice and
  limits of a product live in its profile; a mission names a product only when it does
  something special for it. A new product needs: its profile, the teams that serve it, its
  sources in the public facts, its site in the health check, its goal, and the weekly tasks
  that are really wanted.
- **One owner for each job.** When two teams could take the same work, say in both missions
  whose it is. A role the team no longer has must not be named anywhere.
- **The mission, the skill and the task say the same.** Read the three side by side for each
  recurring task: who approves, how often, which tool. Where they differ the assistant follows
  one of them by chance. A tool that moved to another plugin keeps its old name in task texts.
- **A hand-over has an end.** Work that leaves a team (an approved text, a bug, a request)
  names who takes it, what comes back, and when it counts as done.
- **Every team reports a result**, in one short mail a week to the team that keeps the goals:
  what changed for customers, what is stuck, what is next.
- **Memory.** One key per kind and product, replaced and never added to; what is true for a
  day stays in the tables.
- **When you hand work over**, name the product, give the exact list and what done looks like,
  and start a new chat: a long one costs more each turn and mixes products.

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
