---
description: Approved work, every 10 minutes - gives the factory the changes the person said yes to
soot:
  repeat: "*/10 * * * *"
  product: none
  steps:
    - tool: builds_pull
      label: Giao việc đã duyệt cho xưởng
      input: {}
  wake_when: {notify: true}
---
For the machine that has the factory. The builds_pull step gives each approved change to the factory team by itself. You are woken only when one could not be given: say its note in one line and stop. The Kinh doanh page already shows it, and it goes out by itself once that is fixed: never send it yourself. Run builds-watch beside this one; the team that keeps the goals runs small-business's handoff-events.
