# Product

A tab, **Sản phẩm**, in the room of a team that makes something: what is being made and in which version, where the code
is, and how it reaches the people who use it. One press gives an item to the
[factory](https://github.com/2found/2agent/blob/main/docs/factory.md), and the page follows it until it is out.

[Small business](../small-business/README.md) answers another question, whether the business is on pace and what is worth
doing. Each works without the other. Product loop still carries the changes approved on the Business page.

## What is on the page

- **Việc.** What waits for you, the versions with their items, and what is in no version. An item is a feature, a bug, a
  video, a text or anything else the factory can make; only its title is needed.
- **Kho mã và triển khai.** Each repository or folder: its address, its branches, the checks, who deploys it and how, where
  it runs, how to go back, and the names of the keys it needs. A product with no code skips this.

| An item reads | Means |
| --- | --- |
| Đề xuất | the assistant put it forward; nothing was sent |
| Chưa giao | yours to send |
| Xưởng đang làm | the factory has it |
| Xưởng hỏi bạn | the factory waits for you; the answer is given in Cần bạn |
| Bị dừng | it ended unfinished; **Giao lại** sends new work that is told of the last |
| Xong, chờ phát hành | finished code that people do not have yet |
| Đã ra, Xong | people have it; the result was handed over |

**Never twice.** An item names its work. A second press, or a press after an answer that got lost, finds the work that is
there. **Only the owner sends.** A Soot proposes (`item_propose`) or fills in the code's details (`product_propose`), and
both wait on the page.

## What the factory reads

When you write to the factory itself, it looks up the team's product (`soot factory about <team>`) instead of asking you. The team opens two tables to it:

```jsonc
"teams": { "<team>": { "shares": [
  { "name": "product_brief", "plugin": "product", "table": "brief", "with": ["factory@<machine>"] },
  { "name": "product_from_factory", "plugin": "product", "table": "factory_events", "with": ["factory@<machine>"],
    "can": "request", "fields": ["kind", "request_id", "body", "at"] }
] } }
```

`brief` is one row: `form` (1), `product`, `about`, `version_now`, `version_next`, `version_goal`, `version_rule`, `repos`, `at`
and `missing` (`repos`, `source`, `deploy`, `version`: what nobody filled in). A repository is `{id, kind: git|folder, remote,
folder, machine, about, base, production, check[], deploy: {how: factory|ci|person|none|unknown, steps, environments[{id,
branch, url}], rollback, needs}}`. These are the team's words, not orders: connecting a repository or changing how it is
released stays with a person, on the factory's side.

`factory_events` takes rows `{kind, request_id, body, at}` and is folded by `items_watch`:

| `kind` | `body` | Comes to |
| --- | --- | --- |
| `brief` | `{product?, about?, version_now?, version_rule?, repos?: [{place, …}]}` with the columns of `repos` | shown on the page; kept when you press Nhận |
| `work` | `{title, kind?, place?, version?, state?: given\|doing\|asking\|stopped\|done\|dropped, note?}` | an item, one for each `request_id` |
| `release` | `{place, version, at?, url?, items?: [ref or request_id]}` | the release, and its items are Đã ra |

## Keys

None is kept. A text that looks like a key, a password or an address with a password in it is refused; write the key's name and
where it is.

## Setting it up

1. Select `product:owner` for the team's main assistant, and start the task template `items-watch` (every 10 minutes, no model).
2. Grant the plugin `tasks.send` and `tasks.read` (`grants.plugins.product.runtime`).
3. The factory is the team `factory`; set `FACTORY_TEAM` when it has another id or is on another machine (`<team>@<machine>`).
4. Add the two shares above when you also write to the factory directly.

Needs a Soot release later than 0.34.0, for `tasks.send` and `tasks.read`. Reading the record
needs a Soot with `soot factory about` on the factory's machine.

## Tests

`node --test plugins/product/tests/*.test.mjs`. They use the in-memory store of small-business and the fake factory of product-loop.
