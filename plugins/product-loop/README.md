# Product loop

For a business that builds its own software. The plugin [Small business](../small-business/README.md) keeps
the goals, finds the opportunities and records the person's yes; this one runs on the computer that has the
code, starts the build, brings its questions back and hands topics to Marketing. A shop that sells and
answers customers does not need it.

## How it runs

The person decides where the people are (an always-on server, or the same computer); the build runs where
the code is. The server cannot reach the computer, so the computer pulls:

1. A yes on the Kinh doanh page records an `approved` handoff with its requirement.
2. `builds_pull` reads the approved handoffs of the team `BUSINESS_TEAM` and starts each one. The yes was
   the approval: there is no second one.
3. `team_watch` reads the tickets and inserts events into that team's insert-only `handoff_events`; an event
   that could not be sent goes out on the next run.
4. There, `small-business_handoff_events_apply` folds the events and raises the cards.
5. The person's answer waits on the handoff; `team_watch` writes it to the ticket while the ticket still
   asks that same question.

**What a build is.** `builds_pull` writes `REQ-<id>.md` beside the tickets
(`$BABYSIT_HOME/requirements/<repo>/`, never the product's working tree), opens a bbs ticket from it and
starts one `bbs:autopilot --auto` session in the checkout, with `AGENT_ROLE=dashboard` so that its questions
are the ticket's approval record. The command line is built from the ticket id alone: no opportunity text
reaches it. The session leaves its change uncommitted; it never commits, lands, releases, integrates or
seals. One build holds a checkout until what it changed is committed (read from the files it touched, so
other people's unfinished work there does not count), or the person says it shipped or drops it. Until then
the next waits.

**The owner's question.** The requirement tells the session to open each question with `Hỏi chủ:` in the
owner's language, one or two plain sentences with no path, id or command, and to put the technical part
after `Chi tiết:`. The card and the page show the first part.

**Topics.** `topics_pull` hands out the oldest topic and lists what else waits. It is the same topic until
it is reported, and goes back to the queue after 48 hours without a report. `topic_report` says `written`
(the draft), `published` (the address; later its clicks and sign-ups), `covered` (the site already had that
post) or `dropped` (nothing in it for a reader). The last two close the topic; it is never measured.

## Tools and roles

| Tool | Role | What it does |
| --- | --- | --- |
| `builds_pull` | `product-loop:builder` | starts the approved builds of this machine's products |
| `team_watch` | `product-loop:builder` | each open build's questions, answers, end and stops |
| `topics_pull`, `topic_report` | `product-loop:writer` | the topics, for a Marketing Soot |
| `ai_use` | none (`product-loop:tools=ai_use`) | tokens per team over 7 days, for the Soot that watches costs |
| `history_import` | none; asks a person | one-time move of the builds small-business started |

| Template | When | Steps |
| --- | --- | --- |
| `builds-pull` | every 10 minutes | `builds_pull` |
| `builds-watch` | every 10 minutes | `team_watch` |

## Setting it up

The team that keeps the goals shares four of its tables with this plugin's team, on one computer as on two
(`team.<team>.shares`): `handoffs` and `topics` to read, `handoff_events` and `topic_events` to insert
(`can: "request"`). Runtime scopes: `data.read` and `data.insert`, for exactly those.

| Name | Meaning |
| --- | --- |
| `PRODUCT_REPOS` | `product=<project>` entries. A project is an absolute path or a bbs workspace name; a name this machine cannot resolve is `no_repo` with the reason and never falls back to `PRODUCT_REPO` |
| `PRODUCT_REPO` | the project of every product with no line of its own; no default |
| `BUSINESS_TEAM` | the team that keeps the goals (default `business`) |
| `BBS_BIN`, `BBS_TEAM_AGENT`, `BABYSIT_HOME` | the `bbs` binary, the agent CLI (default `claude`), the ticket home (default `~/.babysit`) |
| `LOOP_SOOT_BIN`, `LOOP_SOOT_CONFIG` | the `soot` binary, and the absolute path of the workspace's `deployment.json` for `ai_use` |
| `PATH`, `HOME` | what `bbs` and the agent CLI need to run |

A missing one answers a quiet `skipped`. None of them is a secret.

## Moving the builds small-business started

Older versions of small-business kept these tools. On the computer that builds:

1. `soot export <folder>`, and put its `workspace.json` at `~/soot-import/workspace.json`.
2. Install this plugin with the same environment values small-business had, call
   `history_import {dry_run: true}`, read the counts, then call it without `dry_run`. A repeat changes
   nothing. A running build moves with its ticket and its unanswered question.
3. Give the Soot that had `small-business:builder` the role `product-loop:builder` (`writer` likewise), point
   its recurring tasks at the templates here, and delete `~/soot-import`: it holds every plugin's data.

## Storage

Version 1: `builds` (one row per handoff this machine started) and `state`.

## Tests

`node --test plugins/product-loop/tests/*.test.mjs`. They run against small-business's real tools on the
other side of a stub `soot`, so both plugins have to be in the checkout.
