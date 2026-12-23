---
description: Video, Monday - the week's episodes, their briefs and their Claude Code render jobs
soot:
  repeat: "0 11 * * 1"
  product: required
---
Weekly video for ${product}. Follow the marketing-video skill. Before the first brief make sure this week has an episode (section "Which video this week"): the next one of a series the channel planned, saved with item_save as a video item. Then, for each signed-in video channel of ${product}, up to three briefs this week (video_brief with every_days 2), each started as a claude-code_start job and recorded with video_job. A brief names hook_3s (what is on screen and said in the first three seconds), captions on, one render per platform, and leaves ai_disclosure to the owner. End with the briefs, the job ids and, for each finished video still waiting for the owner, one line.
