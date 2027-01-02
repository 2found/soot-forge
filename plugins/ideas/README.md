# Ideas on trial

For a team that looks for something to sell. Each idea has a buyer, proof, a last day and an AI limit. An idea ends when
it reaches its limit, or when somebody pays; then it is handed to a team that runs it.

| On the Ý tưởng tab | |
| --- | --- |
| On trial, at most three | days left, AI used and allowed, the last step and the next |
| Somebody paid | the payments a person confirmed, the handover, and **Giao cho đội vận hành** |
| Stopped | what was learned |

- **The limit is a rule of the tools.** A trial gets 14 days and 2 million tokens unless it asks for less, and at most 30
  days and 3 million. A Soot cannot raise it. At the limit `ideas_step` says to stop; the page offers the person to give more.
- **What it cannot do:** it stops new steps, not a run that is already going, and it counts only runs that wrote a
  step. The team's daily limit in Soot is the real ceiling.
- **AI used** comes from Soot's own record of the team's runs (`runs.read`: numbers, no words). Steps written in one run
  share what it took. Needs a Soot with that scope, 0.38.0 or later.
- **Money** is written only after a person saw the payment (`run.approval: operator`).
- **The handover** opens the form for a new team with the template `product`, the name, the address and the handover
  filled in. Nothing is made until the person presses there.
- The ledger refuses e-mail addresses and phone numbers.

`node --test plugins/ideas/tests/*.test.mjs` · `soot miniapps preview plugins/ideas`
