---
description: Scoreboard check-in, Monday - the product's numbers into its goals, no model unless a guardrail broke
soot:
  repeat: "15 8 * * 1"
  product: required
  steps:
    - tool: goals_checkin
      label: Ghi số bảng số vào mục tiêu
      input: {}
  wake_when: {notify: true}
---
Weekly scoreboard check-in for one product. The goals_checkin step reads the product's scoreboard (SCOREBOARD_URL and SCOREBOARD_KEY of the product) for the last 7 full days and checks in every active goal whose metric ref names a board number, once per period; it needs no model. You are woken only when a guardrail crossed its limit for the first time this period: the step output names the goal, the guardrail, its value and its limit. Tell the coordinator of the goal's team in one mail what crossed and ask for the task that restores it (goals skill: a guardrail comes first). Change no goal yourself.
