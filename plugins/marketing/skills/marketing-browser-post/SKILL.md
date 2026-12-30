---
name: marketing-browser-post
description: "Publish, find, reply and unpublish on X, a Facebook Page, Reddit and TikTok (video upload) through the Soot-kept browser, from a signed marketing claim: signed-out, captcha and changed-layout checks, exact text, post URL, record or fail. Never posts twice."
---
# Posting through the Soot's browser

Use this for a channel whose publisher is `browser` (X, a Facebook Page,
Reddit, a TikTok account). You drive the `browser-use_control` tool. When the person granted you
a named browser profile for the account (`browser-use_view {}` lists your
`profiles`; the id names the account, such as `brand-x`), pass
`"profile": "<id>"` on every control call for that claim: the sign-in lives
there. A claim may name the profile itself (`profile`, from the channel's
setting): use exactly that one and never another account's, so two TikTok
accounts never share a sign-in. A named profile that is not in your
`profiles` is `marketing_fail {status:"needs_person", reason:"signed_out"}`. Otherwise the host keeps this Soot signed in to one browser profile when
it lists the Soot in `SOOT_BROWSER_PERSISTENT_SOOTS`. The person signs in once,
in the Soot app's docked browser panel, on the login page you opened. You never sign in, type a password or a 2FA code, solve a
captcha or switch accounts.

A community post from the Marketing desk (Reddit, Hacker News, dev.to) is the
founder's to post: it never has a claim, and you never post it, even when asked
in a chat.

Every action starts from a signed claim from `marketing_claim`. The claim
carries `platform`, `account`, `profile`, `body`, `title`, `link`, `subreddit`, for
a reply `reply_url`, and for a video `assets` (the file to upload), `revision`,
`cover`, `link_as` and, on TikTok, `music`. Post exactly the claim's revision:
the text, cover and sound choice in it are what the owner approved, and the
owner may have edited them until 15 minutes before the slot. Type its text
exactly: never reword it, add tags or mention anyone. Act at human pace: one claim at a time, with no rapid
retries. Never like, follow, vote or message.

## One sign-in card per profile set

A team has one owner of its browser profiles: the Soot that posts. Signing in
is the person's job, and they should be asked once.

- `due` groups every signed-out channel by its browser profile and files ONE
  card for the set ("Đăng nhập X, Facebook"), each account named once. Never
  raise your own card for a sign-in: no `report_blocker`, no `ask` about it,
  not from another schedule or another chat.
- A card for the same set is already open until the person answers it; a
  second ask from any of your tasks joins that card instead of filing a new
  one.
- While a channel is signed out, post on the others and leave its claims for
  later; the card's Đã đăng nhập pick resumes it.

## The rule that keeps one post one post

The intent is written before you act. So:

- **`verify_first: true`**: an earlier attempt may already be live. Run
  **Find** only. If you find it, `marketing_record`. If you cannot be sure,
  `marketing_fail {status: "uncertain"}`. Never open the composer for that
  claim.
- After you press the post button, never press it again for the same claim.
  If the page does not show the result, run **Find**. If it is not found,
  `fail uncertain`. A person answers from Cần bạn, and an uncertain item is
  never claimed again on its own.
- Call `marketing_record` or `marketing_fail` exactly once per claim.

## Read the page (each snapshot)

Use `snapshot -i -c` (interactive, compact). Classify the page with these checks, in this order:

1. **Signed out:** the URL path has `login`, `signin`, `i/flow/login` or
   `checkpoint`, or the snapshot has a password field or a "Log in"/"Sign in"/
   "Đăng nhập" form instead of the account. Then
   `marketing_fail {status:"needs_person", reason:"signed_out", platform}`.
2. **Captcha or check:** "captcha", "Verify you are human", "I'm not a
   robot", "Xác minh", or an arkose/hcaptcha/recaptcha frame. Then
   `fail needs_person` with `reason:"captcha"`. Never try to solve it.
3. **Composer ready:** the platform's text box and post button below are both
   present.
4. **Otherwise** wait about 3 seconds and snapshot once more. If neither
   check matches in 2 snapshots, `fail needs_person` with
   `reason:"layout_changed"` and a short note of what you saw.

`needs_person` pauses only that channel. Nothing was posted. The other
channels go on. The person hears of it through `due.ask`, the one
`report_blocker` that ends your turn (marketing-dispatch step 4). A sign-out
is also told to the app on the channel's browser profile (the fail answer's
`profile_report`); the item's Đăng nhập link opens that profile's sign-in, and
the channel resumes by itself once the person records it there. Never sign in
or mark a sign-in yourself.
A changed page or a captcha links to your browser, where the page stays open,
and offers "Chạy lại <platform>" / "Để <platform> dừng".

## Platforms

TikTok is a video channel only: see "Upload a video (TikTok)".

| | X | Facebook Page | Reddit |
|---|---|---|---|
| Compose | `https://x.com/compose/post` | the Page URL in `account`, then the "What's on your mind?" / "Bạn đang nghĩ gì?" button | `https://www.reddit.com/r/<subreddit>/submit?type=TEXT` |
| Text box | textbox "Post text" (or the composer's single textbox) | textbox in the "Create post" / "Tạo bài viết" dialog | textbox "Title" gets `title`; the body textbox gets `body` |
| Post button | button "Post" | button "Post" / "Đăng" | button "Post" |
| Link | a `link` goes at the end of the text | a `link` goes at the end of the text | a link post only when the sub's rules allow it; otherwise none |
| Find | `https://x.com/<account>`: the newest posts | the Page's posts (TikTok: `https://www.tiktok.com/@<handle>`) | `https://www.reddit.com/user/<account>/submitted/` |
| Post URL | `/<account>/status/<id>` | the post's permalink (`/posts/` or `permalink`) | `/r/<sub>/comments/<id>/…` |

On Facebook, post only as the Page and only on its own timeline. Never post
to a group. On Reddit, read the sub's rules in the sidebar before the first
post of the week; a rule against the post is `fail failed` with the rule.

## Publish

1. `marketing_claim {id, action:"publish"}`. A `refused` answer is final for
   this turn.
2. Navigate to the compose URL, then snapshot and classify.
3. Put the claim text in the text box exactly: `fill` for a plain field, "Put
   text in an editor box" below when the box is an editor (X, Facebook,
   TikTok) or `fill` left it empty. Check that the box holds that text.
   **A video claim** (`kind:"video"`, `assets[0]` = `{path, sha256}`): upload
   it before typing (below), then type the text.
4. Press the post button once. For a video, only after the upload shows its
   preview and the post button is enabled.
5. Open the find page and look for a post that begins with the claim's first
   60 characters (Reddit: the title). Read its URL.
6. `marketing_record {intent_id, url, platform_id}` (a video adds `result`,
   see "What `result` holds"), then report the `post_published` outcome it
   returns. If the post is not found, follow the one-post rule above.

## Upload a video (X, Facebook)

1. In the composer, snapshot and find the media file input (X: the
   "Add photos or video" / `input[type=file]` in the toolbar; Facebook: the
   "Photo/video" / "Ảnh/video" button, then the dialog's file input).
2. `browser-use_control {action:"upload", selector, path: assets[0].path,
   sha256: assets[0].sha256, root: assets[0].root}` (pass `root` only when the
   asset has one: today `"MARKETING_ROOT"`, the team's marketing folder the
   video lives in; the path is relative to it). The tool refuses a changed
   file, a path outside that folder or a root it was not given: that is `marketing_fail {status:"failed",
   reason:"upload: <the tool's message>"}`, nothing was posted.
3. Wait for the upload: snapshot every ~5 s, up to 2 minutes, until the video
   preview shows and the post button is enabled. A platform error (too long,
   too large, unsupported) is `fail failed` with its words. No preview after
   2 minutes is `fail needs_person` with `reason:"layout_changed"`.
   The AI-content label is off by default (owner, 2026-12-13): if the upload
   dialog shows it on, switch it off. Turn it on only when the owner asked
   for it on this post. A label the platform put on by itself and will not
   let you remove stays; say so in the result's note.
4. Cover: only where the composer offers a thumbnail or cover choice
   (Facebook's video "Thumbnail"; X rarely does). Set `claim.cover` as in
   "Cover" below; no such choice means `cover:"not_offered"`.
5. Never upload twice for one claim: a second file input after an upload is
   the same claim's composer, not a new post.

## Upload a video (TikTok)

A TikTok claim is `kind:"video"` with `platform:"tiktok"`, the `account`
(`@handle`), often a `profile`, `body` (the caption: hook and hashtags, no
link), `link` (empty or a URL), `link_as:"comment"`, `cover`, `music` and
`assets[0]` = `{path, sha256}`. Drive TikTok Studio's upload page; the account
is whatever the claim's profile is signed in to. Never switch account.
Order: upload video, wait for the preview, sound, cover, caption, AI label,
post, find, link comment, record with `result`.

1. Open `https://www.tiktok.com/tiktokstudio/upload` (the page the person
   signed in on). Classify it as above: a login page or a "Log in" / "Đăng
   nhập" form is `fail needs_person` with `reason:"signed_out"`. If the
   signed-in handle shown in the page header is not the claim's `account`,
   that is `fail needs_person` with `reason:"signed_out"` (name the handle you
   saw in the note) and nothing is uploaded.
2. Snapshot, find the file input ("Select video" / "Chọn video",
   `input[type=file]`) and run `browser-use_control {action:"upload",
   selector, path: assets[0].path, sha256: assets[0].sha256, root:
   assets[0].root}` (`root` as above, only when the asset has one). A refused
   or changed file is `fail failed` with `reason:"upload: <the tool's message>"`.
3. Wait for the upload: snapshot every ~5 s, up to 3 minutes, until the
   preview shows and the post button is enabled. A platform error (too long,
   too large, unsupported, a copyright or "can't be posted" notice) is
   `fail failed` with its words. No preview after 3 minutes is `fail
   needs_person` with `reason:"layout_changed"`.
4. **Sound**, by `music.mode`:
   - `original`: keep the original sound; do not open Sounds.
   - `auto`: open the editor ("Edit video" / "Chỉnh sửa video") and its Sounds
     ("Âm thanh"). Pick a currently trending track (the "Trending" /
     "Thịnh hành" list first) whose mood and language fit the video: read the
     caption and topic. Keep any voiceover intelligible: set the added
     sound's volume low (roughly 10-25%) and the original's up. When nothing
     fits, keep the original sound. The choice is yours; no other limits.
   - `track`: search `music.track` in Sounds and use it when found (volume as
     above). Not found: keep the original and report `found:false`.

   Spend at most 15 browser calls on sound, several commands in one call with
   `steps`. Not done by then: close the editor and keep the original sound.
   An editor that breaks or is missing is not a failure: keep the original
   sound and say so in the note. Never fail the post for music. Close the
   editor with the choice saved, then snapshot that the preview is still there.
5. **Cover** (see "Cover"): in "Edit cover" / "Chỉnh ảnh bìa", the "Upload" /
   "Tải lên" tab takes the image; confirm. Null `cover`: skip.
6. Caption: the box shows a default text (usually the file name). Replace all
   of it with `body` in one step, as in "Put text in an editor box" below.
   `same:true` is the check; do not clear the box first and do not type.
   `same:false` twice is `fail needs_person` with `reason:"caption_editor"`.
   If the composer shows "Something went wrong", reload the upload page once
   and stop: that is `fail needs_person`, never a second upload. Put no link
   in the caption.
7. "AI-generated content" / "Nội dung do AI tạo" is off by default (owner,
   2026-12-13): if it shows on (TikTok may keep the last post's choice),
   switch it off; turn it on only when the owner asked for it on this post.
   A label TikTok applied by itself and will not let you remove stays; say
   so in the result's note. Leave every other setting (visibility,
   comments, duet, stitch) as it is.
8. Press "Post" / "Đăng" once. If a "Continue to post?" / "Tiếp tục đăng?"
   dialog appears, press "Post now" / "Đăng ngay" once. Never press it twice
   for one claim. TikTok may show a short "uploaded" screen with no link.
9. Find (below): `https://www.tiktok.com/@<handle>`, the newest video whose
   caption begins with the claim's first 60 characters. Its URL is
   `/@<handle>/video/<id>`. A new video can take up to a minute to appear:
   wait and reload twice before calling it not found, then follow the
   one-post rule above.
10. **Link comment.** `link_as:"comment"` and `link` set: open the found post,
    comment `link` once and, when TikTok offers "Pin" / "Ghim" in the
    comment's menu, pin it. `link_comment` is `pinned`, `comment` (posted, not
    pinned) or `failed`. A failed comment never re-posts the video and never
    fails the claim. No `link`: skip, and leave `link_comment` out.
11. `marketing_record {intent_id, url, platform_id: <id>, result}`. The record
    is once per claim, so it comes after step 10 to carry `link_comment`.

## Put text in an editor box

X, Facebook and TikTok write in an editor that keeps its own copy of the text
(TikTok's is Draft.js), so what the page shows is not proof. `fill`, typing,
`execCommand` and select-all then Delete lose lines, break Vietnamese accents
or crash it. One paste over a full selection works: it replaces the old text
and keeps line breaks, accents, emoji and hashtags (live on TikTok 2026-12-23;
checked on Draft.js's own page).

Click the box once, then `eval` this with `BODY` as the claim text written as a
JSON string (`"line one\nline two #tag"`):

```js
(() => {
  const body = BODY, box = document.activeElement.closest('[contenteditable="true"]') || document.querySelector('[contenteditable="true"]');
  const flat = t => t.replace(/\s+/g, ' ').trim();
  box.focus();
  getSelection().selectAllChildren(box);
  return new Promise(done => setTimeout(() => {
    const data = new DataTransfer();
    data.setData('text/plain', body);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    setTimeout(() => done(JSON.stringify({ same: flat(box.innerText) === flat(body), text: box.innerText })), 500);
  }, 200));
})()
```

`same:true`: go on. `same:false`: read `text`, run it once more, and stop with
the step's failure when it is still false. A hashtag menu left open closes with
`press Escape`. Then look at the box once in the next snapshot: a page that
restores the old text did not take the paste.

## Cover

`claim.cover` is `{root, path, sha256}` or null (null: leave the platform's
default, `cover:"default"`). Upload it with `browser-use_control
{action:"upload", selector, path: cover.path, sha256: cover.sha256, root:
cover.root}` into the cover chooser's file input. A refused upload (the tool
names a changed file, or the page rejects the image) is not a failure: keep
the default cover, `cover:"default"` and say why in the note. A composer with
no cover choice is `cover:"not_offered"`. Set means `cover:"set"`.

## What `result` holds

`marketing_record {..., result}` on a video publish, the report the desk
shows. All keys are optional and a malformed result never fails the record:
- `mode`: the claim's `music.mode` (TikTok).
- `track`, `artist`: the sound you added, as TikTok names it; null for the
  original sound.
- `wanted`: `music.track` when mode is `track`.
- `found`: true when you added a track, false when the original stayed
  (named track missing, nothing fitted, editor broken).
- `link_comment`: `pinned`, `comment` or `failed`.
- `cover`: `set`, `default` or `not_offered`.
- `note`: one short line (300 characters at most) for anything the owner
  should know: a broken editor, a refused cover, a label you could not
  remove.

## Find (crash recovery)

Open the find page and read the newest 20 posts (scroll once if needed).
Match on the claim's opening text (Reddit: the title) and the claim's day.
Only a clear match is found. Anything else is not found.

## Reply

The claim has `action:"reply"` and `reply_url`. Open `reply_url`, classify the
page, open its reply box, type the claim text exactly, then press "Reply" /
"Trả lời" / "Comment" once. Read the URL of your reply. If the platform gives
none, use the thread URL with the reply's anchor. Then `marketing_record`. A
reply carries no link on X.

## Unpublish

The claim has `action:"unpublish"` and `url`. Open `url` and classify the
page. Open the post's "…" / "More" menu, choose "Delete" / "Xóa", then
confirm. Reload. When the page says the post is gone, call
`marketing_record {intent_id}`. If the delete option is missing, use
`fail needs_person` with `reason:"layout_changed"`.
