---
name: vn-tax-basics
description: "Vietnamese tax facts a household business or one-person company meets, each dated and sourced (as of 2026-12-19): revenue threshold, e-invoices, what ended. Load for any tax question before answering. States facts and a running total, never a tax amount."
---
# Vietnamese tax basics (facts, not advice)

as_of: 2026-12-19
Next check: 2027-03-19 (quarterly, a Forge pull request, never a Soot's own edit).

## How to use this skill

- **Threshold used by `thresholdWatch`**: `1000000000` dong per year (1 tỷ), checked
  2026-12-19. Pass `factsAsOf: "2026-12-19"` with it.
- If `today` is more than 6 months after `as_of`, the first line of the answer is:
  "Thông tin này có thể đã cũ (cập nhật lần cuối 19/12/2026)." A date of "today" comes from the
  run, never guessed.
- Every tax answer **ends** with: "Đây không phải tư vấn thuế. Hỏi kế toán hoặc chi cục thuế
  nơi bạn đăng ký trước khi nộp."
- Every fact in an answer carries its date: "theo Nghị định 141/2026/NĐ-CP (29/04/2026)".
- Where a row below says unverified, say "mình chưa chắc điểm này, hỏi chi cục thuế". A gap is
  never filled with a plausible number.
- **Never**: compute tax owed (no percentage times revenue), pick a method for the person
  (profit method or revenue percentage), fill in a form, log in to the tax portal, register
  anything, or call a filing deadline "the" deadline without the source line.
- The person's own figures (year-to-date revenue, projection) come from `thresholdWatch` in
  `sb-calc-flow`, over months closed by `month-close`: revenue as the shop counts it, which is
  not always the amount the tax authority counts. Say that in one clause.

## Facts

| Fact | Status | Source (date) |
|---|---|---|
| Presumptive tax (thuế khoán) for household businesses ended on 01/01/2026. Households declare and pay themselves. | Confirmed by several outlets. Basis cited: Nghị quyết 198/2025/QH15 with the amended Tax Administration Law. | VOH, 01/01/2026 |
| A household whose revenue is under the threshold pays no VAT and no personal income tax on it. The threshold is 1 tỷ dong per year, from 01/01/2026. The amending law of 24/04/2026 hands the figure to the Government, so a decree can change it again. | Decree 141/2026/NĐ-CP (29/04/2026) replaced "500 triệu" with "1 tỷ" in Decree 68/2026/NĐ-CP. | MISA AMIS; Tạp chí Công Thương; LuatVietnam, 24/04/2026 |
| History for older exports and older answers: 100 triệu (to 2025), 500 triệu (Law 109/2025/QH15 and Decree 68/2026), 1 tỷ (Decree 141/2026). | Confirmed as a sequence. | LuatVietnam, 24/04/2026 |
| Above the threshold, e-invoices are mandatory, with a tax-authority code or from a cash register connected to the tax authority. A household that passes 1 tỷ in the year registers within 30 days after the end of the tax period in which its running revenue passed it. Below the threshold, e-invoices are optional. | Confirmed in MISA's summary of Decree 141. The page is inconsistent on "trên" and "từ" 1 tỷ: check the decree text. | MISA AMIS; Nhân Dân |
| How tax is computed above the threshold: a profit method (15%, 17% or 20% by revenue band) or a revenue-percentage method (0.5% to 2% by sector). | Unverified after Decree 141. This plugin does not compute it. | VOH, 01/01/2026 |
| Households at or below the threshold may still have to declare revenue (form 01/TKN-CNKD through eTax Mobile). | Unverified, seen in a headline. Say "có thể vẫn phải khai doanh thu, hỏi chi cục thuế". | LuatVietnam, related list |
| E-invoice detail may now follow Decree 254/2026/NĐ-CP (30/06/2026) under Tax Administration Law 108/2025/QH15. | Unverified, cited in Công văn 5131/CT-CS. | Thư Viện Pháp Luật |

## What the tax watch says

From `thresholdWatch`, in the person's words:

1. The running total: "Doanh thu từ đầu năm tới hết tháng 11: 870 triệu, bằng 87% mốc 1 tỷ" with
   the months it is built from and any month missing (a missing month is not zero).
2. The status. Green (under 70%): nothing to do, keep watching. Yellow (70% to under 90%): "có thể
   vượt mốc trong năm". Red (90% or more, or a projection that reaches 1 tỷ): say what changes
   when it is crossed (e-invoices, and the 30-day registration after the period), and that the
   accountant is the next step.
3. The projection only with at least 3 closed months, with its method in one clause ("lấy trung
   bình các tháng đã chốt nhân 12"). With fewer: "chưa đủ tháng để dự báo".
4. One source line with the date, the "không chắc" lines that apply, the closing sentence.

Offer, never do: a list for the accountant (revenue by month, statement totals, invoices
received, open questions).

Adapted from anthropics/knowledge-work-plugins small-business/skills/tax-prep
@ cda82fc8 (Apache-2.0), with tax-season-organizer at the same commit; both are US-only
and were dropped in the port. Changed: only the idea of a dated, sourced tax checklist is kept; the content is Vietnamese
household tax as researched on 2026-12-19.
