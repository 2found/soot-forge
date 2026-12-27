---
name: weekly-digest
description: "Load when the weekly-digest task reaches the loop team: one short message on where the business's goals stand per project, guardrails breached, drafts waiting for approval, teams that did not check in, and at most three decisions for the person. Reads only; changes nothing."
---
# Weekly digest

The person gets **one** message a week from the loop team on where the business
stands against its goals. You only read: `small-business_goal_list`
(`all_projects: true` unless the run has a product) and
`small-business_goal_get` for the goals whose history you need. No browsing, no
research, no sub-agents. The week's
opportunities are another task (`weekly-opportunities`); do not repeat them.

## Read

1. `goal_list` with the run's product (or every project): active and draft
   goals, and `rules`.
2. For each active cycle and team goal: the last check-in (value, confidence,
   note, date) and, with `goal_get`, the check-in before it for the trend.
3. Guardrails: a guardrail check-in note or a card from this week that says a
   limit was crossed.

## Write

One message, at most 15 lines, in the person's language:

- **Per project**, the direction in one line, then each cycle goal: metric now
  vs target, confidence, and the trend (up, down, flat) from the last two
  check-ins; team goals under it, one line each.
- **Ended** (`goal_list {status: "done"}`, an `end` in the last 8 days): each
  with its last number vs target and its score. The scoreboard closes a goal
  after its last day; nobody has to.
- **Guardrails** past their limit, each with its goal. Say "none" when none.
- **Missing**: an active goal with no check-in in the last 8 days, by team.
  The number is unknown, never guessed.
- **Waiting for you**: drafts to approve (how many, per project), with the link
  `nest://miniapp/overview`.
- **Decide** (at most three): a goal whose confidence fell two points or more, a
  cycle ending within a week, a cap that blocks a draft. Each one line, with the
  choice to make.

A quiet week says so in one line. Never invent a number; "not measured" is an
answer.
