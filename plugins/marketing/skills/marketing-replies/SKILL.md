---
name: marketing-replies
description: "Read replies and comments on social channels, classify each (safe, complaint, money, account, flagged, spam), answer only safe ones through check and claim, and raise the rest as Cần bạn items."
---
# Replies and comments

> **Roles are jobs, not Soots.** Editor, Writer, Researcher, Producer and Poster
> below name jobs. When one Soot holds them (a team's general Soot), a hand-off
> to another job is that job's next step, done by you in the same run: never a
> task, a review run or a Cần bạn card for a role no Soot on the team has. Open a
> task for another Soot only when the team has a Soot for that job.

A tool-only schedule runs `marketing_replies_sync` every 2 hours. It reads
watched Reddit threads by RSS and wakes you only when there is something to
do:

- `classify`: saved replies with no class yet;
- `read`: browser channels (X, a Facebook Page) whose notifications were last
  read more than 2 hours ago.

The watched Reddit threads include every community post the founder posted
from the Marketing desk: pasting its Reddit link there (`confirm`) adds the
thread to the watch. A thread is read only when the plugin's Reddit channel has
the account it posts as (set in Kênh đăng on the desk, or by the Lead's channel setup tool), so the
founder's own comments are not counted as readers'. Without that account
nothing is read: say so once in your report.

## Read (browser channels)

For each channel in `read`, open its notifications or the comments under the
channel's recent posts with `browser-use_control`. Classify each page first,
as `marketing-browser-post` says: signed out or a captcha means you stop that
channel and raise it. Collect only replies to this account's own posts.

## Classify

Give each reply exactly one class:

| class | when | what happens |
|---|---|---|
| `safe` | thanks, a reading question, a recommendation, a friendly remark | you may answer |
| `complaint` | anger, a bug or quality complaint, a translation complaint | never answered; one Cần bạn item, "Phàn nàn" |
| `money` | payment, top-up, refund, price dispute | never answered; one Cần bạn item, "Tiền" |
| `account` | a reader cannot sign in, lost purchase, account data | only the fixed support pointer (`rules.support_reply`); one Cần bạn item labelled `rules.support_label` (default "Chuyển Hỗ trợ") with the thread link |
| `flagged` | anything you are unsure of, legal, press, a minor, personal data | never answered; one Cần bạn item, "Cần xem" |
| `spam` | spam, bots, scams | ignored |

When in doubt, use `flagged`. Never ask a reader for an email, a phone
number or account details in public.

Save each batch with `marketing_reply_save {channel, items:[…]}`, one call per
channel: `{id, class}` for a synced reply, or `{reply_url, thread_url,
parent_post, author_handle, text, class}` for one read in the browser. A
replay is harmless. The call also marks that channel as read, even with no
items.

## Answer (safe only)

1. Write one short, kind reply in the channel's voice. Use no link on X, no
   offer or price unless it is in the served facts, and no other handle.
2. `marketing_draft_save {kind:"reply", channel, parent:"R-…", body,
   request_id}`. The tool takes the target from the saved reply. It refuses
   a reply that is not `safe`.
3. `marketing_check` on the draft; then the Editor, who holds the schedule
   tool, gives it a slot (a team with one Soot schedules it itself). The
   reply goes out through `marketing_claim {action:"reply"}` and
   `marketing-browser-post` under the channel's reply cap and spacing, like
   any post.

An `account` reply already has its pointer draft (`drafts` in the answer):
check it as it is, and the Editor schedules it; never change its text.

## Raise the rest

`marketing_due` lists every `complaint`, `money`, `account` and `flagged`
reply in `needs`, and its `ask` is the next one as a ready Cần bạn item: the
class label and the reply's text, the platform, why Soot does not answer, and
"Mở bình luận: <link>". You do not hold the tools that mark a need raised or
take the person's answer (raised and answer); the Editor does. End your report
with one line per item copied from `ask` (class, the reply's text, the platform
and the comment link) and name the `ask.keys`, so the Editor raises ONE Cần bạn
item with `report_blocker` and marks those keys raised. A team with one Soot
that holds both tools does it itself: it marks `ask.keys` raised first, then,
as the last call of the turn (it stops the turn), `report_blocker` with
`summary`, `missing` and `options` copied exactly from `ask`. One comment per
item; the next one comes after the person's answer. Never answer these
yourself and never pass a reader's details to another Soot.

On the Marketing desk the same replies show on Hôm nay under **Cần trả lời**,
with the drafted safe replies folded below them. When the founder answers one
there and presses Đã trả lời (`reply_done`), the reply and its Cần bạn item
close: do not raise it again.
