---
description: New customers from other teams, every 15 minutes - files the leads support and marketing hand over, no model unless one needs a decision
soot:
  repeat: "*/15 * * * *"
  product: none
  steps:
    - tool: inbox_file
      label: Nhận khách từ đội khác
      input: {}
  wake_when: {notify: true}
---
For a team that other teams send customers to. The inbox_file step files the rows by itself; you are woken only when one was held or a customer moved to qualified or won. Load the crm-followup skill: settle each held row ("Held inbox rows") and record each record_outcome of the step's output once with the host outcome tool. End with one line.
