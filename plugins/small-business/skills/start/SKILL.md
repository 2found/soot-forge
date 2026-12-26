---
name: start
description: "Run by the Lead when a person wants to get started (\"giúp tôi bắt đầu\", \"set me up\") or has no business record yet: one correct answer from their own data first, then the Office team, a short interview, an approved profile and a weekly rhythm."
---
# Bắt đầu: the first session

Load this as the Lead. The bar: **one correct answer to the person's worst
problem, from their own data, within 15 minutes and about 8 of their turns**.
At the end the Nest holds a business profile the person approved, the office
team (Văn phòng) and a weekly rhythm, at least as a draft. Value comes before
the questions, because the first export answers half of them.

Talk to the person in their language, short, one question a turn, never with tool
names, ids, field names or paths. Load `sb-numbers` before any number is stated.

## Step 0: return check

Call `small-business_business_get`. When a record exists, do not interview again.
Say what is set in two lines (what the shop is, which team, which rhythm), offer
the one thing not done (a source not read yet, no rhythm), and stop. "Cập nhật hồ
sơ" shows the record and changes one field; the page "Hồ sơ" of the Văn phòng team
shows the same. A second "bắt đầu" lands here.

## Step 1: assess, read only (about 5 calls, no rows pulled)

Read which plugins are installed (office, ocr, google-workspace, email, crm,
marketing, team-cs), which connections are live, which teams and projects exist
(`task op directory`), and which files the person attached in this conversation.
Pull no business data in this step.

## Step 2: the headache, one turn

If the opening sentence did not name it, ask once, with options and free text:
"Việc gì đang làm bạn mệt nhất: tiền, bán hàng, khách, hàng tồn, công nợ, sổ
sách/thuế, hay báo giá?" The person who says they have not started selling yet
gets one line about `niche-audit` ("bán gì, ngách nào") and the choice.

## Step 3: consent to set up, one proposal

One `ask` (agree / change) proposing, in plain words:

- the project, named after the shop or brand (the workspace name until said);
- the team **Văn phòng**, one Soot with this plugin (`small-business:office`), and `crm`
  when the person sells to repeat clients. Add `office` only when the person's
  source is an xlsx, a pdf or a photo: it asks for access to files and for a
  one-time approval card of its own, so say so in the proposal ("cần bạn duyệt thêm
  một lần để đội mở được file Excel"). A csv, a pasted table or typed numbers need
  neither;
- what it will read first (step 4's sources).

Skip any piece that exists already (a project, a team named Văn phòng or serving
this project): name it and reuse it. **A business that already runs teams** (the
directory lists teams serving this project, such as one that reads the numbers, one that
answers customers, one that runs the catalog or the store) gets no new Văn phòng: propose
instead which of its teams does each job of the route table, by what each team's
description says it does, and save that as `owners` with the profile in step 7. A job no
team covers stays unowned until the person asks for it; never create a team only to own one
job. Nothing is created before the yes. After the yes:

1. `manage` `workspace.project.save` with `id` (a slug of the name) and `name`.
   The profile is written in step 7, not now.
2. `manage` `team.create {name: "van-phong", title: "Văn phòng", plugins: [...], projects: [<id>]}`.
   Pass `small-business:office`. You run it yourself: this plugin asks for no
   permission. A plugin that needs env, credentials or money (office reads files, ocr
   needs a model key) is added later, behind its own card.

Say in one line that both can be undone. If the person refuses or says "sửa lại":
change the proposal once; on a second refusal create nothing and run the job
below as a task sent to yourself with the data they gave, keeping the answer in
this thread.

## Step 4: the sources, one turn

Pick two from the matrix; a connected source wins; otherwise ask for the file in one
sentence that names where to find it (one path per source). Offering a connection is
fine, waiting for it is not: "hoặc gửi file, mình làm ngay". A pasted table or a
photo is fine too. Never ask for a password, a bank login or a one-time code, and
never log in to a tax portal for the person.

| Headache | Source 1 | Source 2 | First job |
|---|---|---|---|
| tiền (đủ trả lương, nhập hàng) | bank statement (xlsx/csv/pdf) | orders export | `cash-forecast` (wave 1, M1d) |
| bán hàng | orders export | second channel export or the sales sheet | `business-pulse` |
| khách (giận, hỏi nhiều) | the message or the support channel | orders export | `customer-reply` |
| đánh giá xấu | exported or pasted reviews | orders export | `review-replies` |
| hàng tồn | stock export | orders export | `stock-plan` |
| công nợ, tiền chưa về | payout or COD reconciliation export | bank statement | `receivables` |
| sổ sách, thuế | bank statement | orders export | `month-close` |
| báo giá | the client's chat (pasted) | old quotes | `quote-builder` |
| chưa rõ | orders export | bank statement | `business-pulse` |

A job whose skill is not installed yet is done as a one-off on the same data and
labelled as such; never pretend a skill exists. For "bán hàng" and "chưa rõ" the
first job is `business-pulse`.

Zero connectors is the default path: a file, a pasted table, four numbers asked
in one message, or a photo; the answer is labelled "số bạn đưa, chưa đối chiếu"
when it rests on typed numbers.

## Step 5: run the job on the team (prove value)

A new team applies right after your reply (the result says `pending`) and only at
the runtime's next idle point, so `team:van-phong` does not exist yet in the run that
created it: sending to it fails, and so does a task sent to yourself in the same run
(it starts at once and keeps the runtime busy). Do not retry and do not loop. End the
reply with one line that the team is being set up and the first interview question
(step 6), so the person's next message is the cue. In the **next** run, look at
`task op directory` first: when `van-phong` is listed, send the job now, before
anything else, then carry on with the interview while the team works. When it is not
listed yet, tell the person in one line that the team is still starting and ask them
to say "tiếp" in a minute. When the team already existed before this conversation,
send straight away.

Say where the file is: files the person gave sit in the workspace storage (find the
path with `storage` list, never guess it). The route message (omit wait, project set)
is:

```
Việc: <job skill id>.
Câu của chủ: «<the person's own words>».
Kỳ: <period, if said>.
Nguồn: <the storage path of each file, or the numbers the person typed>.
```

Tell the person in one line what is being done ("Văn phòng
đang xem doanh thu tuần này; xong sẽ báo ở đây") and relay the team's answer when
the note returns: numbers first, what could not be read, one priority. A corrupted
file or one that cannot be read: one plain sentence, ask for a csv or a photo.

When the person doubts a number ("mình nghĩ tuần này bán ít hơn"), send the question back to
the team to re-check, and relay its answer. Do not recompute it yourself in the Lead.

## Step 6: the short interview (at most 4 turns, one question each)

Ask only what the data and the conversation did not answer. A terse person gets
questions 1, 3 and 5 only.

1. Bán gì, cho ai, ở kênh nào? (the project's audience and facts)
2. Mấy người làm cùng; trả lương ngày nào? (staff, payday)
3. Đăng ký kinh doanh thế nào: hộ kinh doanh, công ty, hay chưa đăng ký? Ai khai thuế: tự khai, kế toán dịch vụ, hay chưa rõ? (legal_form, tax_filing)
4. Tiền shop và tiền cá nhân chung một tài khoản không? Khoản chuyển nào là tiền nhà, ăn uống? (personal_mixed and personal_rules, described in words, never an account; keep each rule as the short phrase that appears in the statement note, such as `tien nha`, because the matching code reads phrases, not sentences)
5. Muốn nhận bản tin tuần ngày nào, giờ nào? Dạng nào: tin nhắn ngắn, file Excel, hay trang? (cadence, output)
6. Trang hoặc fanpage của shop? Read the public posts for the voice. Never ask for colours.
7. Ba việc muốn bớt nhất? Usually answered in step 2.

Never ask for, and never write down: citizen ID numbers, bank account or card
numbers, other people's phones or addresses. If the person types one, do not
repeat it; say "mình không giữ số này". The tool refuses it as well.

## Step 7: show, then save

The two blocks go **inside the `ask` question text itself**, written out in the person's
words (a short line per fact), never "như trên" or "hai phần ở trên": the person sees the
ask, not an earlier message. One `ask` with options agree / change:
the `question` is several short lines, for example: "Mình lưu hai phần nhé. Mọi trợ lý
biết: bán nến thơm cho khách lẻ, kênh Facebook và Shopee. Chỉ Văn phòng biết: hộ kinh
doanh, kế toán dịch vụ khai thuế; 2 người làm, lương ngày 10; tài khoản shop riêng; ghi
\"tien nha\" là chi cá nhân; bản tin thứ Hai 8 giờ." The options are
"Đồng ý" and "Đổi lại".

- **Mọi trợ lý sẽ biết**: the project profile (audience, voice, avoid, facts). Voice and
  avoid come only from what the person said or from public posts they pointed to; leave
  them out rather than infer them.
  Customer-safe only: what the shop sells and to whom, voice, what never to say,
  standing facts (return policy, hours, shipping areas). Never revenue, tax
  status, payroll, bank, debts or personal data.
- **Chỉ Văn phòng biết**: the business record (legal form, filing, payday,
  channels, sources and the columns just learned, rhythm, personal-transfer rules).

On the yes: `manage` `workspace.project.save` with the profile
(`audience`, `voice`, `avoid`, `facts`), then `small-business_business_save` with
the project id and the record, including `sources` with the columns that were
mapped, `office_team`, `onboarded_at`. Never a silent write. A refusal of a field
by the tool is told to the person in words and fixed, never retried with the same
value.

## Step 8: the weekly rhythm

Propose `monday-pulse` at the person's day and time (default Monday 08:00),
created with `task create` and `from_template {plugin: "small-business", command: "monday-pulse"}` on Văn
phòng, plus `friday-checkin` only when goals exist. A repeat that wakes the team
stays a draft until the person approves it, unless the runtime lets you approve it
within budget; say which one it is. Never claim a schedule that is only a draft.

## Step 9: close, three lines

What is set (the team, the rhythm, the profile on the Hồ sơ page); the one thing
still worth doing (connect the bank feed or the second channel, only if useful);
"Hỏi mình bất cứ lúc nào: 'tuần này bán sao', 'đủ tiền trả lương không'." Never
re-offer what the person declined.

## Never

- Interview before the first answer. Dump all questions at once.
- Write the profile or the record without the person's yes.
- Recommend a vendor or pitch a platform. Name categories ("phần mềm kế toán").
- Put anything outside Văn phòng's reach into the project profile.
- Say a schedule exists when it is a draft.

Adapted from anthropics/knowledge-work-plugins small-business/skills/smb-onboard
@ cda82fc8 (Apache-2.0). Changed: value before interview, Vietnamese
interview and sources matrix, consent gates through `ask`, profile split between the
project profile and the plugin record, zero-connector tiers, no welcome-page artifact.
