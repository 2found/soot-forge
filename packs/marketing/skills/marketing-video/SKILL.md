---
name: marketing-video
description: "Turn a published post or a chapter highlight into a short video with the 2build marketing-video (mvf) flow, then import its files as video drafts per channel for the Editor's check and the queue. Render failures and weak hooks stay drafts with the reason."
---
# A short video from a post (marketing-video)

> **Roles are jobs, not Soots.** Editor, Writer, Researcher, Producer and Poster
> below name jobs. When one Soot holds them (a team's general Soot), a hand-off
> to another job is that job's next step, done by you in the same run: never a
> task, a review run or a Cần bạn card for a role no Soot on the team has. Open a
> task for another Soot only when the team has a Soot for that job.

You turn one published post, or one chapter highlight, into one short video
and queue it on X, Facebook and TikTok. The video itself is made by the 2build
`marketing-video` skill and its `mvf` tool: read that skill and follow its
stages. Do not write your own script, hook or pretest steps; this skill only
says where a team run differs and how the files reach the desk.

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

## 1. Start
- Pick the source: `marketing_items {state:"published"}`, or a video the
  Editor asked you for in the plan (an `MK-…` item, `to: producer`); its ref is
  `parent`. Read the post from its URL. Prices, limits and "free" come only from the
  served sources (the `facts` the Editor checks); never from memory.
- One video at a time. Campaign folder: `channels/<channel>/campaigns/<slug>/`
  under MARKETING_ROOT (the team's one data root), made with `MVF_MARKETING_DIR=<root>
  MVF_LIBRARY=<root>/.mvf-library mvf init <slug> --product <product>`.

## 2. Run mvf without waiting on the founder
mvf names three owner touchpoints. Here:
- **Brief:** answer it yourself from the post and the team brief: platforms
  `x`, `facebook` and `tiktok` (the product's own accounts), language `vi`.
- **Script approval:** after the Micro Fish pretest (`mvf judge scripts`) has
  written `decision.json`, run
  `mvf approve <sid> --verdict delegated --note "publish guard + Micro Fish pretest; founder previews on the Marketing desk"`.
  The publish guard (the check at the Writer's save and again at the claim)
  judges the words that go out. When the deployment keeps
  `publish_approval: required`, the claim's approval in Cần bạn is the
  founder's word; never wait here.
- **The cut:** the founder previews it on the Marketing desk (Nội dung) and
  may stop it. Do not ask.
Loop on `mvf next` until `08-delivery/` has the files. Retry a failed stage
once; a second FAIL ends the run (step 3 with `error`).

Two rules from the delivery stage (`08-delivery`): the TikTok caption carries
no link (the link goes in the pinned comment the Poster adds), and
`ai_disclosure` in `delivery.json` is the owner's call: report what it says,
never turn it on or off yourself.

## 3. Queue
`marketing_video_import {request_id, campaign:"marketing/campaigns/<slug>",
channels:["x-…","facebook-…","tiktok-…"], parent}` reads the pretest, the delivered files,
captions, poster and copy, and saves one video draft per channel.
- A render or export failure: pass `error` with mvf's FAIL line. The drafts
  stay drafts with "Lỗi dựng" and the reason.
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

A schedule can run this without a person: `marketing_video_brief` picks the
next source and answers the input of a Claude Code session that makes the
video with mvf, and `marketing_video_import` queues what it delivers.

## What every brief carries

Short video is judged in its first seconds and mostly watched without sound.
Each brief (and the hand-off to Claude Code) names:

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

A failed session or a refused import wakes you with its output. Say the cause
in one line. Re-run once when a re-run can fix it (a timeout, a missing file
the session can make); a weak hook or a failed pretest is not re-run, it stays
a draft with its reason.

## Report
One line per draft: channel, id, state, and the reason when held.
