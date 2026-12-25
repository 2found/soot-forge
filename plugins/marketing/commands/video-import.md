---
description: Video, every 30 minutes - import finished Claude Code renders as drafts (no model)
soot:
  repeat: "*/30 * * * *"
  product: none
  steps:
    - plugin: claude-code
      tool: watch
      label: Xem phiên dựng video
      input: {"key_prefix": "video-", "emit": "job"}
    - tool: video_import
      label: Nhận video
      input_from: previous
  wake_when: {notify: true}
---
A Claude Code video session failed or its import was refused (output attached). Follow the marketing-video skill, section "When a render fails": say the cause in one line and, when a re-run can fix it, start it once.
