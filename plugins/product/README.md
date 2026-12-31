# Product

A tab, **Sản phẩm**, in the room of a team that makes something: what is being made and in which version, what is released,
and how the code of each repository is merged and released. One press gives an item to the
[factory](https://github.com/2found/2agent/blob/main/docs/factory.md), and the page follows it until it is out.

[Small business](../small-business/README.md) answers another question, whether the business is on pace and what is worth
doing. Each works without the other. Product loop still carries the changes approved on the Business page.

## What is on the page

- **Phiên bản.** What waits for you, the versions with their items, and what is in no version. An item is a feature, a bug, a
  video, a text or anything else the factory can make; only its title is needed.
- **Phát hành.** Of each repository: what customers use, what is on its way, what gathers for the next release, and those before.
- **Kho mã.** Each repository or folder with its git and release settings, its address, the checks, who deploys it and how, where
  it runs, how to go back, and the names of the keys it needs. A product with no code skips this.

| An item reads | Means |
| --- | --- |
| Đề xuất | the assistant put it forward; nothing was sent |
| Chưa giao | yours to send |
| Xưởng đang làm | the factory has it |
| Xưởng hỏi bạn | the factory waits for you; the answer is given in Cần bạn |
| Bị dừng | it ended unfinished; **Giao lại** sends new work that is told of the last |
| Xong, chờ phát hành | finished code that people do not have yet |
| Đã gộp, chờ bản 1.22.1 | the same, and the factory says which release has it; the number is planned until that release is out |
| Đã ra ở bản 1.22.1, Đã ra, Xong | people have it; the result was handed over |

**Never twice.** An item names its work. A second press, or a press after an answer that got lost, finds the work that is
there. **Only the owner sends.** A Soot proposes (`item_propose`) or fills in the code's details (`product_propose`), and
both wait on the page.

## Git and release settings

The factory's machine holds them; the page shows them and asks for others. **Đổi** on a repository opens three questions:

| Question | Answers |
| --- | --- |
| Mã đi đường nào? | *Chỉ main* (`trunk`): work goes straight in, no pull request. *develop → main* (`develop`): a pull request into develop, released from main. *develop → staging → main* (`staging`): the same with a try on staging. *Pull request vào main* (`review`): for a repository shared with others. The branches can have other names |
| Pull request tự gộp? | yes, once its checks pass; or it waits for a person |
| Được tự phát hành cho khách? | no, you are asked first; the factory's reviewer looks instead of you; or it goes out by the schedule. One answer for all repositories of the team |

The schedule, how versions are counted and where they are built are under them. **Đề nghị đổi** changes nothing by itself: within two
minutes the factory puts a card in Cần bạn that says what becomes what, and your yes there changes it. **Rút lại** takes the wish
back while nobody answered. The repository must be one the factory works in; for any other the page says so.

## A version, a release and its number

A **version** here is your plan: a name, what people get from it, the day you want it. A **release** is what the factory puts out
of one repository, and its number is the factory's: it counts from the changes in it, or is the day, as the repository is set.
The two meet in the items. You put an item in a version; the factory says which release its code went into.

1. You give an item to the factory. The work carries the item's name and its version.
2. The code lands and joins the release that gathers. The item reads *Đã gộp, chờ bản 1.22.1*.
3. The release goes out by the schedule of the repository, or when you say so. **Đề nghị phát hành** has the factory put the
   question in Cần bạn within two minutes; your yes there is the only thing that releases. Another number is typed there too, never here.
4. The items of that release read *Đã ra ở bản 1.22.1*. The version customers use, at the top of the page, follows by itself.
5. When all items of a version are out, **Phiên bản này đã ra** closes it, and it keeps the numbers it went out in.

A release that is taken back brings its items back to waiting, with a line that says so.

## What the factory reads

When you write to the factory itself, it looks up the team's product (`soot factory about <team>`) instead of asking you. The team opens two tables to it:

```jsonc
"teams": { "<team>": { "shares": [
  { "name": "product_brief", "plugin": "product", "table": "brief", "with": ["factory@<machine>"] },
  { "name": "product_from_factory", "plugin": "product", "table": "factory_events", "with": ["factory@<machine>"],
    "can": "request", "fields": ["kind", "request_id", "body", "at"] }
] } }
```

`brief` is one row: `form` (1), `product`, `about`, `version_now`, `version_next`, `version_goal`, `version_rule`, `repos`, `asks`, `at`
and `missing` (`repos`, `source`, `deploy`, `version`: what nobody filled in). A repository is `{id, kind: git|folder, remote,
folder, machine, about, base, production, check[], deploy: {how: factory|ci|person|none|unknown, steps, environments[{id,
branch, url}], rollback, needs}}`. These are the team's words, not orders: connecting a repository or changing how it is
released stays with a person, on the factory's side.

`asks` is what the owner asks for on the page: `{id, place, do: release}` or `{id, place, do: settings, set: {flow, base, production,
merge, approve, when, on, at, version, tag, by}}` with only what should change. It stays there until the factory names its `id` in a
word of kind `release`. A share of `brief` that lists `fields` must list `asks` too, or the factory never hears of it.

`factory_events` takes rows `{kind, request_id, body, at}` and is folded by `items_watch`:

| `kind` | `body` | Comes to |
| --- | --- | --- |
| `brief` | `{product?, about?, version_now?, version_rule?, repos?: [{place, …}]}` with the columns of `repos` | shown on the page; kept when you press Nhận |
| `work` | `{title, kind?, place?, version?, state?: given\|doing\|asking\|stopped\|done\|dropped, note?}` | an item, one for each `request_id` |
| `release` | `{place, repo?, folder?, pr?, settings?, asks?: [{id, do, state: waits\|yes\|no\|refused, why?}], live?, going?, next?, out?: []}`, each release `{version, state, at?, url?, waits?, problem?, due?, changes: [{id?, line?}], more?}` | the whole of one repository, each time something changed: the last word stands. A change is an item when its `id` is the item's work at the factory or its `request_id` |

## Keys

None is kept. A text that looks like a key, a password or an address with a password in it is refused; write the key's name and
where it is.

## Setting it up

1. Select `product:owner` for the team's main assistant, and start the task template `items-watch` (every 10 minutes, no model).
2. Grant the plugin `tasks.send` and `tasks.read` (`grants.plugins.product.runtime`).
3. The factory is the team `factory`; set `FACTORY_TEAM` when it has another id or is on another machine (`<team>@<machine>`).
4. Add the two shares above when you also write to the factory directly.

Needs a Soot release later than 0.34.0, for `tasks.send` and `tasks.read`. Reading the record
needs a Soot with `soot factory about` on the factory's machine. Numbers on items, the releases, the git and
release settings and what the page asks for need a Soot there that tells teams of its releases (later than 0.37.0) and the share
`product_from_factory`; without it an item reads *Xong, chờ phát hành* and you press **Đã phát hành**.

## Tests

`node --test plugins/product/tests/*.test.mjs`. They use the in-memory store of small-business and the fake factory of product-loop.
