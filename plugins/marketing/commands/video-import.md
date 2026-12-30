---
description: Video, every 10 minutes - follow the videos at the factory; wakes a Soot once for a finished one (no model)
soot:
  repeat: "*/10 * * * *"
  product: none
  steps:
    - tool: video_job
      label: Theo dõi video ở xưởng
      input: {"follow": true}
  wake_when: {notify: true}
---
video_job looked at the videos at the factory (output attached). Follow the marketing-video skill, section 2.
`take`: finished ones. For each, storage op list with `to` as the scope and path "Task results" shows its files under its `title`, storage op pull of the video's folder there, then video_import {request_id, files: the folder pull wrote}.
`check`: over a day old and unread by the plugin (`why`). Its files are in that same list: take it in; no files there: it is still being made or waits for a person, leave it and say so in one line with a link to its task; not_sent, look for a factory task with its title and record it with video_job {key, task}, or free the brief with video_job {key, error}.
`hand`: briefs the plugin may no longer send: task op send with project, title, detail and request_id as given, then video_job {key, task}.
`unsent` with a refusal: say the reason in one line; the plugin sends the same brief again by itself. Never send one video twice.
