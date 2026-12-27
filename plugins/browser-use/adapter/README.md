# Soot browser adapter

Standalone executable implementation for the configuration-only browser-use plugin.
Requires Node.js 24+. From the browser-use plugin directory, install with `npm install -g --install-links ./adapter`.
Soot publishes `bundle.mjs` compiled into one executable (`bun build.mjs`, then
`bun build --compile`) with `agent-browser` beside it, built from the pinned
release with `agent-browser.patch` (what it changes, and how to move it to a new
release: [docs/browser-stealth.md](../../../docs/browser-stealth.md)); `soot browser install` (or Nest's button) downloads that pair, so it
needs neither Node nor this install. `soot-browser prepare` downloads the default
browser ahead of first use (Chrome for Testing through `agent-browser install`); a host-wide lock keeps it to one download.
The adapter pins agent-browser as its own dependency; an npm install has the unpatched one, so its stealth is the launch flags alone. Run `npm test` for isolation and
command-boundary checks (for source development, first run `npm ci --ignore-scripts` in `adapter/`). No adapter code is imported into the Soot binary.

`soot-browser control|view` consumes the soot/v1 envelope on stdin, emits JSON,
and derives session identity only from host conversation context plus plugin cwd.
The plugin launches it with fixed argv. Model arguments never become shell text.
The adapter serializes agent commands per conversation, or per Soot for a Soot listed in `SOOT_BROWSER_PERSISTENT_SOOTS` (one shared profile, `.browser/soot-profiles/<id>`). The authenticated host
sets `interaction: true` only for human interface calls; mouse/keyboard input
then uses the live WebSocket input channel, independently of agent waits.

`view` probes the private stream descriptor without acquiring the command lock
or launching a browser. Its host-only `stream_url` is numeric loopback. The
HTTP API removes it from public responses and proxies the read-only stream.
`resource.state` reports active, unavailable, or explicitly closed. Profiles,
stream descriptors and locks live under the installed plugin's `.browser/`.


The `npm-shrinkwrap.json` pins transitive dependencies for the global install.
Do not install dependencies into a configuration snapshot. The host must resolve
`soot-browser` and Node 24+ on PATH; each call invokes the pinned native
agent-browser binary directly when available, with its official wrapper as a
platform fallback. Chromium and its daemon persist across calls. Verified launch
settings are cached per conversation and invalidated by package or system
changes and missing executables, in one file per engine
(`launch-stealth.json`, `launch-chromium.json`). The user agent and client hints
are read from the browser itself once per version and kept in
`~/.agent-browser/.soot-identity.json`. The engine a conversation last
used is kept in its session folder; a call naming the other engine closes the
browser and relaunches it on the same profile (`<profile>.chromium`), sign-ins
kept. A sign-in profile always runs on stealth. Both launch with `--use-mock-keychain` and `--password-store=basic`: a Soot's
browser never reads the macOS keychain or the desktop keyring.

Human input is ordered and guarded by the intended active tab. A matching
WebSocket Pong after input confirms that the peer read those messages; it does
not prove a website's business action succeeded. The small `ws` dependency is
loaded only for this path, with compression disabled and bounded payloads. A
missing Pong/disconnect after send is uncertain and is never retried. Always
inspect the page after a failed or uncertain mutation.

Desktop queues at most 64 pending inputs, coalesces adjacent unsent text/wheel
input, and preserves clicks/keys/tab changes as ordering barriers. The browser
stream supports host-mediated ACK pacing; see the Soot interface contract.
