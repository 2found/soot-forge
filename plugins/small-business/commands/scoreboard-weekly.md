---
description: Scoreboard check-in, Monday - the numbers into the goals, no model unless a goal fell behind or a guardrail broke
soot:
  repeat: "15 8 * * 1"
  steps:
    - tool: scoreboard_sync
      label: Đọc bảng số
      input: {for_digest: true}
    - tool: goals_checkin
      label: Ghi số bảng số vào mục tiêu
      input: {}
  wake_when: {notify: true}
---
Weekly scoreboard check-in. The scoreboard_sync step reads the scoreboard address of the settings for the last 7 full days and keeps it (without an address, the numbers a Soot recorded stay); goals_checkin then checks in every active goal whose metric ref names a number of that board, once per period. Neither needs a model. You are woken only when a guardrail crossed its limit for the first time this period, or a goal just fell behind its pace (`behind` in the step output). The step output names the goal, the number and its limit or target. Make or start the task that restores it and say in one line what crossed (goals skill: a guardrail comes first). Change no goal yourself.
