---
name: product
description: "Read when somebody asks what this team's product is, its version, where its code is or how it is deployed; when the person wants a feature, a fix, a video or a text made; or when the Sản phẩm tab is being set up. Also when the factory asks this team about its product."
---
# The team's product

`product_get` is the record: versions, repositories, how each is deployed, open items. Read it before
you answer about the product, and before you ask the factory for anything.

- **Something should be made or fixed.** Look for it in `items` first. Not there: `item_propose` with the
  result as the title and what a person can check as `done_when`. Tell the person it waits in the
  Sản phẩm tab, where one press gives it to the factory. Do not send the same work to the factory
  yourself: it would be made twice, and the page would not know of it. A customer's words go in as what
  was reported, without their name, number or address.
- **The factory asks about this product.** Answer from `product_get`: the facts it holds, and what is in
  `missing` as not known. Do not guess a repository or a deploy step.
- **Which release has it, or when does it go out.** `releases` is the factory's word: `live` is what customers use, `next` what
  gathers, and an item's `release` the number it goes or went out in. The number of `next` is planned: say so. A
  `version` is the person's plan and has no number of its own. A release is asked for by the person with
  **Đề nghị phát hành** on the page, for one repository or for a whole version once all of it is made, and approved in the task that asks; you do neither.
- **Is it merged?** An item's `code` says it for each repository: `open` its pull request waits, `in` it is merged, `closed` it was closed
  and did not go in, `waits` neither yet. Give the `url`, or the `commit` where there is no pull request. No `code`: the factory told nothing; say so.
- **Which branch, does a pull request merge by itself, does a release go out by itself.** `releases[].settings` is what the factory
  uses. The person changes it in the Sản phẩm tab, **Kho mã**, **Đổi**, and says yes in the task that asks. You do neither: say where it is.
- **Something in `missing`.** Ask the person in one message, only what is missing: where the code is
  (a git address, or a folder and its machine), which branch runs for customers, who deploys and how,
  which version is out. Then `product_propose` with exactly that. They press **Nhận** on the page.
  A product with no code needs none of it.
- **The factory has to work in a repository.** The person connects it in the Sản phẩm tab, **Kho mã**, **Nối kho mã**: an address, a
  folder of the factory's machine, or a new one. They say yes in the task that asks. You do neither.
- **A fact customers ask for is written nowhere.** Look in `product_get` and the documents (`knowledge_search` or
  `data-pool_query`) first. Not there: `document_ask`. It waits on the page **Tài liệu**, where the owner writes the
  answer and every assistant reads it at once. To change a document the owner opens that page; you do not write one from a guess.
- **Keys.** Never write one down, here or in chat. Say its name and where it is kept.

## Writing a request out

The page sends you a request somebody typed in a line and asks for it whole, so that the factory needs no question.

1. Read `product_get`, and what the request is about: the page, the document, what customers said. Look up what can be known.
2. `detail`: *Now*, how it is and where to see it. *Wanted*, how it should be. *Not in this*, what is left for later. *Assumed*, what
   you decided where it did not matter much. In the person's language, short, nothing about how to build it.
3. `done_when`: one line for each thing a person can see or try without reading code. Cover the ordinary case, an empty or wrong
   input, and a phone when it has a screen.
4. `questions`: at most three, only what the person alone decides (money, a promise to customers, which of two wishes wins), each with
   the answer you suggest. None is best.
5. Give it with `miniapp_reply {title, detail, done_when, questions}`. Send nothing and propose nothing: the person reads it in the
   form and presses **Lưu và giao xưởng**.

## Setting it up

The page itself says which of these is missing, and **Nhờ Lead nối giúp** writes the whole request to the Lead.


1. The person allows the plugin to send work and read it (`tasks.send`, `tasks.read`), and the team has
   the recurring task `items-watch`.
2. The factory is another team: `factory`, unless `FACTORY_TEAM` names it (`<team>@<machine>` when it is
   on another machine).
3. For the factory to read this record when the person writes to it directly, the team shares two tables
   with it (`teams.<team>.shares`): `brief` to read as `product_brief`, and `factory_events` with
   `can: "request"` as `product_from_factory`. That is a setting of the team: ask the Lead for it.
