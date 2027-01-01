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
- **Tài liệu**, a page of its own beside this one: what assistants read when they answer customers. See [below](#documents).
- **Kho mã.** Each repository or folder with its git and release settings, its address, the checks, who deploys it and how, where
  it runs, how to go back, and the names of the keys it needs. A product with no code skips this.

| An item reads | Means |
| --- | --- |
| Đề xuất | the assistant put it forward; nothing was sent |
| Chưa giao | yours to send |
| Xưởng đang làm | the factory has it |
| Xưởng hỏi bạn | the factory waits for you; the answer is given in the task that asks |
| Bị dừng | it ended unfinished; **Giao lại** sends new work that is told of the last |
| Xong, chờ gộp | finished code whose pull request is still open, or that waits to be merged |
| Xong, chờ phát hành | finished code that people do not have yet |
| Đã gộp, chờ bản 1.22.1 | the same, and the factory says which release has it; the number is planned until that release is out |
| Đã ra ở bản 1.22.1, Đã ra, Xong | people have it; the result was handed over |

**Merged or not, with the proof.** An item whose code went to a repository on GitHub shows its pull request, on its line and
when it is opened: waiting, merged, or closed. A repository without GitHub has the commit on its branch instead. Both are what git
and GitHub say, never the worker's word. A version is not ready while a pull request of it is open, and an item whose pull request
somebody closed comes back to you as *Bị dừng*.

**Never twice.** An item names its work. A second press, or a press after an answer that got lost, finds the work that is
there. **Only the owner sends.** A Soot proposes (`item_propose`) or fills in the code's details (`product_propose`), and
both wait on the page.

## From a wish to a release

1. **Nối với xưởng**, once: the page says what is missing between this team and the factory, and one press writes it to the Lead.
2. **Nối kho mã**: an address, a folder of the factory's machine, or *Chưa có mã, tạo kho mới*. A task that waits for you, one yes. The page
   says when it is downloading, connected, or could not be fetched and why, with **Tải lại**.
3. Type what is wanted. **Nhờ trợ lý viết rõ** has the team's assistant fill in how it is now, how it should be and how to tell it is
   done; what only you can decide it asks under the form.
4. **Lưu và giao xưởng**. A question or a plan that needs you is in the task that asks, and the item says so.
5. The work lands and gathers for a release, by the settings below. The release goes out with your yes or by itself, as you set it.
6. The item reads *Đã ra ở bản …*, and the version closes by itself with its last item.

**Gỡ khỏi xưởng** lets a repository go: a downloaded copy is deleted on the factory's machine, your own folder never. Files copied into
each job, library installs and cleaning up copies are in the Soot app; the page has a button that opens them.

## Documents

**Tài liệu** is the second page of the tab. It shows the collections of the machine's shared
[data pool](../data-pool/README.md) that the serving Soot may read, and the owner writes there.

- **A question with no answer.** What a customer asked and no document says goes to the
  [librarian](../librarian/README.md), which looks it up in the sources and asks the team that builds the product. What neither
  could tell it leaves here with `document_ask`, once a subject, with how often it was asked. **Viết câu trả lời** makes
  the document and closes the question. While one is open, the card of the watch says so.
- **Write, or take a web page.** A text of up to 12 KB, one subject each, or an address whose text is fetched and can be
  fetched again. Saved is read at once by every assistant that reads the collection; the page says whether customers hear it.
- **Try it.** The search takes a customer's own words and ranks as the assistants' search does.
- **Two people at once.** A save over a document somebody changed meanwhile is refused and the text stays in the form.
- **Chat khách** ([live-chat](../live-chat/README.md)) has a link here: `soot://miniapp/documents`.

To set up: allow the plugin the key `DATA_POOL` (the machine's own pool; nothing is typed) and `PATH`. On one computer the
team's own collection can be edited at once; for a shared one, or a pool on a service, give the Soot that serves the page write on it. Only the page writes: a model is refused by `documents_action`.

## Git and release settings

The factory's machine holds them; the page shows them and asks for others. **Đổi** on a repository opens three questions:

| Question | Answers |
| --- | --- |
| Mã đi đường nào? | *Chỉ main* (`trunk`): a pull request into main, released from main too. *develop → main* (`develop`): a pull request into develop, released from main. *develop → staging → main* (`staging`): the same with a try on staging. *Pull request vào main* (`review`): for a repository shared with others. The branches can have other names. A repository that is not on GitHub has no pull requests: finished work becomes a commit on the branch work goes to |
| Pull request tự gộp? | yes, once its checks pass; or it waits for a person |
| Được tự phát hành cho khách? | no, you are asked first; the factory's reviewer looks instead of you; or it goes out by the schedule. One answer for all repositories of the team |

The schedule, how versions are counted, where they are built and the commands that must pass before work goes in are under them. **Đề nghị đổi** changes nothing by itself: within two
minutes the factory makes a task for you that says what becomes what, and your yes there changes it. **Rút lại** takes the wish
back while nobody answered. The repository must be one the factory works in; any other has a button to connect it.

Whoever works outside the factory reads these settings in `RELEASE.md` of the repository. While the file does not have them, **Ghi vào
RELEASE.md** gives the factory a small item that writes them there, through the same checks and pull request as all work.

## A version, a release and its number

A **version** here is your plan: a name, what people get from it, the day you want it. A **release** is what the factory puts out
of one repository, and its number is the factory's: it counts from the changes in it, or is the day, as the repository is set.
The two meet in the items. You put an item in a version; the factory says which release its code went into.

1. You give an item to the factory. The work carries the item's name and its version.
2. The code lands and joins the release that gathers. The item reads *Đã gộp, chờ bản 1.22.1*.
3. The release goes out by the schedule of the repository, or when you say so. **Đề nghị phát hành** has the factory put the
   question in a task that waits for you within two minutes; your yes there is the only thing that releases. Another number is typed there too, never here.
4. The items of that release read *Đã ra ở bản 1.22.1*. The version customers use, at the top of the page, follows by itself.
5. When everything in a version is made, the version itself offers **Đề nghị phát hành**: one press asks for the next release of every
   repository that has some of it, each with its own task that waits for you. It says how many other changes go out along with it. A repository
   that releases on a schedule may take a finished part out earlier; the version says so.
6. When all items of a version are out it closes by itself, and keeps the numbers it went out in. **Mở lại** opens it for more. Work whose
   release the factory never told of is closed with **Phiên bản này đã ra**.

A release that is taken back brings its items back to waiting, with a line that says so, and opens their version again.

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
merge, approve, when, on, at, version, tag, by, check}}` with only what should change (`check` is a command a line, `none` for no command).
Of the repositories themselves it is `{id, place, do: connect, source?}` (an address or a folder; none asks for a new repository),
`{id, place, do: remove}` or `{id, place, do: pull}`. It stays there until the factory names its `id` in a
word of kind `release`, or `factory` for these three. A share of `brief` that lists `fields` must list `asks` too, or the factory never hears of it.

`factory_events` takes rows `{kind, request_id, body, at}` and is folded by `items_watch`:

| `kind` | `body` | Comes to |
| --- | --- | --- |
| `brief` | `{product?, about?, version_now?, version_rule?, repos?: [{place, …}]}` with the columns of `repos` | shown on the page; kept when you press Nhận |
| `work` | `{title, kind?, place?, version?, state?: given\|doing\|asking\|stopped\|done\|dropped, note?}` | an item, one for each `request_id` |
| `factory` | `{places: [], asks?: [{id, do, state, why?}]}` | the factory listens; `places` are all its repositories of this team, and one that is not among them any more leaves the page |
| `release` | `{place, repo?, folder?, state?: ready\|cloning\|failed, why?, fetched?, pr?, settings?, asks?: [{id, do, state: waits\|yes\|no\|refused, why?}], live?, going?, next?, out?: []}`, each release `{version, state, at?, url?, waits?, problem?, due?, changes: [{id?, line?}], more?}` | the whole of one repository, each time something changed: the last word stands. A change is an item when its `id` is the item's work at the factory or its `request_id` |

## Keys

None is kept. A text that looks like a key, a password or an address with a password in it is refused; write the key's name and
where it is.

## Setting it up

The page checks these and **Nhờ Lead nối giúp** asks for what is missing. By hand:

1. Select `product:owner` for the team's main assistant, and start the task template `items-watch` (every 10 minutes, no model).
2. Grant the plugin `tasks.send` and `tasks.read` (`grants.plugins.product.runtime`).
3. The factory is the team `factory`; set `FACTORY_TEAM` when it has another id or is on another machine (`<team>@<machine>`).
4. Add the two shares above: without them the factory hears nothing this page asks for, and the page hears of no release.

Needs a Soot release later than 0.34.0, for `tasks.send` and `tasks.read`. Reading the record
needs a Soot with `soot factory about` on the factory's machine. Numbers on items, the releases, the git and
release settings and what the page asks for need a Soot there that tells teams of its releases (from 0.37.0) and the share
`product_from_factory`; without it an item reads *Xong, chờ phát hành* and you press **Đã phát hành**.

## Tests

`node --test plugins/product/tests/*.test.mjs`. They use the in-memory store of small-business and the fake factory of product-loop.
