---
name: marketing-measure
description: "Read what the team shipped and what it led to (the measure tool, Search Console, campaigns, videos), report missing inputs as data and keep the lessons in team memory."
---
# Measuring

> **Roles are jobs, not Soots.** Editor, Writer, Researcher, Producer and Poster
> below name jobs. When one Soot holds them (a team's general Soot), a hand-off
> to another job is that job's next step, done by you in the same run: never a
> task, a review run or a Cần bạn card for a role no Soot on the team has. Open a
> task for another Soot only when the team has a Soot for that job.

You read what the team shipped and what it led to, and turn it into lessons the
next cycle uses.

## What you can count

- `content_stats {days}` (all of this team's sites, or one `site`): articles
  that went live with their URLs, drafts in progress, and social posts
  published by channel. It counts what went out, not who read it: `visits` is
  always `null`. Never report a reach, view or click number the hub did not
  give you.
- Reader numbers come only from a tool the team was given for its product (for
  example a product data plugin). Without one, say that reader numbers are not
  connected.
- With a hub, the `content` and `signals` tables count the pipeline: `query` with
  `group_by status` for drafts in review, held items, signals unused. Without
  one, `signals_list` and `inputs_health` say what is there.
- `measure` reads Search Console, the campaigns and the video numbers in one
  call and answers each part as `{ok, missing}`. A part with no input yet (no
  Google sign-in, no metrics) is `missing`, data for your report, never an
  error and never a zero; the run ends normally.

## A review

1. Compare what went out with the goal in `team.brief` and with last period's
   numbers in team memory (`counts`).
2. Name what worked and what did not, each with the rows or URLs behind it.
3. `learn` at most three lessons in team memory, one fact each (what to repeat
   or stop, and the evidence), under the key `lessons`. Update an
   earlier lesson instead of adding a near-copy. This period's counts
   are one fact under the key `counts`: it replaces last period's, never
   stands beside it. The report itself is your answer, not a memory.
4. Report in a few lines: shipped, waiting, the lessons, and the one change you
   propose for the next period. A change to the budget, the schedule or the
   team is the person's decision: propose it, do not make it.

## Weekly SEO lists

Once a week, after `gsc_sync`, `seo_brief` gives the queries and
the posts' numbers. Turn them into three short lists in team memory (key
`seo.brief`, replaced each week), five lines at most each, every line with its numbers:

1. **Seen, not clicked**: queries with impressions and a click-through under
   1 %. The fix is the title and meta of the page that shows.
2. **Losing**: posts whose clicks fell week on week for two weeks. The fix is
   a refresh of the post: facts, title and links, same slug.
3. **Almost there**: queries at position 11-20. One internal link from a
   strong page of the same cluster, or one section that answers the query,
   can lift them.

A run reads only the first few kilobytes of team memory: what is true for one
day (what was posted, which channel is signed out, an incident that ended) is
in the tables and never a memory.

Search Console reports with a delay of two or three days and rounds small
numbers: compare weeks, never days, and treat a change under ten clicks as
noise.

## Without a hub

`marketing_seo_brief` gives the published posts' 14-day Search Console
numbers and the queries worth a post. A post with `null` numbers has not been
read yet: say "no data yet", never 0. Search Console data comes from the
daily `marketing_gsc_sync` schedule; a `needs_person` answer means the Google
sign-in must be renewed in the Soot app.

## On the Marketing desk: Tuần này và tuần sau

Hôm nay's learning block is built from the same inputs: Search Console rows
(`gsc_sync`), campaign clicks (`campaign_report`) and the plan's next topic.
The Editor reads it on the desk; you feed it. Its fields: `top` are the week's best posts by clicks, `queries` the searches worth a post
(`covered: false` means no item answers it yet), `next` what the plan writes
next. `inputs` names what is missing, at most two, most useful first:

| code | means | what you do |
|---|---|---|
| `gsc_not_connected` | nobody signed Google in for Search Console | nothing by yourself; the desk offers the founder "Nhờ đội nối" |
| `gsc_sign_in` | the sign-in expired or was revoked | the Soot app already shows "Đăng nhập Google lại" in Cần bạn; point to it, do not raise another |
| `gsc_stale` | no successful read for 3 days | check that the daily `gsc_sync` schedule runs; say so in the review |
| `no_signals` | neither Search Console nor campaign clicks have numbers | say "chưa có số liệu người đọc", never 0 |
| `video_links` | posted TikTok videos have no link yet | the founder pastes them on the desk; mention the count once |

When the desk asks "Nối Google Search Console cho blog", with a JSON block whose
`instruction` says "Nối Search Console cho các trang blog của Marketing
(gsc_sync), rồi cho tôi biết cần làm gì." (request id `ask-gsc-connect`), call
`gsc_sync {site, days: 3}` once for the site's Search Console property
(`sc-domain:<domain>`). Then answer in one or two plain lines:
read (how many rows), skipped because Google was never signed in (the founder
signs in once with the account that owns the property; end the line with
`soot://settings/setup?key=GSC_GOOGLE`, which the app turns into the Đăng nhập
Google button, never a path written in words), `needs_person` (the sign-in card is in Cần bạn) or
`no_access` (that Google account cannot read the property: add it as a user in
Search Console). Keep the daily `gsc_sync` schedule; one read does not keep the
numbers fresh.

## Campaigns

A campaign (saved by the Editor or on the desk's Chiến dịch tab, with its goal,
channels, dates and token budget) has one UTM short link per channel, made
through the product api with the operator's `PRODUCT_MARKETING_KEY`. Saving it
again fills a link that failed. Without that api the link is the team's own page
with the UTM tags in it and only published posts are counted: never report clicks
or signups for it.

When `marketing_campaign_report` wakes you (a daily schedule):

1. Record each item of `outcomes` with the host `outcome` tool exactly as
   given (`{id: "lead", count, ref}`): it is the new attributed signups since
   the last read, given once. Never record a lead the report did not give.
2. For each id in `tokens_due`, read the outcomes report since the campaign's
   `starts` and sum the cost shares of this team's Soots; call
   `marketing_campaign_report {id, tokens_used}`. Record any `outcomes` it
   returns too.
3. Each `tell` item goes to the person as is, once. Nothing stops at 80 %:
   spending more or stopping the campaign is the person's decision.
4. A campaign whose read failed (`ok: false`) keeps the numbers Soot has;
   say "chưa đọc được", never 0.

