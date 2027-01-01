# Marketing

The know-how and the tools a product's team needs to research, write, review,
publish and learn. It is product-neutral: what the product
is, who it is for and how it sounds come from the team's brief (`team.brief` in
team memory, asked when the team is made) and from the product's own
skill, never from this plugin. Installing it grants nothing.

Needs Soot 0.13.14 or later (storage version 4 declares table `description`s; Soot 0.13.13 refuses them).

**Needs Soot ≥ the next core release** (the one after 0.25.x that ships the approval query source and `soot://needs/approve/<id>`): the Marketing desk declares `data.queries.approvals {source: "approval"}`, which an older runtime refuses with the whole plugin (strict decoding).

| skill | for | tools |
| --- | --- | --- |
| `marketing-radar` | the Soot that watches sources (hub teams) | `radar_feeds`, `radar_scan`, `radar_items`, `radar_mark` |
| (plan) | a hubless team's topic and brief: a tool, not a Soot | `plan` (`{wake:true,…}` from a schedule wakes the Writer only when a blog slot is free; `{}` returns the brief of real catalog items and links) |
| `marketing-write` | writers | `item_save` on the desk; `cms_list`, `cms_read`, `cms_save`, `social_channels`, `social_queue`, `social_list`, `social_update` otherwise |
| `marketing-edit` | the editor (review, voice rules, the desk's asks, Micro Fish pre-test, newsletter send) | `item_save {pretest}`; with other plugins `micro-fish_tally`, `email_send` |
| `marketing-publish` | the editor, or a publisher | `publish_bundle`, `release_due`, `library_scan` on the desk; `cms_publish`, `cms_autopublish`, `social_publish`, `social_record` otherwise |
| `marketing-measure` | the editor or the lead's review | `content_stats`, `gsc_sync`, `seo_brief`, the desk's `today.learn` |

A Soot selects the plugin whole (`"plugins": ["marketing"]`); `"marketing:read"` gives all skills and only the read-mode tools (`radar_feeds`, `radar_items`, `cms_list`, `cms_read`, `social_channels`, `social_list`, `content_stats`). The roles in the table are separated by each Soot's mission and by the hub token, not by selecting parts of the plugin.

The team of a product selects it whole and its main assistant does the work (the template in
**Tạo đội** is set up so). A team that wants two hands gives each a role with `only`: `desk`
writes, checks, asks for approval and publishes; `radar` reads the sources and
measures. The task templates in `commands/` are the team's schedules.

## The hub

Every hub tool forwards its call, unchanged, with `soot tool-forward --binding-env
MARKETING_HUB` to a marketing hub service (`cms_autopublish` checks its site list first, then sends the same `cms_publish` call itself): a CMS for each blog, a
social queue with platform adapters, a radar of sources and the publish log.
The contract is public: each tool's name, parameters and read/write mode are in
[`soot-plugin.json`](soot-plugin.json), and the hub receives exactly those calls. Any
service that answers the same `soot/v1` tool calls works.

`MARKETING_HUB` is one key for the whole machine, entered in the app (the plugin's settings) as
`{"service_url": "https://…/api/hub", "service_token": "…"}`. The token is a client of the
hub: the hub decides which sites it writes for, which channels it queues and
whether it may publish. Keep the machine's key a writer's, which cannot publish,
and give a team that may publish its own key in `MARKETING_TEAM_HUB` (the same
form, a key of the team: in the app, or `soot credential set <team> MARKETING_TEAM_HUB`): the release schedule, `cms_autopublish`, the desk and the
library use it, and no other team can. Tokens never go
through chat and never ship in a template.

## Publishing

`cms_publish` and `social_publish` are public. Whether a person approves each
one first is the host's approval policy: the plugin and the template never relax
it. The hub refuses a call that cannot go out (a moved revision, text that is not
the draft, a channel without credentials, an account that posts only for another
site, TikTok) and posts nothing; the publisher then hands the post to a
person in **Cần bạn**. An uncertain post is never published again.

**Sites that go live without approval.** A host's approval policy is per tool
and cannot read the input, so a site the founder lets publish with no approval
goes through its own tool: `cms_autopublish` takes the same input as
`cms_publish` (publish one reviewed revision, or `status: "archived"` to take a
live post down) and sends the same hub call, but only for the site ids listed in
the plugin setting `MARKETING_AUTOPUBLISH_SITES` (`needs.env`, comma-separated,
e.g. `blog-xu-huong,docs`). Any other site, and every site when the setting is
unset or empty, is refused with `site_not_autopublish` before the hub is called,
and nothing is published. Grant the setting in the deployment
(`grants.plugins.marketing.env` plus the value in the host's environment), leave
`cms_autopublish` auto and keep `cms_publish` (`grants.approvals.marketing_cms_publish:
operator`) and `publish_bundle` guarded for every other site. The hub still
decides what the team's token may publish. Other answers: `refused` (the hub's
reason), `unauthorized`, `rate_limited`, `not_configured` (no hub binding) and
`unknown_outcome` (no answer: `cms_read` before trying again, never send twice).

`content_stats` counts what went out — articles, drafts, social posts by
channel — and never who read it (`visits` is `null`). Reader numbers come from the
product's own data plugin when it has one.

Tests: `node --test plugins/marketing/tests/*.test.mjs` (no network, no posts).

## The Marketing desk

The plugin is the tab **Marketing** in the room of every team that has it. Its
one mini app, `desk`, is the founder's screen for the team's work: **Hôm nay**
(why a post has not gone out, most urgent first; what is being made; today's
slots; what just went out), **Nội dung** (every item by stage: idea, making,
approval, scheduled, live), **Chiến dịch** ([Campaigns](#campaigns)), **Kênh
đăng** (who posts where, each channel a cell with its state, each cell a sheet
with the fix, the pace and what waits), **Thư viện** (the marketing folder:
posts, video series and campaigns, radars, `videos.csv`) and **Số liệu**
(the week per channel). One team markets one product, so nothing here asks which. The
page is built on the kit (`_kit/miniapp.css`, `--kit-*` tokens, light and dark)
from `page/src/` into the classic script `page/app.js` by
`node plugins/marketing/page/tests/build.mjs` (`--check` fails when it is stale).
Anything not measured reads "—" with a reason, never 0.

Reads are `page_view {view: summary|today|content|item|channels|channel|library|numbers}`;
`with_summary: true` returns the header's summary in the same answer, so a
refresh reads the hub once. The hub admits each client a fixed number of calls
a minute; a refused call (429) reads as `rate_limited` ("hết lượt đọc trong
phút này"), not as a hub that is down.
writes are `page_action` desk ops from a press, each under its own request id:
`stop` (also a finished video nobody will post; `restore` puts it back),
`pause`/`resume` (`scope: all|channel`), `rules`, `confirm` (an
uncertain post, a video's TikTok link, a hand-off's link, a newsletter sent),
`mark` (a radar row's Onboard?), `create`, `scan` (re-index the folder),
`setup`, `reply_done`, `export` (phase 2, below) and `subscribers` (the pasted
newsletter list, written to `newsletter/subscribers.csv`; it answers
only a count). None of them publishes. **Tạo nội
dung** writes the item, then asks the serving Soot in the founder's own thread
(`soot.ask`, request id `ask-<ref>`) to hand it to the Writer or the Builder.

Every ask a page sends is `{text, data}`: `text` is what the person reads in the
team's talk (their words, no ref, tool or role name), `data.instruction` is what
the team does. `create` and the item view answer both as `ask_words` and
`ask_text`. Release notes too long for one ask (8 KiB) are not cut: the
instruction names the item view's `release_notes`.

**Which Soot serves it.** The host serves a plugin mini app once per runtime: the
candidates are the Soots that select this plugin, were granted `page_view`, are
not archived and that the viewer reaches; the deployment's Lead serves when it
is a candidate, otherwise the first candidate by id (mini apps contract §2). Give
`page_view`, `page_action` and `publish_bundle` to `marketing-editor` and not
to the Lead, so the Editor serves the desk, runs its calls and receives its
asks.

**The library.** `MARKETING_ROOT` (optional operator credential) is the full
path of the marketing folder: `setup.json` (`{name, site?,
hub_site?, video_channels?, accounts?}`, the team's one setup; `hub_site` is the
team's id when left out), `brand.md`, `radar.json`, `content/<day>-<slug>/`
(what `item_save` writes) and `channels/<channel>/` (`campaigns/<slug>/` with
`campaign.json` and its numbered stage folders, `radar/<yyyy-mm-dd>.md`,
`metrics/videos.csv`).
Tools never leave the folder (symlinks and `..` are refused). Without it the
library tab says how to set it and the rest of the desk works from the hub.
`setup.json` may also carry `blog` (`hub`, `{dir}` or `none`),
`blog_dir`, `targets` (`[{id, kind: reddit|hn|devto|other, sub?, name?,
rules?}]`), `changelog` (a path in the folder), `langs` and `newsletter`.

**One approval per bundle.** `publish_bundle` (`approval: operator`,
`preflight: true`) asks the founder once for one source and everything made
from it. Its preflight refuses a revision or a text that moved since the
Writer saved, so no card shows a stale post. The desk never approves: its
**Duyệt…** opens the app's own card (`soot://needs/approve/<id>`), and it reads the
cards through the mini app's approval query (operator only), which it passes back
to every `page_view` so the desk and **Cần bạn** agree. After Duyệt the tool
only records the approved set. The tool-only schedule publishes it:

```json
{"id": "release", "name": "Đăng bài đến giờ", "every": "5m",
 "text": "release_due raised posts that need the founder: raise one report_blocker listing them.",
 "tool": {"plugin": "marketing", "name": "release_due", "input": {}}, "wake_when": {"notify": true}}
```

and, to keep the library in step, `{"every": "30m", "tool": {"plugin":
"marketing", "name": "library_scan", "input": {"hub": false}}}`. `release_due`
re-checks each post's revision and words before the hub call (a change holds
it), writes an intent first and looks a lost answer up instead of sending
again, and holds a slot missed by more than 6 hours. X and Facebook go out at
about their slot, when the browser poster takes them.

**Known exposure: "Luôn cho phép".** The app's approval card offers "Luôn cho
phép". Pressing it on a `publish_bundle` card grants the tool `auto` for that
Soot, and every later bundle is recorded with no card; `release_due` then
publishes it. The plugin cannot refuse that grant (no core flag for it in this
release). Do not press it unless every future bundle may go out unread, and
revoke it in the Soot's grants if it was pressed.

**Storage version 8** is additive: tables `library` (the folder's index),
`bundles` (approved sets) and `releases` (one row per post and slot, with its
intent); the desk's pause and per-channel pace live in `settings` keys.

Tests: `node --test plugins/marketing/tests/*.test.mjs plugins/marketing/page/tests/*.test.mjs`.

### Video tab and picture posts

The **Video** tab shows every episode of the team's video channels as its cover, grouped by what it needs next: waiting for
you to post (oldest first), being made, queued, posted (with its views), set aside. A channel filter shows what waits on
each. *Xoá hẳn* in a video's sheet takes its files and its unsent posts away for good (`page_action` op `delete`, on the
desk only); a video that went out keeps its post and numbers.

*Đăng giúp tôi* in the sheet of a finished video or picture post gives one order to post it (`page_action` op `post_out`, the
person's press on the desk only, which is the approval). The order goes to the factory on this machine with the folder, the
account and the rules: look for the post first, press once, answer with the link or the reason. The factory chooses the way:
an API it has, else the account's browser connection. `library_scan` reads the answer every 30 minutes with no model and
records the link as if it had been pasted. The same files and words are one request, so nothing is posted twice; an answer
with no link stops there until a person has looked. Steps to post by hand stay in the same sheet.

`slides_make` draws a picture post (TikTok photo mode) from its words, on any machine: no browser, no factory. It lives at
`channels/<channel>/campaigns/<slug>/` with `08-delivery/slides/tiktok/{01.png…, caption.txt}` and, where `ffmpeg` is on
`PATH`, `video.mp4`, the same pictures as one short video. The sheet shows the pictures to swipe, the caption to copy and
where the files are. A channel's own colours go in `channels/<channel>/brand/slides.json`: `text`, `accent`, `paper`,
`ink` and `grounds` (a list the slides take in turn), each `#rrggbb`. The first draw downloads the packages that
`tools/slides-kit/package-lock.json` pins (about 10 MB, each checked against its sha512, none of their scripts run) into
`~/.cache/soot-marketing`.

## Phase 2: more kinds, pre-test, hubless, setup, learning, replies

- **Kinds.** Tạo nội dung picks one of six kinds: blog, social, video,
  **community** (a post for a subreddit, Hacker News, dev.to or another place;
  `item_save community {target, title, body}`), **newsletter**
  (`item_save newsletter {subject, preheader, body}`; subscribers are pasted on
  the desk into `newsletter/subscribers.csv` and only counted, never
  shown) and **launch** (a
  blog, an X post and a Show HN from the newest CHANGELOG section, one item,
  one approval; after Duyệt the Show HN part becomes its own community item).
  `publish_bundle` takes `community` and `newsletter` posts. Soot never posts
  a community post: it is the founder's hand-off (copy, open the submit page,
  paste the link; `confirm` checks the link per target, and a Reddit thread
  joins the replies watch). A newsletter is sent by the Editor through the
  `email` plugin after the founder approves the words, with the app asking again
  for the send, or exported (`export` writes `newsletter/out/<slug>.html` and
  `.txt`) and marked sent.
- **Pre-test.** "Thử với người đọc giả lập" on any item asks the Editor to run
  a Micro Fish simulation of that revision (request id
  `pretest-<ref>-<revision>`) and save the verdict with `item_save {pretest:
  {state, verdict: go|fix|stop, n, score, reasons}}`. The verdict is advice;
  it never blocks Duyệt. A team without Micro Fish is not offered it.
- **Hubless.** Without `MARKETING_HUB` the desk is a full mode, not an error:
  `item_save` writes files, `release_due` writes approved blogs as Markdown
  with front matter into `blog_dir`, and X, Facebook, TikTok (a
  channel set to `hand`), community and newsletter parts become hand-offs on Hôm nay. A post for a
  channel the team cannot post to is left out of the approved bundle and
  stays a draft.
- **Setup.** With no `setup.json` and no item, the desk shows **Bắt đầu marketing**: a 4-step
  sheet that writes `setup.json` and a `brand.md` stub
  (`setup`); later the same sheet is **Sửa phần khai báo** in Kênh đăng. The
  Writer reads `setup.json` and `brand.md` with the read-only `file_read`
  (inside `MARKETING_ROOT`, no links out, 256 KiB at most) and asks once to
  fill an empty `brand.md`.
- **Learning.** Hôm nay's "Tuần này và tuần sau" shows the week's top posts,
  searches worth a post and the next planned topic, from Search Console,
  campaign clicks and the plan, with the one input that is missing. The link
  of a TikTok video a person posted is pasted on the desk (no hand-editing of
  `videos.csv`).
- **TikTok.** A `tiktok-<handle>` channel is posted by the browser Publisher
  like X and Facebook: video only, 2 a day, 240 minutes apart, caption up to
  2,200 characters, from its own named browser profile (`rules.profile`, on
  the signed claim) and paused until the person signs that account in.
  `channels_setup {from_setup: true}` creates one per account in
  `setup.json` (`accounts.tiktok`: `[{handle, video_channel, profile}]`, or
  the older text `acme (acme-video), other (other-folder)`). A channel set to
  `publisher: "hand"` stays the founder's upload. `due {schedule: true,
  platform: "tiktok"}` is the next due publish across every live `tiktok-*`
  account (one posting chain for all of them; `channel: "tiktok-<handle>"`
  still names one).
- **Review window.** A post in the plugin's own chain (X, Facebook and TikTok
  video, hubless text) is lined up at least `lead_h` hours (default 12) ahead
  and shows under Sắp lên. Until `lock_min` minutes (default 15) before the slot
  the owner edits it on the desk (`page_action edit`: caption, cover, TikTok
  sound, time, or pull); a save is the owner's approval of the new revision and
  the publish guard still runs on it. An agent never calls `edit`: it uses
  `draft_save` and `check`. The claim carries `revision`, `cover` (re-hashed;
  a changed file holds the post), `music` (TikTok) and `link_as` (`comment`
  for TikTok, `caption` elsewhere). `record {result}` reports the sound, cover
  and link comment the Poster used. Settings: `page_action review_window`.
- **Accounts and profiles on the desk.** The TikTok cell's Tài khoản lines
  pick their browser profile (Đổi hồ sơ: `page_action set_limits
  {channel, browser_profile}`, null unbinds) and add an account (Thêm tài
  khoản: `page_action add_account {handle, browser_profile}`, which
  creates `tiktok-<handle>` paused until that profile signs in to TikTok;
  `setup.json` is not written). The picker lists the profiles from
  `browser.profiles.read`, marked by who may open them; one profile signs in
  one account per platform (`profile_in_use`). Each binding is written to the
  profile as a use (`TikTok @handle`, linking `soot://miniapp/desk`),
  which Kho khóa shows as "Dùng cho". The field is `browser_profile`, never
  `profile`: the host checks a top-level `profile` against the calling Soot's
  grants because it names a profile that call opens; a binding opens nothing,
  and the Publisher's own browser call is the one checked.
- **Videos are made by the factory.** A video is work it sends to the factory (Xưởng), the team that works
  with a coding agent, and takes back as files.
  1. `marketing_video_brief {send: true}` picks the next source for each
     TikTok account of the team (or for `channels`), writes the whole brief
     (source, brand page, the video channel's rules, which files to hand back: at
     most 20, in mvf's layout) and sends it to the factory team itself
     (`tasks.send`). No model copies it. `to: "team:<id>"` is said once and
     remembered (`settings.video_factory`). It sends nothing for an account that is
     signed out or has three finished videos waiting: drafts here, or files the
     owner posts by hand and has neither linked nor set aside on the desk. The
     brief names the marketing-video skill by its path (`MVF_SKILL`), since the
     factory's agent does not find it by itself. A missing `MARKETING_ROOT` is
     `not_configured`, an unknown folder `not_found`.
  2. `marketing_video_job {follow: true}` looks at the sent work every ten minutes
     (`tasks.read`): a finished video wakes a Soot once, a failed one is recorded with
     its reason, work a person closed is recorded and not tried again.
  3. The team that sent the work may open the files it handed back: `storage` op
     `list` on the factory team's `Task results` names them, `storage` op `pull`
     copies the video's folder into the run's work folder, and
     `marketing_video_import {request_id, files: "<that folder>"}` copies the video
     to `channels/<channel>/campaigns/<slug>/` under `MARKETING_ROOT` and saves
     the drafts, with the brief's own channels and source. No video:
     `{request_id, error}`; the source is briefed once more as new work, then
     left alone.

  **Whose words a brief carries (`guest`).** The runtime asks this of work a
  plugin sends, and opens the result files only for `false`:

  | Source | `guest` | Sent by |
  |---|---|---|
  | a video item of the plan (`MK-`), a live hub post, a published article (`P-`) | `false`: the team's or the owner's words | the plugin |
  | a Radar signal (`RS-`) | `true`: an outsider's title and summary | the Soot, with its `task` tool |

  A source that does not say is refused, never sent without the field.

  **The `request_id`.** It is taken from the source, folder, channels, day and try.
  The request is written into the ledger before it is sent, and after a lost
  answer, a restart or a refusal the same one is sent word for word, which the
  runtime answers with the work that is there. After the factory failed or
  declined, the one retry is a new try with a new `request_id` (the old one only
  names the failed work). Before that retry the old work is read again: when
  somebody started it again, it is followed instead. `mail_conflict` stops the
  send and says so.

  **What the desk shows**, read each time it is opened: Chờ máy (with the reason),
  Đang làm, Chờ bạn (the question, its options and **Mở Cần bạn**, the only place it
  can be answered), Xong (until the video is taken in and is a draft), Đã hủy, and a
  failed one among the blockers with its reason and **Mở việc**.

  What it needs:
  - A Soot newer than 0.35.0-dev.8, the first with `tasks.send` and `tasks.read`
    (2agent `d8b692e5b`). An older one refuses to install this version of the
    plugin (`invalid_runtime_need`) and keeps the one it has: update Soot first.
  - The host's grant of `tasks.send`, `tasks.read` and `WORK_FILES` (`from:
    workspace`, the run's work folder): `soot grant marketing`. Without
    `tasks.send` the brief comes back for the Soot to send (`needs: "send"`, why:
    `no_grant`), as before; without `tasks.read`, and for a video a Soot sent by hand,
    the row opens the task and says why it shows no progress.
  - The video Soot holds `marketing:tools=video_brief,video_job,video_import` and
    its own `task` and `storage` tools.
  - Both teams on one machine, for files to come back; a factory on another
    machine is below. When the product's place at the factory is a git
    repository, its uncommitted files are not handed back, so the brief has the
    factory put the folder under `MARKETING_ROOT` itself; the import is then
    `{request_id}` alone.

  **A factory on another machine.** `to: "team:<id>@<machine>"` sends the briefs
  there, for TikTok accounts only. Result files do not travel between machines, so
  nothing is pulled: the brief names no folder of this machine, and the factory keeps
  the video where it made it and ends its answer with one small JSON block (title, opening line,
  caption, first comment, length, where the file is). `video_job {follow: true}`
  reads that block as data, writes a small campaign folder
  (`channels/<channel>/campaigns/<slug>/`, with `remote.json` in the place of the
  file) and wakes a Soot once (`ready`). On the desk the video is a hand-off: copy the
  caption, take the file on the other machine (**Mở việc của xưởng** opens the work),
  post it, paste the link. Three of them waiting stop new briefs, as for any video. An
  answer with no block that can be read is a hand-off too, with the brief's title
  and a line to open the work. The channel's folder is made when it is missing. A
  brief a Soot sent by hand is recorded with `video_job {key, answer}`. Needs
  both grants above, the other machine in the same mesh, and the factory team
  taking work from this one.

  Taking a video in still takes one short turn: a plugin reads the names of the
  result files and opens none. A repeat made from the older templates keeps
  working (`video_brief` without `send`, `video_job {overdue: true}`); make it again
  from `video-week` and `video-import` to send without a model.
- **A video posted by hand is recognised.** The daily `measure` reads the TikTok
  account's public list and, when a caption is the delivered one word for word
  (its first 60 letters, one video for one file), writes the link and the day it
  went up to `metrics/videos.csv`. A caption the owner rewrote is not guessed:
  paste the link, or press **Không đăng nữa**. Views after 48 hours and 7 days
  come from the daily reads kept in `metrics`.
- **Where a video is read.** `marketing_video_import` reads `campaign` relative to
  the root and mvf's `08-delivery/<script>-<canvas>/delivery.json` (older
  `08-delivery/<script>/<canvas>/` layouts too).
- **TikTok accounts on the desk.** The TikTok cell has one line per account with its own state and one
  action (Đăng nhập, Bật lại, Tạm dừng); pause and resume act on the account's
  channel row (`page_action {op: pause|resume, scope: "account", channel:
  "tiktok-<handle>"}`), the row `due` and `claim` read. A signed-out account
  is a Hôm nay blocker and counts in Kênh cần sửa, with or without a hub.
- **The legacy `tiktok` row is retired.** TikTok posts per account only:
  `channel("tiktok")` no longer creates a row (`tiktok_account_required`), and
  `draft_save`, `video_import` and `channels_setup` refuse it. A one-time repair
  (`settings.legacy_tiktok`, run by `channels_setup`, `due`, `release_due` and
  the desk's actions) moves each post on an old `tiktok` row, with its queue,
  publish_log and reply rows, to the `tiktok-<handle>` that exactly one account
  matches (the account whose `video_channel` is the folder the post was cut in,
  else the team's only account), then pauses the row with reason `retired`:
  no sign-in card, never resumed, nothing deleted. A post no single account
  matches stays on the retired row.
- **Sign-in probe for account profiles.** `channels_probe` checks a paused
  channel that has its own browser profile only when the calling Soot holds
  that profile (`SOOT_BROWSER_PROFILES`, filled by the host once the plugin's env
  grant includes it), and its navigate answer carries `profile` for
  `browser-use_control`. Run the probe chain on the Soot granted the TikTok
  profiles (the Poster): `channels_probe {}` → `browser-use_control` (input
  from previous) → `browser-use_control {action: "command", args: ["snapshot",
  "-i", "-c"]}` → `channels_probe` (input from previous) → `browser-use_control
  {action: "close"}`. A channel with a publish in flight is skipped. Granting
  `SOOT_BROWSER_PROFILES` to this plugin also makes the host check every
  `profile` a marketing tool is given against the caller's grants. The plugin
  also declares `SOOT_BROWSER_PROFILE` (the same grant): without it the host
  refuses every marketing tool in a task bound to a profile
  (`browser_profile_unsupported`), so a bound Poster could not claim, record
  or fail a post.
- **"Signed in" is the profile's, in the app.** The plugin declares `needs.runtime:
  [browser.profiles.read, browser.profiles.report]` (contract browser-profiles
  §3a). `fail {status: "needs_person", reason: "signed_out"}` keeps when the
  pause began (`rules.signed_out_at`) and tells the app that the platform's site
  (`x.com`, `facebook.com`, `reddit.com`, `tiktok.com`) is signed out on the
  channel's profile (`profile_report` in the answer). `due` resumes a channel
  paused `signed_out` once its profile has that site signed in after the pause
  (`resumed`), and the card settles. A sign-in card is one per profile (group
  `signin:<profile>`) whose Đăng nhập link is
  `soot://settings/browser?profile=<id>&sign_in=<host>`; "Đã đăng nhập …" stays
  as an option, never the recommended one. The desk shows each account's
  sign-in from the app ("Đã đăng nhập · …", "Đã đăng xuất · …"); without the
  grant it shows "—" with why and a Cấp quyền link (the Soot's sheet), and
  `due` resumes nothing (`sign_in_unread: "no_grant"`).
- **Replies.** "Cần trả lời" on Hôm nay lists replies saved by the replies
  schedule that need the founder, plus the drafted safe replies; `reply_done`
  marks one answered and closes its Cần bạn item.
- **Words.** The desk uses plain names: máy chủ đăng bài (the hub), máy đăng
  (the browser poster), Người viết, Biên tập, Người dựng video. Skills and tool
  descriptions keep the internal names.
- **Needs** the Soot runtime that sends `miniapp.teams` and `miniapp.plugins` in a
  mini app's tool context (the core release after 0.25.x) for the Quyền link,
  the pre-test offer and the email send button; with an older runtime those
  read as unknown and the desk still works.

## Reader awareness (nấc 1/2/3)

A topic from small-business may carry `awareness` (`unaware` = nấc 1, the reader does not know the problem; `problem` = nấc 2, knows it, not how to solve it; `choosing` = nấc 3, picking whom to buy from). `plan` keeps it with the handed topic, returns it in the Writer's brief, and the Writer saves it on the post with `draft_save {awareness}` (storage version 7: nullable `posts.awareness`). `inputs_health` (`posts.awareness`) and the daily `report` show the 14-day mix by level; untagged posts count as `chua_gan`, never guessed. One line of note appears when one nấc is above 70% of the tagged posts, or a nấc has no post while at least 5 were tagged.

## Publishing without a hub

With no `MARKETING_HUB` bound (it is optional), the plugin keeps its own work in
its storage (`plugin:marketing`, version 1: posts, checks, queue, publish_log,
metrics, facts, channels, settings and the tables later phases fill). The
Marketing desk shows these posts as its items (Nội dung, with the `P-…` ref).
With a marketing folder, the desk runs in hubless mode (see Phase 2). The earlier **Bài viết**, **Hàng đợi** and **Kênh đăng bài** mini apps
are replaced by the desk; `page_view {page: posts|queue}` and their
`page_action` ops still answer for an older client.

```text
draft_save → check (guard + editor verdict) → schedule → due (tool-only schedule)
  → claim (guard again, pause/cap/spacing/quiet hours, intent row, signed claim)
  → publisher publish/find → record (post_published) | fail
```

- **The guard** refuses a post whose prices, percentages or "free" offers are
  not in `facts` read from the product's served source in the last 24 hours
  (`facts_sync`), that holds personal data, breaks the channel's rules or
  repeats a post of the last 90 days; the reason is shown on the post and
  nothing is posted. Pause, cap, spacing and quiet hours only make it wait.
- **The claim** (`marketing_claim`, `approval: operator` by default) is signed
  with `MARKETING_CLAIM_KEY` (HMAC-SHA256 over canonical JSON, 10 minutes) and
  carries the content hash; publishers refuse anything else. A host that wants
  autonomous publishing sets `grants.approvals: {"marketing_claim": "auto"}`; the
  guard still runs.
- **Once only.** The intent row is written before the claim is returned; a
  claim re-issued after a crash says `verify_first` and the publisher looks
  before it acts. An open intent is re-issued only after 30 minutes, longer
  than any publisher run, so a slow deploy is never raced.
- **Search Console.** `gsc_sync {site, days}` reads impressions, clicks and
  position for every published URL with the operator's Google sign-in
  (`GSC_GOOGLE`, a `google_oauth` value written by the app's sign-in, declared
  with `oauth {provider: "google", scopes: [webmasters.readonly]}`); a missing
  or revoked sign-in exits 1 with the host's `needs_person` line, so the host
  shows one "Đăng nhập Google lại" item in Cần bạn. `seo_brief` feeds the
  radar. The `oauth` field needs Soot 0.13.10 or later: an older runtime
  refuses the plugin (strict decoding).

The hub tools above are unchanged and still forward when `MARKETING_HUB` is
bound; the new tools never forward.

## Campaigns

The desk's **Chiến dịch** tab (read: `page_view {page: "campaigns",
campaign?}`; write: the `campaign_save` op) lists the campaigns by phase, opens
one with its goal and its channels' links, asks the team to write for it, and
stops or resumes it. Stopping a campaign stops the counting only: posts already
published or scheduled stay.

`campaign_save` makes a campaign: a goal with a target, channels, dates, a token
budget and one link per channel: the landing page (left out: the team's own
site) tagged `utm_source=<channel>`, `utm_medium=blog|social`,
`utm_campaign=<id>`. The goal is `published`, which the desk counts itself.

**Clicks and sign-ups come from another plugin of the team.** Marketing calls no
product's api and holds no key for one. It opens three tables to the team's other
plugins (`in_team`): `campaigns` and `links` to read, `campaign_counts` to add
to. A plugin that can count adds one row a read:

| Column | |
|---|---|
| `campaign` | The campaign's id. Left out: "I count here, and there is no campaign to count" |
| `by` | Who counts, in words a person knows (`api.acme.vn`) |
| `ok`, `message` | Whether the numbers were read; why not |
| `numbers` | Totals since the campaign began: `[{source, clicks, signups, first_topups}]`, `source` the link's `utm_source` |
| `links` | Short links to use in place of the tagged ones: `[{channel, url}]` |

`campaign_report` takes the rows in, so put it in the step after the one that
counts. From the first row on, the goals `signups`, `first_topups` and `clicks`
can be picked too.

`draft_save {campaign}` keeps a post on the campaign's channels and gives a
social or video post the channel's link.

`campaign_report` (a daily tool-only schedule) returns new attributed signups as
`lead` outcomes (`ref: utm:<id>:<day>`), once each. The Soot passes `tokens_used`
(summed from its outcomes' cost shares); at 80 % of the budget the tool returns
one `tell` for the person and never stops the campaign. When the last read
failed the page keeps the desk's own numbers (published, reach) and says why;
clicks and signups show "—", never 0.

## Added in friction round 2

`due {channel, skip}` and `claim` answer `{done:true}` when a chain should stop quietly; `record` accepts the publisher's `ok` and `status`. `channels_probe` is the tool-only sign-in probe (start phase returns `{action:"navigate", url, profile?}`; a phase with `result` decides; end the chain with `browser-use_control {action:"close"}`). `report` builds the Editor's daily report (six lines or fewer). `plan` also reports `social` work and ranks topics by `insight`. `page_action set_limits` edits a channel's `cap_per_day`, `spacing_min` and `reply_cap_per_day`, and binds its `browser_profile`. Tools that need an optional credential answer `{ok:true, skipped:true, reason_code:'optional_credential', key}` when it is unset; campaign operations answer `needs_credential` (`link: soot://settings/setup`). `ready` and `due` and a signed-in probe set `resolves_need:true`.

## Radar, comments and restarts

- `text_due` is the first step of `text-daily`: it wakes the Writer only when the team has a text channel that is signed in, not paused and holds fewer than 7 drafts.
- `bundle_due` is the first step of `publish-week`: it wakes the run only for a blog, community or newsletter draft of the last 28 days that is neither scheduled nor live, or for a post that went live in the last 8 days for a topic that came from the goals.
- `radar-week` wakes when a kept signal waits.
- `seo-refresh` looks at the Search Console numbers `seo-week` keeps (`seo_brief`) and wakes nobody while no query is worth a post.
- `item_save {format: "video", topic}` with no words of its own is an ask to the Producer: `video_brief` takes it before a graded signal or a new post.
- `radar_read` filters in the tool: `keywords` (accent-folded) and `lang: "vi"` keep only on-topic Vietnamese items (the rest are stored as dismissed, never read twice); it wakes the triage Soot at most once per `wake_gap_hours` (default 20), counted from the last wake the Soot answered (`signals_mark`; `signals_list` is read-only and answers nothing; a wake the host refused, e.g. for a token budget, counts nothing and the batch may wake again 6 h later), with at most 15 of the best new signals (`max_items`; `signals_list` shows no more than 15 new at a time) and dismisses the surplus with a note. A source answering 429 rests 24 h and a network error (no HTTP status: the machine offline, a timeout) rests it 6 h; neither counts as a failure. Three failures in a row (any other HTTP error, or a page that is not RSS, Atom or RDF: `not_a_feed`) switch it off (`disabled_at`); a source switched off by failures is read once more 14 days later: a good read turns it back on, an answer with an error (a 429 too) keeps it off for another 14 days, and a network error on the retry rests it 6 h and retries. All of them are named in `skipped`. `retire: [keys]` switches a source off by hand, for good (it is never retried; this also ends the retries of a source failures switched off). The `sources` table gained `fails`, `retry_after`, `disabled_at`; its `reddit_thread` and `notifications` rows (kept by `replies_sync`) are not radar feeds and are never read by `radar_read`.
- **A radar with no source left says so.** When every radar feed is off (or none is set up), `radar_read` answers `starving: true`, `starving_reason` (`all_sources_off` or `no_sources`), a Vietnamese `message` and, for failed sources, `retry_from`. A scheduled read (`schedule: true`) answers `notify: true` with a `summary` telling the woken Soot to raise ONE `report_blocker`, once per starving spell (`settings.radar_starving`); a source back on ends the spell. A read by hand reports it and raises nothing. `inputs_health` starves the market-signals input in the same case, even with old signals stored, so the small-business's health screen shows it.
- `plan` (wake call) adds to each `topic_posts` entry of a published post its `url`, `published_at` and, when Search Console or a campaign link measured it, `clicks` and `signups` (absent means not measured, never 0); the small-business's review scores a content post on these.
- Restart safety: a `write` tool cut by a service restart leaves its resource "result unknown" until a person settles it. `due`, `plan`, `channels_probe` and similar keep only their own bookkeeping rows and are safe to run again, but the runtime gives `read` tools a read-only storage grant, so they stay `write` and declare `"rerun": "safe"` in `run` (runtime 0.13.21+): a restart-cut call settles itself instead of waiting in the app. `claim`, `record`, `fail`, `pause` and the publish tools are real effects and stay writes.
