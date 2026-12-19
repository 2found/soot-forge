---
name: goals
description: "Load before you propose, change, approve or check in on a goal, or when a goal change reaches you: the three goal levels, metric and guardrails, caps, drafts and who approves them, linking tasks, and what to do with tasks and recurring tasks when a goal changes."
---
# Goals

A workspace says what it is trying to achieve with **goals**, and its work is
**tasks** that serve them. The small-business plugin keeps the goals in its own
tables and enforces their rules; you work with them only through its tools:

| Tool | What it does |
|---|---|
| `small-business_goal_list` | the goals, draft and active by default, plus the company rules in force (`rules`) |
| `small-business_goal_get` | one goal, its check-in history and the goals under it |
| `small-business_goal_propose` | a new goal, always a **draft** |
| `small-business_goal_update` | change a goal, or close it (`done`, `dropped`) |
| `small-business_goal_checkin` | value, confidence 0-10 and one sentence on an active goal |
| `small-business_goal_approve` | draft → active; waits for the person in Cần bạn |

Change the goal, and the tasks follow. Never rewrite a Soot's soul or mission
to change what a team does.

## Levels

- **Direction**: what the project is for over months. One **active** direction
  per project. It has no parent.
- **Cycle goal**: what the project pushes in one cycle (`rules.cycle_weeks`
  weeks; a goal proposed with a start and no end lasts one cycle). It may hang
  under the project's direction. It needs at least one **guardrail**. At most
  `rules.max_per_project` cycle goals are active at the same time in a project.
- **Team goal**: what one team pushes this cycle toward a cycle goal. It names
  its `team` and its `parent`: an active or draft cycle goal of the same
  project. At most `rules.max_per_team` active goals per team and project at
  the same time.

`project` empty means the whole workspace. Dates are `YYYY-MM-DD`; an empty date
is open on that side, and the caps count only goals whose dates overlap.

## Metric and guardrails

- **Metric**: the one number that proves the goal: `ref`, `good` (`up` or
  `down`), `baseline`, `target`, `unit`. Read it from the tool that owns it (a
  scoreboard, a report). The baseline is what you read; the target is a
  **proposal** with your reasoning, said as a proposal. A scoreboard number is
  referenced as `<product>:<key>` so the weekly scoreboard check-in fills it.
- **Guardrail**: a number that must not get worse while the goal is pushed:
  `ref`, `good`, `limit` (`up`: stays at or above the limit; `down`: at or
  below). A breached guardrail comes before the goal itself.
- **Never invent** a number, a baseline or a target. When you cannot read it,
  leave it out and ask for it in the same message.

## Drafts and approval

Every proposed goal is a **draft**; it does nothing until it is approved.
Call it a draft until the tool shows `active`.

- Direction and cycle goals: the person approves, always. You draft them from
  the person's words and show them in **one** message (title, metric from →
  to, guardrail, why) with one decision to make. When the person asks for more
  goals than the cap, ask which to drop.
- Team goals come from the team's coordinator (Đầu mối), against a cycle goal.
  Do not write another team's goals: ask the team to propose them (a mail to
  the team). By default the person approves team goals too. When
  `rules.approve_team_goals` is `lead` and the person let goal approval run
  unasked for team goals, the Lead approves them and says so in one line.
- `goal_approve` re-checks the caps and the one-direction rule at the moment of
  approval. A refusal names the rule (`goal_cap_project`, `goal_cap_team`,
  `goal_direction_exists`): say which goal would have to close first.

Who may write: a team's run proposes team goals for its own team, edits its own
drafts (keeping them drafts or dropping them) and checks in on its own team
goals. Everything else is the person's or the Lead's. A refusal (`forbidden`)
is a message to the Lead, never a workaround.

## Linking tasks to goals

A task serves one goal or is **operations** (answering customers, fixing what
broke, measuring, keeping a guardrail). Name the goal in the task: when the task
tool takes a `link`, use `small-business:goals:<goal id>`; otherwise put
"Goal: <goal id> <title>" as the first line of the task's detail. A task with no
goal and no operations reason is not a task this week.

## When a goal changes

A goal changes when it is dropped or done, its end date moves or its target
changes. The goals-watch task raises a card for the person and wakes the loop
team with the change list. Then:

1. `goal_get` the goal, and list the open tasks that serve it (`task` `list`,
   matching the link or the goal id in the detail).
2. A dropped or done goal: `cancel` its open tasks with a comment that names the
   goal, or, if the work still matters as operations, remove the goal from them
   and say so. **Pause** its recurring tasks (`task` `update`); nothing pauses
   them for you. A task that is an independent request from the person stays.
3. A target that went up: ask the team for more tasks. A target that went down
   or an end that moved: ask the team to re-check its tasks against the date.
4. Ask each affected team to re-propose, one mail per team.
5. Look for **orphans**: a team goal whose cycle goal is closed, a cycle goal
   whose direction is closed. Propose the fix (close or re-parent it) to the
   person.
6. Report once: what was cancelled or paused, who was asked, what waits for the
   person.

## Never

- Never approve a direction or cycle goal, and never approve a team goal unless
  the company lets the Lead do it.
- Never activate a goal with `goal_update`; only approval does.
- Never put a goal of one team on another team's tasks.
