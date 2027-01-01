---
name: desk-ledger
description: "Feedback desk: file each FB-… note in the voc ledger with voc_ledger_file (routing and closing rules live in the tool), raise only money, account and policy decisions to the founder, send technical bugs to the engineering backlog, and write the daily digest with voc_ledger_query."
---
# The feedback ledger

The ledger is the voc plugin's `ledger` table. Only the `voc_ledger_*` tools read and
write it; do not keep the ledger with the `data` tool. It holds the chat a note came
from and the contact a customer left, and is never shared with another team. The `voc`
table never holds an identity.

The routing and closing rules are code, so you never set `status` row by row:

| Note | What the tool does |
| --- | --- |
| The customer already got the full answer (`answered: yes`) and the founder owes nothing | closes it at once (`answered`) |
| A technical bug (`kind: bug`, `decision: none`) | routes it to the **engineering backlog** (`route: engineering`): its `voc` row of kind `bug` is the backlog entry; it never becomes a founder need |
| `decision` is `money`, `account` or `policy`; a lead who left a contact (a sale is money) | `route: founder`, open until settled, answers `founder_need: true` once |
| The same issue as a row already there (`same_as`) | closes it onto the original (`duplicate`); the original's `repeats` goes up |
| Everything else (a question not fully answered, feedback, a feature request) | `route: digest`; open while the customer still waits for an answer, closed once answered |

The rules never reopen a row; only `voc_ledger_update` with `status: open` does. An
hourly tool-only `voc_ledger_sweep` closes what the rules close, so a row you could
not finish does not stay open by mistake.

The recurring task `bugs-to-fix` reads the engineering backlog, closes what a release
fixed and puts the most repeated bugs on the product page; the person who owns the
product decides there what gets built. You send a bug nowhere else.

## For each note

Each note comes from `record_feedback` of the assistant that answers customers (source event
`feedback`, with an `FB-…` code, kind, summary, details, the chat it came from
(`Conversation: <id>`), maybe a contact, and a line saying what the
customer was already answered). One run may carry several notes: handle them all, then call `report_blocker` at most once, last.

1. **Classify** (your judgment):
   - `kind`: correct it when the sender got it wrong. Someone who wants to use or buy
     the product for themselves, a team or a company is a `lead`, even when they ask
     it as a question.
   - `severity`: `cao` (high) only when the customer is blocked, lost data or money,
     or complains harshly; otherwise `thuong` (normal). Severity never makes a founder
     need.
   - `decision`: what only the founder can decide.
     - `money`: a refund, a wrong charge (money or in-product credit), a price, a
       payment, a contract, a sale.
     - `account`: an account a person must change by hand (lock, unlock, merge,
       delete, transfer).
     - `policy`: a rule the company has not set (rights, allowed content, an
       exception).
     - `none`: everything else, **every technical bug included** (app, playback,
       broken content, slow loading, failed sign-in), however severe and however often
       it repeats.
2. **A repeat?** For a `bug` or a `complaint`: call `voc_ledger_query` ONCE with
   `{"status":"open","kind":"<kind>","since_days":14}`. A row about
   the same issue (the same topic even when customers word it differently) → `same_as`
   is that row's `ref`: the oldest one, never a row that has `duplicate_of`.
3. **File**: `voc_ledger_file` ONCE per note: `ref`, `kind`, `summary` (the event's
   summary), `detail` (the event's details plus one line with the action you
   propose), `chat` (the id after `Conversation:` in the event, every time), `contact`
   (only when the customer left one), `answered` (answered in full
   → `yes`, partly → `partly`, not answered → `no`, no such line → `""`), `severity`,
   `decision`, `at` (the event's time), `same_as` when there is one, and `theme`: the
   TOPIC in one line in your own words, with no name, email, phone, account, order or
   conversation id and no quote. The tool writes the `voc` row of a new note itself;
   call `voc_voc_record` only when its answer says the `voc` write failed. A re-sent
   note (same `ref`) updates its own row.
4. **A question nobody could answer** (`answered` is `no` or `partly`, or there is no
   such line and the reply did not answer what the customer asked): look it up
   with `knowledge_search`. Found → `voc_ledger_update {"ref":"FB-…","tags":"missed-answer"}`.
   Not found → `knowledge_gap` when you have that tool (the librarian researches it).
   This is never a founder need.
5. **Founder needs** are only the refs for which `voc_ledger_file` answered
   `founder_need: true`. Once every note of the run is filed, call `report_blocker` ONCE:
   - `summary`: one line saying what needs a decision, e.g. "Refund of a double charge:
     FB-…" or "Lead left a contact: FB-…". This is the item's title: never an email,
     phone number or customer name.
   - `completed`: the notes you filed.
   - `missing`: one line per ref: what the customer needs, and the row's `chat` link
     (`soot://conversation/<id>`), where the person opens the chat and answers. Add the
     contact only for a lead or when the note has no chat; it appears nowhere else. State
     only what the note says; set no deadline and promise no price.
   - **No email follow-up.** There is no email or call-back channel unless the team
     brief names one: never create work to "email the customer", "get back to them" or
     "let them know" about a fix or an answer. Answers go back only in the
     conversation the note came from (the row's `chat`), even when the customer also left
     an email, and customers see fixes in the product. A row without `chat` was filed
     before the ledger kept it: when you have its event, name the chat with
     `voc_ledger_update {"ref":"FB-…","chat":"<id>"}`; otherwise say the chat is not
     known. Never draft an email instead.
   No `founder_need`: end with one line: notes filed, rows closed, bugs sent to the
   engineering backlog.
6. **An open item is settled** (the founder decided, the lead was contacted, the
   customer got the answer later): `voc_ledger_update {"ref":"FB-…","status":"done","note":"<what was done>"}`.

## Daily digest

Do every step in order, even when one finds nothing:

1. `voc_ledger_sweep` (closes open rows that were answered, routes bugs that have no
   route yet).
2. `voc_ledger_query {"day":"today"}`, then `voc_ledger_query {"status":"open"}`. No row
   today is a valid result: "no new feedback today". Open rows that are one issue →
   `voc_ledger_merge {"ref":"<oldest>","repeats":["FB-…"]}`, one call per issue. Not
   sure they are the same → leave them open. An open bug the team says is released and
   checked → `voc_ledger_update` with `status: done` and the version in `note`.
3. Upsert one row for today in your table `digests` (`data`, `scope` `soot:<your id>`;
   create it when missing: `day` text `required` `unique` `index`, `total` integer,
   `leads_waiting` integer, `body` text `search`). `body`: notes by kind,
   repeated issues (`repeats`), answers the assistant missed (`missed-answer`), bugs
   in the engineering backlog, items waiting on the founder (`route` `founder`) and
   customers still waiting for an answer (open, `route` `digest`), each with its `chat`. `leads_waiting` is the
   number of open leads with a contact.

A `voc_ledger_*` tool fails → retry once; still failing → `report_blocker` naming the
tool and the error. The `digests` table cannot be written (your own scope, so a real
error) → `report_blocker` with the error; never call it "missing storage".
