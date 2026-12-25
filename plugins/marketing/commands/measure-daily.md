---
description: Measure, every morning - Search Console, campaign clicks and video numbers
soot:
  repeat: "0 6 * * *"
  product: none
  steps:
    - tool: measure
      label: Đo kết quả
      input: {"schedule": true}
  wake_when: {notify: true}
---
measure read Search Console, campaign clicks and video numbers, and woke you for the weekly change or a GEO check that is due. A missing input is data ("thiếu: <source>"), not an error: report it in one line and raise no card. Follow the marketing-measure skill for the GEO check (geo_record).
