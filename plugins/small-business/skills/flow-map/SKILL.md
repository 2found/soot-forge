---
name: flow-map
description: "Draw, correct or explain the map of how this team's product runs: what starts each flow, which assistant does each step, where the owner decides, what the customer gets, what is still broken. Load it for \"vẽ quy trình\", \"sản phẩm vận hành thế nào\", or when a flow should run differently."
---
# The map of how the product runs

The owner reads it at **Kinh doanh › Cách vận hành** (`soot://miniapp/flow`). It is how somebody who does not read
code sees and manages the product. You write the map; the page adds what is live by itself: when each repeat last ran,
what failed, what waits for the owner. So never write a time a thing last ran, a count or a number that changes.

A wrong map is worse than none. Every step is something you read, not something that sounds right.

## 1. Read what is there

In this order, and stop when a flow is clear:

1. `small-business_flow_get`: the map that exists. `small-business_business_get`: what is sold and to whom.
2. The team: who is in it and what each one does; the ways customers write in.
3. The recurring tasks of the team (`task` op `list`, only those that repeat): title, who runs it, when, its first
   tool, whether it wakes a model. **Keep each id**: it goes in `repeats`, and that is what makes the step live.
4. The skills and plugins each assistant has, for what a step really does.
5. Work sent to and received from other teams: a factory that builds, a team that makes videos.
6. The product itself: its site, its documents and the shared library, for the names of the places a customer sees.
   Use the names on the screen.
7. The goals (`small-business_goal_list`) and what brings money.

What you cannot read, ask the owner in one short message, at most three questions. Do not ask what is readable.

## 2. Find the flows

A flow begins with something that happens and ends with something the customer or the business has. Look for:

- what a customer starts: asks, orders, writes, pays, complains;
- what the clock starts;
- what another team starts.

Join the repeats that serve one flow: opening, watching and closing one job is one flow, not three. Ten to eighteen
flows are a business; more than twenty-four are refused. A repeat that serves no flow you can name is a finding: say it.

Put them under four to seven **stages**, in the order value is made: from getting something to sell, through reaching
and serving people, to being paid and learning. Name a stage by what it gives ("Có hàng", "Khách tìm thấy mình"), in
the words of this business. `loop` says what comes back from the last stage to the first.

## 3. Write each flow

| Field | Write |
|---|---|
| `name` | What it is to the owner: "Khách đặt một đôi giày". Never the name of a tool, table or repeat |
| `start` | Who or what starts it, with the time in plain words |
| `steps` | Two to six. One verb first: "Soạn đơn gửi nhà cung cấp". `who` is the assistant that really runs it, with its real id |
| a step with `who.kind: "person"` | Where the owner decides or acts, and nothing else. Add `when` if it is not every time: "chỉ khi có lệch". Never leave one out to look automatic, and never add one that does not exist |
| `uses`, `gives` | What it reads and what the next step gets, when that helps |
| `end` | What the customer or the business has, and `where` in the product |
| `money` | Only when this flow brings money, and how. No amounts |
| `gap` | What is known to be broken, missing or waiting, and what would close it. This is the most useful line on the map: a step nobody owns, a list nobody reads, a key not set, approvals piling up |
| `next` | The flows it leads to |

Words: the owner's language, short, no jargon, no English word where there is a plain one. No customer's name, no
phone or account number, no price.

## 4. Save

`small-business_flow_save`: the first call has `title`, `summary`, `stages`, `loop` and the first stage's flows; then one
call per stage. Give `expect_revision` from the last answer. A refusal names the field and the limit: fix that field.

Then read it back once with `small-business_flow_get` and check every flow against what you read in step 1: is this who
does it, is this when, is this where the owner decides?

Answer the owner in at most five lines: the link, how many flows, where they decide, and the two or three gaps that
cost most, each with what you propose. Do not repeat the map in the chat.

## When the owner wants a flow to run differently

The map shows how things are, so change the work first and the map after:

1. Say in one line what will change and what it touches. Money, prices, sending to customers and deleting ask first.
2. Change what makes it so: the repeat, the instructions, the setting, or a request to the team that owns the step.
   What needs the owner's yes goes to Cần bạn; until then the map stays as it is.
3. Save that flow alone.

## Keep it true

When you add, stop or hand over a recurring task, or a team takes over a step, save the flow it belongs to in the same
turn. When the page says a repeat is not on the map, place it or say why it stands outside.
