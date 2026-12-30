---
description: Video, daily - a video sent to the factory over a day ago and not taken in (no model)
soot:
  repeat: "20 8 * * *"
  product: none
  steps:
    - tool: video_job
      label: Tìm video gửi xưởng chưa nhận về
      input: {"overdue": true}
  wake_when: {notify: true}
---
These videos were briefed for the factory over a day ago and are not on the desk (output attached: key, request_id, task, sent). Follow the marketing-video skill. For each one read its task (task op get): answered, take it in (section 2); still being made or waiting for a person, leave it and say so in one line; sent false, look for a factory task with its title: record that one with video_job {key, task}, and with none free the brief with video_job {key, error}. Never send one video twice.
