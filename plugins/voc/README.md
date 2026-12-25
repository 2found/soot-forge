# voc: voice of the customer and the feedback desk's ledger

A support team's feedback desk selects this plugin. It keeps two tables:

- `voc`: one identity-free row per note (`product`, `kind`, `summary`, `created`). A support team may share it
  with another team (`team.<team>.shares`, fixed fields), for example an analyst who ranks it weekly.
- `ledger`: the desk's private ledger, one row per `FB-…` note with the contact the customer left. Never shared.
  Operators read it in Nest under Data › Tables (read-only there).

The desk follows the `desk-ledger` skill. Storage version 3 adds `ledger`; `voc` and `voc_record` are unchanged
from earlier versions.

## Tools

| Tool | Mode | What it does |
| --- | --- | --- |
| `voc_record` | write | One identity-free voc row (POSIX sh, `tools/voc-record`; needs `curl` and `jq`). `ledger_file` writes the voc row itself, so a desk calls it only when `ledger_file` says the voc write failed. |
| `ledger_file` | write | Files one note: inserts the row, or updates the row of a re-sent note. Writes its voc row once, from `theme`, scrubbed. Routes and closes the row by the rules below. Answers `founder_need` for the run's single `report_blocker`. |
| `ledger_update` | write | Changes one row by `ref`: `status` done/open, a dated `note`, `tags`, `severity`, `answered`, `decision`. A changed decision or answer re-routes the row. |
| `ledger_merge` | write | Closes up to 50 rows already in the ledger onto `ref`, the oldest row of the same issue, which counts them and keeps one line for each. Checks every ref first; a row that waits for the founder merges only onto one that also does. Safe to rerun. |
| `ledger_query` | read | Rows (brief; `full` adds contact and detail) and counts by kind, product, route and status. Filters: ref, status, route, kind, severity, product, day/`today`, day range, `since_days`. |
| `ledger_sweep` | write | Tool-only, no model: routes and closes open rows by the rules. Idempotent. Answers `quiet` when nothing changed, and `notify: false`, so a schedule never wakes a model for it. |
| `ledger_import` | write | One-time, tool-only: copies an old desk table's rows from inline `rows` (or from `voc/ledger-import.json` in the Files, emptied afterwards, when the call holds the `files.write` scope), skips refs already present, closes and routes them by the rules. Safe to rerun. |

The ledger tools need Node.js 22 or newer on the host. A refused call exits 1 with `{"error":{code,message}}`: the
runner contract's decided refusal, which the model reads and a schedule records as a failure.

### Settings

- `VOC_TIMEZONE` (`needs.env`, optional): the IANA time zone whose calendar day a note is filed under and `today`
  means, for example `Europe/Berlin`. Unset means UTC. An unknown zone is refused (`invalid_config`). Set it in the
  runtime's environment and grant it: `"grants": {"plugins": {"voc": {"env": ["VOC_TIMEZONE"]}}}`.
- The plugin declares no runtime scope. Released Soot runtimes (0.29.3) refuse a plugin that names `files.write`, so
  this version leaves it out and `ledger_import` takes its rows inline; its file route works only for a call that
  holds that scope.

## Rules (`tools/lib/rules.mjs`)

- **Route.** `founder` when `decision` is `money`, `account` or `policy`, or when the note is a lead who left a
  contact (a sale counts as money). `engineering` for any other `bug`, whatever its severity. `digest` for everything
  else.
- **Close.** An open row closes when the customer already got the full answer (`answered`) and the row is not a
  founder item. A repeat (`same_as`) closes onto its original, and the original's `repeats` goes up. The rules never
  reopen a row; only `ledger_update status: open` does.
- **Engineering backlog** is the voc row with kind `bug`. Whoever reads the voc table ranks repeated bugs into
  product work; no bug becomes a founder need on its own.
- Stored words are kept as the first ledgers wrote them, so existing rows need no migration: severity `cao` (high) /
  `thuong` (normal), `chung` for a note about no single product (the id `voc_record` also falls back to), answered
  `answered` / `partly-answered` / `unanswered`.

## Schedule the sweep

The templates in `commands/` are ready to pick in the app or for the Lead to propose: `ledger-sweep` (hourly, no
model), `digest-daily` (18:00, only on a day with a note) and `feedback-week` (Monday). The sweep by hand:
Give the desk an hourly tool-only repeat with no `wake_when`: recipient `soot:<desk id>`, tool `voc` /
`ledger_sweep`, input `{}`, cron `20 * * * *`. The `support` team template carries it as `desk-sweep`.

## Moving a desk from a `data` table onto the ledger (operator, once)

Before this ledger, the support template's desk kept its log in a soot-level table `support` with the `data` tool.
To carry those rows over:

1. Update the plugin (storage version 3 adds `ledger`) and restart.
2. On the runtime's machine, from this plugin's folder:
   `SOOT_API_TOKEN=<operator token> operator/ledger-export --url http://127.0.0.1:7788 --scope soot:<desk id> --dry-run`.
   The dry run prints the counts, including how many open rows the import will close. Then
   `... --scope soot:<desk id> --stdout > ledger-import.json` writes `{"rows": [...]}`, the import's input (it holds
   customer contacts: keep it on that machine and delete it after step 3).
3. Run the import once: a one-off tool-only task of `soot:<desk id>` with tool `voc` / `ledger_import` and that file
   as its input (at most 500 rows per call; rerunning skips refs already imported). Check `ledger` in Nest.
4. Point the desk's mission at the `desk-ledger` skill and add the sweep above.

## Tests

```bash
node --test plugins/voc/tests/*.test.mjs   # ledger tools against an in-memory store, plus the sh checks of
                                         # tools/voc-record and operator/ledger-export against a fake curl (needs jq)
```
