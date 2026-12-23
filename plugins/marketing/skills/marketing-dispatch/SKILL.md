---
name: marketing-dispatch
description: "Without a hub: act on marketing_due — claim, publish through the channel's publisher, record, and file the one Cần bạn item (sign-in first)."
---
# Dispatch: claim, publish, record (no hub)

> **Roles are jobs, not Soots.** Editor, Writer, Researcher, Producer and Poster
> below name jobs. When one Soot holds them (a team's general Soot), a hand-off
> to another job is that job's next step, done by you in the same run: never a
> task, a review run or a Cần bạn card for a role no Soot on the team has. Open a
> task for another Soot only when the team has a Soot for that job.

The blog's own publishing needs no model: the `marketing-blog` schedule runs
`due → claim → the blog plugin's publish → record` as tools. It wakes you only when a
step failed (its output is attached): if it carries an `intent_id` and the
post is not live, `marketing_fail {intent_id, status:"failed", reason}`;
otherwise nothing. This skill is for the rest (X, Facebook, Reddit, unpublish).

Items of the Marketing desk (`MK-…`) never pass through this queue: the Editor
publishes them or they become the founder's hand-offs, and a desk community
post is never claimed or posted by a Soot.

The tool-only dispatch schedule ran `marketing_due` and woke you. Act on its
answer with few calls: never call `marketing_items` (the claim carries the
text) or `update_plan`, never snapshot a page twice when once tells you,
and keep every text you write to one short line.

1. For each id in `publish` (`action:"publish"`), `reply` (`action:"reply"`)
   and `unpublish` (`action:"unpublish"`): `marketing_claim {id, action}`. A
   `refused` answer is final for this turn; its reason is already on the post.
2. Give each claim to its channel's publisher: the blog's plugin `publish` tool,
   or, for a `browser` channel (X, Facebook, Reddit, TikTok), the
   `marketing-browser-post` skill (read it once, only when you hold such a
   claim). With `verify_first: true`, only look and record what you find.
3. `published` → `marketing_record {intent_id, url, platform_id}`; a video
   adds `result` (sound, cover, link comment: marketing-browser-post's "What
   `result` holds"). `failed` →
   `marketing_fail {intent_id, status:"failed", reason}`. Sign-in, captcha or
   changed page → `status:"needs_person"`, `reason` `signed_out`, `captcha`
   or `layout_changed`, and stop that channel's other claims this turn (fail
   each the same way without opening the page again). Not sure it went out →
   `status:"uncertain"`. One publisher call per claim, ever.
   Posts are lined up at least 12 hours ahead and the owner may edit them on
   the desk until 15 minutes before the slot. The claim carries that final
   revision; never edit a post through the desk's `edit` action.
4. Do not file Cần bạn items. The host raises the card for each need (a sign-in,
   a captcha, a late or uncertain post, a reply for a person) by itself from the
   dispatch tick, and applies the person's pick with no model; the sign-in probe
   then checks the session and raises the card again if the channel is still
   signed out.
   End the turn with one line.
5. **Only one pick wakes you**: "Đã lên — dán liên kết" on an uncertain post. Its
   prompt names the key: ask for the post's link with one `report_blocker` (no
   options) and pass the key and the link to the Editor in one line; the Editor
   applies the pick.
