# crm: a micro-CRM for a team that sells to people it gets to know

The people a team is trying to help buy, the ways they agreed to be reached,
one deal each with a stage and a next step, and a timeline of every touch.
Everything belongs to the team, which is the product. A shop whose customers
buy once does not need it; add it when somebody follows leads up.

It is a passive record: event → Soot → CRM tool. Saving a
contact sends nothing and starts no run. Work happens because a deal's next
step comes due and a tool-only recurring task wakes a Soot.

## Why a plugin, and not memory, files, workspace tables or the data pool

| Need | Memory | Files | Workspace `data` | Data pool | `crm` |
| --- | --- | --- | --- | --- | --- |
| "Every open deal with a step due today" | no (recall, not query) | no | yes, if every Soot agrees on a schema | no (documents) | `followups_due` |
| One person across chat, email, Telegram, product account | per principal only | no | no identity rules | no | exact identity keys, one owner each |
| Consent decides what is stored | no | no | no | no | enforced by the tool |
| Erasure of a signed-in person | yes | no | no principal column | no | `principal` on every table |
| Same stages and rules for every Soot | prompt | prompt | prompt | prompt | enforced by `deal_update` |

Memory stays for what a Soot learned about a person (`user` bank); the data
pool stays for shared documents; Knowledge stays for product facts and prices.
The CRM never copies a price, a plan or an account's payment state: that is
the product's data, read through the product's own tools.

## Tables (`plugin:crm`)

| Table | Holds |
| --- | --- |
| `contacts` | `ref` (`C-…`), name, org, note, `consent` (`yes`/`no`/`unknown`), owner, tags, merged refs |
| `identities` | `key` (unique, normalized `kind:value`), contact; kinds `email`, `phone`, `telegram`, `discord`, `zalo`, `facebook`, `x`, `github`, `linkedin` (need consent) and `account`, `website` (recognize only) |
| `deals` | one per contact and team (`key` = `C-…@team`): stage, next step and when, value, currency, source, owner, won/closed time, lost reason |
| `touches` | append-only timeline: `in`, `out`, `note`, `stage` (with the new stage) |
| `inbox` | insert-only queue for other teams: `{request_id, kind, payload, from_team, state: "new"}` |

Stages: `new` → `contacted` → `qualified` → `proposal` → `won` | `lost`, and
`won` → `churned`. An open deal always has a next step; `lost` and `churned`
need a reason; a won deal does not go back to an open stage.

## Tools

| Tool | Mode | Does |
| --- | --- | --- |
| `contact_find` | read | by ref, exact identity, the conversation's signed-in person, or a fuzzy accent-insensitive query |
| `contact_save` | write | create/update; joins only on an exact identity or the signed-in person |
| `lead_record` | write | contact + deal `new` due now + inbound touch, in one call |
| `touch_record` | write | one timeline entry; never sends anything |
| `deal_update` | write | stage, next step, value, source, owner; returns `record_outcome` on qualified/won |
| `followups_due` | read | due deals and held inbox rows; `notify` for `wake_when` |
| `pipeline_report` | read | counts per stage, flow, win rate, by source; no contact details |
| `inbox_file` | write | files inbox rows with the same checks, holds the rest |
| `contact_merge` | write | a person-decided merge |
| `contact_forget` | write | erases one contact's rows |

Outcomes: `lead_qualified`, `deal_won` (record them with the host `outcome`
tool from the `record_outcome` a stage change returns).

Every write is idempotent on `request_id` (or is a plain set). Each page of the
store is at most 500 rows, so this is a CRM for hundreds to a few thousand
open deals; `pipeline_report` says `truncated` when a part hit the cap.

## Who selects it

The team's main assistant. **Never the assistant that answers customers** (it
reads untrusted text; it hands a buying intent over with `record_feedback`):
hold it to its own plugins with `only`.

## Another team

A team's CRM is its own. To let another team read the numbers or hand over a
lead, share a table (`teams.<team>.shares`): `deals` to read (contacts are refs,
so leave `next_step` out), `inbox` with `can: "request"` to insert rows, which
`inbox_file` files. People's details never leave the team.

## Recurring tasks

The templates in `commands/` are these tasks, ready to pick in the app or for
the Lead to propose: `followups-due`, `inbox-file` (only when other teams hand
customers over) and `pipeline-week` (Monday; silent while the book is empty).
Written by hand they are:

```json
{ "title": "CRM: nhận việc từ đội khác", "assignee": "team:my-shop", "repeat": {
    "every": "15m", "tool": { "plugin": "crm", "name": "inbox_file" }, "wake_when": { "notify": true },
    "text": "Some CRM inbox rows were held or a stage change needs an outcome: follow crm-followup." } }
{ "title": "CRM: việc theo khách đến hạn", "assignee": "team:my-shop", "repeat": {
    "cron": "0 9,14 * * 1-5", "timezone": "Asia/Ho_Chi_Minh",
    "tool": { "plugin": "crm", "name": "followups_due" }, "wake_when": { "notify": true },
    "text": "Follow-ups are due: follow crm-followup." } }
```

All run a tool first: a quiet run costs no model call.

## Privacy

- A way to reach someone is stored only with `consent: "yes"`; `consent: "no"`
  removes the ones on file.
- `contacts`, `identities`, `deals` and `touches` carry a `principal` column
  when a contact is linked to a signed-in person (host-derived, never model
  input), so erasing a person in the app and `retention.days` remove them.
- `contact_forget` erases one contact on request. Inbox rows that were never
  filed are not linked to a contact; dismiss them.

## Tests

`node --test plugins/crm/tests/*.test.mjs` (an in-memory store with the route
semantics, plus one run of the executable against a local storage route).
