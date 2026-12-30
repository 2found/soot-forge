---
description: Video, Monday, Wednesday and Friday - brief the week's videos and send them to the factory (no model unless a choice is needed)
soot:
  repeat: "0 11 * * 1,3,5"
  product: required
  steps:
    - tool: video_brief
      label: Gửi đề bài video cho xưởng
      input: {"send": true, "every_days": 2, "ask_plan": true}
  wake_when: {notify: true}
---
Weekly video for ${product}. video_brief (attached) sends the briefs to the factory by itself and woke you for one thing, named in `needs` and said in `say`; `error` is a send that was refused. Follow the marketing-video skill, section 1, for that one thing, then call video_brief {product, send: true, every_days: 2} again and stop at its answer: `to` find the factory team; `episode` choose this week's episode and save it with item_save as a video item, or leave it to the graded signals and posts when no series is planned; `send` send that one brief with task op send and record it with video_job {key, task}. Never send by hand a brief the plugin says it keeps. End with the videos sent and, for each finished video still waiting for the owner, one line.
