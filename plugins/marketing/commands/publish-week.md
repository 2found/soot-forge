---
description: Publish, Monday - one approval bundle per product with the week's reviewed posts; no model while nothing waits
soot:
  repeat: "0 10 * * 1"
  product: required
  steps:
    - tool: bundle_due
      label: Xem có bài nào cần duyệt hay đăng
      input: {}
  wake_when: {notify: true}
---
Weekly publish for ${product}. bundle_due (attached) lists its drafts and the live posts whose topic waits for a report. Follow the marketing-publish skill, section "The weekly bundle": items lists what was saved this week for ${product}: blog and community parts, and older drafts never sent. First, when you have product-loop_topic_report: for each post that went live since the last run and carries a topic ref in its note, report state published with its url, and again with its clicks once they are measured. Then review each draft nobody has reviewed yet (marketing-edit, section "Review a draft"), yourself when the team has no Editor Soot, and fix or stop it; an unreviewed draft is this run's work, not a reason for an empty week. Put every reviewed post of one source in ONE publish_bundle (at most eight posts), copying revision, title and text from cms_read or social_list. Several sources make several bundles, but never a bundle a day: what is not ready waits for next Monday. On a site the standing rule publishes without approval, a reviewed post is not in a bundle: put it live in this run with cms_autopublish, one call per post, copying site, slug, revision and title from cms_read; when the tool answers site_not_autopublish the site is not free, so bundle it. A post that is already live, or that another live post answers, is not published again. Social drafts (X, Facebook) never go in a bundle: review each one, check it, and give what passes its slot with schedule; the founder says yes to it when the slot comes. End with one line per bundle: its ref and its posts; with no bundle, one line saying which draft failed review and why.
