---
description: Goals watch, every morning - cards for drafts waiting and for goal changes, no model unless a goal changed
soot:
  repeat: "0 8 * * *"
  steps:
    - tool: goals_watch
      label: Theo dõi mục tiêu
      input: {}
  wake_when: {notify: true}
---
Daily goals watch. The goals_watch step raises one card while draft goals wait for approval and one card per change to an active goal (status, end date, target), and settles them when they are done; it needs no model. You are woken only when a goal changed since the last run: the step output lists the changes. Load the goals skill and follow "When a goal changes": find the open and recurring tasks that serve the changed goal, cancel, re-link or pause them, look for orphan goals, and report once in one short message.
