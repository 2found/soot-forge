# Team CS

A starter for a customer care team: four generic skills, and the sources of two
role Soots that also use the [live-chat](../live-chat/README.md) base:

| Soot | Role |
| --- | --- |
| `cs-triage` (CSKH tiếp nhận) | Faces customers first: answers from the public pools of the data pool, checks account and product facts with the product tool, asks one question, hands off, or declines. |
| `cs-escalation` (CSKH xử lý chuyên sâu) | Takes cases members send it and people who write to it directly: gathers facts, drafts the resolution, asks a member only for the decision. |

What a member has to do is a task the Soot opens with `desk`, a tool the runtime gives it in
a chat with a customer; the chat goes on meanwhile. Where that tool is not there (an eval),
`report_blocker` puts the case in the members' queue: both run with
`interaction: {mode: "interactive", handoff: "members"}`.

| Skill | What it decides |
| --- | --- |
| `cs-triage` | The one path a message takes. Price, plan, quota, limit and account facts come from the product tool, never from the public pools; when the team was given no product tool, published prices and terms are answered from the page that states them. |
| `handoff-policy` | When to open a task for a member, what it holds, what the customer hears, how it ends. |
| `tone` | Short, warm, plain, in the customer's language; no promise a result does not show. |
| `person-memory` | What to keep about a returning person, what never to keep, recall and forget. |

The plugin names no product and imports no product skill. Product knowledge is a
public pool of your data pool (read through the `knowledge` plugin ref), and product facts and actions come from your
product plugin, which stays in that product's own repository.

## Install in 3 steps

1. **Add the plugin.**
   ```sh
   soot plugin add team-cs
   ```
   A new Nest already has it. `live-chat` is separate: add it the same way when
   the team answers in a chat channel. Your product pack (tools for price, plan,
   account) is added the same way too.
2. **Create a binding in Nest.** Open the channel settings and add a `web/<name>`
   binding answered by `cs-triage`. The website chat widget is the anonymous
   level of that binding (SDK browser mode); sign your users in with an
   assertion (`admit: "asserted"`, a declared `tenant`, and the `bid` claim) so a
   returning person keeps their memory.
3. **Paste env.** On the binding's sheet choose **Tạo khoá kết nối** and put
   the `scb_…` secret and the binding id into your server's environment. The
   secret is shown once; never commit it, paste it in chat or log it. A binding
   holds two active secrets, so you can rotate without downtime.

Then give the Soots your how-to and policy pages as documents in a **public pool**
of the data pool (mark the pool public in the Library page or with
`data-pool_manage` `pool_update`), and add `"knowledge"` (every public pool) or
`"knowledge:pools=<pool>"` to each Soot's `plugins` in your source; this plugin's own
`soot.json` files select only the base and this plugin. With a product tool, do
not put prices or plan terms there: the Soots read them from the tool. Without
one, they answer from the price page you publish and name it. To have missing answers
researched and written for you, install the [librarian](../librarian/README.md)
plugin and set `data_pool.librarian`; without it the Soots just say they cannot
confirm. The Soot sources are in `soots/cs-triage/` and
`soots/cs-escalation/`.

The template `answers-check` (Monday) tries the questions customers ask most against
those pages and lists the ones without an answer: pick it in the app, or let your Lead
propose it. It runs on a Soot that has `knowledge`.

Advanced: the same binding can be declared in `deployment.json`:
```json
"channels": {
  "acme-web": { "platform": "web", "mode": "remote", "enabled": true, "soot": "cs-triage" }
}
```

Check it end to end:

**First-message test.** With the runtime running, connect the SDK's channel
   demo adapter as the binding and send one message:
   ```sh
   SOOT_CHANNEL_HOST=http://127.0.0.1:<port> SOOT_CHANNEL_BINDING=acme-web \
   SOOT_CHANNEL_SECRET=<scb_ from step 3> bun examples/channel-demo/run.ts
   ```
   (from `contrib/sdk/typescript` of the Soot repository). A reply from
   `cs-triage` arriving for the right sender means the agent is live. Then ask
   for a refund: the conversation should wait for a member, and the case appears
   in Nest's queue.

## Remove

Removing the Soot a channel binding targets (for example the `team-cs` Soot)
marks that binding `needs_target`: it stops answering until you point it at
another Soot. Deleting the deployment's `default_soot` is refused until
`default_soot` is changed. History (conversations, member replies and memory)
stays readable; nothing is deleted.

To uninstall the plugin itself, deselect `team-cs` from every Soot (remove it
from each `soot.json` `plugins`, or untick it in Nest), then run
`soot plugin remove team-cs`. `team-cs` declares no `storage` and no tools, so
nothing else is removed: conversations, member replies, the `user` memory of
every person and the channel binding all stay with the host (P4.6, AC-P4-5).

## Evals

[`evals/team-cs/`](evals/team-cs/README.md): 8 cases covering triage, handoff,
direct message, out-of-scope decline, question-card answer, memory across two
conversations and a price answered from the tool, not the pool.
