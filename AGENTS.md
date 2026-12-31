# Soot Forge

Soot's plugin catalog and community plugins. Public naming follows
[Soot branding](https://github.com/2found/2agent/blob/main/BRANDING.md): **Soot Forge**.
The public discovery page lives at `trysoot.com/forge`, in the Soot website.

For finding or installing a plugin, follow [USAGE.md](USAGE.md). Read catalog
metadata first; never infer permissions from a catalog entry or installation.

- `catalog.json` is the hand-authored plugin catalog. Never put identities or team entries in plugin v1. `cards/` (how a plugin looks and what it gives) and `templates/` (teams to start from) are what the app shows; a new plugin needs a card and a logo (CONTRIBUTING.md). Bundled plugins live in `plugins/`;
  external entries pin a full Git commit and a repository-relative folder.
- Preserve `soot/v1`. A plugin is the folder `plugins/<id>/` (the folder name is the id): an optional `soot-plugin.json` `{name?, description?, keywords?, tools[], needs?, interface?, …}` and skills as `skills/<name>/SKILL.md` (frontmatter `name` = folder, plus `description`; the name is used as is, no plugin prefix). No `id`, `api_version`, `label` or `skills[]` keys. A plugin owns skills and tools and declares
  `needs`, never credentials, Soot identity, schedules or grants. `capabilities` and `use` are validation errors. Installing never executes scripts.
- Recurring work a plugin's README or manifest promises ships as a task template, `commands/<name>.md` with a `repeat`;
  `scripts/validate.mjs` warns when there is none. A template with `steps` needs a `wake_when`, or it never wakes a Soot.
- Every executable tool states `run.mode` (`read`, `write` or `repair`); a write tool is never `read`. Every tool that is not a read also states `effects`: `inside` (changes only this runtime), `outside` (reaches someone or something else), `session` (acts outside by steps the call does not show) or `money`. Work a person marked "ask first" runs, holds or closes the tool by that word. No tool sets `run.env` (inherited names go in `needs.env`). Each `{{cred:NAME}}` is declared in `needs.credentials` with `title`, `description` and `from` (`operator`, `workspace`, `data_pool` or `env:VAR`), and each declared one is used. An interface `view_tool` is a read tool. `checkPluginModel` in `scripts/catalog.mjs` enforces it. A runtime `plugins_dir` (a workspace library) loads and installs at most 32 plugins and a Soot selects at most 32; the Forge `plugins/` directory is a catalog source, not a library, and is not bound by it.
- No sibling checkout dependencies, secrets, checked-in binaries or runtime data.
  Runners decode the public soot/v1 envelope without private runtime dependencies.
- A plugin with a mini app has sample data in `tests/preview.mjs`; look at every change to its page with `soot miniapps preview plugins/<id>` and pass `soot miniapps check plugins/<id>` ([CONTRIBUTING.md](CONTRIBUTING.md#a-plugin-with-a-mini-app)).
- Run `node --test scripts/*.test.mjs`, `node scripts/validate.mjs`, and the Go
  race tests in each changed runner. Full validation uses `--soot <binary> --remote`.
- Approved version changes update package.json and both lockfile mirrors; push
  main for one check/tag/build/publish pipeline ([RELEASE.md](RELEASE.md)). Catalog version is the schema
  version. Unchanged versions check only; published tags/assets never move.
- Release archives contain one plugin root, with deterministic bytes and SHA-256.
  Release/push/deploy requires an explicit user instruction.

UI uses `@tofound/ui` and Soot semantic tokens; public website source ownership
is governed by that repository's `web/AGENTS.md`.
