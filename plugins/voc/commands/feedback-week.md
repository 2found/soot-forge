---
description: What customers asked for most, Monday - the three things worth fixing or answering this week
soot:
  repeat: "0 9 * * 1"
  product: none
  steps:
    - tool: ledger_query
      label: Đọc góp ý tuần qua
      input: {"since_days": 7, "limit": 200}
  wake_when: {path: counts.total, not_empty: true}
---
The step read the last seven days of customer notes. Group the ones about the same thing and tell the person the top three in plain words: what customers said, how many of them, and one thing to do about each (fix it, change the page, prepare an answer). Then one line on what customers liked, if anyone said so. Do not count a repeat twice, do not guess at reasons nobody gave, and quote no contact details. Read only; at most ten lines.
