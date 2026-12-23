---
description: Approved work, every 10 minutes - the computer that builds pulls the changes the person said yes to
soot:
  repeat: "*/10 * * * *"
  product: none
  steps:
    - tool: builds_pull
      label: Kéo yêu cầu đã duyệt
      input: {}
  wake_when: {notify: true}
---
For the computer that has the products' code, when it is not the server that keeps the goals. The builds_pull step takes the approved changes and starts each build by itself. You are woken only when one could not start (no repository for its product, or the build session did not open): say its note in one line and file one card with report_blocker if it names something the person must do. Run builds-watch beside this one; the server that keeps the goals runs handoff-events.
