---
description: Replies, every 2 hours in the day - answer safe replies, raise the rest once
soot:
  repeat: "0 8-22/2 * * *"
  product: none
  steps:
    - tool: replies_sync
      label: Đọc bình luận
  wake_when: {notify: true}
---
replies_sync found replies to classify or channels to read. Follow the marketing-replies skill: save each reply with its class (reply_save); answer only safe ones (draft_save kind reply, check, schedule); complaint, money, account and flagged replies are one card each, never answered by you; spam is ignored. End with the counts by class.
