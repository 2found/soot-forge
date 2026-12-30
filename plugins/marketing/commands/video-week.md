---
description: Video, Monday - the week's episodes, their briefs and the work sent to the factory
soot:
  repeat: "0 11 * * 1"
  product: required
---
Weekly video for ${product}. Follow the marketing-video skill. Before the first brief make sure this week has an episode (section "Which video this week"): the next one of a series the channel planned, saved with item_save as a video item. Then, for each signed-in video channel of ${product}, up to three briefs this week (video_brief with every_days 2), each sent to the factory team as one task and recorded with video_job {key, task}. The brief is video_brief's detail as it is: captions on, one render per platform, ai_disclosure left to the owner. When an answer comes back, take its files in with video_import. End with the videos sent and, for each finished video still waiting for the owner, one line.
