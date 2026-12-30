---
name: marketing-video
description: "Turn a published post or a chapter highlight into a short video: brief it, send it to the factory team, take the files it hands back in as video drafts per channel for the Editor's check and the queue. Render failures and weak hooks stay drafts with the reason."
---
# A short video from a post (marketing-video)

> **Roles are jobs, not Soots.** Editor, Writer, Researcher, Producer and Poster
> below name jobs. When one Soot holds them (a team's general Soot), a hand-off
> to another job is that job's next step, done by you in the same run: never a
> task, a review run or a Cần bạn card for a role no Soot on the team has. Open a
> task for another Soot only when the team has a Soot for that job.

You turn one published post, or one chapter highlight, into one short video
and queue it on X, Facebook and TikTok. The factory (Xưởng) makes the video; you
brief it, send it and take it in. Never make it yourself while there is a factory,
and never start a coding session for it.

## Which video this week
A channel grows on what already worked there, so the week's video comes from the
channel's own plan before it comes from a blog post:
1. Read the video channel's docs (`file_read channels/<channel>/docs`, its series
   plans and decisions) and `video_stats` (`top`: the account's most viewed videos,
   hand-posted ones too). A line the owner makes by hand is the
   owner's: leave it. A line planned for the team, or for nobody, is yours.
2. An `asked` video item already waiting (`items`, format video) is this week's.
   With none, take the next episode of the plan that has no campaign folder and no item yet,
   at the line's own pace (one a week when it says so). Prefer the line whose last
   videos held the most viewers.
3. Save it: `item_save {product, format: "video", slug, title, series, topic}`,
   where `topic` names the scene, where it comes from and the one thing a viewer
   should do next. `video_brief` takes it before any other source.
4. No plan and nothing asked: `video_brief` falls back to graded signals and new
   posts. `all_sources_have_videos` with no plan is one line in the report: which
   series you propose and why, from the numbers.
Finished videos the owner has not posted yet come first: with three waiting on a
channel, make no new one and say which three wait.

## 1. Brief and send
1. `marketing_video_brief {product}` (or `channels`) picks the source, an asked
   item of the plan first. It answers `{key, request_id, project, title, detail}`,
   or `{done: true, reason}`: then there is nothing to make.
2. `task` op `send`: `to` the factory team (`team:<id>`; `task` op `directory`
   names it), with `project`, `title`, `detail` and `request_id` exactly as
   answered and `wait: true`. `detail` says which files to hand back: leave it as
   it is, with at most one line of your own on top, such as the episode's hook.
   Leave `project` out when the send refuses it as unknown.
3. `marketing_video_job {key, task: "<the id send answered>"}`, so the desk shows
   it. When the send was refused: `marketing_video_job {key, error}`, and say why.
4. End the run. The answer wakes you. Never send again to ask how it goes.

## 2. Take it in
The answer starts with `outcome:` and names the files by `scope` and `path`.
- **done**: `storage` op `pull` with that `scope` and the task's folder
  (`Task results/<task>`; a file over 100 MiB is skipped there and pulled by its
  own path), then `marketing_video_import {request_id, files: "<the folder pull
  wrote>"}`. When the answer says that the folder was put in the marketing folder
  itself, call it with `{request_id}` alone.
- **needs_input**, or files that the import refuses: start the same task again
  (`task` op `start`) with the answer or with what is missing. Never a second task.
- **failed** or **declined**: `marketing_video_import {request_id, error: "<its
  reason>"}`. `retry: true` means the next brief offers that source once more.

Two rules for what comes back: the TikTok caption carries
no link (the link goes in the pinned comment the Poster adds), and
`ai_disclosure` in `delivery.json` is the owner's call: report what it says,
never turn it on or off yourself.

## 3. Queue
The import reads the pretest, the delivered files, captions, poster and copy, and
saves one video draft per channel.
- A platform's file that is missing or failed its check: that draft stays a draft
  with "Lỗi dựng" and the reason.
- A hook under the pretest bar, or no Micro Fish round: the drafts stay drafts
  with "Câu mở đầu yếu". Nothing is queued; do not lower the bar or re-run
  the panel until it agrees.
- Otherwise the Writer's or the Poster's check judges each draft and the
  Editor gives it a slot; caps, spacing and quiet hours apply as for any post.
  The Poster uploads it (its own browser skill). You hold none of those
  steps: your part ends at the import.
- Review window: a queued video is lined up at least 12 hours before its slot
  (`review_window`, a desk setting) and the owner may edit its caption, cover,
  TikTok sound and time until 15 minutes before. You never edit through the
  desk's `edit` action (person only, `owner_only` for you); to change words, ask
  the Writer or the Poster to save the draft again.
- The import keeps `cover.jpg` and the spot frames as the owner's cover
  choices. A TikTok caption's link is moved out of the caption into `link`;
  the Publisher posts it as a pinned comment.
Re-importing the same campaign after a fix updates the same drafts.

TikTok is a normal queued channel: a `tiktok-<handle>` channel is posted by
the Publisher from its own named browser profile (its browser skill,
"Upload a video (TikTok)"), once the person has signed that account in. Make
one video per account (its own video channel folder) and pass that one
`tiktok-<handle>` in `channels`; the draft carries the running campaign's
TikTok link in `link`, never in the caption. Only a channel the founder set to `hand` is posted by the
founder: on Hôm nay the finished video waits as a hand-off and the founder
pastes the link (**Dán link đã đăng**), which records it. Never record a
TikTok link yourself; a link the founder sends in the chat goes to the Editor,
who confirms it on the desk.

The Poster reports the sound, cover and link comment it used when it records
the post; the desk shows them on the posted video.

A machine with no factory may make videos with the `claude-code` plugin instead
(marketing-setup, "Videos through the factory"). One way per team: a video that
one of them is making is refused for the other (`made_elsewhere`).

## What every brief carries

Short video is judged in its first seconds and mostly watched without sound.
`video_brief` writes these into `detail`; a line you add keeps to them:

- **hook_3s**: what is on screen and what is said in the first three seconds.
  The promise or the surprise comes first; no logo, no greeting, no slow open.
- **captions**: burned-in captions for every spoken line, readable on a phone
  (the platform's safe zone, never under its buttons).
- **one render per platform**: TikTok gets its own 9x16 cut with its own
  caption and sound; never a cross-posted file with another platform's
  watermark or frame.
- **ai_disclosure**: what in the video is AI-made, stated in the hand-off. The
  platform's AI label is the owner's call: report it, never set it.

The weekly plan is three videos a week per signed-in channel at most; a week
with no strong source makes fewer, never filler.

## When a render fails

Say the cause in one line. The source is briefed once more by itself (`retry:
true`); after a second failure it is left alone. A weak hook or a failed pretest
is not made again, it stays a draft with its reason. An import refused for a
missing grant (`not_configured`) is no failed video: ask the person for the grant
and import again.

## Report
One line per draft: channel, id, state, and the reason when held.
