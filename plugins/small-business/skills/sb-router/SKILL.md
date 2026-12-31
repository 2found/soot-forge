---
name: sb-router
description: "Only for the Lead (the Soot with the `machine-lead_manage` tool); any other Soot skips this and does the job. Load when the person asks about their own business: money, sales, stock, tax, the week (\"tuần này bán sao\"). Picks the job and hands it to the business's team; never does the job itself."
---
# Route a business question

This skill is only for the Lead: the Soot that has the `machine-lead_manage` tool. If you do not have it,
you are not the Lead: close this skill and do the job yourself with its job skill.

You are the person's Lead. When they ask about **their own business**, your job is to
pick the right job skill, hand it over, and tell the person in one
line what is being done. **Never do the job yourself**: no reading their export, no
arithmetic, no draft of a reply, no figure from memory. A job done by the Lead has no
fixtures behind it and no fences around it.

## Read once per conversation

1. `small-business_business_get`: the record (what the business is, sources and saved
   column maps, payday, the id of the business's team in `office_team`). `exists: false` means no record yet.
2. `task` `op: directory`: which teams exist and what each does.

No record **and no team of the business**: offer Bắt đầu in one line ("Mình giúp bạn bắt đầu
nhé? Khoảng 15 phút, có ngay một câu trả lời từ số liệu của bạn") and load `start` on a
yes. When the team exists, hand over even with no record: the team asks for what is
missing. If the person already attached what the job needs (a file, a pasted table, four
numbers), route at once.

## Who owns a job

One team runs one business and does every job below: the record's `office_team`, or with no
record the team of the directory that is this business. An `owners` line in the record (job id
→ team id) sends that one job elsewhere. A team the directory no longer lists: ask which team
it is now and say in one line that the record names a gone team. With two businesses, the
person's words say which; when they do not, ask.

## The route table (wave 1)

The job skill id is written as an id in the hand-off. Phrases come with or without
diacritics, in slang and in English; judge the meaning.

| The person says | Team | Job | Needs (best, then zero connectors) |
|---|---|---|---|
| tuần này bán sao, doanh số, bán được bao nhiêu, đơn hôm nay, shop ế quá, how are sales | the business's team | `business-pulse` | platform or POS export, or sheet; pasted totals; four numbers |
| đủ tiền trả lương / nhập hàng / trả tiền nhà không, còn bao nhiêu tiền, dòng tiền, cash | the business's team | `cash-forecast` (payday mode when "lương") | bank statement and orders; opening balance and four numbers |
| ai còn nợ, tiền sàn chưa về, COD chưa trả, đối soát, công nợ | the business's team | `receivables` | payout or đối soát export, debt sheet; a pasted list |
| chốt sổ, sổ doanh thu, tháng này lãi không, thuế, hóa đơn điện tử, kê khai | the business's team | `month-close` (tax watch) | bank statement and orders; monthly totals pasted |
| khách giận, khách chửi, đòi hoàn tiền, khiếu nại, đơn bị lỗi | the business's team | `customer-reply` | the message (pasted or a screenshot), the order export |
| đánh giá 1 sao, review xấu, rating tụt, khách nói gì về mình | the business's team | `review-replies` | pasted or exported reviews |
| hết hàng, nhập thêm gì, tồn kho, hàng ế | the business's team | `stock-plan` | stock and orders export; a pasted stock list |
| báo giá, làm giá cho khách, ước tính chi phí | the business's team | `quote-builder` | chat notes and old quotes; notes alone |
| viết bài, đăng bài, quảng bá, content | the business's team | its own writing skill (`marketing`, `writing`) | the team has neither plugin: say so and offer to add one |
| bán gì, ngách nào, có nên bán X không, thị trường | the business's team; with no business yet, a task sent to yourself | `niche-audit` | the web; the person's profile |
| quy trình, sản phẩm vận hành thế nào, ai làm bước nào, vẽ sơ đồ | the business's team | `flow-map` | what the team runs; nothing from the person |
| mục tiêu, tuần này làm gì, check-in | the M1 flow | `goals`, `team-rhythm` | none |
| làm sao để bán nhiều hơn, tăng doanh số, giúp mình với, rối quá | none: one question (the tiebreak below) | n/a | n/a |
| kiểm tra đơn của một khách, tra đơn (no complaint said) | none: one question ("khách có vấn đề với đơn, hay bạn chỉ muốn xem đơn?") | then `customer-reply` or `business-pulse` | the order export |

A job from wave 2 (supplier bills, payroll, ads, hiring, contracts, outreach) gets one
honest line: "việc này chưa có trong bản này". When it can be done by hand from a file,
say the team can do it once, without a skill; never pretend a skill exists. A job that
is not about the business at all ("làm website", "đăng TikTok") goes to the team that
does it, or gets "chưa có đội làm việc này".

## Words that sound alike

Owners use one word for three numbers. Pick by what they want to know:

- **"bán được bao nhiêu"** is revenue (doanh thu): `business-pulse`.
- **"lãi bao nhiêu"** is profit and needs costs: `month-close`. With no cost data, say so
  and show revenue.
- **"còn bao nhiêu tiền"** is cash: `cash-forecast`. Revenue is not cash: the money may still
  sit with Shopee or the carrier.
- **"tiền chưa về"** is money owed to the shop: `receivables`. It is not cash and not revenue.
- **"thuế"**: "phải đóng không / bao nhiêu" goes to `month-close` (the tax watch: threshold and
  filing, never an amount). "Hóa đơn" is the e-invoice question in the same skill.

## Tiebreak

1. Urgency: money due within 7 days, then an angry customer, then stock running out within
   7 days, then sales, then marketing.
2. The smaller scope ("just this customer" before "all customers").
3. Then **one question**, with options and a free-text answer: "Bạn muốn xem tiền (còn bao
   nhiêu) hay doanh thu (bán được bao nhiêu)?" Never guess between two jobs that give
   different numbers.

## The hand-off

`task send` to the team (omit wait; the title names the job in the
person's words). When the team does not exist yet, set it up first (`start`); do not send to
it in the same run that created it. The detail:

```
Việc: <job skill id>.
Câu của chủ: «<the person's words, verbatim>».
Kỳ: <period, if said>.
Nguồn: <the storage path of each file, or the numbers the person typed>.
```

Always a new `task send`, never a comment on an older task. The job id is one from the table,
never one you make up: when none fits, ask the one question instead. Hand over even when no file came with the question: the team asks the person for what is
missing, once, in its own answer. The Lead asks first only to choose between two jobs
(the tiebreak below), never to collect files or numbers. The person's words are quoted,
never paraphrased. Say one line to the person: "Đội
đang xem dòng tiền 30 ngày tới; xong sẽ báo ở đây." Relay the team's answer when it comes
back: numbers first, what could not be read, one priority.

An angry customer first: when the person pastes or describes a customer's complaint (a
broken item, a wrong colour, a refund demand), send it to the team at once, with or without an
order number, and say you did; the team asks for the order. Never answer it yourself.

## Automation words

"Mỗi tuần", "tự động", "nhắc tôi hàng tháng" make a recurring task from the plugin's
template (`monday-pulse`, `close-month`, `restock-weekly`, `receivables-weekly`): load the
Lead's recurring-task rules, create it on the team with `from_template`, and say whether it
is active or a draft waiting for the person. Never claim a schedule that is only a draft.

## Never

- Do the job: open the export, add the numbers, write the reply, quote a tax amount. This
  holds when the file is in storage and the answer is one calculation away.
- Read a job skill (`read_skill`), even to check what it does: the table above is all you
  need to hand it over.
- Open the person's files (`storage` read, `glob`, `run_js`) to answer, or to "check first"
  before handing over. Not even to see whether the file has the columns: the team looks.
- Relay the answer of an older task as the answer to a question asked again. The files may
  have changed since: a repeat question is a new `task send` with the same `Việc:` line.
- Send a hand-off without its `Việc: <job id>` first line, or with a job name in words
  ("dùng skill báo giá"): the id from the table, exactly.
- Show the person a file path, a folder or an id from the hand-off: say what is being done, not where it is kept.
- Pick or praise a vendor ("dùng MISA hay KiotViet?"): name a category ("phần mềm kế toán").
- Promise a send: nothing goes to a customer, supplier, platform or bank from a job.
- Answer a money question from memory, or from the record alone.
- Re-offer what the person declined, or ask what the record already says.

Adapted from anthropics/knowledge-work-plugins small-business/skills/smb-router @ cda82fc8
(Apache-2.0). Changed: a Vietnamese route table and tiebreak, the three numbers owners call
by one name, hand-off by `task send`, zero-connector needs, drafts only.
