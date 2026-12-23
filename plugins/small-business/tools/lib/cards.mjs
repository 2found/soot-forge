// The owner's cards for a build, one per thing owed: a question the session asks, a build left for them to release, a
// session that stopped. The runtime files them (no model); the id is the dedup, so nothing is remembered here and a card
// that could not be filed is filed on the next tick. They are raised where the Kinh doanh page is: by team_watch for a
// handoff this runtime builds itself, by handoff_events_apply for one the workshop builds. `h` is {key, repo, ticket,
// command, detail, asked, updated_at, created_at}: `key` is the opportunity ref. The words are the owner's; a path, a
// ticket or a command is on its own "Chi tiết kỹ thuật" line.
import { short } from './base.mjs';

export const PAGE_LINK = 'nest://piece/overview';
export const PAGE = { link: PAGE_LINK, link_label: 'Mở Kinh doanh', options: [{ id: 'seen', label: 'Đã xem', recommended: true }] };

/** A build session opens a question with this mark; what follows, up to `Chi tiết:`, is for the owner to read. */
export const ASK_MARK = 'Hỏi chủ:';
const TECHNICAL = /`|(^|[\s(])[~.]?\/[\w.-]+\/|\b(REQ|OP)-[0-9A-Z]{4,}|https?:\/\//;
/** The owner's question inside what a session wrote, or null when it wrote only for an engineer. */
export function ownerQuestion(raw) {
  const text = String(raw ?? ''), at = text.indexOf(ASK_MARK);
  if (at < 0) return null;
  const q = short(text.slice(at + ASK_MARK.length).split(/\s*Chi tiết:/)[0], 400);
  return q && !TECHNICAL.test(q) ? q : null;
}

/** What a person can read of a technical note: its sentences that carry no path, id, link or command. */
export function plainNote(raw) {
  const said = String(raw ?? '').split(/(?<=[.!?])\s+/).filter(s => s.trim() && !TECHNICAL.test(s)).join(' ');
  return said ? short(said, 240) : null;
}

const technical = h => { const parts = [h.repo && `kho mã ${h.repo}`, h.ticket && `ticket ${h.ticket}`, h.command && `lệnh: ${h.command}`].filter(Boolean); return parts.length ? `\nChi tiết kỹ thuật: ${parts.join('; ')}` : ''; };

export const askGroup = h => `sb:ask:${h.key}`;
export const handoverId = h => `sb:handover:${h.key}`;
export const blockedId = h => `sb:blocked:${h.key}`;
export const unstartedId = h => `sb:unstarted:${h.key}`;

export const CARD = {
  asking: (h, title) => ({ ...PAGE, id: `${askGroup(h)}:${h.asked ?? ''}`, group: askGroup(h), title: short(`Đội dựng hỏi bạn về "${title}"`, 200),
    why: `${ownerQuestion(h.detail) ?? 'Đội dựng có một câu hỏi. Nguyên văn nằm ở trang Kinh doanh.'}\nTrả lời ở trang Kinh doanh: Đồng ý, Góp ý hoặc Dừng việc này. Đội dựng chờ câu trả lời của bạn, không tự quyết.`, reraise_after_hours: 24 }),
  delivered: (h, title) => ({ ...PAGE, id: handoverId(h), title: short(`"${title}" đã dựng xong, chờ bạn phát hành`, 200),
    why: `Đội dựng đã làm và tự kiểm xong, chưa phát hành. Bạn xem lại rồi phát hành như mọi lần; xong bấm "Đã phát hành" ở trang Kinh doanh để đo kết quả từ ngày đó.${technical({ repo: h.repo, ticket: h.ticket })}`, reraise_after_hours: 72 }),
  blocked: (h, title) => ({ ...PAGE, id: blockedId(h), title: short(`Việc "${title}" đã dừng giữa chừng`, 200),
    why: `Đội dựng dừng và chưa xong. Bấm "Thử lại" ở trang Kinh doanh để làm tiếp từ chỗ đã lưu, hoặc "Tôi tự làm" để nhận việc này.${technical({ repo: h.repo, ticket: h.ticket })}` }),
};
/** The card a state leaves behind when it moves on; `spawned` and `answered` are set after the card was raised. */
export const CARD_OF = { asking: askGroup, answered: askGroup, delivered: handoverId, blocked: blockedId, draft_ready: unstartedId, spawned: unstartedId };

/** A build that never started this long gets one reminder (the id is the dedup and a closed id is never raised again). */
export const NUDGE_AFTER_MS = 2 * 3_600_000;
export function unstartedCard(h, title, now) {
  if (now - Date.parse(h.updated_at ?? h.created_at ?? 0) < NUDGE_AFTER_MS) return null;
  return { ...PAGE, id: unstartedId(h), title: short(`Việc "${title}" chưa bắt đầu dựng`, 200),
    why: `Bạn đã chọn làm nhưng phiên dựng chưa mở được (máy dựng chưa có bbs, hoặc Orca chưa chạy). Mở trang Kinh doanh và bấm "Thử lại".${technical({ command: h.command })}` };
}
