# Product loop

For a business that builds its own software. The plugin [Small business](../small-business/README.md) keeps
the goals, finds the opportunities and records the person's yes; this one runs on the computer that has a
[factory](https://github.com/2found/2agent/blob/main/docs/factory.md), the team whose Soots build. It gives
that team the approved work, shows its progress and questions on the page, and hands topics to Marketing. A
shop that sells and answers customers does not need it.

Needs a Soot release later than 0.34.0: the first one with the runtime scopes `tasks.send` and `tasks.read`
([contract](https://github.com/2found/2agent/blob/main/docs/contracts/plugin-tasks.md)). An older Soot refuses
the plugin's manifest, so it keeps the version it has; what was approved waits on the page.

## How it runs

The person decides where the people are (an always-on server, or the same computer); the build runs where
the factory is. The server cannot reach the computer, so the computer pulls:

1. A yes on the Kinh doanh page records an `approved` handoff with its requirement.
2. `builds_pull` reads the approved handoffs of the team `BUSINESS_TEAM` and gives each to the factory
   (`FACTORY_TEAM`) as one piece of ordinary Soot work with the whole requirement. The yes
   was the approval: there is no second one.
3. `team_watch` reads that work and inserts events into the team that keeps the goals's insert-only `handoff_events`; an
   event that could not be sent goes out on the next run.
4. There, `small-business_handoff_events_apply` folds the events and raises the cards.

| The work at the factory | Event | On the Kinh doanh page |
| --- | --- | --- |
| taken, waits its turn, going on | `started`, `progress` | Đang dựng |
| waits for the owner: a question, an approval, a start | `asking` | Đội dựng hỏi, with a button that opens Cần bạn |
| answered `outcome: done`, or closed as done by a person | `handover` | Dựng xong, chờ phát hành |
| done in part, failed, declined, canceled, stopped | `stopped` | Đang kẹt, with why |

**Never twice.** The work is named by the opportunity's ref (`request_id`), and the runtime makes one piece
of work of one name. "Thử lại" sends another (`-2`, `-3`…) only when the work before ended unfinished, and
tells the factory what that one said last.

**The owner's question.** Every question opens with `Hỏi chủ:` in the owner's language, one or two plain
sentences, with the technical part after `Chi tiết:`; the page shows the first part. The owner answers in Cần
bạn. This plugin passes no answer on: Soot has no route for that, because a plugin's word is not the person's.

**What the factory may do.** The requirement carries notes on what customers said, which the owner did not
read word for word, so the plugin does not vouch for them (`guest` is left unsaid). The factory works at once
and asks the owner before anything leaves its own copy, the finished change included.

**Something is missing.** No factory team, nobody in it, a team that takes no work from outside, a business
team this Soot does not know, a grant not given: the page shows the build as stopped with what to fix. The
requirement is kept, and every pull tries again. When the plugin cannot reach the team that keeps the goals at all, one
card on this computer says which grants it needs.

**Builds of the old way.** Until 30/12/2026 a yes opened a bbs ticket and a coding session in the owner's
checkout. None is started that way now. One that is open is read from its ticket until it ends, and its
question is still answered on the page. One whose ticket has not moved for 6 hours is shown as stopped; "Thử
lại" gives it to the factory with the checkout, the ticket, the files that session changed and the owner's
last answer. One that was approved and never started goes to the factory by itself.

**Topics.** `topics_pull` hands out the oldest topic and lists what else waits. It is the same topic until
it is reported, and goes back to the queue after 48 hours without a report. `topic_report` says `written`
(the draft), `published` (the address; later its clicks and sign-ups), `covered` (the site already had that
post) or `dropped` (nothing in it for a reader). The last two close the topic; it is never measured.

## Tools and roles

| Tool | Role | What it does |
| --- | --- | --- |
| `builds_pull` | `product-loop:builder` | gives the approved work to the factory |
| `team_watch` | `product-loop:builder` | where each piece of work stands |
| `topics_pull`, `topic_report` | `product-loop:writer` | the topics, for a Marketing Soot |
| `ai_use` | none (`product-loop:tools=ai_use`) | tokens per team over 7 days, for the Soot that watches costs |

| Template | When | Steps |
| --- | --- | --- |
| `builds-pull` | every 10 minutes | `builds_pull` |
| `builds-watch` | every 10 minutes | `team_watch` |

## Setting it up

A team that keeps its own goals and has this plugin needs nothing more than `FACTORY_TEAM` and the grants below (small-business
offers those tables to the other plugins of its team, `in_team`): each team gives the factory its own approved work, so the runtime records which team asks.

A team of its own for the goals shares four of its tables with this plugin's team, on one computer as on two
(`teams.<team>.shares`): `handoffs` and `topics` to read, `handoff_events` and `topic_events` to insert
(`can: "request"`).

A person grants the plugin four runtime scopes (`grants.plugins.product-loop.runtime`): `data.read` and
`data.insert` for exactly those tables, `tasks.send` to give the factory work and `tasks.read` to follow it.
The factory's team takes work from other teams unless its `inbox` says otherwise, and the Soot on this
computer knows the team that keeps the goals and its code. One Soot with the role `product-loop:builder` and its two
recurring tasks pull everything `BUSINESS_TEAM` has approved. A computer that builds for a second business
gives that work to a Soot in another team, whose own `teams.<team>.env` names its `BUSINESS_TEAM`.

| Name | Meaning |
| --- | --- |
| `BUSINESS_TEAM` | the team that keeps the goals (default: the team this plugin runs in); `<team>@<machine>` for one on another machine |
| `FACTORY_TEAM` | the team that builds (default `factory`); `<team>@<machine>` for one on another machine |
| `LOOP_SOOT_BIN`, `LOOP_SOOT_CONFIG` | the `soot` binary, and the absolute path of the workspace's `deployment.json` for `ai_use` |
| `BBS_BIN`, `BABYSIT_HOME` | only while a build of the old way is open: the `bbs` binary and its ticket home |
| `PATH`, `HOME` | where `soot` and `bbs` are found |

`PRODUCT_REPO`, `PRODUCT_REPOS` and `BBS_TEAM_AGENT` are not read any more: the factory knows where the code is.
Update Small business in the same go: its older page still offers Đồng ý on a factory's question, and this
plugin can only ask again and point to Cần bạn.

None of them is a secret.

## Storage

Version 2: `builds` (one row per handoff this machine took) and `state`. In a row sent to the factory
`ticket` is the task's id and `command` is `<request_id> for <the approval>`; a row without that `command` is
a build of the old way. Before going back to an older version of this plugin, let the work that is with the
factory end: the older one cannot follow it.

## Tests

`node --test plugins/product-loop/tests/*.test.mjs`. They run against small-business's real tools on the
other side of a stub `soot`, so both plugins have to be in the checkout.
