---
description: Publish, Monday - one approval bundle per product with the week's reviewed posts
soot:
  repeat: "0 10 * * 1"
  product: required
---
Weekly publish for ${product}. Follow the marketing-publish skill, section "The weekly bundle": items lists what was saved this week for ${product}: blog and community parts, and older drafts never sent. First review each draft nobody has reviewed yet (marketing-edit, section "Review a draft"), yourself when the team has no Editor Soot, and fix or stop it; an unreviewed draft is this run's work, not a reason for an empty week. Put every reviewed post of one source in ONE publish_bundle (at most eight posts), copying revision, title and text from cms_read or social_list. Several sources make several bundles, but never a bundle a day: what is not ready waits for next Monday. A site the standing rule publishes without approval is not in a bundle. Social drafts go through the post chain, never a bundle. End with one line per bundle: its ref and its posts; with no bundle, one line saying which draft failed review and why.
