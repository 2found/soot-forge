# Data pool console

The human interface for the [data-pool](../data-pool/README.md) plugin: the
**Kho tài liệu** mini app (en: *Library*), a tab under the app's Data area. The
manifest declares it in `interface.miniapps` (id `library`, slot `data.tab`,
access `operator`, bundle `page/`, `provides: ["knowledge"]`). Two tools,
`view` (read, the mini app's query `view`) and `action` (write, its action
`act`), forward to the data-pool service through the
`soot tool-forward` form; no binary is built or shipped here.

**Requires a Soot with plugin mini apps (soot-pages v2).** An older Soot refuses
this manifest as an unknown field (`interface.miniapps`); a Soot with mini apps
refuses the retired `interface.pages` of Forge 0.11.24 and earlier.

Select it only for a conversational Soot that is a namespace manager in the host
binding. It needs the operator's `DATA_POOL_UI` credential (`needs.credentials`),
a token distinct from the Soot's agent token and scoped to
`data-pool-console_view` and `data-pool-console_action`; see
[the shared service](../data-pool/docs/shared-service.md) and the
[interface contract](docs/app-interface.md). Installing the plugin grants nothing
and opens no database.

## The page

`page/` is a static bundle: `index.html`, `app.css` and one classic script
`app.js`, built from the ES modules in `page/src/` by `page/tests/build.mjs`
(deterministic; the tests fail when `app.js` is stale). The app
frames it with `sandbox="allow-scripts"` under `connect-src 'none'`, so the page
never fetches: every read and write goes through the app's kit
(`_kit/miniapp.js`: `soot.view`, `soot.run`), and its body is the data-pool `{kind, input}` body in [the contract](docs/app-interface.md).

- Collections: list, open, create, delete (inline confirm).
- Documents: paged list, fuzzy search, add text, import a public URL, read in
  chunks, edit, delete. Every edit and delete carries the `generation` and
  `expected_revision` the person read.
- Conflict: the draft stays. View the latest, copy your version, or save over
  the latest.
- Lost answer: the page says the outcome is unknown, then resends the same
  `request_id` (the service answers with the earlier receipt, so nothing is
  saved twice) or checks it with `view` kind `status`.
- First document: with no collection yet, one form takes the title, the text and who reads it (every assistant, also those
  that answer customers, or only the Lead; nothing is chosen for the person), makes the collection *Tài liệu chung* and saves
  the document into it. After every save the page says who can read it, with one press to open it to the rest.
- Public: a switch (*Cho mọi trợ lý đọc*, manager only; the service refuses anyone
  else) on the collection's access tab. Turning it on asks first, because the
  reserved `knowledge` reader that answers customers can then search and read
  every document in it; turning it off does not. It sends one `pool_update`
  with the `generation` and `expected_policy_revision` the person read.
- Read access: shown read-only. A grant to one Soot is asked of the
  Lead; a page grants nothing.
- Activity: bounded and paged.
- Recovery: only `{request_id, kind, action, pool, at}` goes to
  `sessionStorage`, never document content. Inside the app's opaque-origin frame,
  storage is unavailable; the page then says so and asks the person not to
  reload until the request is checked.

Develop and check it locally (never against a live host):

```sh
node page/tests/build.mjs            # rebuild app.js after editing src/
node --test page/tests/page.test.mjs
node page/tests/serve.mjs <kit folder> 8765       # fake app + in-memory pool at /host/host.html
```

`page/tests/` is not shipped: release archives leave out `tests/` folders and `*.test.mjs`.
