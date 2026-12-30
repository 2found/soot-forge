---
name: marketing-setup
description: "Finish setting up a marketing team built from the plugin (or by hand): give the person one task per open setup item with its link (library folder, posting server, browser sign-ins, TikTok accounts, Search Console, approvals), wire the video work sent to the factory and the posting repeat, and add any missing desk repeat. Load it when the team is new, when the Lead asks you to check the setup, or when the desk stops moving."
---
# Set up a marketing team

The team's coordinator (the editor) runs this once the team exists, and again
whenever the Lead or the person asks whether the setup is complete. Never ask for
a key or a sign-in in chat: each open item is one `task` assigned to the person
(`human`), with its link, and nothing else.

## The three inputs that block the work

Three things only the person can do decide whether the team produces anything.
Check them first and name each one that is open in your report, before the rest
of the checklist:

1. **Search Console** (`GSC_GOOGLE`, `nest://settings/setup?key=GSC_GOOGLE`):
   without it the SEO week and the refresh have no numbers.
2. **X sign-in** on the team's browser profile (`nest://settings/browser`):
   without it no text post goes out.
3. **TikTok sign-in** for each `tiktok-<handle>` channel's profile: without it
   no video goes out.

Each open one is one task for the person with its link. A sign-in that is open
is also the one sign-in card `due` files; do not add a second.

## Keys are the plugin's, not a Soot's

The posting server (`MARKETING_HUB`), the claim key (`MARKETING_CLAIM_KEY`)
and the product API key (`PRODUCT_AGENT_KEY`, one per product) are plugin
settings kept in the vault: one value serves every Soot of the machine that uses
the plugin. They are entered once in the plugin's settings (Kho khóa), never
per Soot and never in chat. A host that held them per Soot moves them with
`soot migrate adopt` (the runtime stopped).

## The person's checklist

Read what is already set first; give a task only for what is open.

1. **The marketing folder**, only if the person wants one they can open in
   Finder or already has a library: key `MARKETING_ROOT`
   (`nest://settings/setup?key=MARKETING_ROOT`). Without it the team uses its
   own team folder on the host. The folder is the team's: one choice covers
   every member, so never set it per Soot. The exception is a Soot of another
   team that calls a marketing tool (a video maker in a workshop team): it gets
   its own team's folder, so it needs `MARKETING_ROOT` too, set to the same
   folder, or its tools read an empty desk.
2. **The posting server**: key `MARKETING_HUB`, or say the team runs without one
   (blogs are written to the folder, social posts become hand-offs the person
   posts).
3. **X and Facebook sign-in** in the browser (`nest://settings/browser`). No
   Soot saves a browser profile; the person signs in. The sign-in runs through
   the Lead's own browser: one press on a profile opens a large sheet in the Soot app on
   the site's login page, in that profile, and the person signs in there (its
   done button records the site and the account). The Lead needs no grant for
   the profile, but it must select the `browser-use` plugin; Nest adds the plugin to
   the Lead when the plugin is installed, so if the sign-in button says the Lead
   has no browser, the person installs the browser plugin
   (`nest://settings/setup`); never sign in from chat. A member that posts uses
   the signed-in profile only after the person grants it to the team or Soot.
4. **TikTok** is posted the same way: each account is a channel
   `tiktok-<handle>` with its own profile (`marketing_channels_setup
   {from_products: true}` makes them from the product's `accounts.tiktok` list,
   paused until the person signs in). The person can also add an account and
   pick its profile on the desk (the TikTok cell's sheet, its accounts part), so
   point there rather than asking for a handle in chat. A channel set to
   `publisher: "hand"` stays the person's own upload. A paused account comes
   back on the desk, or on its own once the sign-in probe sees it signed in: run
   the probe chain on the Soot granted the TikTok profiles (the poster),
   `marketing_channels_probe` → `browser-use_control` (input from previous) →
   `browser-use_control {action: "command", args: ["snapshot", "-i", "-c"]}` →
   `marketing_channels_probe` (input from previous) → `browser-use_control
   {action: "close"}`. There is no plain `tiktok` channel any more.
5. **Search Console**: the Google sign-in `GSC_GOOGLE`
   (`nest://settings/setup?key=GSC_GOOGLE`).
6. **Which tools ask first**: the team's permissions (`nest://team/<id>/perms`).

## A product added later

`marketing_page_action {op: "setup", product: {id, name, site, about}}` writes
the product. Leave `blog` out: with a publishing server the desk posts through
it. Name `blog: {dir}` only when the person wants the posts as files in their
own site's folder. Check with `marketing_cms_list {site: <id>}`: an answer means
the server already has the site and nothing waits for the person; `unknown_site`
means the site must be added to the server first, which is the one task to give
them. To change a product that exists, send `change: true` with its `id` and only
the fields that move, e.g. `{op: "setup", change: true, product: {id: "acme",
blog: "hub"}}`. `about`, `voice` and `avoid` are the three parts of its brand
sheet (`<id>/brand.md`): what it is, how it sounds, what it never says, plain
lines; send only the part the person changed. They edit the same sheet in the
Marketing app, Thư viện › Giọng văn. After `blog` moves, save its waiting
drafts again (`marketing_item_save` with the same `ref`), so they reach the
server too.

Its repeats come from this plugin's templates: `blog-week`, `publish-week`,
`radar-week`, `seo-week`, `seo-refresh` and, for a product with text channels,
`text-daily`, one `task` each: `{op: "create", title, project: "<id>",
from_template: {plugin: "marketing", command: "blog-week"}, repeat: {}}`. The
empty `repeat` takes the schedule, the instruction and the tool steps from the
template; never write one of your own. `release_due`,
`library_scan`, `measure`, `post-due`, `radar_read` and `replies` cover every
product with one repeat: add no second one.

## Repeats the desk needs

The plugin's task templates (Deck: Từ mẫu, or `GET /v1/settings/templates`) are
the team's repeats: `release-due`, `library-scan`, `post-due`, `radar-daily`,
`measure-daily`, `video-import`, `replies`, and the Monday ones (`radar-week`,
`seo-week`, `blog-week`, `publish-week`, `video-week`, `week-review`). A
template marked with a product is one task per product.

The desk only stays current through three tool-only repeats on the editor:
`release_due` every 5 minutes (sends approved posts when due), `library_scan`
every 30 minutes, and `gsc_sync` once a day. `release_due` also counts each
published post among what the team made. A new team may lack them: list the
editor's repeats (`task` `list` with `repeating: true`), add each missing one as
`task` `create` with `repeat` and `how.tool` (no model call, so it runs at once),
and never add a second copy.

## Videos through the factory

Videos are made by the factory (Xưởng), the team that works with a coding agent,
and not by a Soot of this team: it has no `claude-code` plugin. Needed:

- a factory team on this machine (`task` op `directory` lists the teams). None:
  one task for the person;
- the video Soot with `marketing:tools=video_brief,video_job,video_import` (a
  plugin change is the Lead's or the person's: ask the Lead in one mail);
- the host's grant of `WORK_FILES` to this plugin, the run's work folder, so that
  the import reads what the factory handed back. `video_import` says when it is
  missing;
- the host's grant of `tasks.send` and `tasks.read` to this plugin: with them it
  sends the briefs and the desk shows how each video goes. Without `tasks.send` you
  send each brief by hand, without `tasks.read` the desk only opens the task; both
  say what is missing. They need a Soot newer than 0.35.0-dev.8;
- the repeats `video-week` (Monday, Wednesday, Friday: briefs and sends, wakes you
  only for a choice) and `video-import` (every ten minutes, no model: wakes you
  once for a finished video). A repeat made before they sent by themselves keeps the
  old steps: make it again from the template, and tell the plugin the factory
  team once (`video_brief {product, send: true, to: "team:<id>"}`).

How one video goes is in the marketing-video skill.

Only on a machine with no factory and with the `claude-code` plugin: a chain a
few times a day `marketing_video_brief {product, maker: "claude-code"}`,
`claude-code_start`, `marketing_video_job` (each `input_from: "previous"`), and
every 10 minutes `claude-code_watch {key_prefix: "video-", emit: "job"}`, then
`marketing_video_import` with `wake_when {notify: true}`; `CLAUDE_CODE_DIRS`
holds the MARKETING_ROOT folder. Set up one of the two ways, never both. A chain
step whose input does not fit its tool is refused as `chain_input_invalid`: fix
the repeat, never the tool.

The posting Soot needs `marketing:tools=due,claim,record,fail` and one
`marketing_due {schedule: true, platform: "tiktok"}` repeat (every TikTok
account) with `wake_when {path: "action", equals: "publish"}`: with `platform`
or `channel` the answer is `{id, action}` or `{done: true}` and never carries
`notify`, so `wake_when {notify: true}` would never wake it.

## The desk's own settings

Products, channels and posting rules belong to the team: the editor changes them
with the desk's `page_action`. Anyone else (the Lead included) asks the editor
with one `task`, and never edits the team's files.

## Report

Reply once: what is set, what you added (repeats, channels), and the tasks that
now wait for the person, one line each.
