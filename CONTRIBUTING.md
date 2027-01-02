# Share a plugin through a pull request

Fork `2found/soot-forge`, make your changes and open a GitHub pull request.
Choose a stable lowercase plugin ID. The ID must match `soot-plugin.json`; changing it
creates a different plugin. Metadata must describe the skills and tools the plugin actually
contains, dependencies the user must prepare, and the credentials it declares in `needs`.

## 1. Bundle the plugin here

Place `soot-plugin.json`, skills, tools and a README in `plugins/my-plugin/`, then add:

```json
{
  "id": "my-plugin",
  "name": "My plugin",
  "description": "A concrete description of what the plugin does.",
  "tags": ["research"],
  "source": { "kind": "bundled", "path": "plugins/my-plugin" }
}
```

Use the [Soot plugin authoring guide](https://github.com/2found/2agent/blob/main/docs/authoring-plugins.md).
A plugin is the folder `plugins/<id>/` (the folder name is the id). `soot-plugin.json` holds `name`, `description`, `tools`, optional `needs` and `interface`, with no `id`, `api_version`, `label` or `skills`; skills are `skills/<name>/SKILL.md` with frontmatter `name` (= folder) and `description`; `capabilities` and `use` are rejected. Paths stay inside the plugin. No symlinks, secrets,
vendored dependencies, compiled binaries or runtime state. Tools are installed
as source; explain how to prepare their executable on the user's platform.
Plugins own skills/tools, not the Soot's soul, mission, schedules or host grants.
Every executable tool states `run.mode` (`read`, `write` or `repair`); a tool named like a change is not `read`. A tool that is not a read also states `effects` (`inside`, `outside`, `session` or `money`). No `run.env`: inherited names go in `needs.env`.
Every `{{cred:NAME}}` is declared in `needs.credentials` (`title`, `description`, `from`: `operator`, `workspace`, `data_pool` or `env:VAR`) and every declared credential is used. A mini app names what it reads in `data.queries` (each a read tool) and what its buttons do in `data.actions`.

## 2. Link an external GitHub repository

Keep your source where it already lives. Add metadata and a **full 40-character
commit SHA** (not `main`, a tag or `HEAD`):

```json
{
  "id": "my-plugin",
  "name": "My plugin",
  "description": "A concrete description of what the plugin does.",
  "tags": ["research"],
  "source": {
    "kind": "github",
    "repository": "your-name/your-repository",
    "path": "plugins/my-plugin",
    "ref": "REPLACE_WITH_A_FULL_REVIEWED_COMMIT_SHA",
    "version": "1.2.3"
  }
}
```

The folder must be publicly fetchable and contain `soot-plugin.json` declaring the
same ID. You must have permission to redistribute its source in Forge release
archives; document its license in the plugin. Updating the plugin is another PR
changing the pinned commit and `version`. `version` is the stable SemVer of the
release the commit belongs to; the repository must have a tag `v<version>` at
exactly that commit, which CI checks. The 2build entry in `catalog.json` is a real example.
The installer uses `https://github.com/owner/repo/tree/<commit>/plugins/my-plugin`.

## A plugin that moved into the Soot runtime

What explains or operates a Soot runtime feature ships with the runtime, so it
cannot drift from the binary; business and domain knowledge stays here. When a
plugin moves into the runtime, its entry stays listed and installable for older
runtimes, marked:

```json
{ "id": "my-plugin", "name": "My plugin (deprecated)", "stability": "deprecated", "runtime_provides": "0.22.0", … }
```

`runtime_provides` is the first Soot runtime version that carries the plugin; that
runtime ignores an installed copy, and a preset or team template that still lists
it gets the runtime's. When only some skills move, the plugin stays live and names
them: `"runtime_skills": {"coordinator-mail": "0.22.0"}` (each must be one of its
own skills). Do not change a deprecated copy: change the runtime's. Remove the
entry and its folder once no supported runtime predates `runtime_provides`, and add
the id to `RUNTIME_PLUGINS` in `scripts/catalog.mjs` so presets and templates can
still select it; the old `soot`, app and lead plugins (now `desktop-app`, `machine-lead`) went this way (runtime ≥ 0.22.0).

## Cards and team templates

What the Soot app shows before a person installs anything. Both are words and drawings: they grant nothing.

- **A plugin's card** is its entry in `cards/plugins.json` and `cards/logos/<id>.svg`. `line` says what it does for
  the person; `gives` lists what they get, two to four; `jobs` names every command that can repeat; `group` is its shelf.
  Write `vi` and `en`. The order of the entries, in the cards and in `catalog.json`, is the order in the app.
- **The shelves** are `cards/groups.json`, in order. One with `machine: true` serves the whole computer and is not
  offered to a team.
- **What a plugin asks for is never written by hand.** The build reads it from the manifest into the card's `facts`: what
  it needs from the host, whether it runs outside the sandbox, the tab it brings. The app shows them before the person
  presses, and that press grants no more than they say.
- **A logo** is 48 by 48: a rounded square in one colour and a white mark. Shapes only: no script, text, style,
  picture or link. The app shows it as an image from 20 px up, so keep the mark simple.
- **A team template** is `templates/<id>.json` and `cards/logos/team-<id>.svg`. `order` is its place in the list; `gives` reads as in a
  card; `jobs` are the recurring tasks it brings, each with `run`, the command it is made from (`voc/digest-daily`): the app starts them with the team; `setup` is what the app asks once the team is there, in order: `documents`, `task`, `channel` or
  `connection` (its words and plugins are asked for without being named), each with its `why`, and `optional: true` when the team works without it. `team` is what a team
  file holds. A team is one product with every plugin it needs: a template never stands for one kind of job (support,
  sales, finance). Write a blank such as `(tên sản phẩm)` where the person's own words go.
  When a blank is also a plugin's team setting, name both in `answers`, so the person types it once.
- **A template for a newer Soot.** When one of its plugins asks for a runtime scope that is not in `KNOWN_SCOPES`
  (`scripts/cards.mjs`), the build lists the template under `later` in `cards.json`: a Soot that lacks the scope never offers it.
- **Parts of a template** (`parts`, 2 to 8) are what a person may leave out when they make the team. A part has an `id`, a `name`, a `line`, and
  names what goes with it: `soots`, `plugins`, `sections` (`<assistant>/<heading>`, a `## ` heading of that assistant's mission), `jobs`, `setup`,
  `try`. What several parts name goes only when all of them are left out; what none names always stays.
  `"off": true` leaves a part unticked until the person wants it: tick what a new owner needs on the first day.
- **The first thing a team does** (`start`): the app asks for `blank`, a link, on the form, and once the team is made says `line` to it in
  the person's name, with the link in place. The team answers in its chat. `part` names the part it needs; without that part nothing is said.

`node scripts/plugin-table.mjs` writes the table of plugins in README.md from the cards and manifests.
`node scripts/validate.mjs` checks all three. A release turns them into `cards.json` and one `<id>_<version>.sootteam` each.

## A plugin with a mini app

Bring sample data in `tests/preview.mjs`, so anybody can look at the screen and check it without Soot. It is never
part of a release archive. Each case is one state of the screen; `empty` and `full` are required.

```js
export const cases = {
  empty: () => ({ tool, input }) => ({ orders: [] }),
  full: async () => {
    const world = await makeWorld();          // each time the page opens, a new one
    return ({ mode, name, tool, input, context }) => world.call(tool, input, context);
  },
};
```

A thrown error with a `code` is a refusal the page is told; one without is a fault. `undefined` for a query that is
Soot's own (approvals, attention) reads as empty. Use the plugin's own tools over the fake store its tests have.

```sh
soot miniapps preview plugins/<id>                     # look at it; it loads again on every edit
soot miniapps check plugins/<id> --shots /tmp/shots    # every case, wide and phone, light and dark; exit 1 on a problem
```

## Review and checks

Run `node --test scripts/*.test.mjs` and `node scripts/validate.mjs` locally.
For the full check, use `node scripts/validate.mjs --soot /path/to/soot --remote`.
CI fetches linked source at the reviewed SHA and validates its tree against
the exported public plugin schema. The optional local --soot check additionally
uses the official Soot installer against a temporary library. It never executes a plugin's
tools or dependency scripts and has read-only repository permissions.

PR checks reject duplicate IDs, duplicate skill or tool names, unknown metadata fields, moving external refs,
unsafe folder paths, symlinks, oversized trees, missing skills and mismatched
manifest IDs. Authoring validation uses the exported generated Soot schema, not another
handwritten schema. The official installer remains the semantic authority.

Before accepting a PR, review the source, attribution/license, dependencies,
effects and credential requirements. Inclusion is discovery, not a security
certification or permission grant. The user remains responsible for selecting
plugins and granting `needs`.

## Maintainer release

Push a stable `vX.Y.Z` tag only after validation. The release workflow builds
deterministic source archives for every catalog entry, records `SHA256SUMS` and
uploads them to the matching GitHub release. Soot verifies GitHub's SHA-256
asset digest at creation. Preserve the default plugin IDs required by General;
release Forge before a Soot binary whose defaults reference it.

The website consumes a generated catalog snapshot from this file. Refresh it
with the Soot website's `sync:forge` command after catalog changes; its build
does not read another checkout or make remote requests.

## Automated releases

The release version lives in `package.json` and `package-lock.json`. Update both
and push main; the release workflow calls catalog/runner checks once, tags only
a verified new version, builds deterministic archives and publishes docs and
download metadata in that same run. Keep the catalog schema version separate.
