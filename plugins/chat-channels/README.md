# Chat channels

Lets people talk to the Đầu mối from Telegram or Discord: anyone in a group or
DM the bot is in (within the host's limits), with the owner, approvers and
linked members recognised.
The plugin is only the adapter, `soot-channel` in [`adapter/`](adapter/): it adds
no tools, skills or grants, and installing or selecting it starts nothing.
`soot-plugin.json` declares the `telegram` and `discord` platforms in
`channel.platforms`, with the setup `ui` (guide, bot token field, error copy)
The app renders in Cài đặt → Kênh chat; the app has no platform names of its own.

What Soots, plugins, grants and teams are is in the Soot guide (the `soot-domain` skill, which ships with the Soot runtime); this plugin is kept separate from it on purpose: it is an adapter binary, not knowledge.

The **deployment** starts it. A host binding in the deployment's `channels`
map (the app: Cài đặt → Kênh chat) makes the Soot runtime supervise one
`soot-channel <telegram|discord>` process per enabled binding, with the bot
token read from the host vault just before start. The bot token is entered only
in the app's form; it is never part of this plugin, a chat or the adapter's state.

## Install

Nothing to install with the app: it ships `soot-channel` next to its bundled
`soot`, and the runtime finds it there. A CLI-only install (`soot` without
the app) puts the compiled adapter on the PATH the runtime inherits (one file, no
Node needed):

```sh
cd adapter && bun build --compile cli.mjs --outfile dist/soot-channel
install dist/soot-channel /usr/local/bin/soot-channel
```

or, with Node.js 22+, `npm install -g --install-links ./adapter`. Either way
the deployment starts it; you never run it yourself. When it is missing, the app's
Kênh chat pane says so.

`soot-channel --version` prints the adapter and contract version
(`soot-channel 0.5.0 (channel-adapter.v1)`). The adapter installs nothing.

## What it does

The adapter is a dumb, durable pipe for the host contract
`channel-adapter.v1` (Soot repository, `docs/contracts/channel-adapter.md`).
It owns the platform protocol (Telegram `getUpdates` long polling, Discord
Gateway), formatting and length limits, dedup and its delivery journal. The
host owns identity, pairing, admission, conversations, every fixed sentence
and every decision.

- **In a group**, a question or decision a conversation raised is asked in that
  chat, threaded under the asker's message, and only the asker can answer it
  there. Approvals, grants and briefs stay in DMs; the chat gets at most a
  one-line pointer.
- **Anyone may talk** when the binding allows it: one conversation per group,
  channel or DM, with per-person limits, a guest pool and a block list.
- **A bot is for one thing**, chosen in the app: the Lead and its owner, a
  team in its group, or customers. In a team's group what does not call the bot is
  passed on too, as words between people. On Telegram the bot hears those only as
  an administrator of the group.
- **Links.** It tells the host the addresses that open the bot
  (`t.me/<bot>?start=…`, `?startgroup=…`, Discord's invite), so linking is a tap or a QR.
- **Steady.** Every platform call has a deadline; each chat has its own queue; a
  long answer goes out whole in several messages; a Telegram group that becomes a
  supergroup is followed.
- **Another platform** is one module in `adapter/platform/` and a line in its
  `index.mjs`: the limit, the markup, the links and the way it listens are all there.
- **The named group.** `/owner ABCD-EFGH` (a code from the app) makes one group
  the place where approvals, grants and hand-offs are posted with their buttons.
  The host re-checks every press.
- **A message a member withdraws** is replaced, where it was posted, by the
  sentence that says so.
- Status reports name their cause (token rejected, Message Content intent off,
  webhook active, …), and the host is told when the bot leaves a chat.

See [adapter/README.md](adapter/README.md) for the environment, exit codes and
guarantees.

Outbound connections only: no webhook, no public URL. Real Telegram/Discord
runs need an owner's bot token; CI uses fake runtime and platform servers.

**Pictures.** When the binding takes pictures
(`images: true`, the session says `binding.images`), a photo or an image file
(PNG, JPEG, GIF, WebP) a linked person sends the bot in a DM goes to the Soot
with its caption; the adapter downloads it (Telegram `getFile`, Discord's
attachment URL) and refuses one over 2 MB itself. No count bound: the host and
the model's provider decide. Pictures in a group, with the setting off, and
any other file (PDF, voice, sticker) are still refused with the host's sentence.

**Language.** Items that need a person, their buttons, what a presser is told and
the settled edit are worded by the adapter from the host's codes
(`core/words.mjs`), in the binding's `language`: `vi` (default) or `en`.
