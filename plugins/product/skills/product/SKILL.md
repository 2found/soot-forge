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
  **Đề nghị phát hành** on the page and approved in Cần bạn; you do neither.
- **Which branch, does a pull request merge by itself, does a release go out by itself.** `releases[].settings` is what the factory
  uses. The person changes it in the Sản phẩm tab, **Kho mã**, **Đổi**, and says yes in Cần bạn. You do neither: say where it is.
- **Something in `missing`.** Ask the person in one message, only what is missing: where the code is
  (a git address, or a folder and its machine), which branch runs for customers, who deploys and how,
  which version is out. Then `product_propose` with exactly that. They press **Nhận** on the page.
  A product with no code needs none of it.
- **Keys.** Never write one down, here or in chat. Say its name and where it is kept.

## Setting it up

1. The person allows the plugin to send work and read it (`tasks.send`, `tasks.read`), and the team has
   the recurring task `items-watch`.
2. The factory is another team: `factory`, unless `FACTORY_TEAM` names it (`<team>@<machine>` when it is
   on another machine).
3. For the factory to read this record when the person writes to it directly, the team shares two tables
   with it (`teams.<team>.shares`): `brief` to read as `product_brief`, and `factory_events` with
   `can: "request"` as `product_from_factory`. That is a setting of the team: ask the Lead for it.
