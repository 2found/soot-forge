# Live-chat Plugin

Opt-in communication guidance for customer conversations. Select
`live-chat` in a Soot definition and instruct the Soot to read
`live-chat` before responding. The plugin provides one skill, no executable tools,
ingress, identity, policy, credentials or permissions.

What Soots, plugins, grants and teams are is in the Soot guide (the `soot-domain` skill, which ships with the Soot runtime); this plugin is kept separate from it on purpose: it is granted to public Soots and must not bring the Lead's plugins with it.

The host owns interactive/autonomous policy, durable acknowledgements, member
handoff, blocked reports, private projection and publication fences. Use the
[SDK live-chat module](https://github.com/2found/2agent/tree/main/contrib/sdk/typescript) for channel delivery and
[Nest supervision](../../CONTRIBUTING.md) for members.
Installing this plugin alone does not enable any of those.

## A screen to read the chats

The plugin adds the tab "Chat của khách" to the room of every team that uses it: a screen for a team that answers people outside: who waits for the owner first, then
every chat by day, a search, and the whole conversation beside the list. It only reads, sends nothing, and only the owner
opens it. "Open chat" goes to the chat in the app, where one box writes to the person or to the assistant alone.

The app asks the owner once, when the plugin is added or updated to this version (`needs.chats`), and shows no tab until
the answer is yes. The answer covers every team that uses the plugin; each room shows its own team's chats. The plugin's
tools and assistants get nothing by it. To take it back, press "Thu hồi" on the plugin's own page, under Quyền.

A team that copied the screen into its own files (`ui/customer-chats/`) now has two tabs: take its copy down.

## Canonical Live-Chat Browser Widget

Soot serves this widget itself, at `/public/widget/loader.js` of the address the
owner opens to the web. The owner adds a website in the Soot app (Cài đặt › Kết
nối › Chat và web) and pastes the script tag the app shows.

The live-chat plugin contains the canonical standalone static browser widget under `widget/`:

- `loader.js`: Asynchronous embed script for the host website. Loads the sandboxed iframe, dynamically imports the browser SDK, manages Turnstile challenges, and establishes parent-frame RPC communication.
- `frame.html`: Clean, accessible iframe skeleton providing chat launcher, dialog headers, conversation options, transcript area, error alert bar, auto-growing composer, and accessibility compliance.
- `frame.js`: Widget presentation logic executing inside the iframe. Communicates exclusively via validated `postMessage` RPC with the parent embedding origin. No bearer tokens or credentials ever enter the iframe or its URL parameters.
- `widget.css`: Sandboxed styles for desktop and full-screen mobile viewports, including safe-area insets and touch targets.
- `theme.css`: Shared light/dark theme CSS variables aligned with Soot design tokens.
- `browser.js`: Browser SDK ES module bundle.

### Website Embedding

Place the following script tag on your public website:

```html
<script
  src="https://<soot-api-origin>/public/widget/loader.js"
  data-app="spk_live_your_app_key_here"
  async>
</script>
```

Host websites can programmatically control the widget via `window.SootChat[appKey]`:
- `window.SootChat[appKey].open()`: Open the chat dialog.
- `window.SootChat[appKey].close()`: Collapse the chat dialog into the floating launcher.
- `window.SootChat[appKey].reset()`: Open the reset confirmation; confirmed reset stops active runs and revokes the visitor session before clearing local state.
- `window.SootChat[appKey].retry()`: Reconnect and reconcile receipts. The widget's Resend button submits unresolved work using its already-persisted request ID.

The browser SDK source belongs to Soot's `contrib/sdk/typescript/src/browser.ts`; do not hand-edit the compiled `browser.js`. Build the SDK, then synchronize these canonical assets into Soot with `node scripts/sync-public-widget.mjs --source ../soot-forge/plugins/live-chat/widget`. Soot serves the iframe at `/public/widget/frame/{appKey}?parent={exactOrigin}`; there is no `frame.html` route or Node gateway.

Loading appearance or opening a fresh widget does not create a visitor session.
The first explicit Send obtains any required proof and creates the session;
saved visitors reconcile their existing receipts. History polling runs only
while the chat is open and the page is visible. Changing the page language
updates the same widget without replacing its identity or unresolved work.
While a reply is on its way the transcript ends with one line saying what Soot
is doing — received, thinking, looking things up (with the step count) or writing
— and how long the visitor has waited. It comes from the conversation's
`progress`, which carries a phase and a count and never a tool name or text; the
transcript itself is read only when the conversation's `message_cursor` is past
the frame's cursor. Read failures offer Reconnect and preserve editable drafts. An expired session
offers an explicit new-conversation confirmation before any state is cleared.
Only a foreground submission result acknowledges its draft; a delayed read
cannot clear a message still being sent.

### Shared agent UI

The widget uses the released `@tofound/ui@0.9.0` AgentComposer as a controlled React island, plus the shared agent styles and transcript behavior. The frame still owns draft acknowledgements, validation and retry receipts. Double Escape clears only editable text; pending requests stay locked. `@` filters a bounded set of files linked in the visitor's delivered messages. Anonymous visitors receive no private skill catalog. `widget/ui-manifest.json` records the imported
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
