---
description: Product watch, every 10 minutes - follows the work given to the factory, no model
soot:
  repeat: "*/10 * * * *"
  steps:
    - tool: items_watch
      label: Theo dõi việc ở xưởng
      input: {}
  wake_when: {notify: true}
---
Reads where each item stands at the factory and shows it on the Sản phẩm page. The tool does it all; there is nothing for a model to do. If the step failed (its output is attached), say the plain line in one sentence and stop.
