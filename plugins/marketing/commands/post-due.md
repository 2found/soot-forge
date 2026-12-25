---
description: Post, every 15 minutes - claim and post what is due in the browser
soot:
  repeat: "*/15 * * * *"
  product: none
  steps:
    - tool: due
      label: Bài đến giờ
      input: {"schedule": true}
  wake_when: {notify: true}
---
due listed posts that are due now, or a sign-in the team needs. Follow the marketing-browser-post skill: for each due post claim it, post exactly the claimed text in the channel's browser profile, then record the live URL (or fail with the reason). Sign-in: one card for the whole set of signed-out profiles, as the skill says, never one per channel. No text of your own.
