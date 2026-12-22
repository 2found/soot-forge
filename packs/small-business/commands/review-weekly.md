---
description: Results review, Monday - measures the decisions whose time has come, no model
soot:
  repeat: "0 8 * * 1"
  product: none
  steps:
    - tool: review
      label: Chấm kết quả
      input: {}
  wake_when: {notify: true}
---
Fills in what each decision brought once its measuring time has passed, for the results on the Kinh doanh page. The tool does it all; there is nothing for a model to do. If the step failed (its output is attached), say the plain line in one sentence and stop.
