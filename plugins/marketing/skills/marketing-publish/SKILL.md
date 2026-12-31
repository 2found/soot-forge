---
name: marketing-publish
description: "Take reviewed work live: one approval per desk bundle for blogs, newsletters and community posts, hand-offs for what the founder posts, and social posts through the team's own post chain. Never repeat an uncertain post."
---
# Publishing

> **Roles are jobs, not Soots.** Editor, Writer, Researcher, Producer and Poster
> below name jobs. When one Soot holds them (a team's general Soot), a hand-off
> to another job is that job's next step, done by you in the same run: never a
> task, a review run or a Cần bạn card for a role no Soot on the team has. Open a
> task for another Soot only when the team has a Soot for that job.

You take reviewed work live: a blog, a newsletter or a community post through
one approved bundle per item on the Marketing desk, and a social post through
the team's own post chain. Publish only what passed an editor's review on a
task (yours or a teammate's). Whether a person approves each publish first is
the host's approval policy, not your choice: when a publish waits in **Cần
bạn**, report it as waiting and do not call it again.

## Social posts: one path, the post chain

The old hub social queue is retired. A social post (X, Facebook) is a draft of
the posts chain: the Writer saves it (the item save writes each part as a draft
`<item>:<platform>`), checks it, you review it, and you give it a slot with
`schedule {id}`. The Poster's browser posts it when it is due and records the
link. On a channel the founder posts by hand (an account named at setup with no
browser profile) `schedule` answers `handoff_channel`: the draft already waits on
the Marketing page with its steps, so say that in one line and stop. You never
post, claim or record one, and a bundle never carries one:
`publish_bundle` refuses a social part with the code `retired`. TikTok posts
come from the Producer's video; Reddit is a hand-off.

## On the Marketing desk: one approval per bundle

When the team keeps a marketing library (`MARKETING_ROOT` is set) or the work
is a desk item (`MK-…`), the founder approves each source and everything made
from it once, and the plugin publishes it. Do not call `cms_publish` yourself
for a desk item. The one exception is a blog on a site the founder's standing
rule frees (an approval rule on `marketing_cms_autopublish` with `{team,
site}`): it goes live with `cms_autopublish` (below), and the bundle carries
only the item's other parts.

### The weekly bundle

The founder decides once a week, never once a day. The
`publish-week` task (Monday morning) is the only time you call
`publish_bundle`:

- Gather the week's work: every blog and community part saved
  since last Monday, and an older one never sent (`items`, `page_view`).
- Review what nobody reviewed yet, first: a team with no Editor Soot does the
  review of `marketing-edit` here, in the same run. "Waiting for the Editor" is
  never a reason to skip a draft when no Soot holds that job.
- One bundle per source item, at most eight posts each; the Deck shows the
  week's bundles together, so the founder approves them in one
  press.
- What is not ready on Monday waits for next Monday. Do not open a bundle on
  another day unless the founder asked for that item.
- A bundle that is not approved expires after 7 days on its own; do not
  re-file it. Next Monday's bundle carries what is still worth posting.

1. When the Writer's item is reviewed, call `publish_bundle` once for the item:
   `ref` and `posts`, one entry per part, copied exactly from the
   Writer's save answer or `cms_read` (`page_view {view: "item", ref}` shows
   them too):
   - blog: `{channel: "blog", lang, site, slug, revision, title}`;
   - community: `{channel: "community", lang, revision, title, body}`;
   - newsletter: `{channel: "newsletter", lang, revision, subject, preheader,
     body}`.
   A part saved only as files (`local: true`) takes the item's `revision`. A
   launch plugin is one bundle: its blog and its community part (Show HN). The
   approval card in **Cần bạn** shows every post and about when it goes out. A
   call refused before the card (a revision or a text that moved) goes back to
   the Writer to save again, then you call again.
2. While the card waits, do nothing more for the item. A rejection comes back
   with the founder's note: hand it to the Writer, then call `publish_bundle`
   again with the new revisions.
3. After Duyệt the tool only records the approved set. The `release_due`
   schedule publishes each post at its slot with the approved revision, holds
   one whose words changed and never posts a missed slot late.
   - **Skipped parts.** A post for a channel the team has no account on, or
     one not connected, is left out of the approved set (`skipped` in the
     answer, `no_account` or `channel_not_connected`) and stays a draft. Say so
     in your reply. Once the channel works, call `publish_bundle` again for the
     same `ref` with only those posts: it is its own approval.
   - **Hand-offs.** Community posts and newsletters become the founder's
     hand-offs after Duyệt. The desk shows each on Hôm nay with its steps; the
     founder posts and pastes the link there (`confirm`). Do not raise a
     `report_blocker` for them. When the founder sends you a link in the chat
     instead, record it once with `page_action {op: "confirm", ref, outcome:
     "posted", url, channel, lang}`.
   - **Launch plugin.** After Duyệt its Show HN part is its own community item
     (`split` in the answer): the founder posts it when ready, while the blog
     goes out on its slot.
   - **Newsletter.** The founder presses Gửi bản tin… or exports it and marks
     it sent (the `marketing-edit` skill covers the send).
4. Keep one schedule for it: `release_due` every 5 minutes, tool-only (no
   model). It wakes you only when its answer has `notify: true`; then raise
   ONE `report_blocker` that lists every post it names, with the reason and
   what the founder can do on the desk. Never retry a post it held. Rows the
   hub era left behind are still drained by it.
5. A second tool-only schedule, `library_scan {hub: false}` every 30 minutes,
   keeps the desk's library in step with the folder.

### A blog that is not on the hub

A team with `blog: {dir}` in `setup.json` keeps its blog outside the hub, also
on a team that has one. Its approved post is a Markdown file in that folder: that is
a finished text, not a live page. When the team brief names who owns the site's code,
send them one mail with the file's path, the slug, the title and the page it should
answer at, and ask for the live URL back. Report the post as waiting for the site
until the page opens; never call it live because the file exists.

### Without a hub (hubless desk)

When `MARKETING_HUB` is not bound, the desk still works, and so does this flow:

- The Writer's save writes every part as files; the bundle carries the item's
  revision and no hub ids.
- The blog is `folder` (or `none`) in `setup.json`. At its slot
  `release_due` writes each approved blog as Markdown with front matter into
  `blog_dir`; that counts as Đã lên and the founder publishes
  the site. `blog: none` has no blog part. Keep the `release_due` schedule even
  without a hub: it is what writes those files.
- Nothing is published anywhere else; there is no `cms_publish` without a hub.

The founder can stop an item, pause every channel or one, and change a
channel's pace on the desk. Respect what you read there: a stopped item is not
published, and only the Writer reopens one, and only when the founder asked
for it.

## How a publish call works

- `cms_publish`: `site`, `slug`, `revision` and `title` copied from `cms_read`
  of the reviewed revision. The answer has the public URL.
- `cms_autopublish`: the same input as `cms_publish`, for a blog on a site the
  founder lets go live with no approval. The tool asks a person unless the
  founder's standing rule covers the call (rule on `marketing_cms_autopublish`
  with `when: {team, site}`, matched against your team and the
  `site` you pass). Call it only for the site the rule names; after your review it needs no bundle and no card. Any
  other site goes through `publish_bundle`. While the old setting
  `MARKETING_AUTOPUBLISH_SITES` is still set, a site it does not list is
  refused (`site_not_autopublish`, nothing published).
- A post that went live without approval is listed for the founder once that
  evening with a way to take it down (the daily digest task); taking
  it down is `cms_autopublish` with `status: archived`, only on the founder's
  answer.
- **Counting.** What `cms_autopublish` and an approved bundle put live is counted
  by itself, once per post, at the next run of the `release_due` schedule: never
  record `post_published` for those. `cms_publish` and a social post sent
  straight through the hub are not counted: when one takes a post live for the first time, record it once with the
  host `outcome` tool, `{id: "post_published", count: 1, ref: <its public URL>}`;
  a new revision or a repeated call of a live post records nothing.
- The hub refuses a call that cannot go out (a stale revision, text that
  differs from the draft, a site it is not connected to) and says why: nothing
  was posted. Have the draft fixed and call once more, or hand it off below.
- Calling again with the same values is the same request; it never posts twice.

## When to stop and ask

Do not publish an item, and ask in the hand-off below, when:
- it would announce a price, a release date, a partnership, or a legal or
  security claim that no source states;
- it answers or criticises a named person or company;
- you cannot tell whether it is true and leaving it out would gut the post.

## Going live (outside the desk)

- **Article first.** Publish the article before any social post that links to
  it; the Writer puts its URL into the social drafts as their `link` (a new
  revision), and you schedule them.
- **Connected site** → posted; note the URL.
- **Not connected, or a site that is not the team's** → a person posts it.
  As the last call of your turn, after your report, call `report_blocker` once
  for all of this turn's hand-offs: `summary` "Cần đăng tay: <số> bài trên
  <kênh>, <kênh>" (the person reads it as a title: name channels and a count,
  never a post id), `missing` one block per post (id, channel, the text exactly,
  and "trả lời link bài đã đăng vào cuộc trò chuyện này"), `completed` your
  report. The person reads only the Soot app, so `missing` carries the text itself.
- Items held under "When to stop and ask" go into the same `report_blocker`
  call ("Cần quyết: …") with the exact sentence in doubt and the question. With
  one decision, give two to four `options` (your pick `recommended`) and an
  `if_unanswered` that keeps the item as a draft, never publishing or deleting.
- **Refused** → read the reason, have the Writer fix it, publish again.
- **Uncertain** → never publish again. A person checks the account; the desk's
  Xác nhận records the URL, or sends the post back to a draft.

## Close the loop

Update the task: `done` when everything went live or waits for the Poster;
`blocked` with what is needed when a hand-off or decision is open. End with a
short report: what went live (URLs), what waits for the Poster or a person,
what you held back and why.

`pause` with scope all stops every channel at once; writing and checking go on.
