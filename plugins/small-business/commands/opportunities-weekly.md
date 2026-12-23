---
description: Weekly opportunities, Monday - at most five things worth doing, from the numbers, the goals and what customers said
soot:
  repeat: "30 8 * * 1"
  product: optional
  steps:
    - tool: scoreboard_sync
      label: Đọc bảng số
      input: {for_digest: true}
    - tool: signals
      label: Gom tín hiệu
      input: {}
  wake_when: {notify: true}
---
Load the weekly-opportunities skill and follow it: read what customers asked for first, then small-business_signals {voc: true|false} gives the packet with the goals (the one behind first), the numbers and what was tried before. Rank at most five opportunities, save them once with small-business_digest_save, record its outcomes, end in one line. The host raises the card for the person; do not file it. If a step failed (its output is attached), say the plain line in one sentence and stop.
