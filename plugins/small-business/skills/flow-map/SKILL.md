---
name: flow-map
description: "Write, correct or explain how this team's product runs, one row per flow: when it happens, what the team does, what the owner decides, what comes of it. Load it for \"vẽ quy trình\", \"sản phẩm vận hành thế nào\", when a flow should run differently, or to fit the page to this team."
---
# How the product runs

The owner reads it at **Kinh doanh › Cách vận hành** (`soot://miniapp/flow`). One simple frame, the same for every
team. Each flow is one sentence:

> **Khi** something happens → **Đội làm** this → **Bạn quyết** that → **Kết quả** is this.

You write the sentence. The page adds what is live by itself: when each repeat last ran, what failed, what waits for
the owner, what was read, changed and sent in 14 days. So never write a time a thing last ran, a count, or a number
that changes. A wrong row is worse than none: write only what you read.

## 1. Read what is there

When the page asked, the message carries `facts`, counted by the runtime in 14 days: `work` is what started each
assistant (`channel`, `widget`, `sdk`, `schedule`, `task`, `app`) and what it reached; `repeats` are ids, titles and
assistants. Start from it. It may be cut short, so read the rest, in this order, and stop when a flow is clear:

1. `small-business_flow_get`: the rows that exist. `small-business_business_get`: what is sold and to whom.
2. Who is in the team, and the ways customers write in.
3. The team's recurring tasks (`task` op `list`, those that repeat). **Keep each id**: in `repeats` it makes the row live.
4. What each assistant's skills and plugins really do; work sent to and received from other teams.
5. The product's own names for its places, and what brings money.

Ask the owner only what cannot be read: one short message, at most three questions.

## 2. Find the flows

A flow begins with something that happens (a customer writes, the clock, another team asks) and ends with something
the customer or the business has. Opening, watching and closing one job is one flow, not three. Five to eighteen are a
business; more than twenty-four are refused. A repeat that serves no flow you can name is a finding: say it.

`group` puts rows together under three to five plain names, in the order value is made: "Có hàng", "Khách tìm thấy
mình", "Bán và giao". Leave it out when there are fewer than six rows.

## 3. Write each row

| Field | Write |
|---|---|
| `name` | What it is to the owner: "Khách đặt một đôi giày". Never the name of a tool, table or repeat |
| `when` | Khi: what starts it, with the time in plain words |
| `does` | Đội làm: one short sentence, a verb first |
| `you` | Bạn quyết: what the owner decides. Leave it out when nothing waits for them. Never leave out one that exists to look automatic |
| `result` | Kết quả: what the customer or the business has |
| `by` | Who does it, the main one first, with the assistant's real id |
| `repeats` | Every repeat that runs it |
| `gap` | What is broken, missing or waiting, and what would close it: a list nobody reads, a key not set, approvals piling up. The most useful line there is |
| `steps` | Only when the sentence is not enough: at most eight, the owner's included. Most rows have none |
| `touches` | Only what cannot be counted here: what another team, a service or the owner reads, changes or sends to |

Words: the owner's language, short, no jargon. No customer's name, phone or account number, no price.

## 4. Save

`small-business_flow_save`: the first call has `title`, `summary`, `product` (its name, and the ids of the plugins that
are its own system) and rows; a later call sends only the rows that change. Give `expect_revision` from the last
answer. A refusal names the field and the limit: fix that field.

No such tool in your session (a factory's worker works in Claude Code)? Save the same call through the runtime:
`soot tasks call small-business_flow_save --to team:<your team> --title "<in the owner's words>" --input - < map.json`. It
waits and prints how it ended. `soot tool call` only tries a write and saves nothing.

Read it back once and check each row against what you read: is this who does it, when, and where the owner decides?
Then answer in at most five lines: the link, how many flows, and the two or three gaps that cost most, each with what
you propose. Do not repeat the rows in the chat.

## 5. Make it fit this team

The frame stays the same for every team, so an owner who can read one can read all. What is special to this business
is yours to add, the smallest that shows it:

1. **The words**: `group` and `name` in the words of this trade.
2. **A line of its own**: `more`, up to four `{label, text}` in a row: Tiền, Chi phí, Nơi khách thấy, Quy định. Only
   what stays true; a number that changes belongs on a page of its own.
3. **A page of its own**: when a flow needs what a row cannot show (a board of orders, a calendar, a chart), write a mini
   app of the team with the skill `desktop-app-miniapps`: slot page, one job, reading the team's own tables. The person
   approves it once. Then set `screen: "ui/<id>"` on the row, and the row opens it.

Do not copy this page into one of your own: the two would soon say different things.

## When the owner wants a flow to run differently

The page shows how things are, so change the work first and the row after:

1. Say in one line what will change and what it touches. Money, prices, sending to customers and deleting ask first.
2. Change what makes it so: the repeat, the instructions, the setting, or a request to the team that owns it. What
   needs the owner's yes goes to Cần bạn; until then the row stays as it is.
3. Save that row alone.

When you add, stop or hand over a recurring task, save its row in the same turn. When the page says a repeat is not
there, place it or say why it stands outside.
