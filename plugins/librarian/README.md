# Librarian (Thủ thư)

Keeps a product's public knowledge correct and complete. A Soot that answers visitors
looks facts up in the **public pools** of the data pool (`knowledge_search`). When a
fact is missing, the runtime hands the gap to one Soot, the librarian, which researches
it in sources you trust and writes it into the pool with its source and revision. The
next visitor gets the answer; nobody edits a page by hand.

```
visitor ─▶ Soot ──knowledge_search──▶ public pool ◀── data-pool_write ── librarian
              └── knowledge_gap (runtime) ───────────▶ librarian ◀── web_fetch (trusted sources)
                                                          └── ask (Cần bạn), only when stuck
```

| Skill | What it decides |
| --- | --- |
| `librarian` | One gap, one fact: one task per gap key, check the pool, research (`/llms.txt` and docs, then the repository README, docs and CHANGELOG, then the website), ask a person only when sources are missing or disagree, write with a stable id, `source` and `expected_revision`, close the task with the document id. Never private or contact data in a public pool. |
| `librarian-refresh` | On a recurring task, re-read the trusted sources kept in the librarian's memory and update only the documents that changed, with the revision it read. Reports what changed. |
| `team-first-read` | When a person gives their site's address to a new team: reads up to six pages, saves them as the team's documents, and answers once with three customer questions, what the site does not say, a draft post and three things worth doing. |

The plugin has no tools of its own: it uses `data-pool_*` (write), `task`, `ask` and the
`research` plugin's `web_fetch` / `web_search`. With the [product](../product/README.md) plugin on the
same Soot it also leaves what no source says on the owner's page **Tài liệu** (`document_ask`). Name the
team that builds the product in `MISSION.md` and it asks that team before it asks the owner. It names no
product.

## Set up

1. **Give it to one member of the team**, with `data-pool` and `research`. That member is the team's
   librarian: the runtime hands it the gaps of its teammates and it writes in the team's own collection,
   which every team has on one computer. Nothing is granted or declared. When the whole team has the plugin,
   the librarian is the member whose own limit (`only`) names it, else the coordinator. `soots/librarian/`
   holds instructions to start from.
2. **Say where the facts are:** the trusted sources in its `MISSION.md`, and the same list in its `soot` memory
   (`source.<name>`: url, pool, document ids), where the refresh reads it.
3. **Turn on the two repeats** `gaps-sweep` (Monday and Thursday) and `sources-refresh` (Monday) in the app, or let your
   Lead propose them.
4. **Let the team read:** `"knowledge"` in its `plugins`. It reads its own collection first, then the public ones
   everybody shares; `"knowledge:pools=a,b"` (at most 4) narrows it.

It must be a Soot of this host with conversations on, not archived and not one that answers visitors.

**A Soot without a team, several teams on one collection, or a pool on a service of its own** need the steps by hand:
make a pool and mark it public (`data-pool_manage` `pool_update` `public:true`), grant the librarian write on it, and name it in
`deployment.json` ([`deployment.fragment.json`](deployment.fragment.json): `data_pool.librarian`), which takes the gaps of every Soot whose team
has no librarian. **Never mark the `data_pool.feedback` pool public**: it holds visitors' notes. The fragment's `recurring` list shows the two
repeats as bodies of `POST /v1/workspace/tasks`; use one way, not both.

Binding secrets (a service token, a `DATA_POOL` credential) are entered on the host, not
in this repository.

## What it writes, and what it does not

One fact per document, with a stable id, a `source` URL and the date it was read. Stable
ids make a correction an update, not a second copy. It does not write: private or contact
data, anything it did not read or hear, product facts into memory or files, or changes to
who may read a pool.

## Evals

[`evals/librarian/`](evals/librarian/README.md): four cases: a gap written with source,
nothing found so it asks, contact data refused, and a repeated gap that adds to its task.

```sh
node --test tests/plugin.test.mjs
```
