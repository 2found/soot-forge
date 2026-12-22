---
description: Opportunities card, every 10 minutes - keeps one card current while something waits for the person, no model
soot:
  repeat: "*/10 7-23 * * *"
  product: none
  steps:
    - tool: opportunities_card
      label: Giữ thẻ cơ hội
      input: {}
  wake_when: {notify: true}
---
Keeps the opportunities card current: raised while an opportunity waits for the person, closed when none does. The tool does it all; there is nothing for a model to do. If the step failed (its output is attached), say the plain line in one sentence and stop.
