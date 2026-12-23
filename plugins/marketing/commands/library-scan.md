---
description: Desk index, every 30 minutes - refresh the marketing folder index (no model)
soot:
  repeat: "*/30 * * * *"
  product: none
  steps:
    - tool: library_scan
      label: Quét thư mục marketing
      input: {"hub": false}
---
library_scan refreshed the desk's index of the marketing folder. Nothing to do unless it failed: then say the error in one line.
