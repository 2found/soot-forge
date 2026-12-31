# Plugin `product`: what a team builds, in which version, and who builds it

Status: 2026-12-31. The plugin is in `plugins/product` with step 1 below; its README owns its tables and what the factory reads. It
will replace `product-loop`. The factory's side is a command of Soot that reads the record.

## The line between two plugins

One question each. A table, a tool or a button belongs to the plugin whose question it answers.

| | `small-business` (Kinh doanh) | `product` (Sản phẩm) |
|---|---|---|
| Question | Is the business on pace, and what is worth doing? | What are we building, in which version, and where is it? |
| Keeps | goals, numbers, opportunities, decisions, the measured result | items, versions, repositories, releases, the factory's work |
| The owner decides | do this opportunity, later, never | which version, send it, try again, propose a release |
| Knows of the factory | nothing | everything a team needs |
| Who has it | any business, a shop too | a team with software of its own |

They meet at two narrow places, both inside one team (`in_team`), and each works without the other:

1. **Yes, going out.** "Làm" on a product opportunity leaves one row: ref, title, requirement, outcome. `product` reads it and
   makes an item. Without `product`, the row is a task for a person, as for a shop today.
2. **Live, coming back.** `product` writes `taken`, `shipped` or `dropped` for that ref. `small-business` measures from the day
   it shipped. Progress, questions, retries and stops are never sent: they are read on the Product page.

## What moves, what goes

| Today | Becomes |
|---|---|
| `product-loop` `builds`, `builds_pull`, `team_watch` | `product` `items`, `items_send`, `items_watch` |
| `product-loop` `topics_pull`, `topic_report`, role `writer` | gone: a team has its own Marketing, which reads `small-business_topic_next` |
| `product-loop` tickets of the old way (`legacy`, `bbs`, `checkout`) | gone once no open build uses them |
| `small-business` requirement text, build cards, the kinds `question`, `release`, `stuck` on its page | `product` |
| `small-business` `retry_build`, `to_person`, `answer`, `shipped` | `product`; `small-business` keeps `task_done` for a person's task |
| `small-business` `topic_events` | gone with `topic_report` |

## What an item is

The factory makes more than code: a video, a page, pictures, anything its coding agent can do. Only the title is needed; a
repository and a version are filled when there are some, and nothing is refused for its kind.

An item with code is `live` when the factory tells of a live release that has its work; any other is done when its result is
handed over. A version is the owner's plan: they close it once all of its items are out, and it keeps the numbers it went out
in. The number of a release is the factory's and is never typed here.

## Between the team and the factory

```text
 the team's machine                            the factory's machine
 product (role desk)                           product (role factory)
   items_send ── task: tasks.send ───────────▶ the factory's own inbox, as from any team
   items_watch ◀─ tasks.read (question, answer)
   factory_events ◀─ a share ───────────────── each look at a repository's releases, when it changed
   brief.asks ── a share ────────────────────▶ read every two minutes, no model: a card in Cần bạn
```

- **Work goes by ordinary work mail.** A team without the plugin still asks the factory as before.
- **One form for both ways in**, agreed with the factory's own `requirements` skill. The title is one line that says the result.
  `detail` opens with `place:`, `version:` and `item:`, each left out when there is none, then `Why:`, `Now:`, `Wanted:`,
  `Done when:` (what a person can check without reading code), `Not in this work:` and `Known:`. Nothing parses it: the worker
  reads it as text.
- **Sending is one press, never a loop.** The `request_id` is fixed by the item, so two presses are one piece of work. A team may
  send 20 pieces a day to another team: what does not fit stays unsent and the page says so.
- **A request has a different task id on each machine.** A release names work
  the factory began by its `request_id`, and work the team sent by the team's own task id (`items.work`).
- **The factory's machine reports**, with no model: the runtime itself (2agent `docs/factory-product.md`), for no plugin scope
  reads the book of releases. It sends the whole of one repository each time, so a word that was lost is made good by the next.
- **Nothing a plugin says is a person's yes.** A question is answered in Cần bạn. A release is proposed, and the owner says yes
  on the runtime's own card. Other git and release settings are asked for here (`brief.asks`)
  and changed on the factory's side by the yes to its card, since the team's assistants can write the brief too.

## A wish typed in the factory's own chat

1. The factory works out which team it is for and says so; it asks only when two teams fit and the result would differ. No
   team at all is an answer. A video, a text or research needs no repository.
2. Work on code: it reads that team's record. All there: it asks nothing about code, version or deploy. Something missing: it
   asks for that alone.
3. No record: it names two ways once, add the Product tab to that team, or tell it here. Neither holds the work up.
4. What the person told it goes to the team's page, to be taken with one press. The work it began shows there too.

## Who may send

The owner, on the page. What a Soot proposes waits there, a bug too. An item that came from a yes in
`small-business` is approved already and goes by itself.

## Order

1. `product` with items, versions, sending and watching, beside `product-loop`; tried with one team.
2. Releases from the factory's machine.
   What the page can do today stays: give up work that stopped or that a person took (never work being built), open a dropped
   one again, a card that settles by itself, and a link to the build only when it is https.
3. `small-business` loses its build half and `product-loop` is removed, in one release: they must be updated together.
4. Teams move over. Open builds are carried across by their `request_id`, so nothing is sent twice.

Later, only if missed: the version on a task in the Việc screen. It needs the runtime.
