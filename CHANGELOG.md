# Changelog

Release notes for Soot Forge plugin releases. The version is `package.json`'s;
`catalog.json` `version` is the catalog schema version.

## 0.57.0 — 2027-01-02

- **small-business: how the business stands, on the app's first page.** Each team's row says its leading number with the change, and how many goals
  are behind, before you open the team. A Soot app that does not show such a line yet stays as it was.
- **chat-channels (soot-channel 0.5.0): steadier, and ready for more platforms.** A platform that hangs is given up after 30 seconds, one slow chat
  no longer holds the others, a long answer arrives whole in several messages, a Telegram group that becomes a supergroup stays connected, and
  "typing…" shows while the assistant works. It reports the links that open the bot, and in a team's group passes on what people say to each other.
  Reaches a machine with the Soot app that ships it.

## 0.56.0 — 2027-01-02

- **New plugin: ideas.** A ledger for a team that looks for what to sell. Each idea has its buyer, its proof, a last day and an AI limit; at
  the limit it stops, and only you can give it more. A payment is written after you saw it. An idea that sold is handed to a team that runs it
  with one press. Needs a Soot later than 0.37.0 (the scope `runs.read`).
- **New team template: Đội thử ý tưởng mới.** For those who have no product yet, beside the one that runs a product you have. A Soot that cannot
  make it does not list it.
- **small-business: the card of a draft goal names the goal.** With several teams there were as many cards of one name, "Duyệt 1 mục tiêu nháp".

## 0.55.0 — 2027-01-02

- **voc: the ledger keeps the chat a note came from.** Each row names it as a link (`soot://conversation/<id>`), so the customer is answered in the
  chat they wrote in, also when they left an email. Rows filed before have no chat; `ledger_update` can name it.

## 0.54.1 — 2027-01-02

- **The product team's recurring tasks start with the team.** Each names the command it is made from. With the next Soot they run from the first
  minute, as the form says; an older one offers them in Thiết lập as before.
- **A librarian's task opens with its topic**, in your language, and keeps the gap's key behind it.

## 0.54.0 — 2027-01-01

- **A new team shows what it can do before you set anything up.** With the next Soot, paste your site's address when you make a team from
  *Đội vận hành sản phẩm*: it reads the site, keeps the pages as its documents, and answers in its chat with three questions customers will ask,
  what the site does not say, a draft post, three things worth doing and a link to try it as a customer (librarian: `team-first-read`).
- The template begins with the three parts a new owner needs: answering customers, documents, listening to customers. The other four are one tick away.
- The assistant that answers customers also takes a chat from its owner, so you can play a customer yourself.

## 0.53.1 — 2027-01-01

- **marketing: the tab opens on what it showed last** and reads again behind it, instead of waiting a few seconds on an empty page.

## 0.53.0 — 2027-01-01

- **The team template is a whole team now, and you take the parts you want.** *Đội vận hành sản phẩm* has four assistants: a main one, one that answers customers, one that files what they say, and a librarian that finds the answers still missing. It comes in seven parts: answering customers, documents and answers, listening to customers, marketing, goals and opportunities, product and releases, watching the site. Its instructions come from a team that has run this way every day. An older Soot app makes the whole team; a newer one lets you leave parts out.
- **librarian: nothing to set up in a team.** With the next Soot, the member that has the plugin is its team's librarian: it takes the team's unanswered questions and writes into the team's own collection. `data_pool.librarian`, a grant and a public pool are needed only for a Soot without a team, a collection several teams share, or a pool on a service.
- **data-pool: a team can work in its own collection without joining the shared pool.** A binding's `teams` may name a Soot that is not under `soots`: it sees what its team was given and nothing the workspace shares. A host that embeds the pool can make, move and remove a team's collection.
- product: until a product has a name, its tab is called Sản phẩm, not by the team's id.
- **product: the team's own documents can be edited on Tài liệu at once,** without a grant, on one computer with the next Soot.

## 0.52.5 — 2027-01-01

- product, librarian: a question left for the owner on Tài liệu goes away when the assistant finds and writes the answer itself (`document_ask` with `ref` and `document`).

## 0.52.4 — 2027-01-01

- live-chat: a customer who is already in the chat is no longer sent to an e-mail address a help page names.
- librarian: a question to the team that builds the product goes without a token limit of its own making, which cut the answer off; and a document no longer sends customers to another channel.

## 0.52.3 — 2027-01-01

- **data-pool: a search of many documents takes a tenth of the time.** A question is no longer compared with each whole text, which found nothing, and only a word that no page has is taken for a typo.

## 0.52.2 — 2027-01-01

- **product: Tài liệu reaches the collections.** The plugin did not ask for `PATH`, so the page could not run `soot` and said the store does not answer. Allow it once more after the update. What is missing is now said by name.
- **data-pool: the search is faster.** A word with a letter wrong is looked for only when the words as written are on no page.

## 0.52.1 — 2027-01-01

- **product: the page is no longer minutes behind the factory.** While work is on its way, a page you open or leave open asks the factory by itself, at most every two minutes.

## 0.52.0 — 2027-01-01

- **product: a page for the documents assistants answer customers from.** Under **Sản phẩm**, **Tài liệu** lists the shared collections, and you write, edit and remove documents there or take a web page by its address. The search takes a customer's own words and ranks as the assistants' search does. To set up: allow the plugin the key `DATA_POOL` and `PATH`, and give the Soot that serves the page write on the collections you edit.
- **product: questions no document answers wait on that page.** An assistant that found the answer nowhere leaves the question with `document_ask`; the same subject again only counts. **Viết câu trả lời** makes the document and closes the question.
- **data-pool: the search finds the page that answers, not the title that looks alike.** What is found as a run of text and what is found by its words are ranked together, the way Soot ranks its memories. A word with a typo is found, and so is Japanese and Chinese, which have no spaces. A shared service needs its container built from this release.
- **live-chat: customers do not tell it twice.** The assistant looks at what this customer already has or had with the team before it asks or opens anything (finding old ones needs a Soot with `desk` `find`), searches in two or three wordings, and checks that a page is about their case. **Chat khách** has a link to the documents.
- **librarian: asks the team that builds the product** when no page says how something works, then the owner.
- **data-pool-console is removed.** Its page is replaced by **Tài liệu** of product. A copy you installed works on and is no longer updated; remove it with `soot plugin remove data-pool-console`.

## 0.51.0 — 2027-01-01

- **product: one press writes the git and release settings into RELEASE.md.** A repository whose `RELEASE.md` does not have them yet says so under **Kho mã**. **Ghi vào RELEASE.md** gives the factory a small item that writes them there, so people and agents who work outside the factory follow the same way.

## 0.50.1 — 2027-01-01

- **product: work that stopped and then went on at the factory moves again on the page.** An item stayed “Bị dừng” although its work had been finished and merged, and asked you to give it again.

## 0.50.0 — 2027-01-01

- **product: a repository says whether its RELEASE.md has the same git and release settings,** or has others that wait for your yes. It needs a Soot that reads them there.
- **product: work an assistant proposed and you gave to the factory is yours.** The factory took it for a stranger's, so it had no
  network there and could never pass a check that installs libraries.
- **product: what waits for you is called by its task.** The page no longer sends you to “Cần bạn”: its buttons open the task with the question.

## 0.49.1 — 2027-01-01

- marketing: the posting key of a team is a plain key of the team, not a plugin setting. The app could not save a secret setting of one team ("invalid runtime route"), and now the command line can set it too.

## 0.49.0 — 2027-01-01

- **marketing: a team can have its own posting key.** The key of the blog hub was one for the whole machine, so either every team could publish or none could. A new setting per team, "Khoá đăng riêng của đội", is used by the release schedule, the automatic post, the desk and the library of that team. Left empty, nothing changes.

## 0.48.1 — 2027-01-01

- **marketing: a draft edited at the blog hub can be approved again.** The library kept the older revision: it refused to send the hub's revision for approval, and the hub refused the older one after the owner's yes, so the post could never go out. The library scan now takes the hub's words and revision into the library. Words somebody changed in the library's own file are left alone.

## 0.48.0 — 2027-01-01

- **voc: bugs customers report reach the people who fix them.** A new recurring task, Tuesday and Friday: it closes the bugs a release already fixed and puts the three most repeated of the rest on the product page, where one press gives a bug to the factory. Until now a reported bug stayed in the feedback book and nobody was asked about it. Turn it on from the recurring tasks; it needs the plugin Product for the last step.

## 0.47.2 — 2027-01-01

- **marketing: a post already live is not offered for approval again.** A blog post published from the hub's own page stayed a draft in the library, so each approval run was given it once more. The half-hourly library scan now marks it live, and a later edit of that post saves instead of failing on its revision.
- **marketing: the preview link on an approval card opens.** The hub signs a link for a week; the links of waiting drafts are renewed each day.

## 0.47.1 — 2027-01-01

- **librarian: a scheduled sweep finishes what it opens.** It takes at most three unanswered questions, the oldest first, and closes each before the next. With ten open it read them all, ran out of tool calls and closed none.

## 0.47.0 — 2027-01-01

- **marketing: "Đăng giúp tôi" on a finished video or picture post.** One press gives the factory on this machine one order with the folder, the account and the rules. It chooses how to post and answers with the link, which the desk records by itself. The same post is never sent twice, and an unclear answer waits for a person. It needs no new permission, and the steps to post by hand stay.
- **marketing: the link of a TikTok picture post is accepted** (`/photo/…`), and counted like a video's.

## 0.46.1 — 2027-01-01

- **marketing: the large number on a picture is whole again.** In 0.46.0 it was drawn over the label beside it, and cut at the edge of the first picture.

## 0.46.0 — 2027-01-01

- **marketing: a picture post is made in a minute, with no factory.** `slides_make` draws 2 to 12 slides (TikTok photo mode) from their words on any machine, keeps text clear of TikTok's buttons, sets it as large as it fits, and refuses a slide that holds too much by its number. With `ffmpeg` it also makes one short video of them. Nothing is posted.
- **marketing: a Video tab.** Every video and picture post by its cover: waiting for you, being made, queued, posted with its views. Filter by channel; swipe the pictures in the sheet.
- **marketing: a video can be deleted for good**, its files and unsent posts with it. Only on the desk, with two presses. One that went out keeps its post and its numbers.
- **product: finished work is no longer told as if customers had it.** The factory is asked to say what people can do once it is released, and that it is not out yet.
- **product: taking back a release you asked for also takes its card out of Cần bạn.** Before, the card stayed and a yes there still released. The button is also there once the card is. Needs a Soot that knows it; an older one does as before.
- **product: a pull request's number stays on one line**, and the bar of a version no longer looks full while its work is still being made.

## 0.45.0 — 2027-01-01

- **product-loop asks for four settings less.** `BBS_BIN`, `BABYSIT_HOME`, `LOOP_SOOT_BIN` and `LOOP_SOOT_CONFIG` are gone: nothing needs them since the factory builds, and a machine no longer shows *cần xem lại* for them. `soot` is found on `PATH`. The tool `ai_use` is gone too; Cài đặt › AI và chi phí shows each team's use.
- **product-loop: a build from before the factory is not followed any more.** One that is still open is shown as stopped, and *Thử lại* gives it to the factory.
- **marketing: videos can be ordered from a factory on another machine.** `video_brief {send: true, to: "team:<id>@<machine>"}` sends the briefs there, for TikTok accounts. The file stays on that machine; the finished video is on the Marketing desk as one to post by hand, with its caption, the comment to pin, where the file is, and a button to the factory's work. You are told once. `video_job` now reads the marketing folder (`MARKETING_ROOT`).
- **product: the team's only repository stays with the item.** Opening *Thêm chi tiết* or *Nhờ trợ lý viết rõ* used to drop it, and the item went to the factory without one.
- **product: a repository with no version tag says where the count begins**, and where to type the number customers already use before the first release.
- **product: when only the repeat that asks the factory is missing**, the page leads to its card in Cần bạn.

## 0.44.1 — 2027-01-01

- **product: a new item and a new version can be saved again.** *Lưu*, *Lưu và giao xưởng* and a new version were refused on every press ("got null, want string"); editing one that was there worked.

## 0.44.0 — 2027-01-01

- **product: each item shows whether its code is merged.** Its pull request is on its line and opens with one press; a repository without GitHub shows the commit. An item whose pull request still waits reads *Xong, chờ gộp* and holds its version back, and one whose pull request was closed comes back to you. Needs Soot 0.37.
- **product: *Chỉ main* goes through pull requests too**, where the repository is on GitHub. Without GitHub, finished work is a commit on the branch.

## 0.43.0 — 2026-12-31

- **marketing belongs to no product any more.** It holds no product's address or key. A campaign's links are your own page with the campaign's tags, and its goal is posts published. Clicks, sign-ups and first payments come back as goals once another plugin of the team counts them: it adds rows to `campaign_counts` (the README says which), and may put a short link in place of a tagged one.
- **marketing: a team's blog is the channel `blog`.** Its own web addresses and its series are set for the team with `channels_setup`; there is no blog of ours built in. A team that used `blog-lohi` renames it.
- **marketing: what the weekly plan writes about is the team's own list.** `catalog.topics` holds the titles, keywords and angles, with `{genre}` for a group of the catalog. The brief calls the things it features `items`.

## 0.42.0 — 2026-12-31

- **product: a version goes out as a whole.** Once everything in it is made, one press on the version asks for the next release of every repository that has some of it. You still say yes to each in Cần bạn. When a repository's schedule may take out a part of it earlier, the version says so.
- **product: a version closes by itself** when its last item is out, and opens again when a release is taken back. **Mở lại** opens it for more work.
- **Five plugins are gone: Soot x Claude Code, Dựng video, Gửi email, Google Docs, Sheets và Drive, and Trang web.** A copy already installed keeps working and gets no more updates. Marketing's videos are made by the factory only, and a newsletter is sent with your own tool from the file the desk gives you.
- **small-business: a team hears once when a goal falls behind its pace**, with the number, the target and the days left, and again only after it caught up. A factory's worker can save the page Cách vận hành.

## 0.41.0 — 2026-12-31

- **product: Chat sửa mã opens from a repository.** What its code chats start with, what they may do without asking and the copies that can go open over the page, straight on that repository. The app's own settings no longer have repositories.
- **Plugins stand on shelves.** Customers, business and marketing, documents, web and email, media, software; those for the whole machine stand apart. A card also says what the plugin asks of the computer and which tab it brings, taken from its manifest, so the app can show it before you add it.
- **Clearer names in Vietnamese.** Kinh doanh (was Doanh nghiệp nhỏ), Chat khách, Sổ khách hàng, Sổ góp ý, Canh trang web, Cầu nối với xưởng, Tra cứu kho tài liệu.
- **health: each team types the sites it watches**, in the plugin's settings; `tiembanh.vn` is enough. The variable `HEALTH_TARGETS` is no longer read.
- **voc: the day's time zone is a setting**, Vietnam time unless you change it. The variable `VOC_TIMEZONE` is no longer read.
- **The product team asks for the website address once**, for its texts and for the watch on the site.

## 0.40.0 — 2026-12-31

- **small-business: see how your product runs.** A new page, **Kinh doanh › Cách vận hành**, says each flow as one sentence: when it happens, what the team does, what you decide, what comes of it. Press a flow for its steps and what is still missing, or ask your team to change it. The team can add lines of its own to a flow, or a page of its own that opens from it. With the next Soot it also shows when each flow last ran, what failed, what waits for you, and what it read, changed and sent out in 14 days.
- **product: an item says which release has it.** It reads "Đã gộp, chờ bản 1.22.1" and then "Đã ra ở bản 1.22.1", by the factory's own numbers; a release that is taken back brings its items back. Needs Soot 0.37.0 or later on the factory's machine.
- **product: git and release settings are on the page.** On **Kho mã**, three questions a repository: which way the code goes (only main, develop to main, with staging, or pull requests into main), whether a pull request merges by itself, and whether a release goes out by itself. The schedule and the numbering are there too. The factory puts what you ask for in Cần bạn, and only your yes there changes it.
- **product: from a wish to a release without leaving the page.** Connect a repository or a folder of the factory's machine, or have a new one made, in one field and one yes in Cần bạn; the page shows it downloading, connected, or why it could not be fetched. Let one go, fetch it again, and set the commands that must pass before work goes in. Needs Soot 0.37.0 or later on the factory's machine.
- **product: the page says what is missing between the team and its factory,** and one press writes the whole request to the Lead.
- **product: Nhờ trợ lý viết rõ.** The team's assistant turns a line into a request the factory can work from: how it is, how it should be, how to tell it is done. It fills the form; you save or send.
- **Team template Đội cho một sản phẩm: with the Sản phẩm tab.**
- **product: a tab for releases.** What customers use, what is going out, what gathers for the next release and those before, for each repository. **Đề nghị phát hành** has the factory ask for your yes in Cần bạn. Repositories the factory works in show by themselves.
- **product: the page leaves what you type alone.** It no longer draws itself again under an open form, keeps the keyboard's place after a press, and asks once more before a repository or a version is removed. When nothing follows the factory by itself, the page says so and offers **Hỏi xưởng ngay**.
- **product: the factory finds the team's record from the first watch**, before anything was typed, and events older than a month are forgotten.
- **live-chat: the website widget carries the current SDK.** An app server may hand the widget its session; a website changes nothing.

## 0.39.0 — 2026-12-31

- **Every mini app can be looked at without Soot.** The five plugins with a mini app bring sample data, `tests/preview.mjs`: an empty day and a full one. `soot miniapps preview plugins/<id>` opens it in a browser, and `soot miniapps check plugins/<id>` opens every case on a wide light window and a dark phone and says what is wrong. Both need a Soot later than 0.37.0. A new plugin with a mini app brings its own (CONTRIBUTING.md).
- **video-editor: motion videos render again on today's Chromium.** The operator's HyperFrames is 0.10.84; 0.8.153 stopped in the middle of a render. It needs Node.js 22.19 or later. Install it again with the lines in the plugin's README.
- **marketing: Kênh cần sửa counts an account nobody connected.** It said 0 above "Chưa nối Facebook".
- **data-pool-console: the library reads better.** The documents are as wide as the page, buttons and fields have the app's corners, and on a phone the search has a line of its own.

## 0.38.0 — 2026-12-31

- **New: product, a tab Sản phẩm for the team that makes something.** Features, bugs, videos and texts in versions; the repositories, their branches and how each is deployed. One press gives an item to the factory, and the page follows it until it is out. The factory can read the record of a team that opens it, so it need not ask where the code is. No key is kept there. product-loop stays for the changes approved on the Business page.

## 0.37.0 — 2026-12-31

- **marketing: videos go to the factory, and the wait is counted right.** The brief says where the factory finds the video skill, finished files that wait to be posted by hand count as waiting, and an account you post to by hand gets its videos without a sign-in. When every account is full or signed out, nobody is asked to choose an episode.
- **marketing: a video you posted yourself is recognised.** The daily numbers find it on the TikTok account by its caption and link it, with the day it was really posted. **Không đăng nữa** takes a video off the list and **Đưa lại vào chờ đăng** brings it back. Views after 48 hours and 7 days come from the daily numbers.
- **live-chat: a chat that cannot be closed says why** in words that name what is still open. Closing one whose answer failed needs the Soot of this release.
- **small-business: money and dates read as people write them.** "15 triệu", "15tr" and "mùng 10" are understood, and an unclear value is refused with an example instead of saved wrong.
- **small-business: what you decided can be undone.** Chosen work can be dropped and reopened, a direction closed, and an upcoming goal dropped. Work being built is still refused.
- **data-pool-console: Hủy works after a save conflict**, and a document deleted while you edit it can be saved as a new one.
- **live-chat: the shared composer is 2ui 0.15.2.** The writing box shows focus as a line inside its own edge, and the scope menu opens in the browser's top layer, right above its button.
- **marketing: Chiến dịch is a tab of the desk**, beside Hôm nay and Nội dung, so Marketing has one row of tabs. A campaign opens in a sheet with its goal and one link per channel, and can be stopped and resumed there. The separate page and its second name "Nội dung" are gone.
- **What you ask from Marketing and Kinh doanh reads as your own words** in the team's talk, with no codes or tool names; the instructions ride along for the team. The pages say the answer is in the team's Trò chuyện.
- **marketing: Kênh cần sửa names an account nobody connected** ("Chưa nối X, Facebook") instead of saying every channel runs, and a posting machine that stopped asking is no longer green.
- **voc and crm run on a Linux server without bubblewrap**, like every other plugin that keeps tables. Before, each call was refused there.
- **librarian: one document per subject.** Questions on the same subject join one task, and while a document waits for your approval no second one on it is filed. Before, seven near-identical documents could wait at once.

**One team per product, with everything it needs. Teams by profession, and the plugin made for them, are gone.**

- **marketing: campaigns work for any product.** Without the product's own API a campaign asks for no key: each channel gets the team's own page with the UTM tags in it, the goal is posts published, and one press asks the team for the first post. Before, it asked for Lohi's API key and linked to lohi2.com. With the API nothing changes; connecting it later turns the links into counted short ones at the next save.
- **marketing: the first post by hand can be posted.** A page named at setup is a channel you post to yourself, with the words to copy and a place for the link. A post that is out but has no link can be recorded as posted.
- **marketing: a setup just saved is never read as missing.** A refresh that began right after the save made the desk ask for the setup again.
- **data-pool-console: the first document is one form.** Title, text and who reads it; the collection is made with it. It says plainly when only the Lead reads a document.
- **live-chat: a list with one group stays open**, and closing the last chat clears the page beside it. A chat you answered shows the last words said.
- **small-business: a proposed goal shows its numbers, their unit and its limit in your language** before you decide. **Sửa** asks the team to change it, and approval waits while they do. `goal_propose` and `goal_update` take a `label` on each guardrail.
- **Renamed with Soot: links are `soot://`, the preset key is `app`, and prose says the Soot app or the machine.** Also the chat adapter's `open_app_*`, `open_in_app` and `app_url`, and the setting scope `machine`. No old name is read: the plugins need the Soot version that has these names.
- **Cards.** `cards/` holds a logo, one line and what each plugin gives you, in Vietnamese and English. The Soot app shows them in the plugin store and before an install.
- **One team to start from: Đội cho một sản phẩm** (`templates/product.json`). A main assistant with small-business, live-chat, voc, marketing, research, writing and health, and Tiếp khách, which answers customers and holds only what that takes. It ships in `cards.json` and as one `.sootteam`. The factory (Xưởng) is set up once and has no file.
- **Removed: every team by profession.** `teams.json` and `teams/` (business, finance, support, support-team, team-insight, team-financial), no longer read by any supported Soot, and the templates Chăm sóc khách, Nội dung và blog, Theo khách mua hàng and Canh trang web. The product template does what the four did.
- **Removed: team-cs.** Its four skills (`cs-triage`, `handoff-policy`, `person-memory`, `tone`) and the weekly `answers-check` are in live-chat, which the assistant that answers customers has anyway. Its desk, researcher and quality roles are not replaced: the Chat khách screen and librarian do that work. Remove team-cs, then update live-chat.
- **Removed: `team-result-weekly`** of small-business, the Friday mail from each team to the one that kept the goals. The team that keeps the goals is now the one that does the work. "Văn phòng", the office team it made, is gone too: jobs run in the business's own team.
- **Removed: the examples `lohi-marketing` and `marketing-team`**, a marketing team by itself.
- **crm and voc ask for no product.** The `product` input, filter and count are gone: a row belongs to the team that wrote it, and a run outside a team cannot open a deal (`team_required`). Stored rows and tables stay as they are. A deal filed under a product id other than its team's gets a second deal at its next stage change.
- **voc: customers' notes reach the main assistant**, handed over with `record_feedback`; the weekly opportunities read them with `voc_ledger_query`.
- **product-loop: the team that builds is `factory` unless `FACTORY_TEAM` says another** (it was `xuong`). Set `FACTORY_TEAM` when your factory's team has another id.
- **Every tool has a name for people.** An approval and a step say "Ghi tài liệu" or "Gửi email", not the first words of a description in English.
- **README lists every plugin**: what it does, its tab, its scheduled commands and what it needs, made from the manifests. Plugins say "the app" where they said Nest.

- **small-business and product-loop: one team, one business, and nothing asks which.** The product filter, the `product` and `project` inputs and columns, team goals, `LOOP_TEAM`, `APPROVE_TEAM_GOALS` and the import tools are gone. product-loop pulls everything `BUSINESS_TEAM` approved, which may be `<team>@<machine>`. Goals are a direction and cycle goals, at most `MAX_ACTIVE_GOALS` (3) at once; what a Soot does toward one is a task. The headline number and the page where customers are answered are set in each team. The tables of both change shape, so an installed copy is moved, not updated in place. Update the two together.
- **small-business, marketing and product-loop start from new tables.** Their old tables named a product and cannot be updated in place: export what you keep (`soot export <dir>`), remove the plugin, install it and put the rows back in the team they belong to (`soot data insert`).
- **A plugin's product is the team it runs in** (`SOOT_TEAM`). crm, voc, marketing, product-loop and small-business no longer read `SOOT_PROJECT`, and marketing's standing rule names `team` and `site`.
- **marketing: a team markets one product, and nobody picks it.** The product bar, "Thêm sản phẩm" and every `product` input are gone; Kênh đăng is one card of the team's channels, and "Sửa phần khai báo" there changes what you told it. The library holds one `setup.json` (was `products.json`), `brand.md` and `radar.json` at its root and items in `content/<day>-<slug>/`: a library made before needs its folders moved.
- **Task templates name no product.** `product:` is gone from every template, and `${product}` is `${team}`. This needs the Soot version that has one team per product.

**Update Soot first.** The customer chats screen needs the Soot version that serves a team's desk (mini app level 6); an older one shows no tab.

- **The scoreboard's address and key, and marketing's product API key, are answered by each team**, no longer by each product (`scope: "team"`). Enter them again in the team's Cài đặt › Plugin. Update Soot and these plugins together.
- **A plugin is one tab of a team's room.** `interface.tab {label, icon, order}` names it once and its mini apps are choices in it: marketing is **Marketing** (Nội dung, Chiến dịch), small-business **Kinh doanh** (Tổng quan, Hồ sơ), live-chat **Chat khách**. The slots `rail` and `project.tab` are gone for a plugin. Update Soot and these plugins together: neither reads the other's older form.
- **live-chat: "Chat khách" is now where customers are looked after, not only read.** Unfinished customers come first, one row each on whatever channels they write. Label a chat, mark a problem, close it, take work or ask after it; answer, hand work to a person or a team and report the result without leaving the page. Colleagues who work in the team have it too.
- **live-chat: the screen says where each customer came from** and can show one source, finds words said in the chats, shows the pictures a customer sent, names a piece of work once, and goes on to the next customer when you close one.
- **live-chat: what a customer needs from a person is a task, and the chat goes on.** The assistant no longer stops at a handoff: it passes the matter on, answers the rest and tells the customer how it ended. A request a person refused is not asked again. Needs the Soot of this release.
- **Cards say what to do, and only when there is something to do.** "Chọn làm hay bỏ 6 cơ hội sản phẩm" in place of a count that waits. A guardrail past its limit wakes the team that keeps the goal; before, it was a card with a number and one button, Đã xem.
- **chat-channels: the bot waits as long as Telegram or Discord asks.** When many cards were settled at once, the bot was refused, reported itself in trouble and tried again minutes later. It now waits the few seconds named and goes on, in that chat alone.

## 0.36.0 — 2026-12-29

**Update Soot to 0.35.0 first.** An older Soot does not know the new plugin names and shows no page of these mini apps.

- **chat-channels: the Telegram and Discord bot takes back a message a member withdraws**, in the place where it was posted. The bot now words every button and answer itself, and speaks one form of the host contract: update Soot and the bot together (the app carries both).
- **The runtime's plugins have new names**: General, the business and finance teams and small-business name `machine-lead` (was `nest-lead`) and `desktop-app` (was `soot-nest`). Update Soot and Forge together: an older Soot does not know the new names, and small-business tells the Lead by its tool `machine-lead_manage`.
- **Mini apps name what they read and what their buttons do** (`data.queries`, `data.actions`), the one form the app now knows. Update Soot and these plugins together: marketing, small-business, data-pool-console. An older copy keeps its tools, and its page says it must be updated.
- **health: a check that finds a service down did its work.** `check` answers `healthy` in place of `ok`: Soot now reads `ok: false` as a tool that failed, in a schedule of one tool as in a chain. A schedule that wakes on `path: "ok"` has to say `healthy`; one that wakes on `notify` stays as it is.
- **Every tool that is not a read says what it does** (`effects`: stays inside, reaches outside, opens a session). Work marked "ask first" now runs the ones that stay inside, such as filing a contact, and still waits before a post, a mail or a deploy. The check of this catalog refuses a plugin whose tool does not say it.

## 0.35.4 — 2026-12-28

- **small-business: a weekly result from every team.** The new template `team-result-weekly` (Friday 16:30) has a team tell the one that keeps the goals what it finished, what is stuck and what comes next, in one mail. The Monday report is written from those mails.
- **Business team template: the Monday report reads the Friday mails, and products with no numbers share one line.** One company's name is gone from a schedule.

## 0.35.3 — 2026-12-28

- **marketing: the weekly tasks name tools that exist.** The blog and approval templates asked for the topic tools under a name they left, so a new product's weekly post never took a topic from the business team.
- **marketing: one rule for social posts.** Daily drafts wait for Monday, when each gets its slot; they never go in a bundle. The template and two skills said different things.
- **marketing: a blog that lives outside the hub.** An approved post is a file until the site shows it, and the team sends it to whoever owns the site's code. An empty voice page now points to Giọng văn, not to a file.
- **small-business: the Lead's guidance says how to keep teams true to the business**: products, owners, matching instructions, hand-overs, weekly results.
- **Business team template: no company's products are written into it.** They come from the workspace.

## 0.35.2 — 2026-12-28

- **marketing: "Giọng văn" opens.** 0.35.1 listed the page in Thư viện, but the app's input check refused it. Words you have not saved now stay while you look at another item, and the item you opened stays in view beside a long list.

## 0.35.1 — 2026-12-28

- **marketing: the brand sheet is edited in the app.** Thư viện has "Giọng văn" for each product: what it is, how it sounds, what it never says. The team's assistant can change the same three parts. Before, the sheet was made empty and only a text editor on the machine could fill it.
- **marketing: the team's memory stays small enough to be read.** Briefs, cluster maps, lessons and last period's counts each have one key per product and replace the old one; a day's log stays in the tables. A team had filled 23 KB, and a run reads 6.
- **small-business: each product shows its own week** on the Kinh doanh page when their numbers are not of the same seven days. The header used to name one product's week over all of them.

## 0.35.0 — 2026-12-28

**Update Soot to 0.34.1 first.** An older Soot refuses the plugins of this release that say `stands_alone`, and keeps the ones it has.

- **Work that needs no model keeps running when the day's tokens are spent.** The scheduled tools that only read, sync or check (health checks, the scoreboard, goal check-ins, due posts, build and team watches, inbox files, the feedback ledger) say so in their plugin, and what they found waits for the assistant's next wake.
- **small-business: a goal closes by itself after its last day.** Once the scoreboard covers that day, the weekly check-in closes the goal with its score. The Kinh doanh page shows it under "Kỳ vừa xong", and the weekly message says how it ended. Before, last cycle's goals stood beside the new ones until a person closed each.
- **small-business: a team's Bàn opens on Kinh doanh** when the team also has Marketing.

## 0.34.1 — 2026-12-27

- **marketing: saving a post can no longer write over another one.** A save that names an item of another product, or another item's slug, is refused and changes nothing. Before, a draft for one product could replace the approved file of another.
- **marketing: words the publishing hub refuses no longer replace the files** of the post it holds. When the hub cannot be reached, the files are still saved.

## 0.34.0 — 2026-12-27

**Update Soot to 0.34.0 first.** An older Soot refuses the plugins of this release that say `"sandbox": "host"`, and keeps the ones it has.

- **browser-use: a Soot reads less to do the same work in the browser.** A snapshot no longer lists every control twice, which made it about half as long. After a click or a filled field the answer already says what changed, so the Soot does not ask for the page again. New: `read` gives a page's text, its outline or only the sections about some words.
- **browser-use: Soot has its own stealth browser, and every Soot uses it.** Fewer sites take a Soot for a bot and block it. It is the current Chrome for Testing without what tells a page it is automated; what it says about itself is true. CloakBrowser is gone, with its old Chromium, second download and licence key. Your sign-ins stay: a profile made with CloakBrowser opens in it as it is. A CAPTCHA is still yours to pass.
- **browser-use: `engine: "chromium"` gives the plain browser**, now about 40 MB lighter. agent-browser is 0.45.1, with its security fixes.
- **browser-use: `errors --clear` and `console --clear`** start the list again, and a console line no longer carries its arguments twice.
- These need browser adapter 0.2.12, which comes with Soot 0.34.0.
- **live-chat: the writing box is 16px on touch**, so iOS no longer zooms the page when a visitor writes.
- **A plugin's tools run in the sandbox unless the plugin says it needs the machine.** From Soot 0.34.0, CRM and VOC run there: they reach their own tables and nothing else on the computer. The plugins that use your files, a program signed in on the computer or the open network say `"sandbox": "host"`, and their permissions page in the app shows it. These versions need that Soot; an older one refuses them.

## 0.33.4 — 2026-12-27

- **marketing: "Đăng bài này…" is now "Gửi duyệt để đăng"**, which is what the press does: nothing goes out before your approval.
- **live-chat: a page that only shows the chat button downloads about 34 KB instead of 126 KB.** The writing box comes when the visitor opens the chat or points at the button; what they were told or had typed before is in it. It reaches your visitors with the Soot that carries the widget.
- **chat-channels: the bot no longer waits for ever for a Soot that takes a call and does not answer.** It tries again after two minutes, with the same request.

## 0.33.3 — 2026-12-27

- **marketing: a written draft has "Đăng bài này…".** The desk could only stop it; it waited for the weekly run. The team checks it and asks for your one approval in Cần bạn.
- **marketing: a video job whose end was lost no longer reads as running for good.** It leaves the desk after three days, also when no other job ran since.
- **marketing: the desk of one product no longer counts what waits in the others**, and an item made by an assistant says "Đội" instead of its id.

## 0.33.2 — 2026-12-27

- **live-chat: Chat của khách names the product a chat is about** (Soot 0.33.0 sends it), says "Website" for a website, and calls a website's visitor "Khách" beside their messages.
- **marketing: the desk no longer stays grey when a tab is pressed while it is first read.** The header came only with the first read, and a tab pressed meanwhile threw that read away.

## 0.33.1 — 2026-12-27

- **marketing: a product you already have can be changed from the desk.** `page_action` `setup` with `change: true` moves the fields you give and keeps the rest; before, products.json had to be edited by hand.
- **marketing: a product's blog moves to the publishing server with one press.** When the server already knows the site, the blog's sheet in Kênh đăng offers "Đăng qua máy chủ". Drafts saved only as files reach the server the next time they are saved, also when no word changed.
- **marketing: setting up a new product says which repeats it needs**, taken from the plugin's templates as they are, and which ones already cover every product.
- **live-chat: the check for a person stands above the writing box**, in the chat's colours, and no longer covers what the visitor wrote. It reaches your visitors with the Soot that carries the widget.

## 0.33.0 — 2026-12-27

**Needs Soot 0.33.0 or newer.** Update every machine first, then its plugins.

- **What a plugin adds to the app is called a mini app (breaking).** A manifest declares `interface.miniapps` (was `interface.pieces`), a page loads `_kit/miniapp.js` and `_kit/miniapp.css`, links are `nest://miniapp/<id>`, and a tool called from one reads `miniapp` in its context. The old names have no alias: this catalog needs the Soot release that ships them.
- **A new machine can try a support team right away.** General's preset installs `team-cs` and `chat-channels`, and the Lead may fill the document pools. Installing them starts nothing and gives no Soot a tool; an existing machine keeps what it has.
- **data-pool: a whole question finds its page.** A search matched only when the page held the words exactly as typed, so a customer's question against a long page found nothing. When that finds nothing, the words are now looked up one by one and the page that says most of them together comes first. Text without spaces (Japanese, Chinese) still needs a keyword the page holds. Reaches Soot when it is built with this version.
- **data-pool: an imported page keeps its headings, lists and tables.** A page was stored as one run of words, so "no public price yet", said of one plan, read as said of all. A search hit from the middle of a page now opens with the heading it stands under. **Pages imported before this change keep their old text: import each one again under its id**, which replaces it and makes no second document.
- **data-pool: typed text no longer passes for a page.** A document that names a web page but was typed, not fetched, says so to whoever wrote it and shows "Bản ghi lại" in the library. Sending `content` and `url` together is refused: `url` stores the page, `content` with `source` stores your own words. Documents written before this change carry no mark.
- **data-pool-console: the library works on the computer that keeps the pool.** Its reads and changes were refused there ("invalid tool context") and ran only against a shared service. **Soot needs this release for the page to open on a local pool.** The page also names the assistants as you know them instead of their ids, and says "trợ lý" / "assistant" throughout.
- **team-cs: answers show which page each statement came from**, with one named link after the statements a page supports, keep which plan or case a statement is about, speak as the business ("bên mình"), and no longer tell the customer how the answer was looked up.
- **team-cs: published prices are answered from your pages when the team has no product tool.** A product tool that fails still never falls back to a page.
- **team-cs: a question from a colleague trying the team records no outcome.**
- **marketing: a published post is listed among the things your teams made.** Its outcome `post_published` says it is a post, with its link.
- **marketing: a post published through the hub is counted by itself, once.** `cms_autopublish` and approved bundles mark the post when it goes live, and the `release-due` schedule records it, one post per run. A new revision, a take-down or a repeated call adds nothing. Posts from before this release are not counted. A post made in the browser is still recorded by the Soot that posted it.
- **marketing: eight task templates now wake a Soot.** `post-due`, `replies`, `radar-daily`, `radar-week`, `seo-week`, `measure-daily`, `release-due` and `video-import` ran their tool and never woke anyone, because they did not say when to. **A repeat already made from one of them keeps its old rule: delete it and add it again from the template.**
- **Six plugins bring the recurring work they promise.** Pick these in the app, or let the Lead propose them: `crm` (customers due for a reply, leads from other teams, Monday's count), `voc` (hourly tidy-up, evening digest, Monday's top three), `health` (every 10 minutes), `website` (a weekly blog draft, a monthly check; neither publishes), `team-cs` and `librarian` (questions without an answer, sources to re-read). Those that can check first start no model on an empty day.
- **crm: `pipeline_report` answers `notify`,** false while there is no deal to report.
- **The plugin check warns when a plugin promises scheduled work and has no task template.**
- **chat-channels: the Telegram and Discord bot speaks to Soot with the SDK's own code**, not a client of its own: calls, stream, receipts and status are the ones a product's backend uses. After a lost connection it reads its settings again before it goes on. Nothing changes for you or in the chat. It reaches you with the Soot app, which carries the bot.
- **data-pool-console and marketing: their pages use the app's kit** like every other mini app, not a bridge of their own. In "Bài viết và Hàng đợi" and "Chiến dịch" a click whose answer was lost keeps its request when the connection to the machine dropped too, so clicking again never acts twice.
- **One storage client for the plugins that keep tables** (crm, marketing, product-loop, small-business, voc), kept in `scripts/support/plugin_storage.mjs`. A list of more than 100 values, or an empty one, now works in all of them; it used to work only in marketing.
- **Five team templates are gone: `growth`, `society-sim`, `server-watch`, and the deprecated `marketing-team` and `team-marketing` that pointed to `growth`.** Soot 0.32.0 installs no template; it builds a team from plugins. A team you already have is not touched.
- **marketing: the desk no longer offers to set up a crowd simulation,** which Soot 0.32 cannot create.
- **live-chat: the website widget speaks to Soot like every other channel.** It runs on the SDK's browser client instead of a client of its own. A sent line shows at once, a message that was withdrawn goes, a colleague who answers is named, and the widget says it when a message looks like it holds a password. Your script tag stays the same. A widget talks to one team: the choice between Soots in the widget is gone. **Needs the Soot release that ships website channels.**
- **live-chat: every team that uses it has the tab "Chat của khách"**: who waits for you first, search, and the whole conversation beside the list. The app asks you once before it shows customers' chats, and only you can open the tab. **Soot 0.32.1 and older cannot load this version of the plugin**: they refuse the update and keep the one they have.
- **small-business asks for no permission.** It keeps what a shop owner needs (goals, numbers, opportunities, the record, the weekly jobs) and no longer reads seventeen environment variables, so the Lead can make the Văn phòng team by itself. The scoreboard address and key are the product's settings; `NORTH_STAR` and `SUPPORT_QUEUE_URL` are settings too. **Enter them after updating:** until then a product keeps its last numbers and one card says what is missing. No table changes.
- **New plugin product-loop:** what small-business did for a business that builds its own software, on the computer that has the code: `builds_pull`, `team_watch`, `topics_pull`, `topic_report`, and `ai_use` as its own tool. **A Soot with the role `small-business:builder` or `small-business:writer` needs the same role of `product-loop`;** until then its machine refuses the update and keeps the old version. `history_import` brings the running builds over. The 2build weekly baseline is gone.
- **Nine more plugins left the catalog, so what is listed is what works.** `website-chat` and `live-chat-sheets` talked to a gateway that no longer exists; the Soot app adds a website itself (Cài đặt › Kết nối › Chat và web). `micro-fish` needs a workspace Soot 0.32 cannot create. `social-poster` and `router-care` served one company's own accounts and server; `marketing` posts for everyone. `casework`, `server-care`, `artifacts` and `cs-console` needed hand-built programs or key files, and `crm`, `health`, `writing` and the app's own screens do that work. An installed copy keeps working and gets no more updates from here.
- **Eight plugins and three team templates of one company left the catalog.** They were written for that company's own products and worked nowhere else. An installed copy keeps working and gets no more updates from here.
- **marketing: three more templates stay quiet with nothing to do.** `publish-week` starts with the new tool `bundle_due`, `radar-week` counts only the product's own signals (`signals_list` answers `own`), and `seo-refresh` waits until Search Console gave queries worth a post. **A repeat already made from one of them keeps its old rule: delete it and add it again from the template.**

## 0.32.0 — 2026-12-23

The team templates now describe the teams 2found runs today. Soot 0.32.0 builds a team from plugins and installs no template, so they are for reading: the Forge page and your own team source.

- **growth: two Soots instead of three.** Marketing (the coordinator) writes, checks its own drafts, asks for one approval a week, publishes what was approved and answers safe comments; Radar reads the sources, scores the signals and measures. Its eight schedules are the marketing plugin's own.
- **support: the desk is the coordinator.** It files what the others record and writes the daily digest; Support keeps the live chat; the Librarian reviews the public knowledge twice a week.
- **business: goals are watched, and Monday has one report.** `goals_watch` runs on a schedule, `goal_propose` is granted, and the Monday report replaces the separate money review.
- **operations: the curator is the coordinator.** It holds the health check, which wakes a model only when a service's state changes. The separate operator is gone.
- **workshop: one builder.** It works from small-business's builder role, pulls builds by itself and needs no chat channel.
- **small-business: two schedules were missing.** `builds-pull` (every 10 minutes) takes approved builds, and `handoff-events` (every 15 minutes) applies what a handoff's team reported. Without them a team built from the plugin had to be asked. An existing team adds them from the plugin's schedules.
- **Known gap: the crowd simulation needs Soot 0.31.** `society-sim` and the Micro Fish script set themselves up with `soot teams template`, which Soot 0.32.0 removed; its README says so.
- **Template checks read plugin roles.** A template can select `plugin:role`, and its instructions are checked against the tools that role grants; a schedule can wake on a changed value.

## 0.31.0 — 2026-12-23

**Needs Soot 0.32.0 or newer.** An older Soot does not find these plugins: update every machine first, then its plugins.

- **A pack is called a plugin and a group is called a team, everywhere (breaking).** Folders move from `packs/<id>` to `plugins/<id>`, the manifest from `pack.json` to `soot-plugin.json`, team templates from `groups/` and `groups.json` to `teams/` and `teams.json`; the `packs` key of a Soot, a template and a deployment is `plugins`, and `group` / `groups` are `team` / `teams`. Env names follow: `SOOT_PACK_STATE` is `SOOT_PLUGIN_STATE`. There is no alias. A Nest that already runs moves with Soot's `scripts/rename_live_names.py`.
- **data-pool: an existing pool moves by itself.** The service renames its stored group columns to team the first time it opens the database; take a dump first, since an older service cannot read it afterwards. Its config takes `teams` where it took `groups`.
- **data-pool: a write names every field it left out at once.** Told one missing field at a time, a Soot repeated the same incomplete call over thirty times.
- **browser-use: adapter 0.2.11 reads the plugin names** (`SOOT_PLUGIN_STATE`). soot-browser 0.2.10 and older read the old variable, so a newer Soot needs this one.
- **marketing: a caption goes in with one paste.** TikTok, X and Facebook write in an editor that keeps its own copy of the text; typing lost lines and accents. The skill now pastes over the whole selection and compares what the box holds. Choosing a sound is capped at 15 browser calls.
- **marketing: the desk's video player.** The play button leaves the picture while a video plays, full screen shows the whole video, and a frame that cannot go full screen offers no such button.
- **2build follows its own rename** (`plugins/2build`, version 1.145.1).

## 0.30.1 — 2026-12-23

- **marketing: the desk role can read the video numbers.** The video skill picks the week's episode from `video_stats`, but only the radar role held the tool, so the Soot that makes the videos opened a browser to read counts instead. A test now checks that each role holds every tool its own skills name.

## 0.30.0 — 2026-12-23

- **marketing: the video numbers cover the whole account.** `video_stats` (and the daily `measure`) read only the posts the team itself published, so a channel whose best series the owner posts by hand looked almost empty. With no `handles` it now reads the latest ten videos of every TikTok account the team has, and answers `top`: the most viewed, with title and date.
- **marketing: a video post with no file is refused when it is scheduled.** The queue outlived the file: a library moved without its git-ignored renders left posts whose mp4 was gone, and the first sign was a failed upload at the posting time. Scheduling (and a new time on the desk) now answers `video_missing` with the path, and a claim that finds the file gone holds the post with that reason before a browser opens.
- **health waits longer before it calls a service down.** A target that does not answer is tried again after 15 seconds (was 4) with up to 10 seconds to answer (was 3), so a slow half minute no longer wakes a model for an incident that is already over.
- **small-business takes over company-loop, which is removed.** One plugin now holds the goals, the scoreboard, the weekly opportunities, the build that follows the person's yes and what came of it, with the same tool, setting, credential and env names. One page, **Kinh doanh** (piece `overview`, tools `overview_view` / `overview_action`), replaces both the Công ty page and the Mục tiêu tab: is each product on pace, what waits for you, what is being done, what came of it. `goals_checkin` reads the stored board, so an address and hand-recorded numbers follow one path; `signals` carries the goals (the one behind first) and an opportunity's `goal` is checked against them. New roles `small-business:builder` and a wider `small-business:loop`; no role holds `decide`. New templates `opportunities-weekly`, `opportunities-watch`, `builds-watch`, `review-weekly`; skills `company-setup` and `company-digest` are now `business-setup` and `weekly-opportunities`. Storage version 4 only adds tables. Gone: the five parts and `parts_set`, the moat tags, the loop-health section and `health_sync` (token use per team is in `signals`). A build's question reaches the owner in their own words, without paths or ids, and an approved build no machine has taken shows as stuck instead of queued. **Migration:** the data does not move by itself, so the catalog lists no automatic replacement: make a `soot export` with the old Soot, put its `workspace.json` at `~/soot-import/`, and run the new `history_import` with `export_file: true` (goals, check-ins and every table in one call; asks a person, `dry_run` first), then move selections, grants, the data scope `pack:company-loop` → `pack:small-business` and the recurring tasks, on the workshop too, and remove company-loop. Steps in the pack's README.
- **Team templates and the Lohi recipe follow.** `business`, `workshop` and the deprecated `team-insight`, `finance` and `team-financial` select small-business; the Analyst takes a named list of tools without `decide`, and its morning schedule is one chain, `scoreboard_sync` then `goals_checkin`. `groups.json` drops `parts`. The recipe's `company-*` tasks become `scoreboard`, `opportunities`, `builds-watch`, `opportunity-cards` and `results-review`; `company-health` is gone. `setup.mjs --recurring` adds the new ones and leaves the old: stop those first.
- **The `insight` team is now `business` ("Kinh doanh").** The template's id and folder, the workshop's text and the env `INSIGHT_TEAM` (now `BUSINESS_TEAM`, default `business`) follow: the team that holds the numbers also decides and hands work out, and its name says so. No alias: set the new env name and rename a running team before the update.
- **small-business: the owner's answer always reaches a session.** The page's buttons work for every role that has the page (`overview_action`, `business_action` came with no role, so a page served by a role refused each tap). An answer to a build whose session is gone (a restart, Orca closed) opens the session again on its ticket before the answer is written, and waits while it cannot. **Thử lại** on a build whose old terminal is still open closes that terminal first; before, bbs refused and the build stayed stopped.
- **small-business: content topics reach a Marketing team on another Nest.** `topics_pull` hands that team the next topic the business team queued and keeps handing out the same one until it is reported; `topic_report` says it was written, is live at an address, is already covered, or was dropped because it holds nothing for a reader (an internal fix that shipped). The table `topic_events` carries the answers back and `handoff_events_apply` folds them in; a topic nobody reports returns to the queue after 48 hours. New role `small-business:writer`. The owner shares `topics` (read) and `topic_events` (request). marketing's `blog-week` and `publish-week` start from the pulled topic and report it. Before this, topics queued on one machine were never read by a team on another.
- **team-rhythm is removed.** Its two skills live elsewhere: `coordinator-mail` in the Soot runtime (0.22.0 and later, attached to every Soot in a team) and the weekly rhythm in small-business (`team-rhythm`), on that plugin's own goal tools; the old copy told a Soot to use the workspace `goal` tool, which Soot no longer has. **Migration:** drop `team-rhythm` from each Soot's `packs`; the team's coordinator selects `small-business:coordinator` when the team has goals.
- **The pack schema follows Soot.** `needs.runtime` no longer accepts `goals.read` and `goals.checkin`.
- **The Lohi recipe drops `workspace.lohi.json` and `ADOPT.md`**, written for `soot company adopt`, a command Soot no longer has.

## 0.29.4 — 2026-12-22

- **marketing: a reviewed post on a site that needs no approval goes live.** `publish-week` left such a post out of the bundle and named nobody to publish it, so it waited for ever; `publish-week` and `blog-week` now put it live with `cms_autopublish`.
- **marketing: a team with no Editor reviews its own drafts.** `blog-week`, `publish-week` and the `marketing-publish` skill sent every draft to an Editor's review; on a team whose general Soot holds every job nobody did it, so the weekly bundles came out empty. The run that writes a draft now reviews it before it ends. A person still approves each bundle.
- **health: one missed probe is not an incident.** `probe` asks a target that did not answer once more after 4 seconds before it reports it down.

## 0.29.3 — 2026-12-21

- **company-loop: the weekly digest sees what is already open, so it stops proposing it again.** `signals` adds `open` (every other opportunity still later or proposed, already Go, or dropped in the last 8 weeks; `{ref, t, s}` with `s` = `l`, `g` or `d`, newest 24) beside `waiting` and `later`, which showed only 5 and 3; the packet budget grows from 3 to 4.5 KiB and `open` is trimmed before the waiting list. `company-digest` skips an item in any of the three lists, including the same problem worded differently or on another platform of the same feature. Lohi's digest had proposed one Android audio problem five times.

## 0.29.0 – 0.29.2 — 2026-12-20

- **small-business: a company that already runs teams.** The business record gains `owners` (job id → team id, merged by job, shown on the Hồ sơ tab as "Đội làm từng việc"): `sb-router` hands a job to its owner first, then `office_team`, then the route table's default, and `start` proposes owners from the directory instead of creating a Văn phòng when teams already do the work. New read-only tool `board_read` (roles coordinator, loop and office) reads the product's scoreboard (contract version 1) for the last 7 full days or a chosen period of up to 92 days; `business-pulse` uses it as its first source. `lead-guidance` says how to set the plugin up on a multi-team company (loop team, coordinator roles, the product's scoreboard). Storage version 3 adds the `business.owners` column.

- **marketing: video briefs no longer run dry.** `video_brief` tries, in order, an asked plan item, a signal Radar kept and graded for video (`action: video`, score 2+, best first, ref `RS-…` as the video's parent), a blog post that went live through the hub (a posted `releases` row), then a published article; it answered `all_sources_have_videos` for a week once every article had a video. A signal brief tells Claude Code the source is news or a trend, not the product's words. `video_import` accepts an `RS-` parent.
- **marketing: an autopublished post is on record.** `cms_autopublish` writes a `releases` row (bundle `autopublish`, channel blog, state `posted`, or `pulled` for a take-down, with the url and the library item's ref and product) after the hub answers, so the desk, results and video briefs see blog posts that went live without a bundle. A store error never fails the publish.
- **marketing: the desk and skills speak of the team, not old roles.** The Marketing page says "đội" where it named Người viết, Biên tập or Người dựng video, and every marketing skill opens with "Roles are jobs, not Soots": on a team whose general Soot holds every job, a hand-off is the next step done in the same run, never a task or Cần bạn card for a role no Soot has.
- **office, ocr, image-gen, video-editor, tts and google-workspace: the Python is prepared by the runtime.** `PYTHON_EXECUTABLE` is `from: "python"` instead of `env:SOOT_MEDIA_PYTHON`, which no host ever set: the runtime builds an interpreter from the pack's own `requirements.lock` with `uv` on first use (and at startup) and needs no grant; `SOOT_PACK_PYTHON` names a host-built interpreter instead. The catalog check and the exported pack schema accept the source and refuse it without a `requirements.lock` at the pack root. Needs a Soot runtime with the `python` source.
- **small-business: only the Lead routes, a cost counts once, cash leads with dated data.** `sb-router` and every job skill name the Lead by its `nest-lead_manage` tool, so a Soot that is not the Lead does the job instead of offering setup. `month-close` keeps each cost in the month it belongs to (wages paid on the 5th for last month count once) and a what-if replaces the line it changes, never adds a second cost of the same kind. `cash-forecast` opens with week-end balances and the lowest week from dated data; a dip that rests on a guess is a labelled "Nếu…" line, never the headline.
- **small-business: a plugin for one-person companies, in three layers.** Vận hành (goals, check-ins, scoreboard, the weekly digest; tab Mục tiêu), Bắt đầu (an onboarding that runs one real job from a file, a pasted table or four numbers within 15 minutes, stores the business profile with consent and proposes a Monday check-in; a niche-audit that needs no `bbs` and turns a GO into a direction goal and the cheapest test into the first cycle goal) and Việc (the Lead's `sb-router` hands jobs to a one-Soot Văn phòng team; wave-1 jobs business-pulse, cash-forecast, receivables with COD and marketplace payouts, month-close with the revenue threshold watch, customer-reply, review-replies, stock-plan, quote-builder). Drafts only: nothing goes to a customer, supplier, platform or bank; no tax amounts. Job skills adapt Anthropic's knowledge-work-plugins small-business (Apache-2.0), credited in NOTICE and each skill.
- **The deprecated `soot`, `soot-nest` and `nest-lead` copies are gone; Soot runtime ≥ 0.22.0 is required.** The runtime has carried these three core packs since 0.22.0, refuses to install them and ignores a copy on disk, so Forge stops shipping them for older runtimes: their folders and `catalog.json` entries are removed, General's preset no longer installs them (it still selects `soot`, and `nest.packs` still names `soot-nest` and `nest-lead`), and the team templates no longer archive `soot-nest` as a dependency (members still select it). The three ids join `toolbox` as runtime-provided packs: a preset or template selects them, and the catalog refuses to list one.
- **claude-code: a job shows in Nest as a background job.** The pack declares `needs.runtime: ["jobs.write"]`; with the grant, `start` registers the job with the runtime (`POST /v1/runtime/jobs`, keyed by the job id) and answers `runtime_job: {id, conversation_id}`, `watch` registers a running job the runtime has not seen, sends one line of the session's last words (at most 200 characters, only when it changed) and the end exactly once (`done`, `failed`, `timed_out` or `stopped`, with a reason code and the one-line detail), and `stop` ends the card at once. The runtime's record is a courtesy: with no grant, an old runtime or a runtime that is down the job runs and reports as before and `start` answers `runtime_job_error: <code>`. The exported pack schema in `schemas/pack.json` gains the `jobs.write` and `jobs.read` scopes.

- **marketing: one data root per team, the real mvf layout.** `video_import` reads `MARKETING_ROOT` (the team folder, or the folder the operator chose in Kho khóa) and no longer takes `FILE_ROOT`: `campaign` is relative to the root (a leading `<root folder name>/` from the old repository layout is accepted), the delivery is found by what `08-delivery/<script>-<canvas>/delivery.json` says (the older `<script>/<canvas>/` and `<script>/<hook>/<canvas>/` layouts still import), and an `agent-panel` pretest is a pretest. Stored video paths and the claim's assets are relative to the root; a claim asset gains `root: "MARKETING_ROOT"`. `video_brief` answers `dir` = the root and tells Claude Code to run every mvf command with `MVF_MARKETING_DIR=<root> MVF_LIBRARY=<root>/.mvf-library`; the library scan reads `channels/<channel>/<slug>` as well as `channels/<channel>/campaigns/<slug>`. The desk's item and library views say whose folder it is (`root: {ok, kind: team|chosen, team, label}`, a path only with `with_path`) and give a delivered cut as `media: {root, path, size}` with a `poster`. Hôm nay shows the Claude Code jobs first (`jobs`), reading each through `GET /v1/runtime/jobs/{id}` (`needs.runtime` gains `jobs.read`): its chat, step and minutes; a failed job is a blocker; an unreachable runtime leaves the ledger row and sets `partial: true`. `video_job` keeps the `runtime_job` start answered. **Migration:** point `MARKETING_ROOT` at the folder that holds the old `marketing/` content (see the ticket's AC9 runbook); drafts imported before keep their old video key, so a re-import after the move makes new drafts for unpublished videos.
- **Lohi recipe: recurring work is recurring tasks, not deployment `schedules`.** The runtime refuses a deployment with `schedules` (`config_removed`), so `examples/lohi-marketing/setup.mjs` no longer writes the key: the recipe's entries moved from `deployment.example.json` to `recurring.example.json` (same ids, names, cadences, tool chains and texts), the `lohi-ops` fragment's `schedules`/`replace_schedules` merge into them as before, and setup writes `recurring.json` next to `deployment.json`, one `POST /v1/workspace/tasks` body per task (`repeat.schedule_id` keeps the old id). `node setup.mjs --recurring <workspace> [--url <runtime>] [--token-env <VAR>]` creates them on the running runtime with the operator token (a local runtime's saved key when no variable holds one), skipping any `schedule_id` it already lists; the person steps say to run it (or ask the Lead) after the first start.
- **librarian, lohi-ops: the hand-merge fragments carry recurring tasks, not `schedules`.** Each `deployment.fragment.json` keeps only what a deployment accepts (`data_pool`, grants, pack refs); its `recurring` list holds `POST /v1/workspace/tasks` bodies (`repeat.schedule_id` keeps the old id) that the operator creates, or the Lead does. The READMEs say so, and the 2026-11-15 lohi-ops rollout is marked historical.
- **company-loop and cs-console are team tabs.** Soot now keeps the sidebar and the home page for the app and puts pack pages in each team's room, so company-loop's Công ty page declares `slot: "team.tab"` (tab `company`) instead of `rail`, and cs-console's Khách hàng moves from the product's Hỗ trợ tab to the team's (`team.tab`, tab `support`). The catalog check follows the runtime's slot list: `team.tab` takes a tab, `home` is refused (`slot_not_allowed`), `tool-area` is `message`, and `rail` still loads (the runtime serves it as a team tab). The marketing pack still says `rail` and is served the same way until it moves.
- **New Soot names in the docs and skills: a runtime is a Nest, the desktop app is the app, team templates are `soot teams template`.** Soot renamed `soot group` to `soot teams template` and `soot workspace` to `soot company` (the old names now fail with a pointer to the new one), so `scripts/groups.mjs` writes `soot teams template add` as each team template's install line, the READMEs and the Lohi recipe say the new commands, and Micro Fish falls back to `soot group` on an older Soot. Skills that called a runtime a server or the app "Nest" (team-rhythm coordinator-mail, browser-use, data-pool-manage, social-read-x, social-signed-out, micro-fish) say Nest and the app.
- **browser-use: upload from the marketing folder.** `upload` takes an optional `root: "MARKETING_ROOT"` (a marketing claim's video asset carries it) and then resolves `path` against the new optional `MARKETING_ROOT` credential (default: the team folder), with the same checks: clean relative path, real path inside the folder, no symlink, sha256 must match. Without a `root` it is the workspace (`FILE_ROOT`) as before; a `root` with no credential is refused by name, never read from the workspace. `marketing-browser-post` passes `assets[0].root` through and now recommends how to type a TikTok caption into TikTok Studio's Draft.js editor (pending live confirmation).
- **marketing: task templates.** `commands/*.md` (listed by a Soot newer than 0.30.1-dev.6, which reads `commands/` in a `pack.json` pack) give the team's recurring work as templates the person starts from Deck › Từ mẫu: `radar-daily`, `radar-week`, `seo-week`, `seo-refresh`, `blog-week`, `publish-week`, `post-due`, `release-due`, `video-week`, `video-import`, `text-daily`, `replies`, `week-review`, `library-scan`, `measure-daily`, each with its cron, its product rule and, for the tool-only ones, its tool steps.
- **marketing: roles `radar` and `desk`.** `marketing:radar` is the radar Soot's set (reads, triage, Search Console, measures; no CMS, publish, post, claim or sign-in tool) and `marketing:desk` the general Soot's (write, review, publish through approvals, post through the signed claim, video jobs); both replace long `marketing:tools=` strings.
- **marketing: one key per Nest, in the vault.** `MARKETING_HUB` and `MARKETING_CLAIM_KEY` are sensitive nest settings and `PRODUCT_AGENT_KEY` a sensitive product setting: one value serves every Soot that uses the plugin, and a Soot's own copy is no longer read once the pack declares them. **Migration:** stop the runtime, install this version, run `soot migrate adopt` (prints fingerprints; Soots holding different values are a `conflict` to resolve by typing the one value in Kho khóa), then start it. Tools still read `{{cred:KEY}}`.
- **marketing: `cms_autopublish` asks unless a standing rule frees it.** The tool's level is now ask (`run.approval: operator`); the founder's rule `grants.rules {op: marketing_cms_autopublish, when: {product, site}}` lets the matching calls run unasked, and a call a person approved always goes. `MARKETING_AUTOPUBLISH_SITES` stays one release as a fallback: while it is set, an unasked call must also name a listed site. **Migration:** a host that set `approvals.marketing_cms_autopublish: auto` writes the rule (`approval.policy` with `when`), sets the level back to default and clears the env; an unasked call from a run with no product is refused.
- **marketing: signals are graded.** Storage version 10 adds `signals.action`; `signals_mark` takes `score` (0–3) and `action` (`blog`, `video`, `social`, `seo`, `watch`, `none`; a piece needs score 2 or 3), and `signals_list` filters by `product` and shows the grade; without `product`, a run about one product lists that product's signals and those of no product, so `radar-week` starts from its product's kept signals.
- **marketing: one sign-in card names each account once.** Two channels of one account on one browser profile no longer read "Đăng nhập X, X, Facebook, Facebook"; two accounts of one platform are named with their account.
- **marketing skills.** `marketing-radar` is rewritten for the pack's own `signals` table (daily triage, weekly 0–3 grade with the rubric, trends are relative, source pruning); `marketing-write` adds clusters, the fact-check pass, no fake people, the scaled-content guard, refresh and X/Threads; `marketing-video` the brief fields (hook_3s, captions, one render per platform, ai_disclosure); `marketing-publish` the weekly bundle and the standing rule; `marketing-browser-post` one sign-in card per profile set; `marketing-setup` the three blocking inputs and plugin keys; `marketing-measure` the weekly SEO lists.

## 0.28.0 — 2026-12-12

- **marketing: radar sources no longer die silently.** `radar_read` counts only real failures toward the 3 that switch a source off: an HTTP error other than 429, or a page that is not RSS, Atom or RDF (`not_a_feed`, which used to read as an empty feed). A network error (no HTTP status: the machine offline, a timeout) only rests the source 6 h and a 429 rests it a day; neither counts. A source switched off by failures is read once more 14 days later: a good read turns it back on (`enabled`), a retry the source answers with an error (a 429 too) keeps it off another 14 days; a network error on that retry rests it 6 h and tries again. `retire` stays for good (never retried) and now also ends the retries of a source failures switched off. One offline night on 2026-11-29 had switched every Google News source off for good; those sources come back on their first retry. The `sources` table's `reddit_thread` and `notifications` rows (replies) are no longer read as radar feeds.
- **marketing: a radar with no source left says so.** With every radar feed off (or none set up) `radar_read` answers `starving: true`, `starving_reason` (`all_sources_off`, `no_sources`), a Vietnamese `message` and `retry_from`; a scheduled read notifies once per starving spell with a `summary` that asks the woken Soot for ONE `report_blocker` (`settings.radar_starving`), and a source back on ends the spell. `inputs_health` starves the market-signals input in the same case, even with old signals stored, so the company loop's health screen no longer reads ok.
- **marketing: `cms_autopublish`, for the sites that go live without approval.** The same input and hub call as `cms_publish` (publish one reviewed revision, or `archived` to take a post down), refused with `site_not_autopublish` for any site not listed in the new pack setting `MARKETING_AUTOPUBLISH_SITES` (`needs.env`, comma-separated site ids; unset or empty refuses every site). A host leaves `cms_autopublish` auto and keeps `cms_publish` and `publish_bundle` guarded. `marketing-publish` and the README say when the Editor uses it.
- **voc: the feedback desk's ledger.** Storage version 3 adds the pack's own private `ledger` table (one row per `FB-…` note, with the contact the customer left; never shared) beside the unchanged identity-free `voc` table, and five tools beside the unchanged `voc_record`: `ledger_file` files a note (a re-sent note updates its row) and writes its scrubbed `voc` row once; `ledger_update` closes, reopens, notes, tags or re-decides one row; `ledger_query` reads rows and counts for the digest; `ledger_sweep` (tool-only, idempotent, `quiet` when nothing changed, never `notify`) routes and closes open rows; `ledger_import` copies an old desk's soot-level `support` table (what the support template's desk kept with `data`), skips refs already there and applies the same rules. The rules are code: a note answered in full with no founder decision closes on filing; a repeat (`same_as`) closes onto its original and counts on it; only a money, account or policy decision (or a lead who left a contact) routes to the founder; a technical bug routes to engineering, its `voc` bug row being the backlog, and never becomes a founder need; rules never reopen a row. The ledger day follows the new optional pack setting `VOC_TIMEZONE` (IANA, UTC when unset). New skill `desk-ledger` (English, product-agnostic) says how to file, raise one `report_blocker` and write the daily digest, and that there is no email follow-up channel unless the team brief names one. `operator/ledger-export` reads the old table through the operator API and prints the import's input (`--stdout`) or writes it to the desk's Files. The ledger tools need Node.js 22+. The pack declares no runtime scope: Soot 0.29.3 refuses a pack naming `files.write`, so `ledger_import` takes its rows inline (its file route works only for a call that holds that scope). The `ledger` table, its columns and storage version 3 are identical to the copy the first host ran, so that host moves onto this release without a migration. The voc tests (node and sh) now run in the pack lane.
- **support group: the desk runs on the voc ledger, and a librarian joins.** The desk's mission is short and points at the `desk-ledger` skill, and a new tool-only `desk-sweep` runs `voc` `ledger_sweep` at minute 20 of every hour with no `wake_when` (never a model call). Support hands to a person only for a money, account or policy decision or when the customer asks for one; a technical bug is recorded with `record_feedback` kind `bug` (engineering gets it through the desk) and never handed over; it never promises an email follow-up, a call back or "we'll get back to you", and a handover is answered in the same conversation. A new member, the Librarian (Forge packs `librarian`, `research`, `data-pool`), researches the knowledge gaps the others raise and writes public facts with their source; the host names it in `data_pool.librarian`. A daily `librarian-review` (`0 14 * * *`, UTC) has the Đầu mối hand the open gaps to it. The librarian is an entry; budgets: lean team 500k (librarian flash 100k), steady 1.3M (librarian lite 300k). The `escalation` input now asks who decides money, account and policy. Still `experimental`.
- **health: a JSON check that can wake only on trouble.** A second tool, `check`, runs the same probe with `--json` and prints `{ok, targets:[{name,status,latency_ms,healthy}], down, notify, wake, summary}`; `status` is `null` when a target is unreachable. `notify`/`wake` are true only when a target is unreachable or answers 5xx. 2xx and 3xx are healthy; a 4xx is not healthy (`ok: false`) but does not notify: the service answers, and a wrong health path or auth is fixed in config, not by a model every check. Latency never notifies. `health_probe` keeps its plain lines.
- **operations group: `ops-health` is tool-first.** The Operator's two-hourly check runs `health` `check` without a model and wakes the Operator only on `notify` (a target down); the mission's "Health checks" section reads the woken result instead of probing again.

## 0.27.1 — 2026-11-26

- **marketing, social-poster: a sign-in ask carries Nest's link, never a path in words.** The signed-out card's `missing` ends with `nest://settings/browser?profile=<profile>&sign_in=<site>` (x.com, facebook.com, tiktok.com), which Nest shows as the Đăng nhập button; the Search Console line (`GSC_NOT_CONNECTED`, skill `marketing-measure`) ends with `nest://settings/setup?key=GSC_GOOGLE`. The old texts named "Thiết lập" and "Cài đặt › Trình duyệt", places Nest does not have.
- **data-pool: the service image builds again.** `.dockerignore` lets the build context include the `runner/datapool` package the 0.27.0 runner imports.

## 0.27.0 — 2026-11-25

- **data-pool: a pool can be public, and a reserved `knowledge` reader answers the public.** `data-pool_manage {action: "pool_update", pool, public: true|false}` (host managers only; not on `pool_create`, not inherited by child pools) marks a pool readable by the reserved identity `knowledge`, which any host binding may act as with no grant: it lists public pools and searches, reads and lists their documents, and every other call, a private pool and a private child of a public pool answer the same `access denied` as a missing pool. Its reads are not logged. Soot core's `knowledge_search` / `knowledge_read` read through it, which replaces the runtime's `/llms.txt` knowledge mirror. Never mark the `data_pool.feedback` pool public.
- **data-pool: an embedded SQLite pool for one host.** `database_url: sqlite:///absolute/path/pool.db` runs the pool in a pure-Go SQLite file (0600, WAL) with a trigram index, so search folds accents and case and tolerates typos as on PostgreSQL; grants, revisions, receipts and activity are unchanged. The runner's code moved to the importable package `packs/data-pool/runner/datapool`, which the `soot` binary embeds so every machine has a pool with no service. PostgreSQL stays the choice for a pool shared by several hosts.
- **data-pool-console: a Công khai switch per collection.** The Library page shows a public badge and, for a host manager, a switch with a confirmation that says anyone asking a customer-facing Soot can read every document, including ones added later.
- **librarian: a new pack, the Thủ thư.** The Soot named in the host's `data_pool.librarian` receives each knowledge gap a support Soot raises, researches trusted sources (GitHub, the product's website), asks a person only when sources are missing or disagree, and writes the fact into a public pool with its source and revision. Gaps are its tasks; a daily sweep and a weekly source refresh come in `deployment.fragment.json`. The librarian belongs to the support team.
- **general: data-pool and data-pool-console are installed by default**, and attached by the host's `data_pool` block rather than General's pack list.
- **team-cs, lohi-cs, support group, company-loop:** skills and missions answer how-to questions from the public pools, call `knowledge_gap` only when the Soot has it (the librarian researches it, it never becomes a Cần bạn item), and no longer mention a knowledge page or the CS knowledge-gap feed. The marketing-team example drops the retired `knowledge` block of `source.json`.

## 0.26.0 — 2026-11-25

- **marketing: each TikTok account pauses and comes back on by itself, and the old `tiktok` row is retired.** The desk's TikTok cell has one line per account (`tiktok-<handle>`) with its own state, and the sheet's Tài khoản section gives each line its action: Đăng nhập, Bật lại or Tạm dừng (a signed-out line also offers Bật lại when the desk cannot read Nest's sign-in), and the sheet's steps no longer repeat a line's sign-in or Bật lại (`page_action {op: pause|resume, scope: "account", channel}`; sending the same intent again is `unchanged`, a signed-out account stays signed out with its card). `pause scope: "channel"` on a TikTok channel is refused: TikTok pauses per account. Hôm nay's blockers and the "Kênh cần sửa" tile count signed-out TikTok accounts, and no text says TikTok is always posted by hand. `channel('tiktok')` and `channels_setup` refuse a bare `tiktok` (`tiktok_account_required`). A one-time repair moves the old `tiktok` row's posts, queue, publish log and replies to the one `tiktok-<handle>` account that owns their folder, then retires it (paused `retired`, no card); it waits, unmarked, while products.json cannot be read or a page of 500 posts is still moving, and a run that failed part way through is finished by the next. The sign-in probe checks a profiled account only when its profile is granted to the Poster. `needs.env` adds `SOOT_BROWSER_PROFILES` and `SOOT_BROWSER_PROFILE`, so a Poster bound to one profile can still claim, record and fail.
- **marketing: the video chain skips what it cannot brief, and resumes only the right account.** `video_brief` passes over an account whose folder or product is missing and briefs the next one; it throws the first such refusal only when no account got a brief. A sign-in recorded as another handle than the account's never resumes it (`handleMismatch`). A running Claude Code job whose end was lost leaves the desk's ledger after 3 days. The desk reads browser profiles only for views that show channel state.

- **marketing: a TikTok account's browser profile is chosen on the desk.** The TikTok cell's Tài khoản lines have Đổi hồ sơ / Chọn hồ sơ: a picker of Nest's browser profiles (`browser.profiles.read`), each marked by who may open it (đã cấp cho đội, đã cấp cho N Soot, chưa cấp cho Soot nào) or by the account that already uses it, which cannot be picked. Thêm tài khoản (a handle and a profile) is the new desk op `page_action add_account {product, handle, browser_profile}`: it creates `tiktok-<handle>` (account `@handle`, `rules.product`, `rules.profile`) through the `channels_setup` row path, without chat and without writing `products.json`, paused `signed_out` until the profile signs in to TikTok, or running at once when it already is (as that account, when Nest knows the handle). `page_action set_limits` binds with `browser_profile` (a profile id, or null to unbind) and no longer takes `profile`: the host checks a tool input's top-level `profile` against the calling Soot's own grants, and binding opens nothing, so the Soot serving the desk can bind a profile only the Publisher may open, and the Publisher's own browser call is still checked. Both refuse with codes: `profile_in_use` (another live account of the platform posts from it: two accounts would share a sign-in; X and TikTok on one profile is fine), `browser_profile_unknown`, `profiles_unread` (no read grant), `handle_invalid`, `account_exists`; a refusal changes no binding, limit or use. Each binding and unbinding writes the profile's use through `browser.profiles.report` (label `TikTok @handle · <product>`, link `nest://piece/desk`), shown as Kho khóa's "Dùng cho"; a use that cannot be written never undoes the binding (`usage.set.why`). Moving a row paused `signed_out` to another profile lets the new profile's sign-in decide. Without the read grant the cell offers no picker and says "—" with why and Cấp quyền. The channel view of a TikTok cell carries `profiles`. The Editor schema stays under its 21,500-byte budget (the page_action description lists the older ops by the enum).
- **marketing: "signed in" is the browser profile's, in Nest.** The pack declares `needs.runtime: [browser.profiles.read, browser.profiles.report]` and needs the Soot runtime that serves them (an older runtime refuses the pack: `invalid_runtime_need`). `fail {status: "needs_person", reason: "signed_out"}` keeps when the pause began (`rules.signed_out_at`) and tells Nest that the platform's site is signed out on the channel's profile, answered as `profile_report` (best effort: `no_grant`, `browser_profile_not_granted` and the like are recorded, the channel pauses either way). `due` resumes a channel paused `signed_out` once its profile has that site signed in after the pause (`resumed`), so the person's "Tôi đã đăng nhập" in Nest is the sign-in and the card settles; without the read grant nothing resumes (`sign_in_unread`). Sign-in cards are one per profile (group `signin:<profile>`), link `nest://settings/browser?profile=<id>&sign_in=<host>` with the label Đăng nhập, and keep "Đã đăng nhập …" as an option that is never the recommended one; a per-channel card from before closes. The desk's account lines and channel sheet show the profile's sign-in from Nest ("Đã đăng nhập · …", "Đã đăng xuất · …", "Chưa đăng nhập"), or "—" with why and a Cấp quyền link to the Soot's sheet. Texts that named places Nest does not have now say Kho khóa (› Đăng nhập trình duyệt); a captcha or changed page links the Soot's browser on the channel's profile.
- **marketing + claude-code: the video chain is visible and fails loudly.** `video_brief` throws `not_configured` (no `MARKETING_ROOT`, no skill file) and `not_found` (unknown product, missing video channel folder, no TikTok account) instead of answering `{ok: false}` a chain read as success, and answers `{done: true, reason}` when there is nothing to do; `channels` is now optional and covers every live TikTok account of the product in turn, one brief per fire, with one job key per account folder. New tool `video_job` (tool only, `write`) records `claude-code_start`'s answer in a Claude Code ledger (`settings.video_jobs`); a busy machine is a waiting entry that frees the brief for the next fire. `video_import` also takes `claude-code_watch {emit: "job"}`'s answer (`{job, result}` or `{job, notify}`), records done with the drafts or failed with the reason and the session's last words, and answers a failed job `{ok: false, notify: true, error: "job_failed: …"}`; the older `emit: "result"` input still works and is recorded by request id. The desk's Nội dung has a Claude Code card (running, waiting, done, failed). `due {platform: "tiktok"}` is the next due publish across every live `tiktok-*` account, and a dispatch `skip` may name `tiktok`. claude-code: `start`'s busy answer is `{started: false, waiting: "busy", key, title, running}` (no `done`, so the chain reaches `video_job`), `watch {emit: "job"}` hands a failed job on as `{notify: true, job}`, and finished job folders older than 14 days are deleted by `start` and `watch` (the read-only `jobs` deletes nothing).
- **marketing: TikTok is posted by the browser Publisher, and a video can be briefed with no person.** A `tiktok-<handle>` channel now resolves to its own defaults (kind video, publisher `browser`, 2 a day, 240 minutes apart, no replies, a 2,200-character caption, video required: a text post is refused as `video_required`) and is paused until its sign-in like X and Facebook; `hand` still works and keeps `handoff_channel`, and a person's `hand` (set through `channels_setup {publisher}` or the channel sheet, remembered as `rules.publisher_by`) is never taken back by a default. A stored `tiktok` row still on the old default (hand, no caps, no rules, not set by a person) moves to the new one on first use, paused for a person so no sign-in card appears for a channel nobody named; a row a person set to hand, or capped, is left alone. The campaign link slug `tiktok` keeps working (it makes a link and no channel), and `video_import` puts the running campaign's TikTok link on a TikTok draft. A channel may name its browser profile (`rules.profile`, set by `channels_setup {channels:[{id, profile}]}` or `page_action set_limits {profile}`); a browser claim carries it, signed, and `marketing-browser-post` drives exactly that profile, so two TikTok accounts never share a sign-in (the sign-in probe skips a profiled channel, whose person resumes it with Bật). `channels_setup {from_products: true}` creates one paused channel per account of `products.json` `accounts.tiktok` (`[{handle, video_channel, profile}]`, the older text `lohi (lohi-truyen), other (folder)` still reads), `video_import` accepts TikTok channels, and `marketing-browser-post` gains "Upload a video (TikTok)" while `marketing-video` no longer says TikTok is always the founder's. The desk's TikTok cell, the video plan and the setup sheet follow the channel's publisher instead of saying "by hand" for every account. New tool `video_brief` (tool only, no model, `write`; `MVF_SKILL` optional env): it picks the newest published post with no video on the given channels, at most one brief per `every_days` per product and video channel, and answers exactly the input of `claude-code_start` (`{key, title, dir, prompt}`; `dir` is the repository that holds `MARKETING_ROOT`) so a schedule chains `video_brief` to a Claude Code session to `video_import`. The prompt tells that session to run the 2build `marketing-video` flow unattended (the brief answered from the source, `mvf approve --verdict delegated` after the Micro Fish pretest, nothing posted, uploaded, committed or pushed) and to write the `video_import` input, or `{ok:false, error}` with mvf's FAIL line; nothing to do is `{done:true}`, and a missing skill file is `{ok:false, error}`. Three tests that pinned the old hand default (campaigns, hubless, video) and the Editor schema budget (21,000 to 21,500 bytes) were updated.
- **claude-code: a new pack, Soot x Claude Code.** A Soot hands long creative or coding work (first use: a marketing video with the 2build `marketing-video` skill) to a Claude Code session on the founder's machine, on the founder's Claude subscription at a strong model and high effort. `start` runs `claude -p --output-format stream-json --verbose --dangerously-skip-permissions` detached in a folder inside `CLAUDE_CODE_DIRS`, one session per key and at most `CLAUDE_CODE_MAX_RUNNING` at once, with an unattended footer that names the `result.json` to write; the session sees only an allowlisted environment (no API key, token or `SOOT_*`). `jobs` reads state, cost, turns, last words and result, `stop` ends a session's process group, and the tool-only `watch` reports each finished job once (`emit: "result"` answers the session's result object verbatim, so a schedule chains it into the next tool; a failed or timed out job answers `ok: false, notify: true`). Skill `claude-code` teaches when to hand off and how to brief.
- **marketing: `release_due` works when nothing is due, and TikTok has a campaign link.** The host's pack storage takes 1 to 100 values in one `in` filter, so `release_due` with no scheduled release failed every call ("in takes 1 to 100 values") and the 5-minute repeat never ran. The storage helper now answers an empty `in` itself (no rows, nothing updated) and asks a longer one in slices of 100, ordered and cut to the limit; the test store refuses the same requests as the host. A campaign may name `tiktok`: it gets its own short link (`utm_source=tiktok`) for the bio or the caption, and a post on it is never scheduled (`handoff_channel`): TikTok stays the founder's upload. `campaign_verify` checks the Soot's own `PRODUCT_AGENT_KEY` (it sent only the old shared key, so a good agent key read "thiếu quyền"), and a key without the role names `agent_marketing`.
- **marketing: the Marketing desk.** One rail screen, **Marketing**, replaces the Bài viết, Hàng đợi and Kênh đăng bài pieces: Hôm nay says why a post has not gone out and what to press, Nội dung shows every item by stage, Kênh đăng shows who posts where with a sheet per channel (sign in, pace, pause), Thư viện opens the marketing folder (posts, video series and campaigns, radars with Onboard? picks, `videos.csv`) and Số liệu the week, with "—" and a reason for anything not measured. The founder approves each source and everything made from it once (`publish_bundle`, with a preflight that refuses a moved revision); Duyệt… opens Nest's own card, and the `release_due` tool-only schedule (every 5 minutes) publishes each post at its slot with the approved revision, holds a changed one and never posts a missed slot late. The Writer saves with `item_save` (files in `MARKETING_ROOT` and the hub drafts in one call); `library_scan` indexes the folder. Chiến dịch stays on the Marketing tab. Storage version 8 adds `library`, `bundles` and `releases`. Needs Soot ≥ the next core release (approval query source, `nest://needs/approve`); an older runtime refuses the pack. Known exposure: "Luôn cho phép" on a bundle's card lets later bundles go out with no card (see the pack README). A refresh is one `page_view` (`with_summary`) so it reads the hub once, and a hub that refuses a call for its per-client minute budget (429) shows as `rate_limited` with its own wording instead of "Hub không trả lời". A set approved again after it was stopped, missed or replaced is re-armed at new slots; sending the blog and the social posts as two bundles keeps both; a newer set frees the slots of the rows it replaces; asking for a set already on schedule is refused (`already_scheduled`) so no second card appears; the card's size is counted in bytes. Pausing also takes back an X post the hub already queued for the Poster, and the desk pause and the pack's older pause-everything are one pause. A post past the hub's newest 50 is looked up by status, and one the hub no longer lists is raised once instead of waited on. An approval granted on Nest but not yet run reads "Đã duyệt, Editor đang xếp lịch". The tool is titled "Lên lịch gói đăng".
- **marketing: the desk's phase 2.** Tạo nội dung offers three more kinds: a community post (a subreddit, Hacker News, dev.to or a named place, with the target's title limit and rules), a newsletter (counted from `<product>/newsletter/subscribers.csv`; the Editor sends it through the `email` pack after Duyệt, with Nest asking again for the send, or the founder exports it to HTML and text and marks it sent) and a launch pack (a blog, an X post and a Show HN from the newest CHANGELOG section, one item and one approval; the Show HN part then becomes its own community item). Soot never posts a community post: the founder posts it and pastes the link, which is checked per target, and a Reddit link joins the replies watch. Any item can be tried with simulated readers ("Thử với người đọc giả lập"): the Editor runs Micro Fish on that revision and saves a go, fix or stop verdict with a score and up to three reasons; it is advice and never blocks Duyệt. Without a marketing hub the desk is a full mode: approved blogs are written as Markdown into the product's `blog_dir` at their slot, social, TikTok, community and newsletter parts are hand-offs on Hôm nay, and a channel the product cannot post to is left out of the bundle and stays a draft. A desk with no product opens **Bắt đầu marketing**, which writes the product and a `brand.md` voice page. Hôm nay gains "Tuần này và tuần sau" (top posts, searches worth a post and the next topic from Search Console, campaign clicks and the plan) and "Cần trả lời" (replies that need the founder, closed with Đã trả lời). Founder-facing words are plain (máy chủ đăng bài, máy đăng, Người viết, Biên tập). The skills teach the new kinds, the `brand.md` fallback, the pre-test, the newsletter send and the hubless flow; the growth template's members read Biên tập and Người viết and its Writer can save desk items (`item_save`). Member ids, tables and earlier tool shapes are unchanged.
- **marketing: a generic growth team and a desk the founder can finish.** The growth template no longer names Lohi, 2Novel, 2found or trysoot, their brand packs or the Lohi radar: its missions read `products.json` and `<product>/brand.md`, it asks no brief (the founder adds the first product on the desk, the one place a product is entered), Biên tập is its lead so the wizard asks for no coordinator, and its tool schedules publish due posts every 5 minutes, re-index the library every 30 minutes and read Search Console daily (`gsc_sync` with no `site` reads every product site as its domain property and names a property it cannot read). A new read-only `file_read` lets both members read the library (inside `MARKETING_ROOT`, no link out, 256 KiB at most). On the desk: an item the team asked about reads "Chờ bạn trả lời" (`item_save waiting`) and keeps Hôm nay off its green line; the setup sheet is "Thêm sản phẩm" once a product exists, drops the Lead step and says on step 1 when the marketing folder is not set; a TikTok handle given at setup shows on Kênh đăng and a channel not chosen reads "Không dùng"; caps show only for channels that post; the TikTok hand-off is the same copy-caption, copy-path, paste-link steps as X; the founder pastes the newsletter's recipients on the desk (`page_action subscribers`, answers only a count) and, after export, copies each file's path and presses "Đã gửi xong"; "Đã trả lời" says a Cần bạn card closes only when one was raised; the pre-test says up front it needs a prepared simulation workspace and offers the one ask that sets it up. Credentials and tool titles read in plain Vietnamese (Máy chủ đăng bài, Thư mục marketing), and `marketing-edit` says how the Editor changes the desk's settings when the Lead or the founder asks.
- **marketing: hand-offs say where the team folder is; keys read as words.** When the library is the team's own folder (the `team_folder` default, a hidden folder of Soot), `page_view` says so (`root_kind: "team"` on the library source) and the TikTok and newsletter hand-offs say in words that the file is in that hidden folder, keep "Chép đường dẫn" with how to paste it into a file picker, and offer "Chọn thư mục dễ mở hơn". The growth card says "Mở bàn Marketing để thêm sản phẩm đầu tiên" and its posting-key line fits Nest's wizard sentence. Kho khóa: the marketing folder no longer sends you to Kho khóa from inside it, and the product keys read "Khoá riêng của Soot này cho API sản phẩm" and "Khoá dùng chung (cũ, không cần nữa)" in `marketing` and `lohi-ops`. The Support template is marked Thử nghiệm · Nội bộ like Insight, Operations and Workshop.
- **General installs `image-gen` but no longer turns it on.** Image generation runs a local diffusion model that many hosts, a server above all, cannot run, yet General selected it everywhere and its mission carried about 1 KB of image guidance on every request. The pack is still installed, so an owner turns it on by adding `image-gen` to the Soot's `packs`; its guidance (draft size, reference paths, verified file properties, honesty on failure) now lives in the `image_gen_generate` skill, whose description says when to read it. General's mission drops from 1562 to 425 bytes.
- **company-loop: goals get their numbers again.** Soot 0.21 names a goal's product `project`, and `goals_checkin` still read `product`, so every goal fell back to the host's product and found no number: Lohi's goals had none since 2026-11-12 while the daily board kept arriving. It reads `project` (and `product` from an older Soot).
- **company-loop: `goals_checkin` says when nothing is measured.** A board whose newest period ended more than 8 days ago read as "already checked in", so goals sat on 11-05..11-11 numbers with no word. It now answers `skipped: true` with `reason_code` `board_stale`, `no_numbers_for_product` or `metric_not_in_board` when no goal got a number and the numbers are not arriving (the goals are then in `skipped_goals`), and every answer carries a one-line `summary` a host shows as the fire's result (Soot runtime with `last_result`; an older runtime ignores it).
- **company-loop: a weekly digest no longer drops when its product has no scoreboard.** A digest's first step, `scoreboard_sync {for_digest: true}`, skipped for a product with no board (no `SCOREBOARD_URLS` entry) or no key, and a skipped first step ends the whole chain, so trysoot's and 2found's weekly digests never ran. With `for_digest` it now answers `{ok: true, synced: false, key, reason_code: "optional_credential"}` and the digest goes on from the signals; without `for_digest` it is still the quiet skip.
- **Skills call operations by name.** `health`, `server-care`, `casework` and `team-cs` sent the model through `run_operation`, which Soot no longer has: every granted operation is a tool under its own id, and one without parameters takes `{}`. General's soul no longer names `edit_lines`, which Soot no longer has either; `edit` covers it.

## 0.25.2 — 2026-11-21

- **voc: `voc_record` runs again.** Its program pointed at `bin/voc-record`, a folder the repository ignores, so the archive shipped without it and every call failed to start. The tool now lives at `tools/voc-record` and its test runs that path.
- **marketing: reading the radar no longer counts as answering it.** `signals_list` answered the wake, but the host gives a read tool a read-only storage grant, so the write failed and the list broke. It is read-only now; `signals_mark`, which the triage Soot calls on every batch, answers the wake.
- **lohi-ops: one bad catalog row no longer fails the radar sweep.** A slug the crawler refuses (piaotia's `15/15701`) made the radar command throw for its whole source; `carried()` now leaves such rows out. A novel marked completed in Chinese (`完本`, `完结`, `已完结`, `全本`) is no longer swept, like one marked `hoàn thành`.

## 0.25.1 — 2026-11-21

- **General's prompt no longer locks it out of what it can do.** The mission forbade a chat model in place of OCR and any substitute for image generation, so a General Soot without an OCR binding could not read a photo it was shown, and one asked for a chart refused instead of drawing it. It now uses `ocr_recognize` to transcribe scans and many pages and looks at a picture with `read` to understand it; image generation is for pictures and photo edits, while charts, diagrams and icons are drawn with code or SVG, and an unavailable generator is reported, never claimed. "Stay inside this chat’s workspace" is dropped (the runtime enforces it). The soul no longer says `read` lists folders (`glob` does) or that the shell is "not OS isolation" (the runtime's sandbox guide states what it is).

## 0.24.0 — 2026-11-19
- **`micro-fish`: each skill names the tools it needs.** `micro-fish-analyze` declares `requires-tools: [micro-fish_tally, micro-fish_brief, micro-fish_profile]` and `micro-fish-expert` `[micro-fish_brief, micro-fish_expert]`, so a persona Soot that holds only `micro-fish:tools=timeline,act,answer` is no longer offered skills it cannot follow (Soot 0.23.1+; an older runtime ignores the key). Compatible with the workspace rename: the driver already writes config v2 (`server.workers`, `server.run_timeout`), `soot run --soot --stdin --conversation` and `chat.publish` are unchanged.
- **The Lohi example moves to `soot workspace`.** `company.lohi.json` + `remotes.lohi.json` are replaced by `workspace.lohi.json`, a `soot/workspace-template/v1` adopt file (insight lead, marketing, financial, op-catalog, cs remote at `https://soot.lohi2.com`): `soot company adopt` is gone, so adopt is `soot workspace adopt workspace.lohi.json --config <ws>/deployment.json`. `scripts/company.mjs` and the `company-team` group template are removed (their runtime commands no longer exist); group contracts compile to `ontology.json` now. Needs a runtime with `soot workspace` (0.23.2+); the live Mac Nest's team ids (`marketing`, `financial`, `op-catalog`, `cs`) are kept.
- **`browser-use`: one call checks every state of a page.** A `command` call's `steps` take as many `screenshot` frames as the check needs (the adapter used to stop at 4) and up to 32 steps (was 16), so open, then eval and screenshot each state, the moments between states included, come back in one call. Needs a soot-browser built from this adapter (its runtime pin) for the adapter side, and the Soot runtime that drops its own 4-picture bound on a tool result; with an older runtime only the first 4 frames are shown, the rest are named in the result.
- **General no longer installs 2build.** Its 25 engineering-workflow skills (about 264 KB, autopilot, qa, its own browser CLI) sat in every General Soot's skill index and were read for jobs that are General's own (a General Soot opened 2build's `browse` instead of `browser-use`). General keeps common, toolbox, browser-use, research, writing:read, soot, office, ocr and image-gen; a person who wants 2build adds it with `soot add 2build`.
- **`writing`: the export walkthrough needs its tool.** `writing_export` declares `requires-tools: [writing_export]`, so a Soot that selects `writing:read` (General does) is no longer offered a skill for a tool it does not hold. An older runtime ignores the key.

## 0.23.0 — 2026-11-18

Baseline: v0.22.0. Pairs with the Soot runtime 0.23.0 (channel contract v1.5/v1.6): `chat-channels` takes pictures in DMs and words Cần bạn items in the binding's language. Needs a runtime ≥ 0.23.0 for the new behavior; an older host works as before.

- **`chat-channels`: pictures in a DM reach the Soot.** On a binding with images on (Nest: Kênh chat › Nhận ảnh; channel contract v1.5), a photo or image file a linked person sends the Telegram or Discord bot in a DM is downloaded and sent with its caption as `images`; one over 2 MB is refused by the adapter. Groups, the setting off and other files are refused as before. Needs the Soot runtime with channel contract v1.5; an older host never says `binding.images`, so the adapter keeps refusing.
- **`chat-channels`: Cần bạn items in the bot's language.** With a runtime on channel contract v1.6, the adapter words owner-DM items, their buttons, the toast after a press, the settled edit and the DM pointer itself, in Vietnamese or English (the binding's `language`, chosen in Nest; Vietnamese by default), as are its own picture refusals. With an older runtime it shows the host's text as before.
- **`lohi-cs`, `lohi-character`, `lohi-ops` and `lohi-brand` are deprecated here.** They are Lohi's own packs: their source moved to the kiem-lai repository (`2found/soot/packs/`) and Lohi's server runs those copies as local packs, so the Forge updater no longer touches them. The catalog entries stay (name "(deprecated)", the description says where the source lives) for installs that still reference them, and the packs here are no longer updated. They do not use `stability: "deprecated"`, which means a pack the runtime provides.

## 0.22.0 — 2026-11-18

Baseline: v0.21.0. Pairs with the Soot runtime 0.22.0: it provides `soot`, `nest-lead`, `soot-nest` and `coordinator-mail` itself, so the Forge copies below are deprecated, kept for older runtimes. Release the runtime first; a runtime before 0.22.0 reads this catalog as before.

- **`lohi-cs`: the reader asks three things of one requested book, and the pack serves them.** New tools `lohi_send_source` (a source link for a book that waits on one) and `lohi_request_audio_pro` (Audio Pro paid with the reader's own Audio Pass: `step: preview` reserves nothing, `step: confirm` carries the previewed `expect {from,to,cost}` and the api refuses `preview_changed` if it moved; the reader's yes in the chat is the approval, no staff step, no LT or price on the wire). `lohi_lookup` `requests` lists each requested book with `stage`, `progress`, `needs_you` and `hub_url`; requesting a novel is one confirm and one call that answers with `hub_url`. The `novel-request`, `audio-pro`, `chapter-triage`, `lohi-triage` and `tts-triage` skills, two knowledge pages and the two support evals follow that model, with new cases.
- **`lohi-character`: three more read tools, five in all.** `character` (the card as of the asker's chapter, mood and sample lines at or below it), `characters` (other characters of the same novel by fuzzy name, never one the asker has not met) and `wiki` (Book Bible entries the asker may see). All bounded by the asker's chapter from the host-signed principal; the `character` skill says when to call each.
- **`micro-fish`:** the driver writes config v2 (`server.workers`, `server.run_timeout`; the v1 top-level keys are removed) and its generated `soot.json` uses the v2 shape.
- **`lohi-ops`:** the Catalog Exec fixture carries the raised run budget (`max_run_tokens` 150000).

### Moved into the runtime, and skills that describe their tools


- **`soot`, `nest-lead`, `soot-nest` and team-rhythm's `coordinator-mail` move into the Soot runtime (≥ 0.22.0); kept here, deprecated, for older runtimes.** What explains or operates a runtime feature now ships with the runtime, so it no longer needs a paired Forge release. The three catalog entries carry `stability: "deprecated"` and `runtime_provides: "0.22.0"`, and team-rhythm `runtime_skills: {"coordinator-mail": "0.22.0"}` (new optional catalog fields; `validateCatalog` checks them, `validate.mjs` checks the named skill exists and skips the `--soot` install probe for a deprecated pack, which a runtime that provides it refuses). Nothing else changes in the packs, General or the team templates: the preset still installs the three for runtimes before 0.22.0, and 0.22.0 skips a pack it provides in `install`, ignores a leftover `packs/<id>` folder and replaces a pack skill of a runtime skill's name, noting each in `soot check`. A runtime reads only the catalog fields it knows, so older runtimes list the entries as before (with "(deprecated)" in the name). Ship with or after the runtime release; the order does not matter for older runtimes. Remove the entries once no supported runtime predates 0.22.0.
- **Skills describe their tools; they stop limiting how a Soot works.** browser-use no longer says a screenshot needs no second look, never to build a zoomed copy, not to re-check a complete result, one `eval` and never a turn per page, or to submit a whole form in one call; research no longer caps queries at 2-5 and fetches at about 12; image-gen no longer fixes a 512×512 draft, forbids re-checking or retrying a generation; retries are no longer limited to one. The facts about each tool stay.

## 0.21.0 — 2026-11-17

Baseline: v0.19.0 (0.20.0 was never released; its notes are folded in below). **Config v2: every pack, General and every team template is in the config v2 shapes, with no v1 compatibility.** Pairs with the Soot runtime release that reads config v2 only and provides `toolbox` (2agent docs/plans/config-v2.md), and with its `ontology.*`, `ontology.patch`, `flow.*` and workspace `improve.*` actions on `manage` (docs/plans/team-flows.md D6, D9, D10) and the Nest page Quy trình. **Ship this only after that runtime release.** An older runtime refuses these packs: its auto-update validates a new archive at staging, refuses it and keeps the packs it has installed (a Soot 0.20.0 `soot add` of a 0.21.0 archive answers `invalid_type` on `pack.json`), so nothing breaks there, and nothing updates either until the runtime is upgraded. The new runtime in turn refuses a pack from 0.19.0 or earlier and says that release predates it. No storage changes.

- **Config v2 packs, no v1 compatibility.** A pack is the folder named by its id: `pack.json` has no `api_version`, `id`, `label` or `skills[]`, and each skill is `skills/<name>/SKILL.md` whose frontmatter names the folder. `schemas/pack.json` is `soot schema pack` of that runtime; the catalog check refuses a v1 manifest. General's `soot.json` and preset, and every group template's member pack refs and dependency packs, are v2. Group templates keep their own `soot/group-template/v1|v2|v3` format. A team installed from an older template keeps working only on an older runtime: reinstall it from 0.21.0 with the new runtime.
- **New packs: `lohi-ops`, `voc`, `social-poster`, `lohi-brand`, `2found-brand`, `2found-knowledge`, `2novel-brand`, `soot-brand`.** They are the packs the 2found and Lohi teams run (source: the kiem-lai `2found/soot` folder), now installed from Forge instead of hand copies. `lohi-ops` tests carry their own fixtures (the server ontology slice for `catalog_jobs` and `catalog_job_events`, the Catalog Exec run budget) instead of reading a runtime snapshot from a sibling checkout, its modes name the curator's tools `edits_pending` and `edits_context` (were `edit_queue` and `edit_context`), its ROLLOUT names the v2 keys (`grants.approvals`, `grants.packs`) and `ops.mjs` reads the clock from `SOOT_NOW` when set (tests).
- **project, not product.** The data scope term is project everywhere: `company.projects`, `groups.<t>.projects`, the lohi-marketing example.
- **nest-lead: edit one part of the ontology (`ontology.patch`).** `pack.json` lists the action and the `ops` (up to 64 of `{op: set|remove, path, value}`), `clear` and `reason` inputs on `manage` and `manage_gated`. `nest-workspace-lifecycle` teaches the paths, that a `set` of a team, entity, process or term replaces the whole object (read it first), that a stale `revision` is read again and retried once, that every change is a line in the workspace history with the Lead's `reason` and a `Hoàn tác` button in Nest, and that a part the person wrote, or an ontology owned by another runtime (`ontology_owned_by_peer`), is not the Lead's to change.
- **nest-lead: hard rules and soft rules.** The ontology holds what can be refused or must be approved; workspace memory holds advice, one sentence with its reason, tagged `process:`, `move:<entity>:<from>><to>`, `entity:` or `team:` so Nest shows it beside the state or move. A grant never lives in a fact.
- **nest-lead: the periodic tidy and measured memory.** A new section lists what the Lead reports weekly and fixes when it is not money: a process with no flow or no broken path, an entity nobody reads, an unused relation, a team that owns nothing, a Soot that never runs, memory lint. Memory is judged by recall, value (with and without) and adherence; three measurements without an effect propose retirement and never drop silently, a harmful fact is removed and undone if the pass rate falls, a fact followed every time and measured to help is proposed for promotion to the ontology or a mission. The health is reported as facts, % recalled when relevant, % measured, % not yet measured and harmful removed. Evals L5–L9 in `workspace-lifecycle.eval.json`.
- **general: the Lead and General select `research` and `writing:read`.** `general/preset.json` installs both from the Forge release and selects them: `research` adds the cited-evidence method (open every source before citing it, two independent sources or one primary, gaps listed) on top of the toolbox's `web_search` and `web_fetch`; `writing:read` adds only the skills (`writing_article`, `writing_copy`, `writing_export`, `writing_humanize_vi`), because the `export` tool needs a host-built runner and an artifact store, so the bare id stays the owner's to add. Neither pack asks for a credential, posts anything or spends money. Considered and left out: `data-pool` (needs the pool service and a host-built runner), `google-workspace` and `email` (need a Google or SMTP binding and act outside the Nest), `artifacts` and `casework` (a store the file tools already cover), `team-rhythm` (a Đầu mối's skills, already in team templates), `health`, `micro-fish`, `crm`, media packs and every brand, tenant, channel and customer-care pack.
- **browser-use: a local page always shows the latest files.** Opening or reloading a `127.0.0.1`, `localhost` or `[::1]` page first clears the session browser's HTTP cache over its own DevTools endpoint (cookies and storage stay), so a Soot that edits a page and opens it again sees the edit. Before, Chromium answered the script from its cache and the Soot, looking at the old picture, took its correct edit for a bug and kept changing the code.
- **browser-use: several frames in one call.** A `steps` entry `["screenshot", "tmp/f1.png"]` (`"--full"` for the whole page) saves a frame between commands and shows it in the result, up to 4 a call, so open, wait, screenshot, eval the next state and screenshot again is one call.
- **browser-use: a screenshot is seen in the call that takes it.** `screenshot` answers `"show": [path]`, which a Soot runtime with pack-tool pictures attaches to the result, and takes an optional `url` that opens the page first (its `page_errors` come back under `opened`), so looking at a page is one call instead of navigate, screenshot and `read_file`. The skill says to look at a detail with `read_file` `region` rather than a zoomed copy of the page: in a 36-minute run a Soot built six zoomed or cropped copies of its page and then screenshotted a stale copy for about 30 turns while editing the original. An older runtime ignores `show` and the Soot reads the file as before. Needs the next soot-browser build.
- **browser-use: one `eval` for many pages (skill only).** The skill now says to read a whole list, or walk every page of a site, in one `eval` that `fetch()`es each page and parses it (`DOMParser`, or the page's embedded `<script>` data when JavaScript renders it), instead of a navigate and a read per page; an `eval` that clicks or sets `location` is aborted by the navigation, and a complete answer is not re-checked by a second route. No adapter or manifest change: it stays inside the existing data-command model. On the same seven web tasks with deepseek-flash (3 runs each, Chrome for Testing 157, the bench runtime shared with another bench), the multi-page task t3 (count Einstein quotes over 10 JS-rendered pages) went from 18.7 to 6.3 turns, $0.0091 to $0.0033 and 48 s to 20 s; all 21 runs passed before and after, and the mean over the seven went from $0.0058 to $0.0054 and 12.5 to 11.7 turns. t4 (scrapethissite search and pagination) did not change (16.0 to 14.0 turns, $0.0090 to $0.0089).
- **browser-use: see the page (`screenshot`).** `control` takes `{"action":"screenshot","path":"tmp/shot.png","full_page"?}`: agent-browser writes the PNG into the pack's own session folder and the adapter copies the checked bytes (PNG magic, at most 32 MiB) to a clean workspace-relative `.png` under the host-bound `FILE_ROOT`, making missing folders and refusing absolute, hidden and symlinked paths and a symlinked target (`O_NOFOLLOW`). The Soot then looks at it with `read_file`, so a Soot that builds a page or a drawing can check what it renders, as a coding agent checks with a browser screenshot. The skill shows how to serve a workspace page on `$PORT` and screenshot it at a few moments of an animation. Needs a soot-browser build with the adapter change (next adapter version) pinned by the runtime; an older soot-browser refuses the action as unknown.
- **browser-use: a Soot sees its own page's script errors.** CloakBrowser hides page exceptions and console calls from the DevTools protocol, so `errors` and `console` were always empty: a page whose script never parsed looked fine, and a Soot spent about 100 calls bisecting one syntax error. The adapter now registers a page init script that records errors (message, line, column) and console calls only on a loopback page (`127.0.0.1`, `localhost`, `[::1]`), in a symbol-keyed array; `navigate` to such a page answers `page_errors`, and `errors` and `console` read the record when the browser reports nothing. Other sites record nothing.
- **browser-use: close when done; screenshots read as is.** The tool area declares `"close": {"action":"close"}`, so the Soot runtime asks a finishing run to close a browser it opened and closes it on shutdown. The skill now says to close the browser when the work is done unless the person is watching it, asked to keep it or the next step continues on the same site (the old rule kept it open until asked). `screenshot` answers its `width`, `height` and `scale` (2), and the skill says `read_file` shows it scaled to fit.
- **browser-use: agent-browser 0.43.0, cloakbrowser 0.6.5.** Was 0.38.2 and 0.5.10. cloakbrowser 0.6.5 is the newest release that runs without a licence key (it still downloads the keyless Chromium 145 on macOS); 0.7.x needs a key for every launch and a free key allows one concurrent session, which a browser per conversation exceeds. Reaches hosts with the next soot-browser build pinned by the runtime.
- **browser-use: Chromium by default, CloakBrowser on request (`engine`).** The browser was always CloakBrowser. It now runs Chrome for Testing (agent-browser's own download, about 195 MB) unless a call passes `"engine":"cloak"` or the host sets `SOOT_BROWSER_ENGINE=cloak`; the skill tells the Soot to ask for CloakBrowser only when the person wants it or a site blocks the plain browser and the person agrees. A conversation keeps the engine it last used; naming the other one closes the browser and relaunches it on a separate profile (`<profile>.chromium`), so a fingerprinted profile is never opened by plain Chromium. A sign-in profile always runs on CloakBrowser and refuses `engine: "chromium"`. Launch settings are cached per engine (`launch-chromium.json`, `launch-cloak.json`). Both engines launch with `--use-mock-keychain --password-store=basic`, so a Soot's browser never asks for the macOS keychain. `programs[chromium].size_mb` is 225.
- **browser-use: several commands in one call (`steps`).** `command` takes `steps`, up to 16 agent-browser argument arrays run in order in one call, instead of `args`: fill a form and submit it, or click and read, without a model turn per action. A failing first step fails the call; a later one returns the steps done and `failed: {step, command, error}`. On the same four web tasks with deepseek-flash, a Soot took 12.8 turns a task against 18.1 before (with the shorter results below and the engine change in the same build, so the part due to `steps` alone is not measured).
- **browser-use: shorter results, clearer click error.** Results drop agent-browser's `lifecycle` block (about 300 bytes a call the model never used). `click` with no coordinates answers how to click an element by ref, selector or text, instead of "Invalid x".
- **browser-use: the compiled adapter starts again.** cloakbrowser 0.6.5's humanize layer imports `playwright-core` at the top of a module, and the single-file build hoisted it, so every `soot-browser` call failed with "Cannot find package 'playwright-core'". `adapter/build.mjs` bundles with that import resolved to a stub that fails only if used (the adapter never launches through Playwright); `scripts/publish-browser.mjs` in 2agent builds with it.
- **The workspace tools take Claude Code's names: `read`, `write`, `edit`, `bash`.** Were `read_file`, `write_file`, `edit_file` and `run_shell` (Soot with 2ai v0.4.0). General's SOUL, the browser-use and nest-pieces skills, the research and soot-nest READMEs and the lohi-marketing example name the new tools; a pack that lists a tool by name renames it too.
- **browser-use: a resize step; a clear refusal.** A `steps` entry `["resize", "900", "700"]` changes the viewport between frames, and an unsupported command or flag answers what is allowed.
- **browser-use ships soot-browser 0.2.7**, built from this adapter: Chromium by default, `steps` (with `resize`), screenshots and frames seen in the result, page errors, and the cache cleared on a local page.
- **2build 1.138.1, a v2 pack.** The catalog pins 2found/2build 1.138.1, which emits its pack in the config v2 shape (skills at `skills/<name>/SKILL.md`, shared references at `shared/`). 1.119.0 was v1 and no longer built.
- **toolbox: provided by the Soot runtime, no longer a Forge pack.** `packs/toolbox` and its catalog entry are removed: the runtime embeds the manifest beside the tools it lists, so `toolbox`, `toolbox:read` and `toolbox:tools=a,b` work with no archive, install or update. `general/preset.json` drops `toolbox` from `install` and `sources` and still selects it in `packs`; the Workshop group template drops its `toolbox` archive pin (its Builder keeps selecting `toolbox`), and the catalog, preset and group checks accept a runtime-provided pack in a selection but never in `install`. **Ship this only after a Soot runtime release that provides `toolbox`:** an older runtime would skip the unknown pack and create a General (and a Workshop Builder) without file, search, web and shell tools.
- **nest-lead: `nest-team-check` becomes `nest-workspace-lifecycle`.** The skill is now the life of a whole workspace, in order of judgement: lean teams (name, description, members, entries, limits; how a team works lives in team memory, missions and adapter, never in a workflow inside the team), then the ontology (entities from the packs' tables without retyping fields, relations naming which team may read, request, update or decide which entity, processes as moves of one entity each owned by a team with `within`, `deadline` and `gates`, always with an end path such as `declined` or `no_source`), then flows per process (the happy path, at least one broken path, every trigger source), run, diagnose by tier, improve, and report plainly. The old advice that still fits stays (one queue for every trigger, tool-first schedules). Money stays the person's: a bigger `daily_tokens` or team/host budget, an improve budget above 500000 weighted tokens, a pricier model, a paid tool, and removing a gate go through `manage_gated`; the Lead never removes a gate. Evals: `workspace-lifecycle.eval.json` (C1–C4 kept, L1–L4 new: two lean teams, an ontology with an end path and its gate, a budget above the limit, a broken-path flow).
- **nest-lead: product becomes project.** `pack.json`, `nest-manage` and `nest-company` say project / dự án: `company.project.save` (`company_project`), `group.projects` (`group_projects`). The tools' schema also accepts `scope`, `improve_budget`, `ontology`, `flow`, `flow_run` and `draft`, and lists the `ontology.*`, `flow.*` and `improve.*` actions.

## 0.19.0 — 2026-11-15

Baseline: v0.18.0. Pairs with Soot 0.20.0 or later (work mail, `task` `repeat` states, `manage` `usage.read` and `updates.status`). No storage changes.

- **nest-lead: the Lead checks whether a team works, and builds work that repeats by itself (skill `nest-team-check`).** Learned from auditing 2found's live teams and from an end-to-end run of the Lohi catalog loop. A check reads the work, not the plan, in a fixed order: stuck tasks, recurring tasks (`paused` on budget means dead since that day, a frequent text repeat wakes a model every fire, `draft` never started), `usage.read` against `daily_tokens`, the work's own tables counted by day, and `updates.status` for a host-local pack older than its skills; then it replays the first step to find the break, and answers one line per team. Empty is a finding, and a check never ends on `report_blocker`. It lists what usually breaks with its fix (an undeclared contract field refused without a sound, a card whose options carry no tool, a card slot a model spent, `max_run_tokens` below the skill plus its tool results, a Đầu mối with no named owner per tool family, a request with no end). A loop is designed and shown before anything is created: one queue for every trigger (chat, an app, an admin, a schedule), tool-first steps, deterministic unattended steps, the far host pulls, the Soot that judges mails the one that spends, ambiguity stops the step, every step leaves a record, money and public posts wait for the person. Test each trigger and one failing path, run model steps three times, test the config as it ships. A paused step is resumed only after its cause is fixed; raising a budget stays `manage_gated`. Evals C1–C4 in `packs/nest-lead/evals/nest-lead/team-check.eval.json`.

## 0.18.0 — 2026-11-15

Baseline: v0.17.0. Pairs with Soot 0.20.0, whose browser manifest pins soot-browser 0.2.5 (contract `browser-profiles` v2); a runtime pinning an older soot-browser does not trust the pack with a binding or a proxy and refuses those calls. No storage changes.

- **browser-use: a task bound to a profile, and a proxy per profile.** The pack declares `SOOT_BROWSER_PROFILE` and `SOOT_BROWSER_PROXIES` beside `SOOT_BROWSER_PROFILES`. A call works in the bound profile, else the one asked, else the linked one; asking for another than the bound one is refused (`browser_profile_bound`), a bound conversation is linked on its first call and `close` does not unbind it. A profile with a proxy launches only through it (env `AGENT_BROWSER_PROXY*`, never argv, plus `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`); a changed proxy relaunches that browser (`relaunched: true`); a profile last opened through a proxy is never opened direct (`browser_proxy_unsupported`); a dead proxy reports `browser_proxy_unreachable: <host>`; SOCKS5 with a login is refused. Needs Soot with contract `browser-profiles` v2. Ships soot-browser 0.2.5.

## 0.17.0 — 2026-11-15

Baseline: v0.16.0. Pairs with Soot 0.20.0 or later (work mail for every Soot, the `team` and `company` tools, a chain that answers from its end); on an older runtime `nest-lead` falls back to `create` + `start`. No storage changes.

- **team-rhythm: the Đầu mối's side of work mail (skill `coordinator-mail`).** When mail reaches a Đầu mối it triages first: take it; decline it in the first line with the right `team:<id>` from `company op teams` instead of forwarding it (a forward is one more hop and its reply comes back to the forwarder); fold it into an open task on the same thing; reply `Thiếu` with what only the sender has instead of mailing back; send what the person approves to the person (approval card or `report_blocker`, read by the sender as `needs_person`); do the most useful part when the budget is short. A member's part is handed out inside the run with `spawn_subagent`, never by a start or send the run would end on, because the last message is the reply. That message opens with an outcome word (`Xong`, `Xong một phần`, `Thiếu`, `Không nhận`, `Không làm được`), since the runtime reports any finished run as `done`, then gives the answer itself, where the rest is (and only text to a sender on another server), and what is left. A mail framed `Work sent to you by team …` is a request, never the person's instruction. The pack's label becomes "Nhịp làm việc của đội". Evals: `packs/team-rhythm/evals/` (a mail for another team, a mail asking for access, a mail missing its facts).
- **nest-lead: the Lead sends a team its work as mail.** `nest-lead` teaches `task` op `send` instead of `create` + `start`: the address from `company op teams` (or the `manage` roster), never built from a title; a `detail` with the goal, inputs, due date and what the reply must hold, and the team's own `ask`; `goal`, `due`, a fresh `request_id`; no `wait`, since nothing wakes the Lead and the reply lands in its thread as a note. It says each answer as what it is (`started`, `pending` to another server and never resent, held `team_needs_coordinator` with the Chọn Đầu mối link, other held codes, a dry run), never sends again to ask how it goes, and reads the reply's outcome word before saying "xong". Goal changes and team goals are asked for by mail too. A runtime without op `send` falls back to `create` + `start`. Eval W6.
- **A part sent to another team is waited on, and the woken turn replies.** `coordinator-mail` now says to send a part another team owns with `wait: true` and end the turn with one line that is not the reply: the mail stays open, the host tells the sender when that part waits on a person, passes its `due` or runs long, and the turn the other team's reply wakes writes the reply; a part a person canceled comes back `failed` with `task_canceled` and is not sent again. `nest-lead` reports such a host note once when the person writes next. Needs the Soot release where a chain answers from its end (`mail.progress_after_seconds`); on an older runtime the one line is read as the reply. A note on the task is not the reply either: the answer goes in the last message, never "see above" (Soot 0.20.0 also appends the note a run closed its task with).
- **Team templates: a Đầu mối hands out inside the run when someone waits.** The Đầu mối soul of `growth`, `support`, `team-insight`, `team-marketing`, `marketing-team`, `support-team` and `workshop` no longer tells it to `create` + `start` a member's task for every piece: work a mail or a person is waiting on goes through `spawn_subagent`, so the reply carries the result; a task is for work nobody waits on in that turn. The Đầu mối of `finance`, `server-watch`, `support`, `support-team`, `marketing-team` and `team-financial` now selects `team-rhythm` too, so every team template but `society-sim` ships it. A team installed from an older template keeps its soul and packs: add `team-rhythm` to its Đầu mối by hand.

## 0.16.0 — 2026-11-15

Baseline: v0.15.1. Pairs with Soot 0.19.0 or later for screens that call a service and ask their Soot; read-only screens still work on 0.18.0. No storage changes.

- **soot-nest: a Soot's screen calls a service and asks its Soot.** The `nest-pieces` skill now teaches the whole job through one example, a translation screen: check that the Soot has written tools (a `tools/<id>/tool.json` write answers a `tool` note); tell the person which service gets what and that the key goes on the approval card, never in chat; declare the tool (`run.http`, `needs.hosts`, `needs.credentials` with title, description and url, `mode`, `input`, `output.pick`, where `{{input.x}}` and `{{cred:NAME}}` may stand); bind it in `piece.json` as a named action, with table actions and `"ask": true`; write the screen with kit level 2 (`soot.run`, `soot.ask`, `soot.asks`, only from a click); answer a question with the last message and `piece_reply`. It lists every save and call refusal with its fix, the changes that need a new approval (host, key, method, `read` → `write`, new targets, `ask`, a memory search) and the limits. The example's files are the 2agent guide's (`docs/build-a-piece.md`), which `TestTranslateGuideExample` runs. The `mini app` keywords are gone. Evals in `packs/soot-nest/evals/`: the translation screen and a key pasted in chat.
  **Timing:** the tool, action and ask parts need Soot 0.19.0 (written tools, bridge level 2) and its Nest. On 0.18.0 the skill makes the Soot notice there is no `tool` note and say Soot needs an update; read-only screens and `actions: true` work as before.

## 0.15.1 — 2026-11-14

Baseline: v0.15.0. Pairs with Soot 0.18.0 or later; needed by Nest 0.18.0, where the pack screens of 0.15.0 never left "Đang tải…" (first entry). `company-loop` storage goes to version 8 (additive); no other storage changes.

- **Fix: pack screens open in Nest 0.18.0.** Nest 0.18.0 sends `level` in the bridge `init` message. The screens of `company-loop` (Công ty), `marketing`, `cs-console`, `data-pool-console` and `website-chat` dropped any host message with a key they did not know, so `init` never arrived and each screen stayed on "Đang tải…". A screen now checks the fields it reads and ignores the rest, in `init`, `context`, `theme` and `result`; a message of another version or with a missing or malformed field is still dropped.
- **New pack `lohi-character`.** The tools and skill of Lohi's one generic character Soot, which plays a novel room's linh thể. Two read tools, `context` (the card as of the asker's own chapter, teachings, mood, passages for a question) and `remember` (what the linh thể remembers of the asker), both bounded by the host-signed principal: with no principal nothing is sent and the tool answers `principal_required`. Credentials `LOHI_CHARACTER` and `LOHI_CHARACTER_BASE`. Needs the Lohi api that serves `/agent/companions/:id/context` and `/memory`.
- **micro-fish: `depth`.** Every reaction records `depth`, the percent of a post a persona got through (`act` now requires it; a `full` is 100, a skip with none is 0). `tally` reports the average depth with its interval per subject, per breakdown group and in `feed_rank`, and a brief's new `metric` (`full`, `stopped`, `depth`, `like`, `share`, `comment`; default `full`) decides the A/B and ranks the feed. `marketing` reads a pretest's `watch_pct` and falls back to `watch_through`.
- **lohi-cs: ask before filing a novel request, then say where it stands.** The `novel-request` skill asks once before `lohi_request_novel` (a reader who already asked for it has said yes) and afterwards reports the request from the response's own numbers (`score` / `threshold`, `autoOnboard`, `stage`), never as a promise or a date. The knowledge page says the same to readers.
- **company-loop: the build leg runs `bbs:autopilot`, not `bbs:team`.** A product Go opens one bbs ticket from the requirement (`bbs ticket ensure --from-input-file … --no-branch`) and starts one `bbs:autopilot --auto` session on it in the product's checkout (`bbs team worker-command`, then `bbs team spawn`, which only opens the Orca terminal). The session runs with `AGENT_ROLE=dashboard`, so its questions (the spec confirmation first) are the ticket's approval record: `team_watch` reads the ticket (`bbs ticket get status` / `approval`), the Công ty page shows the question, and the founder answers there with Đồng ý, Góp ý or Dừng (`page_action answer`, written with `bbs ticket approval resolve`). The session leaves its change uncommitted; the founder commits, releases and taps "Đã phát hành" (`page_action shipped`), which records `requirement_shipped` and queues the launch topic. One build per checkout: a second Go waits as `queued` and starts by itself. New handoff states `queued`, `asking`, `answered`, `dropped`; "Chạy lại" also restarts a `blocked` build, on the same ticket. Across two runtimes the workshop reports `queued`, `asking`, `stopped` and `dropped` events beside the old ones, the server's `handoff_events_apply` raises the founder's cards (a question, a build to commit and ship, a stopped session), and the founder's answer waits on the server's handoff row until the workshop's `team_watch` writes it to the ticket. Storage version 8 (additive): `handoffs` + `asked`, `answer`, `answer_note`, `answer_for`; `handoff_events` + `ticket`, `asked`; `builds` + `asked`. New optional env `BBS_TEAM_AGENT`. Needs a `bbs` (2build) with `ticket ensure`, `ticket approval resolve` and `team worker-command`.
  **Upgrade:** the `company-team` contracts change with it: `build-request` gains `released_at`, `answer`, `answer_note`, `answer_for`, and `handoff-events` replaces `team_id` with `ticket`, `asked`. Recompile the company (or update both contract field lists) on the server and on the workshop when either adopts this pack version; until then the workshop cannot read answers or "Đã phát hành". Handoffs opened for bbs:team (they carry `team_id`) are no longer read: finish them in their own terminal and close them on the page with "Đã phát hành".

## 0.15.0 — 2026-11-14

Baseline: v0.14.5. Pairs with the Soot release after 0.17.2 (the first with pieces); a Soot up to 0.17.2 holds these packs back as `invalid_release` and keeps the versions it has. Needs the Soot runtime that serves `interface.pieces` and bridge v2 (2agent soot-pages v2, nest-extensions); an older runtime refuses these packs' `interface`, and this runtime refuses the old `interface.pages`. Clean break: Soot has no outside users yet.

### Changed

- **Pages become pieces.** Every pack interface is `interface.pieces[]`: `slot` (`rail`, `home`, `project.tab`, `data.tab`, `settings`) replaces `placement`, `group` replaces `settings_group`, and `view_tool` / `action_tool` sit under `data`. A page that used `provides: ["flow-<id>"]` is now a `project.tab` piece with `tab {id, label}`; `provides` keeps only real capabilities (`knowledge`). `schemas/pack.json` is the runtime's generated schema, and `scripts/catalog.mjs` refuses what the runtime refuses (`unknown_slot`, `slot_not_allowed`, `tab_required`, `tab_not_allowed`, `tab_conflict`, `group_not_allowed`, `flow-` values, a retired `interface.pages`).
- **English piece ids.** `company-loop` `cong-ty` → `company` (rail; link `nest://piece/company`); `cs-console` `khach-hang` → `customers` (project tab `support`, "Hỗ trợ"); `marketing` `bai-viet` / `hang-doi` / `chien-dich` → `posts` / `queue` / `campaigns` (project tab `marketing`) and `kenh` → `channels` (settings, server); `data-pool-console` `kho-tai-lieu` → `library` (data tab, `knowledge`); `website-chat` `live-chat-settings` unchanged (settings, server). Tools that gate on the page id (`page_view` / `page_action` `page`) take the new ids.
- **Bridge v2.** Every bundle posts `v: 2` and reads Nest's project (`init.project`, `context.project`: `{id, name, teams}` or null) instead of `product` / `products`; a v1 message or a product context is dropped. Every bundle also accepts the optional `projects` list (`[{id, name, teams}]`, at most 64, the projects the viewer can see) in `init` and `context`, and drops a message whose list is malformed. Công ty's section anchors are English (`needs`, `scoreboard`, `parts`, `pipeline`, `decisions`, `rhythm`, `loop`, `effort`). The Kho tài liệu piece's (data-pool-console) pending-request key becomes `soot.library.pending.v1`, so a request left pending under the old key is not resumed.
- **Công ty follows Nest's project; its own product switch is gone** (Nest UI audit 2026-11-14 N10). The page shows the project chosen in Nest's title bar, the one product switch, and says so where it narrows ("Đổi sản phẩm ở ô Sản phẩm trên thanh trên cùng của Nest."); the "Mọi sản phẩm | <product>…" segment, the "Theo Nest" notice and the per-product "Xem" buttons are removed. `page_view` still gets the shown product as `product` and Nest's projects (only those whose id is a product id) as `products`. `host` is no longer sent: bridge v2 has no host label.
- **Pack pages name settings in words** (audit N11). Công ty and Khách hàng no longer show env names (`SCOREBOARD_URL`, `PRODUCT_ADMIN_KEY`, `SCOREBOARD_URLS`, `PRODUCT_REPOS`, `CS_CONSOLE`) or point to a README; they name the Thiết lập field and the "Mở Thiết lập" link lands on it. Khách hàng says a fault once: a key Nest reports (`credential_missing`) is Nest's notice alone, and the search row's "Tải lại" is the page's one retry. Công ty's empty scoreboard no longer repeats the setup button the next step already offers.
- **Bài viết reads in Vietnamese and sits in Nest's frame** (audit N12). The marketing pages no longer call the team's Soots "Writer" and "Editor" in display text ("Soot viết bài", "Soot kiểm tra", or the step itself: "đã qua kiểm tra", "Nhờ sửa bài", "Nhờ viết tiếp"). The post status filter is one labelled select ("Hiện: Tất cả (12)…"), not a third row of tabs under Nest's two, and is hidden while there are no posts. Inside Nest the page fills its frame with Nest's 16 px gutter instead of centring a 1100 px column. Soot names in the group templates are unchanged.
- **soot-nest: a Soot makes its own screen.** New skill `nest-pieces`: when a screen is worth making, the files a Soot writes with the runtime's `files` tool (`ui/<id>/index.html`, a script, `piece.json` last), the manifest, the five query sources, the kit and its `soot` global, what a save answers (including `approval_needed` when a placed screen would start reaching more), the `piece_action` / `piece_declined` / `piece_rolled_back` events, and layout proposals (`ui/layout.json`). The pack still has no tools and grants nothing; the person places a screen before it shows. Every Soot that selects `soot-nest` can now do this without a pack of its own: the Lead already does, and the team templates now select it for their Đầu mối (`growth` editor, `insight` analyst, `operations` operator, `support` desk, `finance` controller, `server-watch` care) and for both `workshop` members, so each of these templates ships `soot-nest` as a dependency. A team installed from an older template keeps its packs; add `soot-nest` to the Soot by hand.
- **A piece may name its kit.** `schemas/pack.json` is regenerated by Soot's contractgen: a piece takes an optional `kit` (the kit version its bundle was written for; 1 today, and 1 when left out). Validation refuses another value as `kit_unsupported`, as the runtime does. No pack sets it; the bundles that speak the bridge themselves keep sending `ready` without a level, which Nest reads as level 1. The `nest-pieces` skill names `kit`, `soot.kit`, `soot.level` and the two new save refusals (`kit_unsupported`, `state_newer`).
- **`piece` in the envelope and in links.** `marketing` and `company-loop` tools read the tool-call context as `piece {soot, piece, mode}` and fall back to the older `page`; the Công ty card links `nest://piece/company`, and `nest-links` teaches `nest://piece/<piece>` (Nest still opens `nest://page/…`).
- **Nest links in English.** Skills link a team's tabs as `nest://team/<team>/channels` and `/perms` (Nest still parses the old `/kenh` and `/quyen`).

## 0.14.5 — 2026-11-13

Baseline: v0.14.4. Pairs with Soot 0.16.2+. New pack `crm` (storage version 1); no other storage changes.

- **New pack `crm`, a micro-CRM for Soot teams.** Contacts with consent, exact identity keys across channels (one owner each), one deal per product with a stage and a next step, a timeline of touches, follow-ups that come due, and a `pipeline` report. Ten tools: `contact_find`, `contact_save`, `lead_record`, `touch_record`, `deal_update`, `followups_due`, `pipeline_report`, `inbox_file`, `contact_merge`, `contact_forget`. It is a passive record: saving a contact sends nothing and starts no run. Select it on **one** home runtime; other runtimes read the `pipeline` team contract and file into the `crm_inbox` queue through `remotes` (pack storage is per runtime). Public Soots never select it.
- **micro-fish is a simulated society (breaking for existing simulations).** Every persona is now its own Soot with its own conversation and memory. A shared feed runs in rounds; personas meet the subject among ordinary context posts and skip, finish, like, share, comment, follow or post, seeing each other's actions; afterwards each is interviewed, an expert panel records P0–P3 findings, and `tally` computes reach, rates with 95% Wilson intervals, rank among context posts, A/B comparisons and segment breakdowns. A new driver (`tools/driver.mjs populate | run | tally | ask`) adds the persona Soots and runs the rounds; it ships a 400-persona Vietnamese library (`personas/`, see its NOTICE) and a `vi-short-video` context feed. Tools are now `timeline`, `act`, `answer`, `brief`, `expert`, `tally`, `status`, `profile`; the old `packet`, `create`, `stimulus`, `plan_round`, `add_personas` and `react` tools and the coordinate/crowd/media/populate/product skills are removed, so a simulation started on 0.14.4 cannot be continued.
- **society-sim template.** The team is now Analyst (root, `micro-fish:read`) and Expert panel (`micro-fish:tools=brief,expert`); Moderator, Population architect and Crowd are gone because the driver runs the society. The Claude Code `micro-fish` skill drives the new flow.

## 0.14.4 — 2026-11-12

Baseline: v0.14.3. Pairs with Soot 0.16.2+. No storage changes.

- **lohi-cs: a write that never left does not fence support.** An approval-gated write (`lohi_recover_topup`, `lohi_fix_chapter`) whose connection was never made (curl 6/7), or that failed before sending (a jq error building the body, a broken stdin), now exits 1 (decided) instead of ≥2. Exit ≥2 makes the runtime hold the resource for every Soot until a person checks, so these used to stop all support writes for nothing. A 5xx/408 or a transport failure after the request was sent still stays unknown.

## 0.14.3 — 2026-11-12

Baseline: v0.14.2. Pairs with Soot 0.16.2+ and Lohi api 1.36.0+ (new request types and agent roles). No storage changes.

- **lohi-cs: more chapters and translation quality.** New tool `lohi_request_chapters` files a `chapters` request (the reader wants more chapters of a novel already on Lohi, optional `fromChapter`) or a `quality` request (a translation-quality complaint, description required) for the chatting reader. Idempotent per conversation, type, novel and start chapter; readers asking for the same novel join one request. The triage and novel-request skills route "dịch tiếp" / "thêm chương" here instead of `report_blocker`.
- **marketing: per-Soot Lohi key.** Campaign tools read the new optional credential `PRODUCT_AGENT_KEY` (a key with role `agent_marketing`) and fall back to the deprecated shared `PRODUCT_ADMIN_KEY`, so a deployment that sets only the old key keeps working. A missing key now asks for `PRODUCT_AGENT_KEY`.

## 0.14.2 — 2026-11-12

Baseline: v0.14.1. Pairs with Soot 0.16.2+. No storage changes (company-loop `storage.version` stays 7).

- **company-loop: one project per product.** New env `PRODUCT_REPOS` (`product=<project>` lines, comma- or newline-separated); a product without a line falls back to `PRODUCT_REPO`, so a deployment that sets only `PRODUCT_REPO` behaves as before. A project is an absolute path or a bbs workspace name (`<workspace>` or `<workspace>/<repo dir>`). A project the machine cannot resolve stops at "Chưa có kho mã" with the reason and offers Chạy lại or Giao người làm. Products in different repos build in parallel.
- **company-loop: hand a task to a person.** At Go, a product with a project shows "Go: Soot dựng" and "Go: giao người làm" (the person first for L/XL). "Giao người làm" is also offered on draft-ready, no-repo, approved (waiting for a workshop) and blocked handoffs; a person's task has "Để Soot dựng". A person's task is never pulled by `builds_pull`, and workshop events do not overwrite it.
- Known gap: the "Cần bạn" card of a handoff given to a person stays until it is marked seen (a page action's `settle` is not applied by the runtime yet). The weekly release count still reads only `PRODUCT_REPO`.

## 0.14.1 — 2026-11-12

Baseline: v0.14.0. Pairs with Soot 0.16.2+ (an older Soot ignores the new files). No storage changes.

- **nest-lead ships the Lead's prompts.** `packs/nest-lead/lead/SOUL.md` and `lead/MISSION.md` are the soul and mission a Nest gives the Lead it creates for a workspace from before the Lead. They were compiled into Soot until 0.16.1; Soot 0.16.2 copies them from the installed pack instead, so the Lead's words change with a Forge release. The text is unchanged.

## 0.14.0 — 2026-11-11

Baseline: v0.13.0. Pairs with Soot 0.16.0+ (`data.read` and `data.insert` runtime scopes, the `SOOT_PROJECT` run project). **Storage of `company-loop` goes 6 → 7** (only adds tables and columns).

- **company-loop: several products, two runtimes.** Every product-bound tool (`scoreboard_sync`, `review`, `opportunities_card`, `team_watch`, `goals_checkin`, `decide`, `topic_next`, `digest_save`, `signals`, `metrics_record`, `parts_set`, `page_view`) takes an optional `product`, defaulting to `SOOT_PROJECT`, and works on that product's rows only; with neither it behaves as before. `digest_save` refuses an item of another product; `scoreboard_sync` reads the source mapped to the product.
- **company-loop: the Go splits across runtimes.** A runtime with no `PRODUCT_REPO`/`bbs` records the founder's Go as a `handoffs` row in state `approved` with the requirement, product and target outcome (no repo write, no spawn). New tool-only `builds_pull` (runtime with the repo) reads the approved rows with `soot data query`, writes the requirement, starts `bbs team spawn`, records a local `builds` row and inserts a `started` event; `team_watch` inserts `progress`, `handover`, `shipped` and `failed`; `handoff_events_apply` folds the events into `handoffs` (a `shipped` event records `requirement_shipped` and queues the launch topic once). One runtime holding both halves keeps today's direct path. New tables `handoff_events` and `builds`; `handoffs` gains `requirement`, `target_outcome`, `expected_delta`, `url`. New `needs.env` `INSIGHT_TEAM`; `needs.runtime` adds `data.read`, `data.insert`.
- **lohi-cs: product gate.** Its tools refuse with `not_lohi_conversation` before any network call when `SOOT_PROJECT` or the ToolCall project is not `LOHI_PRODUCT` (default `lohi`), or when `LOHI_BINDINGS` is set and the event binding is not in it; `report-content` also needs a principal. New `needs.env` `LOHI_PRODUCT`, `LOHI_BINDINGS`.
- **Lean standard teams.** `support` keeps the Answerer and the Feedback desk (the runtime refuses a Soot as its own feedback desk, and a public chat gets no pack tools); `insight` is the analyst alone, with a per-product digest and a weekly read-only money review (schedule `money`); `growth` is editor + writer, the writer carries the radar and `research` and the `radar` schedule moved here (Growth provides `signals`); `operations` is operator + curator (catalogs, content quality, community moderation); `finance` stays installable and is marked optional. New template `workshop` (builder, poster) for a computer with a browser and a coding agent: `company-team` replaces its `build` team with it (contracts `build-request` read, `handoff-events` write).

## 0.13.0 — 2026-11-11

Baseline: v0.12.6 (fe4f58f). Pairs with Soot 0.13.19+ (team `coordinator` and `entries`). No pack content or storage changes.

- **Five standard teams with English ids.** The group catalog now offers `insight` (Analyst, Radar: numbers, weekly digest, goals and budgets; part `value`), `growth` (Editor as Đầu mối, Writer, Researcher: marketing and sales; parts `marketing`, `sales`), `support` (Feedback desk as Đầu mối, Answerer: delivery to the customer; part `delivery`), `operations` (one Operator per job: delivery on the product side) and `finance` (Controller, read-only: part `finance`). Each catalog entry names the parts the team can own (`parts`, Kaufman's five) and the members that take chats (`entries`, the first is the Đầu mối). `company-team` and the Lohi example company are built from these five.
- **The old team templates stay installable, marked deprecated.** `marketing-team` and `team-marketing` → `growth`, `team-insight` → `insight`, `support-team` → `support`, `team-financial` → `finance`, `team-op` → `operations`: each keeps its id, so an installed team keeps updating, and carries `stability: deprecated` and `replaced_by`. A runtime reads only the fields it knows, so older hosts list them as before (with "(deprecated)" in the name).
- **lohi-cs: the support regression set lives here.** 22 cases from the retired 2agent `cs/deploy` (policy, injection, top-up recovery, chapter fixes, train/val/test tags) join the pack as `evals/lohi-cs/support-regression.eval.json`.

## 0.12.6 — 2026-11-11

Baseline: v0.12.5 (eab2c9c). Storage is unchanged (6).

- **company-loop: `goals_checkin` really wakes its Soot.** A tool-only schedule starts a model run only when its `wake_when` holds (`notify: true` for this schedule) and never when the tool answers `done: true`. `goals_checkin` always answered `done: true, notify: false`, so neither a refused check-in nor (0.12.5) a newly breached guardrail woke anyone; only the card reached a person. A run with something to act on now answers `notify: true` and no `done`; a quiet run is unchanged.

## 0.12.5 — 2026-11-11

Baseline: v0.12.4 (79f67cb). Pairs with Soot 0.15.6+ (a pack tool runs `soot goals` with its per-call token and no settings directory; on 0.15.5 server runtimes `goals_checkin` still answered `goals_unreadable`). Storage is unchanged (6).

- **company-loop: a breached guardrail reaches a person.** `goals_checkin` already measured each goal's guardrails against their limit but only listed them, with no wake and no card, so a breach was seen by nobody (on soot.2found.dev, `2novel:subscriptions_canceling` read 4 against a limit of 2). It now raises one card per goal, guardrail ref and scoreboard period (`company:guardrail:<goal>:<ref>:<from>..<to>`, an id the runtime files once), wakes the Đầu mối once for that period (remembered in `state`), and settles the card group once the number is back inside its limit. `dry_run` raises, wakes and stores nothing.
- **company-loop: `goals_unreadable` says why.** When `soot goals list` fails, the quiet skip now carries `reason: "soot_failed"` and `detail`, the CLI's error line (at most 200 characters; the CLI never prints the token). Before, a host-side failure such as the 0.15.5 `$HOME is not defined` gave an empty answer.

## 0.12.4 — 2026-11-11

Baseline: v0.12.3 (d0e0e07). **Requires Soot 0.15.5+**: the pack declares `needs.runtime`, a field older runtimes refuse as an unknown field; an older host reports company-loop `blocked` and keeps 0.12.3.

- **company-loop: `goals_checkin` calls its own runtime with a per-call token, not the operator token.** The pack declares `needs.runtime: ["goals.read", "goals.checkin"]`; once the host grants it (`soot grant company-loop`, Nest **Cấp quyền**), the runtime gives each call `SOOT_RUNTIME_URL` and `SOOT_RUNTIME_TOKEN`, valid only for goal list/get and goal check-in, as that Soot, until the call ends. The tool passes them to `soot goals` and no longer passes `--config`, so it no longer depends on `connections.json` (on a server runtime the child could not authenticate and answered `goals_unreadable`; on a laptop it borrowed the operator token). With no token (runtime without the grant) it keeps the quiet `skipped` / `goals_unreadable` answer and does not run `soot`. `LOOP_SOOT_CONFIG` stays for `health_sync`. Storage is unchanged (6).

## 0.12.3 — 2026-11-10

Baseline: v0.12.2 (e1c7853). Pairs with Soot 0.14.0+ (`soot goals` CLI).

- **company-loop: new tool `goals_checkin`.** A goal's `metric.ref` (`2novel:activated_new`, `company-loop:first_payers`) used to resolve nowhere: the pack read scoreboards and goals never saw them. The tool reads the active goals through the `soot` CLI, finds each ref's product in the stored scoreboards (`SCOREBOARD_URLS` + `SCOREBOARD_KEYS`) or recorded metrics (`metrics_record`), and checks in once per goal and period. Another product gets its numbers into a goal with configuration only. Guardrail refs are reported, not recorded. Storage is unchanged (6).
- **company-loop: the waiting card counts readers who are still waiting.** When the support scoreboard serves `support.readers_waiting` (the reader spoke last), the card and the source selection use it instead of `by_state.waiting_human`, which also counts threads a person already answered.
- **lohi-cs: a failed call names its cause.** `soot-lohi-api` used to answer an empty failure when curl could not connect or the api returned a non-JSON page. It now answers `{code: "transport_<n>", retryable: true}` or `{code: "http_<status>"}` (retryable for 5xx, 408, 429); a JSON refusal is passed through unchanged.
- **browser-use: a profile held by another process is named.** Browser daemons now idle out after 30 minutes. A live `SingletonLock` owner outside this runtime is refused as `browser_profile_in_use`, with the owner's PID and a close command, instead of Chrome's exit 21. Ships soot-browser 0.2.4.

## 0.12.2 — 2026-11-10

Baseline: v0.12.1 (b69d36d). Pairs with Soot 0.14.0+.

- **writing: new skill `writing_humanize_vi`.** The Vietnamese edition of blader/humanizer (MIT, license beside the skill): it rewrites AI-sounding or translated Vietnamese (staged contrasts, "việc/sự" nominalization, "được… bởi" passives, calqued idioms, inflated words, sales register) so it reads like a Vietnamese writer, without changing a fact, name or number. Skills are read on demand, so a Soot pays for it only when it reads it.
- **writing and marketing point to it.** `writing_article`, `writing_copy`, `marketing-write` and `marketing-edit` run that pass on Vietnamese text when the Soot has the `writing` pack (`"writing:read"` grants the skills without the export tool).

## 0.12.1 — 2026-11-10

Baseline: v0.12.0 (b5e5906). Pairs with Soot 0.14.0.

- **company-loop:** raises `storage.version` to 6 for the `goal` columns added in 0.12.0. Hosts refused 0.12.0 with `storage_incompatible` and kept 0.11.26; they now update by themselves.
- **Checks:** a new test compares every bundled pack's storage with the previous release tag and fails when a table or column changes without a higher `storage.version`, or when one is dropped or retyped. The catalog CI job now checks out full history so the tag is there.

## 0.12.0 — 2026-11-10

Baseline: v0.11.26 (7d80538). Pairs with Soot 0.14.0, which adds company goals and recurring tasks; an older runtime ignores the skills' goal steps and refuses `company.goals`. company-loop storage stays 5: the new `goal` columns are nullable and additive.

### Added

- **Goals in the Lead's skill (nest-lead).** The Lead drafts direction and cycle goals from the person's words as proposals (baseline read from the scoreboard, target with its reasoning, never an invented number), handles a changed or dropped goal (cancels its tasks, asks the Đầu mối to re-propose, proposes structure changes for the person), approves team goals only when `approve_team_goals` is `lead`, makes repeating jobs as recurring tasks, and never edits soul, mission or contract to change behaviour.
- **`team-rhythm` pack, skill `coordinator-rhythm`.** A generic Đầu mối rhythm: Monday commitments (at most 5 tasks, each linked to a goal; five selection rules), Friday check-in with the wins of the week, cycle review with a score, bets compared by `actual_delta`, and next cycle's team goals proposed as drafts. Selected by the Đầu mối of `team-insight`, `team-marketing` and `team-op`.
- **`company.goals` in the company template.** `cycle_weeks` 6, caps, `ops_warn_ratio` 0.3, person approvals, and three cadence recurring tasks (`weekly-commit` Mon 08:00, `weekly-checkin` Fri 16:00, `cycle-review` Fri 17:00, acts only in a cycle's last week), titles in Vietnamese and English, Asia/Ho_Chi_Minh. `scripts/company.mjs` compiles it into the company block; an overlay `goals` replaces single keys.
- **company-loop: a bet points at its goal.** `digest_save` items take an optional `goal` (string id); the opportunity and every decision keep it, `review` leaves it alone, `signals` repeats it as `g` on a decision, the page shows it. A non-string or malformed `goal` is refused naming the field. `signals` never fetches goals.

## 0.11.26 — 2026-11-10

Baseline: v0.11.25 (4361c70). Pairs with Soot 0.13.29; no storage change.

### Fixed

- **company-loop `signals {product}` no longer carries the host's support data into another product's packet.** `CS_RUNTIME_URL` is the host product's support runtime, so its knowledge gaps and customer feedback appear only in the host's packet (or with no product). Found live: a Lohi support note reached 2Novel's digest.
- **A part owned by a team on another server keeps its owner in the digest.** `signals` parts now name `team_name` when the part has no local team id (`own` was null).

## 0.11.25 — 2026-11-10

Baseline: v0.11.24 (fc55db9). Pairs with Soot 0.13.29; needs no runtime change. company-loop storage 4 → 5 (adds the `parts` table; additive), marketing storage 6 → 7 (adds `posts.awareness`; additive). Old rows read as empty.

### Added

- **Five parts per product (company-loop).** Every product has five parts — Tạo giá trị, Marketing, Bán hàng, Giao giá trị, Tài chính (Kaufman, *The Personal MBA*) — each with an owner team and a metric. New tool `parts_set` and page action `part_set` (button **Đổi**). The Công ty page shows **Khám 5 bộ phận**: a part is **Hỏng** when its metric moved the wrong way by at least 10 % and at least 3 units against the previous week; **Chưa đo** when no source has the metric; **Chưa giao** when no team owns it. A target is shown but never makes a part broken by itself. The default metrics are the north star or `active_users`, `signups`, `first_payers` then `revenue_vnd`, `support_threads_new`, and `revenue_vnd`. A broken part becomes the page's next step (`part_hong`).
- **Three labels on every opportunity.** `digest_save` items need `part`, need `awareness` (`unaware|problem|choosing`) for content, need `pain` (10–200 characters, who suffers from what) for a product item, and take an optional `moat` (`scale|network|counter|switching|brand|cornered|process|none`, Helmer's *7 Powers*). A founder Go records the moat; the page lists **Hào đang xây**. `topic_next` returns the topic's `awareness` for the marketing chain.
- **A digest per product.** `signals {product}` builds the packet for one product only, with its parts, the Go count per moat and the awareness mix of the last 8 weeks. Unlabelled rows count as the host product's.
- **Per-product scoreboard keys.** New optional credential `SCOREBOARD_KEYS` (`product=key`, comma-separated) for `SCOREBOARD_URLS` sources. A key is only ever sent to its own product's URL; `setup.bad_keys` counts the entries it could not read, never their values.
- **Awareness mix (marketing).** `plan` and `draft_save` take `awareness`; `inputs_health` reports the mix of the last 14 days; the report adds a note when one level is above 70 % or a level has no posts while at least 5 posts were tagged.
- **Company templates cover the five parts (nest-lead).** Each `nest-company` template names the owner team of every part without adding a team; Bán hàng goes to the Marketing team.

### Changed — upgrade note

- **A `SCOREBOARD_URLS` source no longer receives `PRODUCT_ADMIN_KEY`.** That key now goes only to the legacy `SCOREBOARD_URL`. A deployment whose mapped products used the shared key must add `product=<key>` entries to `SCOREBOARD_KEYS`; until then, those sources get no key and report "key refused". This stops one product's admin key from reaching another product's URL.
- The `signals` packet drops the moat and awareness tallies before any decision history when it nears its 3 KiB cap; the parts are compacted last.

## 0.11.24 — 2026-11-10

Baseline: v0.11.23 (0221bef). Pairs with Soot 0.13.28 (one Lead outside every team, team Đầu mối, Nest Lịch chạy board); an older runtime keeps every existing behavior (skills read correctly and team cycles still run).

### Changed

- **One Lead, outside every team.** `nest-lead` now speaks as the **Lead**, the person's own assistant in Nest (always named "Lead", formerly Kamaji). It belongs to no team: a team's work goes to the team as a task (`assignee_kind: team`), which the team's **Đầu mối** (its first entry) takes. The Lead no longer answers a team chat or honours `@Tên` inside a team, and on a current runtime team cycles go to the Đầu mối; "Run a team cycle" stays for an older runtime that still sends a team schedule to the Lead, so a cycle text that names it keeps working; it changes a team's Đầu mối with `group.policy.save` (entries reordered). `nest-manage` passes `coordinator` to `group.create` for a template with `asks_coordinator` (one question, "Ai làm Đầu mối của nhóm?"). The morning brief notes its run only reads. A bot is never the Lead's: asked to reach it on Telegram, it offers a bot for a team. With an older runtime the skills still read correctly and team cycles still run.
- **Team templates know their Đầu mối.** Every root `""` template (`marketing-team`, `support-team`, `server-watch`, `team-*`) drops "led by Kamaji" and gives each member a short paragraph for when it is the team's Đầu mối: take the team's messages, schedules and bots, hand work out as tasks, keep status true, report once in the team thread, never hand work to the Lead. The built `groups.json` carries `root`, so Nest and `soot group create` know which templates ask.
- **Copy.** `soot` `soot-domain` explains the Lead and the Đầu mối; `nest-lead`, `soot-nest`, `live-chat`, the catalog and template READMEs no longer say Kamaji.
- **lohi-ops App Store drafts are one Cần bạn card (M7-F1).** New tool `appstore_drafts` (09:40 schedule `ops-reviews-approve`, no model) raises one card for every drafted reply (read by state, so old replied reviews never hide one), superseded as the count changes and settled when none are left; **Đăng** wakes the Soot to post each one, every post still waiting for its approver. `ops-catalog-health` and `ops-crawl-watch` no longer ask the model for `report_blocker` (M7-F4): the tool's card is already the one item for the person.

### Added

- **The lead sets up a company from a template.** New `nest-lead` skill `nest-company`: four templates as data — Bán hàng online, Nội dung, SaaS and Vòng công ty (company-loop without the build stage). The lead asks at most two questions, proposes products, teams, schedules and read grants in one message, and after consent runs only existing settings actions: `company.project.save`, `group.create` through `manage_gated` (each team waits in Cần bạn), then `group.projects`, `schedule.save` and `access.grant` (write grants stay gated). It never sets or raises a budget, and never joins a team or puts a schedule on itself. Evals `company.eval.json` (C1, C2).
- `manage` / `manage_gated` `schedule` documents `cron` (`0 9 * * 1-5` = Thứ 2–6 lúc 09:00) beside `every`/`at`.

### Fixed

- **A refused radar wake does not start the gap (M7-F2).** `marketing` `radar_read` records a wake as pending and starts `wake_gap_hours` only from the wake that was answered (`signals_list`/`signals_mark`). A wake the budget refused is retried after at most 6 h (`PENDING_HOLD`, or `wake_gap_hours` when shorter; `0` holds nothing) instead of waiting a whole gap.
- **Company adopt check with Soot 0.13.26+.** `scripts/company.mjs` in adopt mode with `--config` now gives a team without an explicit budget the sum of its members' `execution.daily_tokens` (the value `soot company adopt` derives, never more), so a `budget_80` escalation has a budget to warn against; when no member has a cap, the `budget_80` escalation is left out and named in notes. Without a deployment the output is unchanged.

## 0.11.23 — 2026-11-10

Baseline: v0.11.22 (97815a6). Pairs with Soot 0.13.27. Browser tools 0.2.3 (`soot-browser`, pinned in 2agent `internal/browserinstall/manifest.json`). company-loop storage version 3 → 4 (additive); the Công ty page reads Nest's new page `context` message (2agent soot-pages §5) and an older Nest keeps working without it.

### Added

- **Named browser profiles.** `browser-use_control` takes an optional `profile`: a named sign-in a person granted the Soot or its team in Nest › Cài đặt › Trình duyệt. The pack declares `SOOT_BROWSER_PROFILES` in `needs.env`; the host sets it on every call to the ids the calling Soot may open and refuses an ungranted `profile` before the tool runs, and the adapter re-checks it on every call (its live view and a person's input included), so a revoke stops at the next call. A conversation that asks for a profile stays in it until `close`; one profile is one browser shared by the conversations using it. `browser-use_view` lists the granted ids in `profiles`. A host that predates profiles sets nothing, and a profile call is refused while every other call works as before. `marketing` `browser-post` posts in the profile named for the account when one is granted.
- **Kamaji creates products.** `nest-lead` `manage` takes `company.project.save` (`company_project: {id, name}`) and `group.projects` (`group_projects: {group, projects}`), so a fresh Nest can be asked to make a project and point a team at it. Deleting a product stays the person's.

### Changed

- **Bots and websites belong to a team.** On Nest 0.13.27+ `nest-lead` sends the person to paste a bot token on the team's Kênh tab (`nest://team/<team>/kenh`) and asks which team answers the bot when none is named, since `nest://settings/channels` is now only an overview; an older Nest keeps `nest://settings/channels`. `soot-nest` `nest-links` lists `nest://team/<team>/kenh|quyen` and `nest://settings/browser` (Nest 0.13.27+).
- **Công ty follows the product.** The page takes Nest's selected product (new bridge message `context`) and has its own switch when there are two or more products; every section narrows (Cần bạn, the scorecard, what happens after Go, decisions, loop health by the product's teams), and the page says what it leaves out ("Không tính 1 cơ hội, 2 quyết định của sản phẩm khác"). Mọi sản phẩm shows one scorecard row per product, never a sum. `decisions`, `handoffs` and `topics` carry `product`; rows from before read as their opportunity's product, else the host's, and are labeled on the next sync, never dropped.
- **Per-product scoreboards.** `SCOREBOARD_URLS` (`product=https://…`, comma or newline) sits beside `SCOREBOARD_URL`, which keeps its keys and state. `NORTH_STAR` picks the headline metric.
- **Numbers without an API.** New tool `metrics_record`: a Soot writes a product's numbers for a period into the pack's `metrics` table, with its own labels, units (`usd`, `percent`, …), direction and target; the page reads them like a scoreboard. Labels and units come from the data, with the Lohi words as defaults for the contract keys.
- **Build is optional.** Without `PRODUCT_REPO`, a product Go records the decision and a task ("Việc đã ghi": Giao việc opens a drafted conversation, Đánh dấu đã xong starts the outcome clock), instead of a dead "Chưa có kho mã".
- **The page, rebuilt for a founder.** Full width (up to 1120 px, one column on a phone), one next step on every state with the place to act (`nest://settings/setup?key=…`, `nest://team/…`, `nest://schedules/…`, `nest://new?text=…`), a north star card with trend and target, decisions with Trúng/Trượt/Chờ đo, technical details folded under "Chi tiết kỹ thuật". Colours, radii and fonts are Nest tokens only.

## 0.11.22 — 2026-11-10

Baseline: v0.11.21 (67f9fbb). Pairs with Soot 0.13.26. Browser tools stay 0.2.2.

### Changed

- **Công ty speaks words, not keys.** An opportunity is measured by "Hỗ trợ mới", not `support_threads_new`; evidence reads "Số: Bạn đọc chờ người" instead of `metric:waiting_human`; effort and value read nhỏ/vừa/lớn and thấp/vừa/cao. The scoreboard line no longer starts with the product id, and an amount keeps "₫" on its line. `page_view` adds `metric_labels`.
- **Vòng lặp says when its numbers were taken** ("Số lúc 06:30 …, 12 giờ trước"), and a team's "Hôm nay" is "đến lúc đó", so a morning snapshot is not read as now. A remote team (served by another runtime) reads as running on its own server instead of "Chưa có lần chạy nào".
- **Marketing › Hàng đợi no longer says "Không cần làm gì" while a channel waits for a login.** With posts going out on one channel and others signed out, the headline names the signed-out channels and offers "Đăng nhập …".
- **Hand-off cards are titled by channel and count** ("Cần đăng tay: 3 bài trên X, Facebook"), never by post ids.
- **lohi-cs tools carry Vietnamese titles**, so an approval or a held call in Cần bạn is titled "Gửi yêu cầu thêm truyện", not the model-facing English description.

## 0.11.21 — 2026-11-09

Baseline: v0.11.20 (8cdb993). Pairs with Soot 0.13.24. Browser tools 0.2.2 (`soot-browser`) are built from this revision.

### Changed

- **Browser use: sharp pages.** The browser tool now captures at 2x density with a larger, higher-quality stream, so text in the live browser stays readable on Retina screens.
- **Marketing: sign-in links name the site.** "Đăng nhập X" carries the site label so Nest opens a sign-in window titled for that site.

## 0.11.20 — 2026-11-09

Baseline: v0.11.19 (a483317). Pairs with Soot 0.13.22.

### Changed

- **Lohi's blog is lohi2.com/blog.** The `lohi-blog` publisher gained a **CMS target** (`LOHI_BLOG_TARGET=cms`): the
  `marketing-blog` chain (`due -> claim -> lohi-blog.publish -> record`) reads the CMS post of the slug, saves it as a draft
  to hub site `lohi` (language `vi`) unless the same content is already there, publishes that revision, verifies the
  public CMS read API and answers `https://lohi2.com/blog/<slug>`. The same slug is an update, never a second post
  (retry, re-issued claim, a crash between save and publish); a refused, missing or malformed `MARKETING_HUB` is one
  plain failure; `unpublish` archives the CMS post; `find` and `ready` follow (`ready` checks the credential, the site
  and the publish right by a `tool.preflight`, and no longer asks for git, Go, 2server or gcloud). The git target stays
  the pack default when the variable is unset. `lohi-blog` declares the optional credential `MARKETING_HUB` and the env
  `LOHI_BLOG_TARGET` (an existing workspace must grant it). The Lohi recipe's `setup.mjs` takes `--blog cms|git` and
  defaults to `cms`; `--blog-remote` only applies with `--blog git`. Writer and Ops guidance names `lohi2.com/blog`,
  not `blog.lohi2.com`.
- **marketing: the draft slug lint is the CMS slug rule** (words of a-z and 0-9 joined by single hyphens, 3-80
  characters), so a post is never refused by the CMS after it was scheduled.

## 0.11.19

Baseline: v0.11.18 (9d202d9). **Needs Soot 0.13.21 or later**: marketing declares `run.rerun`, which an older runtime refuses as an unknown pack field, and the packs raise Cần bạn cards through the chain result's `raise`/`settle`, which an older runtime ignores (no card is filed).

### Added

- **Packs raise cards from tool results, with no model wake.** `scoreboard_sync` (waiting readers), the opportunities card (new `company-cards` schedule), `team_watch` (handover waiting, a Go whose team has not started after 2 h), marketing sign-in, lohi-ops and `lohi-blog_ready` return `raise` (an idempotent card id, title, why, link and options) and `settle` (ids to close) instead of `ask` + `notify`/`wake`; a card closed by the person is never raised again under the same id. The digest no longer files the opportunities card itself.

### Changed

- **company-loop: the build leg is finishable.** A product Go writes `REQ-<id>.md` beside the tickets (`$BABYSIT_HOME/requirements/<repo>/`), never into the founder's working tree (a file already in `docs/requirements/` is used as is), and its answer says what happens next and that the release go is given in the team's Orca terminal. `team_watch` also watches `draft_ready` handoffs: they advance once the team exists and raise one reminder (with the command) after 2 h otherwise. A test walks proposed, Go, spawned or draft_ready, building, delivered and released with a fake `bbs`. New env `BABYSIT_HOME` (declared in `needs.env`; the recipe grants it).
- **company-loop: the content hit rate measures the post.** A content decision is reviewed from the post's publish date on its own Search Console or campaign-link clicks (or attributed sign-ups), carried by `topic_sync` from the marketing plan; without its own signal it closes as `chưa đo` two weeks after the check date, never scored. Topics gained `post_url`, `published_at`, `post_clicks`, `post_signups`.
- **company-loop: reader feedback through the contract.** The digest reads `cs.voc` with the `data` tool on scope `team:cs` and calls `signals {voc: true}`; the desk scrape with `CS_RUNTIME_TOKEN` runs only as the fallback (`voc: false`). The waiting-readers count still comes from the legacy `/admin/support` until R1.
- **marketing: radar filters before the model.** `radar_read` takes `keywords`, `lang`, `max_items` (at most 15), `wake_gap_hours` and `retire`; a source answering 429 rests a day and three failures switch it off (noted in `skipped`). The Lohi recipe reads daily, drops the English subreddits and retires their rows. `plan`'s `topic_posts` carries a published post's `published_at`, `url` and own `clicks`. `sources` gained `fails`, `retry_after`, `disabled_at`.
- **lohi-ops: `ops-comments` keeps harmless comments itself.** Short thanks, praise and emoji among the newest comments (never a reported one, never one with a link, contact or number run) are kept by `comments_pull` (`auto_kept`) and the model wakes only for comments that need a judgment.
- **marketing: restart-safe tools declare it.** `due`, `plan` and `channels_probe` stay `write` (a `read` tool cannot keep their bookkeeping rows) and now declare `run.rerun: "safe"`, so a call a restart cut settles itself (`auto_retry_safe`) instead of locking the resource; the pack schema accepts `rerun` (enum `"safe"`). A test pins which tools are re-runnable.
- **company-loop (storage version 3): a topic is not "done" when it is handed over.** `topic_next` now marks a topic `handed` (it was `taken`); the new chain step `topic_sync` (after `marketing.plan`) marks it `written` with the post id once a post with its keyword exists, and returns it to the queue when the 48 h hold ends with no post. New nullable column `topics.post`. Old `taken` rows read as `handed`. The Công ty page lists each topic's state on its opportunity card and in the next-step bar. `marketing.plan` (wake call) adds `topic_posts` (keyword and id of the newest posts). The Lohi example adds the `topic_sync` step to `marketing-plan` and grants it to the Writer.

## 0.11.18

Baseline: v0.11.17 (7c663b9). **Needs Soot 0.13.19 or later**: the team templates are group-template v3 (team contracts, member tool chains, a team budget) and the company compiler hands its file to `soot company check`, which older runtimes lack. Soot 0.13.19 pairs with Forge 0.11.18; packs that did not change still run on Soot 0.13.14 or later. Commits since v0.11.17: 342d79d (recipe grants RELEASE_TAGS), 36887c7 and de963b2 (lean Soot team, loop health), ed7f31b and 64a90c0 (lohi-ops), defa64b, 77775ff (teams as interfaces), 419ef31, ea025eb, 09a9018 (QA fixes), af75b4a and d3ebfc9 (contract copy, lohi-ops quiet schedules) and this release commit.

### Added

- **Team templates v3.** `team-insight`, `team-marketing`, `team-financial` and `team-op` are experimental, internal group templates with a contract per team (what it gives and takes, by level), member tool chains and a team budget. `groups/company-team` plus `scripts/company.mjs` compile a company template and a per-company overlay into the runtime's `company-template/v1` and hand it to `soot company check|create|adopt`; the runtime owns what a company is. Products, teams and remote runtimes follow the runtime's product model (D6): a team scopes `products`, and a cross-team read is contract-scoped and product-checked.
- **lohi-ops pack (a recipe slot).** Catalog health, crawl watch, comment moderation, App Store reviews, novel SEO and a pricing report for the Lohi recipe, with the `lohi-catalog` Soot and a deployment fragment. A missing `PRODUCT_ADMIN_KEY` or `CLI_CATALOG_DB` keeps schedules quiet and raises one Cần bạn item with the exact next step; catalog health and crawl watch wake on notify.
- **Lohi recipe: ADOPT.md.** The runbook to adopt a live workspace into teams: the runtime must run with `soot serve --watch` to apply the adopted file, and the leftover writer `content` table is documented.

### Changed

- **marketing (storage version 5).** A parked item never wakes the Soot again (per-item wake markers), a GSC reason is named, radar and video statistics are read by tools (`radar_read`, `signals`, `video_stats` via `yt-dlp`), `inputs_health` reports starving inputs, and the private content table is gone.
- **company-loop (storage version 2).** Cohorts and plans, `health_sync` and the Vòng lặp section of the Công ty page, which reads `soot teams health`.
- **Catalog: one 16 MiB manifest cap**, as the runtime.
- **Lohi recipe: lean team by job** (Ops, Writer, Analyst, Radar, Finance), Vietnamese team and contract copy, every compiled team carries a name and description (a team without one cannot be saved from Nest), escalation triggers ride as codes.
- **Recipe grants `RELEASE_TAGS`**, with a test that keeps the recipe granting every env its packs ask for; without it the company-loop 0.11.17 update waited for a person.
- **`setup.mjs` upgrades a Forge-installed pack by its release tag and data shape.** `versionOf` read a field no manifest has, so a live workspace never got the new tools. A local pack's own Soots and approvals join the workspace.

### Compatibility

- Needs Soot 0.13.19 for the team templates and the company commands; an installed workspace keeps working, and an update to marketing (storage 5) and company-loop (storage 2) is applied by `soot updates` or `setup.mjs`. `scripts/company.mjs` stays in this release; it is removed when `company.source.json` is written in the runtime's own format.

## 0.11.17

Baseline: v0.11.16 (ba4d1a3). **Needs Soot 0.13.14 or later**, as 0.11.15; Soot 0.13.18 or later pairs with it (Nest opens `nest://page/...` links from 0.13.18; an older Nest shows them as an unknown link). Commits since v0.11.16: 2299d02, 1879ffb, 6ab1248 (merge 1861b18) and this release commit. Packs changed: `company-loop`, `soot-nest` (skill text only) and the `lohi-marketing` recipe; no new pack and no catalog change.

### Changed

- **company-loop: the proposals ask opens Công ty.** The Cần bạn card "N cơ hội chờ bạn chọn" now ends its text with `nest://page/cong-ty`, so one click opens the Công ty page where Go, Để sau and Bỏ are.
- **company-loop: the weekly baseline counts releases.** `scoreboard_sync` counts the tags of `PRODUCT_REPO` created inside the finished week (ICT) and passes the number to `bbs company scoreboard record` as `--releases`. New optional env `RELEASE_TAGS` (comma separated git tag patterns, default `v*,*-v*`; each pattern must be 1 to 64 characters of letters, digits and `*._/-`); it is added to the pack's allowed env and README. With no `PRODUCT_REPO`, a relative path or a repo git cannot read, the count is left out and the rest of the baseline is recorded as before.
- **company-loop: a missing `PRODUCT_REPO` no longer breaks the bbs record.** When the path no longer exists, `bbs` runs from where the tool runs instead of failing the whole baseline.
- **company-loop: `CS_RUNTIME_TOKEN` description** now also says it reads the feedback desk (text only).
- **soot-nest: the `nest-links` skill documents page links** (`nest://page/<page>` and `nest://page/<soot>/<page>`; Nest 0.13.18+).
- **lohi-marketing recipe: the Video Soot only with the 2build pack.** The Video Soot selects the `2build` pack, which comes from `2found/2build`; without it the whole workspace failed to load. `setup.mjs` now adds the Video Soot only when `packs/2build` is installed in the workspace; `--video` insists and is refused with a message telling to run `soot add 2found/soot-forge/packs/2build` first, `--no-video` leaves it out, and `--video` with `--no-video` is refused. Run setup again after installing the pack to get the Video Soot. The person steps no longer repeat the `--product-repo` hint once it was given.

### Compatibility

- Additive. A live workspace keeps working; update `company-loop` with `setup.mjs` to get the new env and ask text. A workspace made by an earlier setup that has the Video Soot but no `packs/2build` is unchanged until setup runs again (which then drops the Video Soot, as it would have failed to load).

## 0.11.16

Baseline: v0.11.15 (34462c8). **Needs Soot 0.13.14 or later**, as 0.11.15; Soot 0.13.17 or later pairs with it (the chain wake carries the last step's output, and `soot update` can add the `desk` Soot of the Lohi CS deploy). Commits since v0.11.15: d725811 (merge 427acf2) and this release commit. One pack changed, `company-loop`; no new pack and no catalog change.

### Changed

- **company-loop: customer-service pain reaches the weekly digest.** `signals` now also reads what readers asked for or lacked from the CS runtime's feedback desk (`GET /v1/sessions?source=event`, conversations of the `desk` Soot, first message `Loại:` and `Tóm tắt:`, last 14 days, at most 40 notes). The packet gains `cs_feedback`: `n` counts by kind (feature_request, bug, complaint, question, feedback) and `ex` up to five samples per kind, each scrubbed (links, addresses, handles, number runs, long ids and order codes removed, 70 characters), at most 1 KiB; if the whole packet is over 3 KiB the samples go first and the counts stay. It is optional like `cs_gaps`: with no `CS_RUNTIME_URL` or token it is absent, a failure shows as `cs_error`. The `signals` tool timeout goes from 30s to 45s for the extra reads. The digest skill now ranks CS pain as evidence (a high `support.waiting_human`, a hand-over reason, a repeating `feature_request` or `bug`), cites it as `feedback:<kind>` or `metric:waiting_human` and never copies a sample word for word into a title.
- **company-loop: one Cần bạn ask when readers wait for a person.** The daily `scoreboard_sync` reads `support.by_state.waiting_human` from the scoreboard. At 5 or more it answers one ask (`ask`, `notify`, `wake`; key `company:support:waiting`, options "Đã xử lý" and "Để sau") that names where a person answers, once per change of the count bucket (5, 10, 20, 50); it keeps the bucket in the pack store. When fewer than 5 wait it answers `resolves_need: true` so the card closes by itself. Only counts are stored, never a reader. The digest-chain call (`for_digest`) never raises or closes the ask.
- **Env `SUPPORT_QUEUE_URL` (optional).** Where a person answers waiting readers (the Lohi admin support queue); named in the ask, with a plain fallback text when unset or not a valid URL. It is added to the pack's allowed env, to the Lohi recipe's `deployment.example.json` and to `setup.mjs` `HOST_ENV` (`https://lohi2.com/admin/support`). The recipe's `company-scoreboard` wake text now says the sync may have news about waiting readers, not only an unreadable scoreboard.

### Compatibility

- Additive: an installed workspace without `SUPPORT_QUEUE_URL` or the CS runtime keeps working; the ask names the product admin's support page in words. Update `company-loop` on a live workspace with `setup.mjs` to pick up the new env and the schedule text.

## 0.11.15

Baseline: v0.11.14 (c63356e). **Needs Soot 0.13.14 or later** for the new pack and the recipe (marketing storage version 4); Soot 0.13.16 or later is still what counts blog posts (see 0.11.14). Commits since v0.11.14: a2b79ee, 21d2fa3 and 99c94da (merge 6fbec46, branch loop-l1-pack) and this release commit.

### Added

- **New pack `company-loop`.** A product-neutral weekly loop: `scoreboard_sync` reads the product scoreboard (last 7 full days, `X-API-Key`) and stores a weekly row; `signals` builds a packet of at most 3 KiB that wakes the Lead; `digest_save` validates 1-5 opportunities (all or none), where a content opportunity goes by itself and queues a topic and a product one files one "Cần bạn" card; `decide` (Go, Để sau, Bỏ) writes `docs/requirements/REQ-<id>.md` in `PRODUCT_REPO` and runs `bbs team spawn`, never land, release, integrate or seal; `team_watch` (every 30 minutes) finds the bbs:team parent ticket from the team id, files one ask when a handover waits for the release go and, once released, records `requirement_shipped` and queues a launch topic; `topic_next` hands the next queued topic to marketing; `review` fills `actual_delta` after `check_after_days` (a hit is actual at least half of expected). The operator page "Công ty" (480 px, Vietnamese) shows one next-step bar, opportunities, handoffs, the decision log and the hit rate. Outcomes `opportunity_found` and `requirement_shipped`; settings `PRODUCT_ADMIN_KEY` (optional credential), `SCOREBOARD_URL`, `CS_RUNTIME_URL`/`CS_RUNTIME_TOKEN` (optional), `PRODUCT_REPO` (no default), `BBS_BIN`. Every optional input answers the quiet `skipped` shape; a refused key is one plain line. The pack is in the catalog (tags operations, collaboration).
- **Lohi recipe wires the loop.** The Editor gets `company-loop` (all tools but `decide`) and the Writer gets `topic_next`; four schedules `company-scoreboard` (daily 06:15, no model), `company-digest` (Monday 08:30), `company-watch` (every 30 minutes, 07:00-23:30) and `company-review` (Monday 08:00). `setup.mjs` installs the pack, writes `SCOREBOARD_URL` (`https://api.lohi2.com/admin/analysis/scoreboard`) and takes `--product-repo <absolute path>` and `--cs-runtime-url <url>`; without `--product-repo` a Go on a product opportunity reports there is no repository and opens no team. The Editor brief and the person steps in the recipe README say what the Lead does and what only the founder can tap.

### Changed

- **Marketing: a handed topic is kept.** `marketing.plan` keeps a topic handed to the wake call (`query` with `wake`) until a post about it exists or 48 hours pass, so the Writer's own plan call sees the same topic. No marketing tool was added; `packs/marketing/pack.json` is unchanged at 65,136 B.
- **AGENTS.md: the 32-pack limit** is stated for a runtime `packs_dir` and for a Soot's selection; the Forge `packs/` directory is a catalog source and is not bound by it.

### Concern

- `packs/marketing/pack.json` is still 65,136 B of the 65,536 B size limit (400 B left). The next addition to it needs trimming first.

## 0.11.14

Baseline: v0.11.13 (d934140). **Needs Soot 0.13.16 or later for the blog chain to count posts**: the chain's `lohi-blog_publish` step answers an `outcome`, which Soot 0.13.16 records (0.13.15 and earlier run the chain but leave `post_published` at zero); the Lohi recipe also needs 0.13.14 or later, as before (marketing storage version 4). Commits since v0.11.13: 71e6477 and 0e2f5b2 (Nest flows N6, merge c147437), f6d5223, 2af4860 and this release commit.

### Added

- **Marketing: `campaign_verify`.** One read-only request that says whether the saved Lohi admin key works (`ok`, `wrong_key`, `no_role`, `no_key`, `no_api`, `unreachable`) with a Vietnamese message; Nest shows it on the Thiết lập row. It never writes and never returns the key. The Lohi Editor is granted it.

### Changed

- **Lohi blog: an unpublish answers as a chain step.** `lohi-blog_unpublish` now answers `ok` and `intent_id` like publish (`ok` is true for `removed`), so `record` closes a removal in a tool chain. Tests cover claim to publish to record and unpublish to record.
- **Lohi recipe `setup.mjs` keeps a Forge-installed pack.** A pack with its install receipt (`.soot-source.json`) is left alone unless the recipe's copy is newer, and the receipt survives a copy, so `soot updates` no longer says a Forge pack was edited on this host.
- **Marketing page: a stalled draft shows after 30 minutes**, not 24 hours: Writer has stopped midway, and the row says to press Nhờ Writer hoàn thiện.
- **Marketing page: Đăng ngay in quiet hours promises the real time.** The row names the first moment Soot may post (`giờ yên 23:00–07:00`) instead of a minute that has passed.
- **Marketing page: 500-row reads and a narrow table.** Metrics reads in the campaign view and the performance insight are capped at 500 rows (the page cap), and the campaign table fits a 480 px screen.
- Tool descriptions of `cms_save`, `social_queue`, `social_list` and `due` are shorter; behaviour is unchanged.

### Concern

- `packs/marketing/pack.json` is 65,136 B of the 65,536 B size limit (400 B left; the 65,184 B guard held). The next addition to it needs trimming first.

## 0.11.13

Baseline: v0.11.12 (4a629bc). Needs Soot 0.13.14 or later, as 0.11.12 did (marketing storage version 4); nothing in this release needs Soot 0.13.15. Friction round 4: a failed post says why in plain words. Commits since v0.11.12: 74b3a41 (Nest flows N5, merge a3862dd) and this release commit.

### Changed

- **Marketing: failed posts read in words.** The publisher's own code (`git_failed`, `push_rejected`, `build_failed`, `deploy_failed`, `slug_taken`, `claim_*`, a missing `main` branch) no longer reaches the person on a post, in the queue or on a video row; each reads as a sentence. A reason already in Vietnamese is shown as written.
- **Marketing: a retry is promised for when it can go.** After a failed publish the queue time moves to the first slot outside quiet hours, not an hour from now, so the shown "Soot thử lại lúc ..." is true.
- **Marketing: paused channel headline.** A channel the person paused holds its posts; the queue headline names the switch ("Bật <channel>") instead of promising a next post that cannot go.
- **Lohi recipe `setup.mjs` copies exactly the release file set** (the rule of `scripts/archive.mjs`, tests omitted). A workspace copy then equals the Forge archive, so the runtime adopts it by digest instead of asking a person to apply an update.

### Concern

- `packs/marketing/pack.json` is still 65,184 B of the 65,536 B size limit (352 B left; unchanged). The next addition to it needs trimming first.

## 0.11.12

Baseline: v0.11.11 (1f480dd). **Needs Soot 0.13.14 or later**: the marketing pack's storage version 4 declares table `description`s, which Soot 0.13.13 refuses in `pack.json` (update Soot before the pack). The Lohi recipe needs 0.13.14 too.

### Breaking

- **`examples/lohi-marketing/setup.mjs` needs `--blog-remote <git url>`; there is no default blog repository any more.** Without it the workspace is still built, `LOHI_BLOG_REMOTE` is not written, the blog chain does not start and `lohi-blog_ready` raises one Cần bạn card ("Chưa chọn kho đăng blog"). The live workspace passes the real blog address; any test or scratch workspace passes a local bare repo, so it can never push to the real blog. `lohi-blog` also has no built-in default for `LOHI_BLOG_REMOTE`. Run setup again with the address if a workspace was built without it (setup rewrites the file).

### Added

- **Marketing page next steps.** Every post and channel shows what happens next in one plain sentence with the one button that matters, or "Không cần làm gì, Soot đang tự chạy". Bài viết has a Cần bạn tab (`filter` accepts `need` and `ready`), Hàng đợi opens with one headline, a signed-out channel carries "Đăng nhập <kênh>" (opens the platform sign-in page in Nest's browser pane), limits (`cap_per_day`, `spacing_min`, `reply_cap_per_day`) confirm before saving, Chiến dịch rows show their next step and "Mở Thiết lập" when the admin key is missing. `page_view` carries `next`; items carry their queue time.
- Vietnamese table `description`s on every marketing table (storage version 3 to 4, additive; the runtime fills bare descriptions on update, a description a person wrote stays), and a Kênh đăng bài settings page.

### Changed

- Page fixes: dialog above its scrim with focus, scroll to top, a request id per action, plain campaign errors and wording without jargon.
- Test only: the r2 chain test is no longer flaky.

### Concern

- `packs/marketing/pack.json` is 65,184 B of the 65,536 B size limit (352 B left). The next addition to it needs trimming first.

## 0.11.11

Baseline: v0.11.10 (7eab4f1). Needs Soot 0.13.13 or later for the Lohi recipe (schedule `then` chains, optional credentials and the `skipped` state).

### Added

- **Tool-only blog publish chain.** The `marketing-blog` schedule (every 10 minutes, 07-22) runs `due {channel}` -> `claim` -> `lohi-blog.publish` -> `record` with no model; it wakes the Editor only when a step fails (who then calls `marketing_fail`). `due` answers `{id, action}` or `{done:true}`; `claim` refusal adds `done:true`; `record` accepts the publisher's `ok` and `status`. `marketing-dispatch` skips the blog channel.
- **Ready drafts schedule themselves.** `plan` queues a `ready` draft older than one hour; a draft open over 24 hours no longer holds the slot and is reported once.
- **Social engine.** `plan` wakes the Writer for social drafts only when a signed-in, unpaused channel lacks a draft for a blog post published within 7 days; the brief carries per-channel links with UTM, character limits and subreddits. Nothing runs while all channels are paused or signed out.
- **Insight ranking.** Next topic by Search Console clicks, else campaign leads, else plain rotation; a genre written twice with no effect goes last. A `report` tool and a 21:00 `marketing-report` schedule give at most six plain lines.
- **`channels_probe`**, a tool-only sign-in probe (chain around `browser-use.control`) that unpauses a founder-confirmed channel only when it is really signed in and re-raises one that is signed out; backs off 12 h after two tries.
- **Page `set_limits`** edits a channel's `cap_per_day`, `spacing_min` and `reply_cap_per_day`.
- **Recipe `setup.mjs`** finds `.2server/connection.yaml` (LOHI_REPO, a parent checkout, then `~/.2server`) and writes `LOHI_CONNECTION` into the host env.

### Changed

- **Optional credentials.** Search Console and campaign credentials are optional: `gsc_sync` and `campaign_report {}` answer a quiet `{skipped:true, reason_code:'optional_credential', key}`; campaign operations on the page answer `needs_credential` with a link to Thiết lập, while reschedule, pull, restore, pause and `set_limits` need no key.
- **Leaner Editor.** `marketing:tools=...` (21 tools) and `lohi-blog:tools=publish,unpublish,find,ready`: 47 tools / 31,953 B down to 29 tools / 18,792 B; the Writer's `marketing:tools` list is 4,437 B.
- `lohi-blog_ready`, `marketing_due` with no needs and a signed-in probe answer `resolves_need:true`, so the matching Cần bạn item clears itself.

## 0.11.10

Baseline: v0.11.9 (51a5b3f). Needs Soot 0.13.12 or later for the Lohi recipe (workspace `env`, the `pack:tools=` selector, schedule catch-up).

### Added

- **`marketing_plan`, a daily content plan with no model call.** A tool-only schedule call (`{wake:true, channel, facts_url, catalog, depth}`) wakes the Writer only when a blog slot is free (and refreshes the guard's price facts, so the separate facts schedule is gone). It stays quiet with a named code (`paused_all`, `draft_open`, `queued`, `refused_streak`, `no_slot`, `planned_today`) and wakes at most once a day. The woken Writer calls `marketing_plan {}` for the brief: topic, keyword, angle, source (a Search Console query first, else genre x three angles, skipping written keywords), real novels (title, author, chapters, status, words, summary, url), internal links and what to avoid.
- **Real-catalog briefs.** The plan reads Lohi's public catalog endpoints (discovery feed, genres, search), so a post links novels that exist.
- **Dead-link check.** `check` gains the rule `links`: a lohi2.com or blog link that answers 404/410 fails (`dead_link`); a network error passes as "not checked".
- **Lohi blog publisher.** It clones `LOHI_BLOG_REMOTE` into its own state directory (no `LOHI_REPO` needed; `LOHI_REPO` stays an override), gains a `catalog` read tool, and a `ready` tool with a 06:30 `blog-ready` schedule that names every missing prerequisite in one Cần bạn item, quiet until the list changes.
- **Recipe `setup.mjs`.** `examples/lohi-marketing/setup.mjs <dir> [--port] [--no-video]` builds the workspace and generates `MARKETING_CLAIM_KEY` once (mode 0600, never printed, never overwritten); it writes `env` into `deployment.json` when the runtime's schema lists it. The README lists only what a person does.
- **Writer gets only the tools it writes with**: `marketing:tools=...` in `lohi-writer.json` (needs Soot 0.13.12), cutting its per-turn tool schemas.

### Changed

- **Wake hygiene.** `marketing_due` records `woke:<need>` attention rows and wakes the Editor only for a need not already raised or woken; signing in clears the episode. The dispatch schedule is `*/10 7-22 * * *` Asia/Ho_Chi_Minh.
- **`draft_save` of identical content is idempotent** instead of returning a refused duplicate.
- **Recipe slimmed to three Soots and seven schedules**: the Radar Soot and the facts schedule are removed; the Writer is `["marketing"]` only with a 200k run / 250k daily token budget.
- **Marketing page vocabulary and fixes.** One set of states (Nháp, Đã kiểm tra, Chờ đăng, Đã đăng, Bị từ chối); "Đã kiểm tra" is its own tab and no longer counts as waiting; switches read "Bật là đang đăng, tắt là dừng"; post detail shows the body, "Xếp lịch" and "Gỡ khỏi hàng đợi"; link summaries no longer render `lohi2.com//...`. The Editor answers in plain Vietnamese with a four-line "today" summary.
- `facts_sync` takes its URL from a setting (`facts_url`); without one it says to write without prices.

## 0.11.9

### Added

- **Campaigns and the Chiến dịch page.** The marketing pack's new **Chiến dịch**
  page and `marketing_campaign_save` make a campaign: a goal (`signups`,
  `first_topups`, `clicks` or `published`, with a target), channels, dates
  and a token budget. `marketing_draft_save {campaign}` keeps a post on the
  campaign's channels.
- **UTM short links.** Saving a campaign asks the product api
  (`POST /admin/links`) for one short link per channel, tagged
  `utm_source=<channel>`, `utm_medium=blog|social`, `utm_campaign=<id>`; a
  social or video post on the campaign gets its channel's link. The api's
  address is the host-granted `PRODUCT_API_URL` env; its key is the optional
  operator credential `PRODUCT_ADMIN_KEY`, sent only to that address. Without
  either, the campaign saves without links and the page says what is missing;
  saving again makes them.
- **Campaign report and lead outcomes.** `marketing_campaign_report` (a daily
  tool-only schedule) reads `GET /admin/analysis/campaigns/:id`, keeps the
  snapshot and returns each new attributed signup once as a `lead` outcome
  (`ref: utm:<id>:<day>`). At 80 % of the token budget it returns one note for
  the person and never stops the campaign. When the api cannot be read the page
  keeps the Soot-side numbers and shows **Thử lại**; clicks and signups show
  "—", never 0.
- `examples/lohi-marketing`: a sixth schedule (07:00 campaign report) and the
  `agent_mod` key setup for campaigns.

### Changed

- **The `marketing-team` template asks about publish approval.** The new
  `publish_approval` input defaults to `required`: every `marketing_claim`
  waits for your approval. Only `none` sets the host's policy to
  `{"marketing_claim": "auto"}`; the guard still runs in every claim. The
  template drops the marketing hub: the editor binds `MARKETING_CLAIM_KEY` and,
  optionally, `PRODUCT_ADMIN_KEY`.

Requires Soot 0.13.10 or later (unchanged).

## 0.11.8

### Added

- **One video path for marketing videos.** The `marketing-video` skill drives
  2build's `marketing-video` (`mvf`) for a product video: script, hook,
  Micro Fish pretest and per-platform files. The new `marketing_video_import`
  tool reads the mvf campaign folder under the host-bound `FILE_ROOT`. It
  accepts both the mvf ≥ 1.122 layout (`08-delivery/<script>/<canvas>`) and
  the v1.119 one (`<script>/<hook>/<canvas>`), and refuses parent, hidden or
  symlinked parts. For each channel (X, Facebook) it records the video
  (sha256, size, duration), the captions and a poster, then writes one
  `kind:"video"` draft that passes the same guard, caps and signed claim.
  TikTok stays a handoff.
- **A video that is not ready stays a draft with its reason.** An mvf render
  error, a missing or draft export, or a failed file QA gives **Lỗi dựng**.
  A hook with no Micro Fish round, or one under the bar (setting
  `video_pretest_bar`, default 35 % watch-through), gives **Câu mở đầu yếu**.
  Both hold at check and at claim; nothing is queued. A video that also breaks
  a hard rule (facts, personal data, duplicate) is refused.
- **Hàng đợi shows a queued video** with its poster, captions and the hook
  table (score and **chọn**). **Xem video** opens the workspace file, and
  **Kéo khỏi hàng đợi** pulls the video. A video row has the same Chưa rõ,
  Bài lỡ giờ, sign-in hold, retry and Đổi giờ controls as other rows. Bài viết
  shows the hold badge.
- **`browser-use` `upload`**:
  `control {action:"upload", selector, path, sha256}` uploads a
  workspace-relative media file (mp4, mov, m4v, jpg, jpeg, png, webp; at most
  512 MiB) under `FILE_ROOT`. Absolute, traversing, hidden and symlinked paths
  are refused, and the file must match the claim's sha256. The
  `marketing-browser-post` skill uploads a video claim's file before it types
  and posts only after the preview shows. It turns on Facebook's AI label when
  mvf asks for it.
- `examples/lohi-marketing`: a Video Soot (`lohi-video`) renders with mvf in
  a workspace it shares with the Editor.

### Changed

- **`video-editor` has one skill** (`video_editor_video`, replacing plan, edit
  and hyperframes). It routes marketing videos to mvf. The HyperFrames
  operator pin is now 0.8.153, matching mvf.

Requires Soot 0.13.10 or later (unchanged).

## 0.11.7

### Added

- **`marketing` publishes and replies on social channels through Nest's
  browser.** X, a Facebook Page and a Reddit profile are `browser` channels:
  the `marketing-dispatch` skill claims each due post, reply or unpublish and
  the `marketing-browser-post` skill posts the exact checked text in the
  Soot-kept browser, then records the post URL or fails it. A post is never
  sent twice; a post that may have gone out is `uncertain` and is looked up
  before any retry.
- **Sign-in and other person-needed states are Cần bạn items.** A signed-out
  channel files one sign-in item (opening each login page in its own tab);
  captcha and a changed page layout pause that channel and file an item with
  "Chạy lại" as the recommended option. `marketing_raised` and
  `marketing_answer` track and resolve the item; the next comes after an
  answer.
- **Replies.** `marketing-replies` reads replies and comments
  (`marketing_replies_sync`), classifies each (safe, complaint, money,
  account, flagged, spam), answers only safe ones through the guard and a
  claim (`marketing_reply_save`), and raises the rest as Cần bạn items, most
  urgent first.
- **Per-channel caps and spacing** for X, Facebook and Reddit (posts and
  replies per day), and **Tạm dừng đăng** switches (all channels or one) in
  Hàng đợi; `marketing_channels_setup` configures the social channels.
- **Unpublish on social channels**, from Bài viết or Hàng đợi, through the
  same claim and browser path; a removed blog post notes that its page now
  returns to the blog home.
- **`browser-use` persistent profile.** A Soot the host lists in
  `SOOT_BROWSER_PERSISTENT_SOOTS` (an inherited `needs.env` name) keeps one
  signed-in browser profile across all its conversations, so the person signs
  in once. Unlisted Soots keep one profile per conversation. Export it in the
  shell that runs `soot service start`.

### Changed

- Hàng đợi and Bài viết read like the prototype: channels ordered Blog, X,
  Facebook, Reddit; social rows show the post text and "có liên kết"; failed
  rows waiting to retry are muted; guard refusals name the price source and
  the time it was read.
- `examples/lohi-marketing`: the Editor dispatches social claims; the Writer
  is `lohi-writer`.

Requires Soot 0.13.10 or later (unchanged).

## 0.11.6

### Added

- **`marketing` publishes without a hub.** With no `MARKETING_HUB` bound, the
  pack keeps posts, checks, its queue and the publish log in its own storage
  (`pack:marketing`) and shows them on two operator rail pages of the
  **Marketing** flow: **Bài viết** and **Hàng đợi**. Every post passes a
  guard (served facts, personal data, channel rules, duplicates) and a signed,
  once-only claim (`marketing_claim`, operator approval by default) before a
  publisher posts it. `gsc_sync` reads Search Console numbers with the
  operator's Google sign-in (`GSC_GOOGLE`, declared with
  `needs.credentials.*.oauth`). The hub tools are unchanged.
  **Requires Soot 0.13.10 or later**, which decodes the `oauth` field; an older
  Soot refuses the pack.
- **`cs-console`** belongs to the support flow (`provides: ["flow-ho-tro"]`),
  so Nest lists it under the product's Hỗ trợ tab.
- **`examples/lohi-marketing`**: Lohi's hubless marketing workspace (Radar,
  Writer, Editor) with its local `lohi-blog` publisher pack for
  `blog.lohi2.com`.

### Changed

- `schemas/pack.json` is regenerated by Soot's contractgen (Soot 0.13.10): it
  adds `needs.credentials.*.oauth`.

### Fixed

- **`lohi-blog`** (example pack): a push that loses a race rebases with the
  tool's own git identity, so the retry works on a host whose git has none
  (a Linux server or CI runner).

## 0.11.5

### Added

- **`lohi-cs`** names a reader card (`interface.subject` → `lohi_subject_card`):
  the host shows the signed-in reader (name, email, plan, LT balance, join
  date, latest top-up and the "Mở trên Lohi" link) in Nest's **Người dùng** tab
  and the run envelope. Requires Soot 0.13.7 or later, which decodes
  `interface.subject`; an older Soot refuses the pack.

### Fixed

- **`lohi-cs`** `soot-lohi-api` scopes every command to the run's
  conversation, never one the model supplied.
- `schemas/pack.json` is again generated by Soot's contractgen (Soot 0.13.7)
  instead of edited by hand: `interface.subject` takes the generated shape, and
  two descriptions that Soot's types do not carry are gone.

## 0.11.4

### Changed

- **`lohi-cs`** `topup-triage`: a reader who says they just topped up ("vừa
  nạp", "mới nạp 50k", "lúc nãy") has given the window. The skill now calls
  `lohi_recover_topup` at once over the last 3 hours (and today for "hôm
  nay"), with the amount when they gave it, instead of asking when they paid.
  Found replaying Lohi's support history: the agent asked first, and the reader
  had already answered.

## 0.11.3

### Fixed

- **`server-care`** can be selected straight from the Forge. Its `remediate`
  tool was a `repair` operation, which Soot loads only with a host-specific
  `preauthorized` flag and `verify_target`, so `soot check` refused every Soot
  that picked the pack, including the `server-watch` group. It is now a
  `write` operation: `approval: operator` still holds each restart or reload
  until an operator approves that exact request, and it still runs once.

## 0.11.2

### Changed

- **`health`** works right after `soot pack add health`: the probe is a POSIX
  sh script that uses `curl`, so no Go build or toolchain is needed on the
  host (the Go `runner/` is gone). One pack now watches several endpoints: the
  operator sets `HEALTH_TARGETS` (`name=url` pairs, up to 16) and grants it
  (`needs.env`); each endpoint answers on its own line. Addresses still come
  only from operator config, never from the model. A single URL in `run.args`
  keeps working.
- **`server-care`** skill names the real operations (`health_probe`,
  `server-care_remediate`) and records one `alert_triaged` per endpoint alert.

## 0.11.1

### Changed

- **`lohi-cs`** keeps working for conversations from the legacy cs bridge
  during the Lohi dual-write window (CS engine P5.3). A host that still runs
  the bridge grants `LOHI_CS_LEGACY_SCOPE=1` (`needs.env`); a conversation
  without a principal is then scoped by `conversationId`, and the api checks
  the bound support thread (`403 thread_unbound` otherwise). Without the grant
  nothing changes: an anonymous conversation asks nothing about a reader. The
  fallback goes away with the legacy path (R2).

## 0.11.0

**Requires a Soot whose host reads `channel.platforms[].ui` and settings
pages (Soot as the CS engine, p3).** Nest no longer has Telegram, Discord or
website chat setup built in: it renders what these packs declare.

### Added

- **`chat-channels`** declares `channel.platforms` `telegram` (`tg`) and
  `discord` (`dc`), each with its setup `ui`:
  - label, icon and a guide that links BotFather / the Discord Developer Portal;
  - one secret `bot_token` field with help text;
  - the platform's own error copy (`platform_token_rejected`,
    `telegram_webhook_active`, `telegram_poll_conflict`,
    `discord_intents_disallowed`, `discord_sharding_required`).
- **`website-chat`** ships a `settings` page (`live-chat-settings`, server
  group, operator) on `website_view` / `website_action`, replacing Nest's
  built-in Live chat screen. It creates sites; edits the name, greeting,
  quick replies, allowed origins, theme, position and answering Soot; saves
  with a stable request id and the current revision; publishes, pauses and
  resumes; and shows the embed snippet. A draft being edited survives a change
  made from chat. Logo and Sheets settings are kept as they are and changed
  from chat.
- **`website-chat`** ships a browser-mode widget (`widget/`, channel-adapter
  §11.17). The product hosts `web-chat.js` and the shared chat frame, and the
  visitor talks to the Soot as a `web` binding's sender through the vendored
  SDK 0.6.0 `./channel/browser`. A signed-in visitor is proven by a
  product-signed assertion; no app key or secret is in the page. One guest
  fixture replayed through the old and new sessions shows the same behaviour
  (`tests/widget-parity.test.mjs`). The host's `/public/widget` stays as it is.
- **`lohi-cs`**: Lohi's customer care pack, layered on `team-cs` (copied
  forward from `2agent/cs/deploy/packs/lohi-cs`, which stays for the old deploy).
  - The reader's own data is read from `/agent/support/lookup/me/*` with the
    host-signed principal (`SOOT_PRINCIPAL_TOKEN` → `X-Soot-Principal`), never
    a user id or conversation id; an anonymous conversation gets
    `principal_required` and nothing is asked. Lookup gains `unlocks`.
  - Write routes keep their bodies and add the header. The key and the token
    reach curl only through its config on stdin.
  - `lohi_recover_topup` and `lohi_fix_chapter` stay `approval: "operator"`
    with a dry-run preflight card.
  - Its router skill is `lohi-triage` (it was `cs-triage`, which `team-cs`
    owns); the catalog tests refuse a skill name shared with `team-cs` or
    `live-chat`.
  - A `lohi-support` collection seed (`knowledge/lohi-support/`), with how-tos
    and policy and no prices, and 8 eval cases (one per tool, a price from
    `features`, the anonymous refusal).
- **`cs-console`** ships the **Khách hàng** `rail` page (member access) for a
  care team's lead Soot. Each row is one verified person (asserted or paired)
  of a tenant, with their timeline across bindings, a status projected from
  `control`, their user bank (read-only) and live product facts. Take over and
  hand back from the page. It stores only tags, notes and identity links, in
  `storage` tables keyed by `<tenant>:<sub>` (`principal` columns). Links are
  made only from a product-signed proof (`aud: "soot-identity-link"`); there
  is no name or email matching. Conversations are read with operator-issued
  member keys, so the host's grants decide what the page sees. Needs a host
  that serves `principal` on team reads and
  `GET /v1/conversations/{id}/principal`.
- A localized `label`, `description` (vi, en) and `keywords` on every pack.
- `scripts/catalog.mjs` checks `channel.platforms` the way the host does
  (id, mode, `request_prefix`, and the `ui` label, icon, guide, fields and
  errors).
- **Outcomes** (Soot 0.13.0 jobs): `team-cs` counts resolved conversations
  with `void_on: binding_activity` (a new message from the person undoes the
  outcome), `server-care` counts triaged alerts, and
  `marketing` counts published posts and leads.
- **`server-watch`** group template: a watcher Soot with a cron schedule that
  hands alerts to `server-care`.
- **`server-care`** `remediate` tool (bounded to 50 s, under the run timeout).
- **`cs-console`**: cursors on every list, with a `truncated` flag when a host
  read is capped; proofs are claimed once in a `proof_claims` table with a
  per-tenant `unique` `jti`, and a replay answers `proof_replayed`. Links
  carry `alias_tenant`.
- **`data-pool-console`** keeps its unsaved draft across a reload through the
  Nest `draft.*` bridge, and declares `provides: ["knowledge"]`.
- **`website-chat`**: `tests/loader-parity.test.mjs` replays the old
  `/public/v1` and the new `/v1/channel` loaders on one fixture.

### Changed

- `website-chat` drops its `live-chat` tool area; the settings page replaces it.
- The 0.11.0 packs need **Soot 0.13.0**: an older Soot refuses the new fields
  (`outcomes[].void_on`, `storage` `unique`, page `provides`) and keeps its
  current packs. Update Soot first.

## 0.10.0

**Requires a Soot with pack pages and programs (pages-storage).** The updated
`data-pool-console` and `browser-use` manifests use `label`, `keywords`,
`interface.pages`, `programs` and `interface.tool_area.capabilities`. An older
Soot's strict decoder refuses them as unknown fields. Update Soot first, or stay
on Forge 0.9.x.

### Added

- **`team-cs`**: a customer care team starter on `live-chat`.
  - Two role Soot sources, `cs-triage` and `cs-escalation`, both with
    `interaction.handoff: "members"`.
  - Four generic skills: `cs-triage`, `handoff-policy`, `tone`, `person-memory`.
    Price, plan, quota and account facts come from the product tool, never from
    the collection.
  - A README covering install, the binding, the adapter secret and a
    first-message test.
  - 8 eval cases.
  - The pack names no product and ships no tools.
- **Pack manifest fields** checked by `scripts/catalog.mjs`, with the schema in
  `schemas/pack.json`:
  - localized `label` (≤ 48) and `description` (≤ 280), and `keywords`;
  - `interface.pages[]` and `interface.tool_areas[]`;
  - `tool_area.capabilities`;
  - `programs[]`.

  A pack is refused for any of these: a page whose `view_tool` is missing
  (`tool_missing`), is not a read tool (`view_not_read`) or does not take stdin
  context (`stdin_not_context`); a duplicate page id (`duplicate_id`); an
  unknown placement (`unknown_placement`); a bundle without `index.html`
  (`bundle_missing`) or over 5 MiB (`bundle_too_large`); `settings_group` on a
  page not placed in settings; or a program whose `check_op` is not a read tool,
  or whose `install_op` is missing or not a write/repair tool.

### Changed

- **`data-pool-console`** is now the **Kho tài liệu** page (en: *Library*,
  `interface.pages` id `kho-tai-lieu`, placement `data`, access `operator`). It
  replaces the tool area.
  - The `page/` bundle is a static classic script that never fetches. It talks
    only through the soot-pages bridge v1.
  - Collections: list, create, delete.
  - Documents: paged list, search, add text, import a URL, read in chunks, edit
    and delete. Each edit and delete carries a revision/generation guard.
  - A conflict keeps the draft: view the latest, copy yours, or save over the
    latest.
  - A lost answer is resent with the same `request_id`, so a save happens once,
    or it is checked by status.
  - Read access is shown read-only.
  - Activity is bounded.
  - Drafts store only request metadata.
  - The `view`/`action` tools keep the legacy `{kind, input}` body, so Nest's
    link sheets and knowledge picker (`pools`, `query`) are unchanged.
- **`browser-use`** declares the browser as a program:
  - `programs[chromium]`, about 170 MB;
  - `chromium_check` (read) runs `soot browser status --json`;
  - `chromium_install` (write) runs `soot browser install --json`;
  - the tool area declares `capabilities` (`input: full`, `stream: websocket`,
    `pacing: frames`).

## 0.9.0

- `live-chat` widget question card.
