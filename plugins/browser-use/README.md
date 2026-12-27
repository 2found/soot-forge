# Browser use

A configuration and skill plugin. It selects the standalone `soot-browser`
adapter, which drives [agent-browser](https://github.com/vercel-labs/agent-browser)
on Chrome for Testing. `engine: "stealth"` on a call, or
`SOOT_BROWSER_ENGINE=stealth` on the host, starts that same browser without
`navigator.webdriver` and the word Headless in its user agent; nothing else is
changed or invented, so it is always the current Chromium. Sign-in profiles use
it. One made before 0.2.12 stays on
[CloakBrowser](https://github.com/CloakHQ/cloakbrowser), because its cookies open
nowhere else; to move, sign in on a new profile with another name.
See [how the choice was measured](../../docs/browser-stealth.md).
The standalone adapter source is bundled in `adapter/`; it runs separately from Soot. No desktop UI lives in this plugin.

The simplest install needs nothing but Soot: click **Cài trình duyệt** in
Nest's browser panel, or run `soot browser install` on the host that runs the
Soot. Either downloads a prebuilt single-file `soot-browser` and the pinned
`agent-browser` (about 30 MB, checksum-pinned by the runtime) into the Soot
home, then Chrome for Testing (about 190 MB download, 380 MB unpacked). Neither the app nor the CLI carries them,
so nobody pays for a browser they never open.

The manifest also declares the browser as a **program** (`programs[chromium]`,
about 225 MB). Nest's Programs list reads `chromium_check` (`soot browser status
--json --check`, a read tool that never downloads and exits 1 while the browser
is missing, as a `check_op` must) and its Install button runs
`chromium_install` (`soot browser install --json`, a write tool). Both return
`{installed, version, supported, path}`. `chromium_install` is selected with the
plugin whole; `browser-use:read` gives only the check.

**Requires a Soot with plugin pages and programs (pages-storage, Forge 0.10.0).**
This manifest uses `label`, `keywords`, `programs` and
`interface.tool_area.capabilities`; an older Soot refuses it as unknown fields.
Update Soot first, or stay on Forge 0.9.x.

Or install it yourself with Node.js 24+:

```sh
npm install -g --install-links ./adapter
```

A `soot-browser` on PATH wins over the downloaded one. Until either exists, a
browser tool answers that the browser is not installed and how to install it;
nothing else about the Soot changes.

`soot nest new` selects browser-use for the general Soot from the latest stable Forge release.
Nest selects both browser-use and soot-nest. Existing customized Soot definitions
are preserved; opt them in with `"plugins": ["browser-use", "soot-nest"]` alongside
their existing selections. The plugin declares `needs.env: ["PATH", "HOME"]`; the host grants them in
`grants.plugins`: `{"browser-use": {"env": ["PATH", "HOME"]}}` (or `soot grant browser-use`).

The manifest's `interface.tool_area` declares label, renderer, read/action tools,
width/min/max, aspect width/height, resizability and `capabilities`
(`input: full`, `stream: websocket`, `pacing: frames`). Nest owns rendering. Installing
the plugin alone grants nothing: a Soot selects the plugin whole (`browser-use`; `browser-use:read` gives the skill and `browser-use_view` only, not `browser-use_control`).
The manifest invokes the installed `soot-browser` directly; no per-call `npx` lookup or download. `--install-links` copies the adapter and pinned dependencies into the operator’s global prefix, outside the plugin/configuration snapshot. Keep that prefix on the Soot host’s PATH.

One profile per conversation ID under the installed plugin's private `.browser/`
directory; deployment path namespaces the daemon name. Persistent cookies and
storage survive browser close; session cookies follow the site/browser lifetime. Live tabs survive sidebar close and conversation
switches. Sessions stay alive until explicitly closed; terminate the exact
`soot-<deployment hash>-<conversation ID>` session during operator cleanup.
A Soot the host lists in `SOOT_BROWSER_PERSISTENT_SOOTS` (comma-separated
Soot IDs, an inherited `needs.env` name) instead keeps one profile for all its
conversations: `.browser/soot-profiles/<soot ID>`, daemon
`sootp-<deployment hash>-<soot ID>`. Its conversations share one command lock,
so they never drive the profile at once; `view` from any of its conversations
shows the same browser, so the person signs in once. The Soot ID comes only from
the host envelope; input never selects a profile. Unlisted Soots, and every Soot
when the variable is unset, keep one profile per conversation. `soot service`
passes only the environment it starts with to runtimes, and `soot service start`
starts from the calling shell: export it there. The start at login does not
carry it.
A daemon ends after 30 minutes without a command (`SOOT_BROWSER_IDLE_TIMEOUT_MS`
changes it when the host passes that variable; `0` keeps it forever). Before a
launch the adapter checks Chromium's `SingletonLock` on the profile: a lock whose
process is dead is cleaned up as Chromium would; a live one that is not this
runtime's own daemon (typically a daemon a moved or retired runtime left behind)
stops the call with `browser_profile_in_use`, which names the pid and the exact
`agent-browser --session <name> close` to run. Nothing is ever killed for you.
Never use global close-all. Keep `.browser/` private and out of backups/archives
shared with others: profiles contain website credentials.

### Named profiles, task binding and proxies

A person grants named sign-in profiles in Nest › Cài đặt › Trình duyệt; the plugin
declares `SOOT_BROWSER_PROFILES`, `SOOT_BROWSER_PROFILE` and
`SOOT_BROWSER_PROXIES` in `needs.env` (one grant covers the three; contract
`browser-profiles` v2). Each call works in one profile, chosen in this order:
the **bound** one (`SOOT_BROWSER_PROFILE`, set by the host for a task bound to
an account), else the one **asked** (`profile` input), else the one the
conversation is **linked** to. Asking for a profile other than the bound one is
refused as `browser_profile_bound`; the chosen one must be in the granted set
(`browser_profile_not_granted`, re-checked every call). A bound conversation is
linked on its first call and `close` does not unbind it: the next call reopens
the same profile, never the conversation's own browser.

A profile with a proxy is opened only through it. The host puts the proxy in
`SOOT_BROWSER_PROXIES` (JSON, `{"<id>": {"server", "username", "password"}}`);
the adapter hands it to agent-browser through `AGENT_BROWSER_PROXY`,
`AGENT_BROWSER_PROXY_USERNAME` and `AGENT_BROWSER_PROXY_PASSWORD` in that
profile's own browser environment (never an argument, and no other session sees
a proxy variable), and adds `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`.
`http://`, `https://` and `socks5://` servers work; SOCKS5 with a login does not
(Chromium cannot sign in to one) and is refused. The salted hash of what the
browser launched with is kept in `.browser/named-sessions/<id>/proxy.json`
(no credential in it): a changed proxy or login closes that browser and starts
it again before the call (`relaunched: true`; tabs are lost, the sign-in stays),
and a profile last launched through a proxy is never opened direct, so a linked
call whose entry is missing is refused as `browser_proxy_unsupported`. A proxy
that does not answer reports `browser_proxy_unreachable: <host:port>`; no output
or error carries the username or password.

Desktop subscribes to agent-browser's live WebSocket screencast through Soot's
authenticated stream endpoint. It shows navigation, typing, popups and tab changes
as they happen. Users can open tabs and complete OAuth directly in the sidebar.
Human click/key/paste/scroll input uses the same browser's input channel and
remains available while the agent waits. A popup closing can end an agent wait;
inspect the surviving tab before continuing.

Browser use attaches a resource to the conversation before the action starts.
The resource list records last use and last verified availability. `stale` means
not checked for two minutes; `unavailable` means a probe/stream failed. Checking
never starts a browser. Explicit close ends the process and retains the profile.
Frames are transient; user actions have durable receipts and are never retried
automatically. The stream endpoint and profile path remain on the host.

Viewer delivery is ACK-paced at up to 15 FPS on current Soot/Nest: a decoded,
presented frame releases the next frame. Hidden panels stop viewing without
closing the browser. Agent work uses snapshots and refs and needs no viewer.
See [implementation and measured verification](../../docs/browser-use-optimization.md).
