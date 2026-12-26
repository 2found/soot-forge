---
name: product-loop
description: "Load as the Lead when the person wants the changes they approve on the Kinh doanh page built by a coding session on their own computer (\"nối máy dựng\", \"tự dựng khi tôi bấm Làm\"), or a Marketing team on another machine to take topics. Sets up the two halves; also for a build that does not start."
---
# Product loop: connect the machine that has the code

Only for a business with its own software product. A shop, a studio or a clinic does not need
this plugin: a chosen change is a task for a person there.

Two halves. The team that keeps the goals (`small-business`) records the person's yes; the
machine that has the code (this plugin) pulls it, builds and reports back. They may be one
machine or two. The person confirms the spec, commits and ships; nothing here does.

## Set up

Say the whole list in plain words once, ask once, then do it. The person approves the
permissions in the app; never ask for a key in chat.

1. On the machine with the code: `bbs` (2build) and Orca are installed. If not, say so and stop.
2. One Soot there selects `product-loop:builder`. The plugin needs `PRODUCT_REPOS`
   (`product=/absolute/path`, one per product), `PATH` and `HOME`; `BUSINESS_TEAM` when the team
   that keeps the goals is not `business`. The rest are optional.
3. That team shares two tables of `small-business` with the builder's team: `handoffs` to read
   and `handoff_events` to insert. For a Marketing Soot on another machine
   (`product-loop:writer`): `topics` to read and `topic_events` to insert.
4. Recurring tasks: `builds-pull` and `builds-watch` from this plugin for the builder;
   `handoff-events` from `small-business` for the team that keeps the goals.

## A build that does not start

Read the build's note, say it in one plain sentence and name the one thing to fix:

- no repository: the product has no line in `PRODUCT_REPOS`, or the folder is not there;
- `bbs` missing or the agent not allowed in that folder: the person opens it once by hand;
- the checkout holds another change: it starts by itself once that change is committed.

"Thử lại" on the Kinh doanh page continues the same ticket. Never start a second build of the
same change and never commit or release for the person.
