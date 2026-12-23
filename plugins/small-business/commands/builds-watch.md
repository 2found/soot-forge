---
description: Builds watch, every 30 minutes - follows the changes being built and brings their questions to the person
soot:
  repeat: "*/30 7-23 * * *"
  product: none
  steps:
    - tool: team_watch
      label: Theo dõi phiên dựng
      input: {}
  wake_when: {notify: true}
---
You are woken only when a build was released: record each item of the step's outcomes with the host outcome tool exactly as given, then end with one line. Do nothing else; questions and finished builds are cards the host raises by itself. This template is for the runtime that has the project's code. When another machine builds, that machine runs builds_pull before team_watch, and this one runs handoff_events_apply instead.
