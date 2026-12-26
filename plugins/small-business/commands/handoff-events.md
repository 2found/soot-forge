---
description: Build progress, every 15 minutes - folds what another machine reports about approved work into the Kinh doanh page
soot:
  repeat: "*/15 * * * *"
  product: none
  steps:
    - tool: handoff_events_apply
      label: Nhận tiến độ từ xưởng
      input: {}
  wake_when: {notify: true}
---
For the team that keeps the goals, once a machine builds with the product-loop plugin. The handoff_events_apply step folds what that machine and Marketing reported and records the outcomes. You are woken only for news (a build shipped, failed or waits for the person): say it in one line per item and do nothing else.
