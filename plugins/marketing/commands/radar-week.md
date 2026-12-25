---
description: Radar, Monday - grade the week's signals 0-3 and write the top five to the team brief
argument-hint: "[angle to favour]"
soot:
  repeat: "30 7 * * 1"
  product: required
  steps:
    - tool: signals_list
      label: Tín hiệu đã giữ
      input: {"state": "kept", "limit": 40}
  wake_when: {path: signals, not_empty: true}
---
Weekly radar review for ${product}. Follow the marketing-radar skill, section "Weekly grade":
1. The kept signals of ${product} are attached (one without a product belongs to none yet: grade it only when it clearly fits ${product}); call signals_list again only when "more" is above 0.
2. Grade each in one signals_mark call: score 0-3 with the rubric, and action blog, video, social, seo, watch or none (a piece needs score 2 or 3). Mark used what a post already covered.
3. Write the top five (score 3 first) to team memory as the brief for ${product}: one line each with the working title, the signal ref, the action and why now.
4. radar_feeds: name sources that gave nothing kept in four weeks and propose retiring them (radar_read retire) in one line; never retire one yourself.
End with the five lines and the prune proposal.
