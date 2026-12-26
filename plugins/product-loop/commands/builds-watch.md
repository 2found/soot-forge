---
description: Builds watch, every 10 minutes - follows the changes being built and carries questions and answers, no model
soot:
  repeat: "*/10 * * * *"
  product: none
  steps:
    - tool: team_watch
      label: Theo dõi bản dựng
      input: {}
  wake_when: {notify: true}
---
Reports each build's progress, questions and end to the team that keeps the goals, and brings the person's answers back to the build. The tool does it all; there is nothing for a model to do. If the step failed (its output is attached), say the plain line in one sentence and stop.
