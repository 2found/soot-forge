---
name: product-loop
description: "Load as the Lead when the person wants the changes they approve on the Kinh doanh page built by the factory team on their own computer (\"nối máy dựng\", \"tự dựng khi tôi bấm Làm\"), or a Marketing team on another machine to take topics. Sets up the two halves; also for a build that does not start."
---
# Product loop: connect the machine that has the factory

Only for a business with its own software product. A shop, a studio or a clinic does not need
this plugin: a chosen change is a task for a person there.

Two halves. The team that keeps the goals (`small-business`) records the person's yes; the
machine with the factory (this plugin) gives it to that team as work and reports back. They
may be one machine or two. The person answers questions and ships; nothing here does.

## Set up

Say the whole list in plain words once, ask once, then do it. The person approves the
permissions in the app; never ask for a key in chat.

1. On the machine that builds: Soot newer than 0.34.0, a factory team, and the business team
   with its code known to that Soot. If one is missing, say which and stop.
2. One Soot there, in a team other than the factory, selects `product-loop:builder`. The person
   grants the plugin `data.read`, `data.insert`, `tasks.send` and `tasks.read`. `FACTORY_TEAM`
   when the factory is not `xuong`; `BUSINESS_TEAM` when the team that keeps the goals is not
   `business`.
3. That team shares two tables of `small-business` with the builder's team: `handoffs` to read
   and `handoff_events` to insert. For a Marketing Soot on another machine
   (`product-loop:writer`): `topics` to read and `topic_events` to insert.
4. Recurring tasks: `builds-pull` and `builds-watch` from this plugin, once each, for that Soot;
   `handoff-events` from `small-business` for the team that keeps the goals.

## A build that does not start

The page shows it as stuck and says why. Say it in one plain sentence and name the one thing
to fix: no factory team, nobody in it, a business team this Soot does not know, or a grant not given.
The request is kept and goes out by itself within ten minutes of the fix.

"Thử lại" on the Kinh doanh page gives the factory the work again, with what was begun. A
question of the factory is answered in Cần bạn, by the person. Never send the same change to
the factory yourself, answer for the person, or release for them.
