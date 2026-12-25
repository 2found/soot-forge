---
description: Is the shop online, every 10 minutes - checks the addresses you gave and speaks up only when one goes down or comes back
soot:
  repeat: "*/10 * * * *"
  product: none
  steps:
    - tool: check
      label: Kiểm tra trang còn chạy
  wake_when: {path: summary, changed: true}
---
The check step already tried every address; use its output and do not check again. You are woken only when the result changed. Something is down: tell the person which address and what a customer sees, and raise one report_blocker. It came back: say so in one line. The first run after setup only says that the watch is on. Repair and restart nothing.
