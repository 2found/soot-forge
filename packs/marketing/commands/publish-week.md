---
description: Publish, Monday - one approval bundle per product with the week's reviewed posts
soot:
  repeat: "0 10 * * 1"
  product: required
---
Weekly publish for ${product}. Follow the marketing-publish skill, section "The weekly bundle": items lists what was saved and checked this week for ${product} (blog and social). Put every reviewed post of one source in ONE publish_bundle (at most eight posts), copying revision, title and text from cms_read or social_list. Several sources make several bundles, but never a bundle a day: what is not ready waits for next Monday. A site the standing rule publishes without approval is not in a bundle. End with one line per bundle: its ref and its posts.
