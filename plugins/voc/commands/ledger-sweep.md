---
description: Tidy the feedback book, every hour - closes what was answered and sends bugs to be fixed (no model)
soot:
  repeat: "20 * * * *"
  product: none
  steps:
    - tool: ledger_sweep
      label: Dọn sổ góp ý
      input: {}
---
ledger_sweep routed and closed the open notes by the rules; there is nothing for a model to do. If the step failed (its output is attached), say the error in one line and stop.
