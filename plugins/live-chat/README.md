# Live-chat Plugin

Everything a team needs to look after its customers in chat: how the Soot answers, the
tab where people see and help every customer, and the chat for your website. Give the
plugin to the team and have the Soot that answers customers read `live-chat` before it
responds. The plugin has no executable tools, ingress, identity, policy, credentials or
permissions.

| Skill | What it decides |
| --- | --- |
| `live-chat` | What a customer may see: truthful progress, handing work on, keeping internal words private. |
| `cs-triage` | The one path a message takes. Facts about an account, a price or a plan come from the product's own tool, never from the public pools; without such a tool, published prices and terms are answered from the page that states them. |
| `handoff-policy` | When to open a task for a member (`desk`), what it holds, what the customer hears, how it ends. |
| `tone` | Short, warm, plain, in the customer's language; no promise a result does not show. |
| `person-memory` | What to keep about a returning person, what never to keep, recall and forget. |

A Soot whose own instructions already route its customers does not need `cs-triage`. When a
case is settled the Soot records the outcome `conversation_resolved`; if the customer writes
again within 72 hours, the host takes it back.

Give the Soot your how-to and policy pages as documents in a **public pool** of the data pool,
and add `"knowledge"` (every public pool) or `"knowledge:pools=<pool>"` to its team. With a tool
for prices or accounts, keep those out of the pool. To have missing answers researched and
written for you, add the [librarian](../librarian/README.md). The recurring task `answers-check`
(Monday) tries the questions customers ask most and lists the ones your pages do not answer.
Behaviour is locked by [`evals/live-chat/`](evals/live-chat/README.md).

What Soots, plugins, grants and teams are is in the Soot guide (the `soot-domain` skill, which ships with the Soot runtime); this plugin is kept separate from it on purpose: it is granted to public Soots and must not bring the Lead's plugins with it.

The host owns interactive/autonomous policy, durable acknowledgements, member
handoff, blocked reports, private projection and publication fences. Use the
[SDK live-chat module](https://github.com/2found/2agent/tree/main/contrib/sdk/typescript) for channel delivery and
the desk below for members.
Installing this plugin alone does not enable any of those.

## The desk: a screen to look after customers

The plugin adds the tab "Chat khách" to the room of every team that uses it. Each row is one customer, on whatever
channels they write, and those nobody has finished with come first: who waits for you, whose answer failed, who waits for
a colleague, the assistant or another team, and last who has to answer themselves. The chat stands beside the list, with
the customer's work, labels and marks.

The owner and colleagues who work in the team use it; whoever only views the team only reads. The screen puts marks on a
chat (label, problem, close, reopen), takes work and asks after it. It cannot send words to anybody: the box that answers
a customer, and the dialogs that hand work out or report how it ended, are drawn by the Soot app over the screen.

The labels and the kinds of work are the owner's, under `desk` of the team in Soot's settings.

The app asks the owner once, when the plugin is added or updated to this version (`needs.chats`), and shows no tab until
the answer is yes. The answer covers every team that uses the plugin; each room shows its own team's customers. The
plugin's tools and assistants get nothing by it. To take it back, press "Thu hồi" on the plugin's own page, under Quyền.

A team that copied the screen into its own files (`ui/customer-chats/`) now has two tabs: take its copy down.

## Canonical Live-Chat Browser Widget

Soot serves this widget itself, at `/public/widget/loader.js` of the address the
owner opens to the web. The owner adds a website in the Soot app (Cài đặt › Kết
nối › Chat và web) and pastes the script tag the app shows.

The live-chat plugin contains the canonical standalone static browser widget under `widget/`:

- `loader.js`: the embed script. It places the frame on the page, runs the chat
  with `browser.js`, solves the site's Turnstile challenge and speaks to the
  frame over `postMessage`.
- `browser.js`: Soot's browser client (`@tofound/soot-sdk/channel/browser`) as
  one file. Never edit it here.
- `frame.html`, `frame.js`: the chat as the visitor sees it, with its words in
  `frame-copy.js`, replies as markdown in `frame-prose.js`, and question cards
  and pointers in `frame-cards.js`. No credential enters the frame or its URL.
- `frame-islands.js`: loads `widget-composer.js` (the writing box and the question
  cards, about four fifths of the download) when the visitor opens the chat or
  points at its button. A page that only shows the button does not fetch it.
- `widget.css`, `theme.css`: desktop and full-screen mobile, light and dark.

### Website Embedding

Place the following script tag on your public website:

```html
<script
  src="https://<soot-api-origin>/public/widget/loader.js"
  data-app="spk_live_your_app_key_here"
  async>
</script>
```

The page can drive the widget through `window.SootChat[appKey]`:

- `open()`, `close()`: show the chat, or only its button.
- `reset()`: ends the conversation at the host and starts over.
- `retry()`: connects again.

To change `browser.js`, change the SDK in Soot, build it, and run
`node scripts/sync-public-widget.mjs --source ../soot-forge/plugins/live-chat/widget`
there. It writes `browser.js` here and copies the widget into Soot, which serves
the frame at `/public/widget/frame/{appKey}?parent={exactOrigin}`.

What a visitor can count on:

- Showing or opening the widget makes no visitor. The first message does, and
  only then is a challenge asked.
- The conversation is kept in the website's own storage: it is there after a
  reload, in a second tab, and after Soot restarted. A browser that refuses
  storage keeps it until the page is left.
- A message is stored once. One that nobody confirmed stays in the box, also
  after a reload, and Resend sends the same request again.
- A sent line shows at once, before Soot starts on it. While a reply is on its
  way one line says what Soot is doing (received, thinking, looking things up,
  writing) and for how long; never a tool name or text.
- Nothing is read while the chat is collapsed, and little while the page is in
  the background.
- What a refusal means is said in the visitor's language, and the text they
  typed is kept.

### Shared agent UI

The widget uses the released `@tofound/ui@0.15.2` AgentComposer as a controlled React island, plus the shared agent styles and transcript behavior. Double Escape clears only editable text; pending requests stay locked. `@` filters a bounded set of files linked in the visitor's delivered messages. Anonymous visitors receive no private skill catalog. `widget/ui-manifest.json` records the imported
package version and SHA-256 hashes, including the composer bundle; never edit generated `widget-composer.js`, `agent.css` or
`agent-behavior.js` in place. From the Forge root (`widget-src/` is not in release archives), refresh explicitly:

```sh
(cd plugins/live-chat/widget-src && pnpm install --frozen-lockfile && pnpm build)
node scripts/sync-widget-ui.mjs --package /absolute/path/to/installed/@tofound/ui
node --test scripts/widget-assets.test.mjs
node --test scripts/widget-loader.test.mjs scripts/widget-state.test.mjs
node scripts/widget-preview.mjs
```

Open <http://127.0.0.1:1439> for the real widget with a synthetic parent RPC.
Check draft-only suggestions, failed send/retry (same request ID), new-message
scrolling, compact layout and English/Vietnamese labels. This fixture does not
prove a live runtime/loader connection. Runtime embedding imports these assets
through Soot's explicit `sync-public-widget.mjs`; no sibling checkout is needed
by a distributed widget or runtime.
