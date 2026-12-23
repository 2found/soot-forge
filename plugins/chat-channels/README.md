# Chat channels

Lets people talk to the Đầu mối from Telegram or Discord: anyone in a group or
DM the bot is in (within the host's limits), with the owner, approvers and
linked members recognised.
The plugin is only the adapter, `soot-channel` in [`adapter/`](adapter/): it adds
no tools, skills or grants, and installing or selecting it starts nothing.
`soot-plugin.json` declares the `telegram` and `discord` platforms in
`channel.platforms`, with the setup `ui` (guide, bot token field, error copy)
Nest renders in Cài đặt → Kênh chat; Nest has no platform names of its own.

What Soots, plugins, grants and teams are is in the Soot guide (the `soot-domain` skill, which ships with the Soot runtime); this plugin is kept separate from it on purpose: it is an adapter binary, not knowledge.

The **deployment** starts it. A host binding in the deployment's `channels`
map (Nest: Cài đặt → Kênh chat) makes the Soot runtime supervise one
`soot-channel <telegram|discord>` process per enabled binding, with the bot
token read from the host vault just before start. The bot token is entered only
in Nest's form; it is never part of this plugin, a chat or the adapter's state.

## Install

Nothing to install with Nest: Nest ships `soot-channel` next to its bundled
`soot`, and the runtime finds it there. A CLI-only install (`soot` without
Nest) puts the compiled adapter on the PATH the runtime inherits (one file, no
Node needed):

```sh
cd adapter && bun build --compile cli.mjs --outfile dist/soot-channel
install dist/soot-channel /usr/local/bin/soot-channel
```

or, with Node.js 22+, `npm install -g --install-links ./adapter`. Either way
the deployment starts it; you never run it yourself. When it is missing, Nest's
Kênh chat pane says so.

`soot-channel --version` prints the adapter and contract version
(`soot-channel 0.3.0 (channel-adapter.v1)`). The adapter has no dependencies.

## What it does

The adapter is a dumb, durable pipe for the host contract
`channel-adapter.v1` (Soot repository, `docs/contracts/channel-adapter.md`).
It owns the platform protocol (Telegram `getUpdates` long polling, Discord
Gateway), formatting and length limits, dedup and its delivery journal. The
host owns identity, pairing, admission, conversations, every fixed sentence
and every decision.

0.2.0 implements contract revision v1.1 (§9): a question or decision raised by
a conversation in a group or guild is asked in that chat, threaded under the
asker's message, and only the asker can answer it there; anyone else gets a
private "only the asker" toast or a threaded refusal. Approvals, grants,
briefs and every other item stay in DMs (the chat gets at most a one-line
pointer). Status reports name their cause (`reason`: token rejected, Message
Content intent off, webhook active, …).

0.3.0 implements revision v1.2 (§10, `contract_revision: 2`, Soot runtime
0.9.0): the host admits unlinked people (one conversation per group, channel or
DM, with per-person limits, a guest pool and a block list whose notices the
adapter posts threaded), and the owner can make one group the **owner chat**
with `/owner ABCD-EFGH` (a code from Nest → Kênh chat). Owner-only items
(approvals, grants, hand-offs) are posted there with their buttons; the host
re-checks every press and refuses anyone without the permission with a private
toast. When the bot leaves or is removed from a chat the adapter tells the host.
Against an older host (0.7.x / 0.8.0, revision 1, or 0.7.0, v1.0) it behaves as
0.2.0: the host never sends the v1.2 fields. See [adapter/README.md](adapter/README.md) for the
environment, exit codes and guarantees.

Outbound connections only: no webhook, no public URL. Real Telegram/Discord
runs need an owner's bot token; CI uses fake runtime and platform servers.

**Pictures** (channel-adapter v1.5 §13.3). When the binding has "Nhận ảnh" on
(`images: true`, the session says `binding.images`), a photo or an image file
(PNG, JPEG, GIF, WebP) a linked person sends the bot in a DM goes to the Soot
with its caption; the adapter downloads it (Telegram `getFile`, Discord's
attachment URL) and refuses one over 2 MB itself. No count bound: the host and
the model's provider decide. Pictures in a group, with the setting off, and
any other file (PDF, voice, sticker) are still refused with the host's sentence.

**Language** (channel-adapter v1.6 §14). Owner-DM Cần bạn items, their
buttons, the toast after a press, the settled edit and the DM pointer are
worded by the adapter from the host's codes (`core/words.mjs`), in the
binding's `language` (Nest: Cài đặt bot › Ngôn ngữ của bot): `vi` (default) or
`en`. A host before v1.6 sends no codes; the adapter then shows its text.
