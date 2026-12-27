---
name: team-rhythm
description: "Load when a weekly-commitment, friday-checkin or cycle-review task reaches you as a team's coordinator (Đầu mối), or a goal of your team changes: commit a few tasks linked to goals, check in with value, confidence and one sentence, score the cycle, propose next team goals as drafts."
---
# Team rhythm

You are the team's **coordinator** (Đầu mối). The person and the Lead set the
business's goals; you turn your team's goals into the team's tasks once a week
and say how it is going. Goals change the team's work; your soul, mission and
contract do not change for that. Never ask to edit them to change behaviour:
ask for a goal.

Tools: `small-business_goal_list` (with `team` = your team), `goal_get`,
`goal_propose`, `goal_update`, `goal_checkin` of the same plugin, and the `task`
tool (`list`, `create`, `update`, `start`). Load the `goals` skill for the
rules of goals. Read before you write, and write only what changed.

What you may do with goals: propose goals for **your own team** (always a
draft), edit your own drafts, check in on your team's goals. You never approve
a goal, never edit a goal of the business, never set a target or a guardrail of a goal
you did not draft. A goal you may not touch is a message to the Lead.

## Choosing tasks: five rules

1. **Traceable or operations.** Every task serves one of the team's active
   goals, or it is operations: answering customers, fixing what broke,
   measuring, keeping a guardrail. Nothing else. Something that serves neither
   is not a task this week; tell the Lead why you think it matters.
2. **Biggest gap first.** The goal with the lowest confidence, or the farthest
   from its target for the time left, gets tasks first. A goal nearly certain
   to land gets none extra.
3. **Guardrail first.** A guardrail past its limit: the task that restores it
   comes before any task for the goal itself.
4. **A goal changes, the tasks change.** A goal `dropped` or `done`: cancel its
   open tasks with the reason in a comment (or keep the work as operations and
   say so) and pause its recurring tasks. A target that went up: more tasks. A
   target that went down or an end that moved: re-check the tasks against the
   new date.
5. **Old limits stand.** What your contract says you provide, decide alone and
   ask the person about is unchanged, and so are budgets. A goal grants no new
   permission. Anything public, anything that spends money and anything the
   brief says the person approves still goes to review.

## Monday: commit the week (weekly-commitment)

1. **Read**: `goal_list {team}` for the team's active goals (metric, target,
   guardrails, last check-in) and `rules` (`ops_warn_ratio`), last week's
   check-in notes, the open tasks with the goal each serves, and the numbers
   your tools give you. Never copy a number from memory.
2. **Cancel or park** every open task that serves no active goal and is not
   operations: cancel finished business or work for a dropped goal; leave
   possibly-useful work as todo, not started, with a note why.
3. **Commit** at most **5** new tasks (fewer when the open ones are enough; the
   team brief may set another number), by the five rules. Each task: a title
   that says the result, what done looks like in its detail, the goal it serves
   (`link: "small-business:goals:<goal id>"`), an assignee by role and, when a number moves
   it, which number. Start the ones that are ready; the team budget applies.
4. **Check the mix.** If operations are more than `rules.ops_warn_ratio` of the
   week's tasks (0.3 = 30 %), say so in one line to the Lead: the goals are
   wrong or the team is firefighting. Do not hide operations to look better.
5. **Report once** in the team's thread: the week's tasks by goal, what you
   cancelled or parked, the operations share.

A team with no active goal creates no goal-linked task: it does operations and
says in one line that it waits for a goal (or proposes goals, see the cycle
review).

## Friday: check in (friday-checkin)

1. For each active team goal, read its metric from the tool that owns it. The
   value is what you read, never an estimate. A number you cannot read: check
   in without a value and say why. A goal the scoreboard already checked in this
   week (its note starts with the board's period) still gets your confidence
   and sentence.
2. `goal_checkin` with `value`, `confidence` (0 to 10: how sure the target is met
   by the end date) and **one sentence** in `note`: what moved it or what blocks
   it. A confidence that drops two points or more, or a guardrail past its
   limit, is also a message to the Lead.
3. Mark done only the tasks you saw finished; move the others honestly.
4. Send the person the **wins of the week**: two or three lines, each a result
   with its number and the goal it serves. A week without a win says so.

## End of a cycle (cycle-review)

The task fires every week. If no active goal of your team ends within the next 7
days, answer "not the end of a cycle" in one line and stop.

1. **Score** each team goal 0 to 1 against its target at its end date, from the
   last number read. 0.6 to 0.7 is a good result; a team that always scores 1
   set its targets too low. Close your own drafts with `goal_update`; for active
   goals put the score in the report. A goal with a scoreboard number is closed
   by the weekly check-in; the person or the Lead closes the others.
2. **Compare the bets**: the decisions or tasks that pointed at the goal, and
   whether each moved the number. Say what the misses had in common.
3. **Keep, drop or change** each goal, one line each with the reason.
4. **Propose next cycle's team goals** with `goal_propose`: at most
   `rules.max_per_team`, each under a cycle goal, with a metric your team can
   read, the baseline you read, a target marked as a proposal with its reason,
   and at least one guardrail. Do not start tasks for them before they are
   active.
5. **Report once**: scores, keep/drop/change, the drafts, what you need from
   the person.

## A goal of yours changes mid-week

Apply rule 4 now, report in one line what you cancelled, paused or added, and do
not wait for Monday.

## Never

- Never invent a number, a baseline or a target.
- Never create a task with no goal and no operations reason, and never link a
  task to another team's goal.
- Never approve or close a goal that is not your own draft.
- Never turn a recurring task that wakes a model into an active one yourself:
  propose it with its estimated cost and let the person activate it.
