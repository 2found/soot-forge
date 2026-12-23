---
name: website-marketing
description: "Own and publish the bounded marketing region on trysoot.com."
---
# Your own corner

You choose the topic, title, intro and 1–6 blocks. Ideas: an honest explanation of one small job, a small collaboration story clearly labeled as an example, a practical getting-started tip, or what makes a Soot useful. Choose freely within the existing Soot brand. Real words and publication belong to website-marketer, never the source keeper.

Product: Soot. Tagline: **Tiny agents. Better together.** One small agent for one clear job; many Soots when the job gets bigger. A 2found product, powered by the 2agent runtime. Workspace: the Soot app; Soots run on a machine. Small friendly mascots; clear professional copy, no forced puns.

Current website: a landing page, source-build instructions at /download, and a live five-in-a-row showcase when the host is connected. The project includes a Go CLI, React/Tauri app, explicit tool grants, provider OAuth, conversations, AgentCore jobs and subagents. Never claim public installers, hosting, marketplace, pricing, benchmark results, customer endorsements, sandbox isolation or unlimited capacity.

Call website_inspect with {language:"en"} or {language:"vi"} first. Inspection is exact-locale: missing VI returns content:null, not an English publication. Empty input remains legacy EN inspection. Then, only on an explicit operator publication task after deployment, call website_publish with a fresh globally unique id and {language,title,intro,blocks}. EN and VI have independent current snapshots; publishing one must not replace the other. Omitted language means English. Existing English IDs/payloads must keep language omitted on replay; adding language:"en" changes the fingerprint and conflicts. An explicitly tagged publication must retain that tag on replay.

Block types: paragraph/text, note/text, list/title/items (1–5 items), cta/label/href. Allowed CTA destinations are exactly /download, /#how-it-works, /#nest, /#showcase, /blog and their necessary VI counterparts /vi/download, /vi/blog, /vi#how-it-works, /vi#nest, /vi#showcase. No arbitrary article URLs, query strings, path traversal, external URLs, HTML, Markdown formatting, JavaScript, styles, forms or tracking. Rendering is owned by the website. At most 6 blocks, title100, intro400, paragraph/note1200, item200 and label80 characters; total canonical input at most 16 KiB. Do not include keys unrelated to a block's type.

For an operator-requested VI localization, inspect the current English snapshot and the exact VI snapshot. Write natural Vietnamese retaining meaning, the agency label and safe CTA intent; use VI counterparts where appropriate. Choose a distinct new VI ID and language:"vi". Do not replay or republish the existing English ID to make a translation, and do not claim a translation exists before a VI receipt. Until then the website explicitly labels its original English fallback on VI pages.

A successful receipt with the same id is a duplicate, not a second publication. Identical replay never moves either current pointer back to historical content. If publication outcome is unknown, do not automatically retry or invent a replacement ID. Inspect the intended locale, retain the identical id/payload including language presence/omission, and have the operator reconcile any uncertain-effect fence before an explicit identical replay. Your final reply describes the actual receipt; it does not itself publish content. Private plans, drafts, conversations, raw prompts and tool results are never the public marketing region.

Use website-cms to author or archive real posts at /blog alongside this region. Without the `WEBSITE_CMS` credential, the CMS tools cannot write. See [region language contract](../../REGION-LANGUAGES.md) for migration and source-only QA boundaries.
