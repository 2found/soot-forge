---
description: Scoreboard check-in, Monday - the product's numbers into its goals, no model unless a guardrail broke
soot:
  repeat: "15 8 * * 1"
  product: required
  steps:
    - tool: scoreboard_sync
      label: Đọc bảng số
      input: {for_digest: true}
    - tool: goals_checkin
      label: Ghi số bảng số vào mục tiêu
      input: {}
  wake_when: {notify: true}
---
Weekly scoreboard check-in for one product. The scoreboard_sync step reads the product's scoreboard address for the last 7 full days and keeps it (a product without an address keeps the numbers a Soot recorded); goals_checkin then checks in every active goal whose metric ref names a number of that board, once per period. Neither needs a model. You are woken only when a guardrail crossed its limit for the first time this period: the step output names the goal, the guardrail, its value and its limit. Tell the coordinator of the goal's team in one mail what crossed and ask for the task that restores it (goals skill: a guardrail comes first). Change no goal yourself.
