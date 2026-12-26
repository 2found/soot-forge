---
description: SEO, monthly - refresh one or two posts that once did well; no model without Search Console numbers
soot:
  repeat: "0 9 1 * *"
  product: required
  steps:
    - tool: seo_brief
      label: Xem số Search Console đã đọc
  wake_when: {path: queries, not_empty: true}
---
Monthly refresh for ${product}. The numbers Search Console gave are attached (seo_brief). Pick one or two published posts that peaked above 20 visits a month and have since fallen. Follow the marketing-write skill, section "Refresh": update the facts and dates (each claim checked against its source), tighten the title and meta for the query that still shows it, add internal links to and from the newest post in its cluster, keep the slug. Save with item_save; the change goes out in Monday's publish-week bundle, never on its own. End with the posts and what changed.
