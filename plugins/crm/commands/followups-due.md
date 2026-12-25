---
description: Customers to get back to, twice a day - the ones whose next step is due; a day with nobody due costs nothing
soot:
  repeat: "0 9,14 * * *"
  product: none
  steps:
    - tool: followups_due
      label: Tìm khách đến hẹn
      input: {}
  wake_when: {notify: true}
---
You are woken only when a customer is due or a row from another team is held; the step's output lists them. Load the crm-followup skill and move each one a single honest step: answer or write only within what the team lets you do alone, log the touch, and leave every open customer with a next step and a time. A price, a discount or anything about money waits for the person. End with at most five lines: who was answered, who is waiting for the person and why. Name a customer by ref, never by phone or email.
