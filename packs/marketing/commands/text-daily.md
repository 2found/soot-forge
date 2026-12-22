---
description: Text posts, daily - one post per open channel from the week's plan; no model while none is open
soot:
  repeat: "0 9 * * *"
  product: required
  steps:
    - tool: text_due
      label: Xem kênh nào nhận bài
      input: {}
  wake_when: {notify: true}
---
Daily text posts for ${product}. text_due (attached) lists the text channels that take a post today. Follow the marketing-write skill, section "Social: X and Threads": one post for each of those channels, written for that channel, from a kept signal or a published post of ${product} (link it). Save with item_save as drafts; they go to the founder in Monday's publish-week bundle, so never post or send for approval today. End with the drafts saved.
