---
description: Customers this week, Monday - new, bought, lost and where they stall, in one short message; no message while the book is empty
soot:
  repeat: "30 8 * * 1"
  product: none
  steps:
    - tool: pipeline_report
      label: Đếm khách tuần qua
      input: {"days": 7}
  wake_when: {notify: true}
---
The step counted last week's customers. Load the crm-review skill and tell the person in at most ten lines, in plain words: how many new customers, how many bought and for how much, how many were lost and the main reason, the one stage where most of them wait, and which source brought the ones who buy. Say one thing to change this week. Counts only, no names or contacts. Read only; change nothing.
