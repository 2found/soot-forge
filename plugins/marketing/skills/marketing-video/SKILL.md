---
name: marketing-video
description: "Make a picture post (carousel: a list, a ranking, a comparison) yourself with slides_make, or turn a post or a chapter highlight into a short video through the factory team: brief it, take the files it hands back in as drafts, queue them. Render failures and weak hooks stay drafts with the reason."
---
# A short video or a picture post (marketing-video)

> **Roles are jobs, not Soots.** Editor, Writer, Researcher, Producer and Poster
> below name jobs. When one Soot holds them (a team's general Soot), a hand-off
> to another job is that job's next step, done by you in the same run: never a
> task, a review run or a Cần bạn card for a role no Soot on the team has. Open a
> task for another Soot only when the team has a Soot for that job.

You turn one published post, or one chapter highlight, into one short video
and queue it on X, Facebook and TikTok. The factory (Xưởng) makes the video; you
brief it, send it and take it in. Never make it yourself while there is a factory,
and never start a coding session for it.

## Pictures or a video
A list, a ranking, a comparison or a set of facts is a **picture post**: you make it
here, in a minute, with no factory. A scene, a character or a mood is a video: brief
the factory (below). When both would do, make the picture post.

### A picture post
1. Gather the facts with a tool or a source you read today: every number, name and
   claim on a slide has one, and `source` names it. What you cannot check stays out.
   What a reader is sent to must really be there: open it first.
2. Write 4 to 8 slides, one thought each, about 30 words at most:
   `cover` (the question or the promise, `mark` the one number that carries it),
   then `list` or `item` slides, the strongest first, last a slide that asks the
   reader one easy question. Say who each thing suits and why, not that it is good.
   No price, no "miễn phí", no other site's covers or screenshots.
3. `marketing_slides_make {channel, slug, title, caption, slides, source}`. Refused:
   the answer names the slide and what to cut. Shorten, never drop a source.
4. Look at the pictures (the paths are in `pictures`) before you report: cut names,
   wrong marks, a claim with no source. The same slug again replaces the post.
5. It stands on the desk's Video tab, waiting for the owner to post. Tell the team in
   two lines: what it is about and that it waits there. Never post it yourself.
   The owner posts it, or presses *Đăng giúp tôi* there and the factory does.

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
3. Save it: `item_save {format: "video", slug, title, series, topic}`,
   where `topic` names the scene, where it comes from and the one thing a viewer
   should do next. `video_brief` takes it before any other source.
4. No plan and nothing asked: `video_brief` falls back to graded signals and new
   posts. `all_sources_have_videos` with no plan is one line in the report: which
   series you propose and why, from the numbers.
Finished videos the owner has not posted yet come first: with three waiting on a
channel, make no new one and say which three wait.

## 1. Brief and send
`marketing_video_brief {send: true, every_days: 2}` picks the sources, an
asked item of the plan first, and sends each brief to the factory by itself. It
answers what it `sent`. With `notify: true` one thing is yours, in `needs`:
- **to**: it does not know the factory team yet. Find it with `task` op
  `directory` and call again with `to: "team:<id>"`, once. The factory may be on
  another machine: `to: "team:<id>@<machine>"`, TikTok accounts only.
- **episode**: choose this week's episode (above), then call again.
- **send**: you send this `brief`, because its source is a Radar signal (an
  outsider's words) or this machine has not granted the plugin `tasks.send`; `say`
  says which. `task` op `send` to the factory team with `title`, `detail`
  and `request_id` exactly as given and `wait: true`, then `marketing_video_job {key, task: "<the id
  send answered>"}`; refused: `marketing_video_job {key, error}`. Then call
  `video_brief` again for the other accounts.
- **error**: the runtime refused the send. The plugin keeps the brief and sends the
  same one again: say the reason, never send it by hand.

End the run. A finished video wakes you. Never send again to ask how it goes.

## 2. Take it in
You are woken by the factory's answer, or by `video_job {follow: true}` with the
finished videos in `take`.
- **done**: `storage` op `list` with the factory team as `scope` (`to` in `take`)
  and `path: "Task results"` shows what it handed back, in a folder named after the
  task's title. `task` op `get` answers `not found` outside the chat that sent the
  work; the list does not need it. `storage` op `pull` the folder that holds
  `08-delivery` (a file over 100 MiB is skipped there and pulled by its own path),
  then `marketing_video_import {request_id, files: "<the folder pull wrote>"}`. When the answer says that the folder was put in the marketing folder
  itself, call it with `{request_id}` alone.
- **needs_input**, or files that the import refuses: start the same task again
  (`task` op `start`) with the answer or with what is missing. Never a second task. Where this
  chat may not start it, a question waits for the owner in Cần bạn, and for files
  that the import refuses call `marketing_video_import {request_id, error}`.
- **failed** or **declined**: `marketing_video_import {request_id, error: "<its
  reason>"}`. `retry: true` means the next brief offers that source once more, as
  new work. A video the plugin sent is recorded as failed without you.

**A factory on another machine** hands no files back: never `storage` pull or
`video_import` for it. `video_job {follow: true}` has already put its video on the
desk and names it in `ready`: tell the owner in one line which video is ready to post
by hand, on which account, and that the file is on that `machine`; `unread: true`
means the answer said too little, so link its task. A brief you sent there yourself
(a Radar signal): when its answer comes, `marketing_video_job {key, answer: "<the
whole answer>"}` does the same; a failed one is `video_import {request_id, error}` as above.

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
