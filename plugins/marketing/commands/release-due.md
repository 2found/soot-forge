---
description: Release, every 5 minutes - publish approved bundle posts at their slot (no model)
soot:
  repeat: "*/5 * * * *"
  product: none
  steps:
    - tool: release_due
      label: Đăng bài đã duyệt
  wake_when: {notify: true}
---
release_due raised posts of an approved bundle that need the founder (a changed revision, a missed slot). Raise ONE report_blocker that lists them, with what each needs. The posts it published are already counted: record no outcome.
