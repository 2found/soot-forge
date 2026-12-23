---
description: SEO, Monday - Search Console numbers and the three lists for the team brief
soot:
  repeat: "0 8 * * 1"
  product: required
  steps:
    - tool: gsc_sync
      label: Đọc Search Console
      input: {"days": 28}
---
gsc_sync read Search Console for the last 28 days. Then seo_brief for ${product}. Follow the marketing-measure skill, section "Weekly SEO lists", and write three short lists to team memory as the SEO brief for ${product}: queries with impressions but CTR under 1 % (rewrite the title and meta), posts losing clicks week on week (refresh), and queries at position 11-20 (one internal link or a section can lift them). Five lines at most per list, each with its numbers. Search Console is missing or signed out: say so in one line, nothing else.
