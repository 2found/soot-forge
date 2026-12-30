// The owner's cards for a build, one per thing owed: a question the session asks, a build left for them to release, a
// session that stopped. The runtime files them (no model); the id is the dedup, so nothing is remembered here and a card
// that could not be filed is filed on the next tick. handoff_events_apply raises them where the Kinh doanh page is, from
// what the plugin that builds (product-loop) reported. `h` is {key, repo, ticket, detail, asked}: `key` is the opportunity
// ref. The words are the owner's; a path or a ticket is on its own "Chi tiết kỹ thuật" line.
import { callerOf, short } from './base.mjs';

export const PAGE_LINK = 'soot://miniapp/overview';
/** A card id that no goal or opportunity makes unique also names the team: every team of a machine files into one card store. */
export const teamCard = (ctx, id) => { const { team } = callerOf(ctx); return team ? `${id}:${team}` : id; };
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

/** A question of the factory (`asked` starts with `needs:`) is answered in Cần bạn, where the runtime already shows it. */
export const inNeeds = h => String(h.asked ?? '').startsWith('needs:');
/** The factory's work, reported as `task:<id>`; anything else is a ticket of an older build. */
export const isWork = h => String(h.ticket ?? '').startsWith('task:');
const technical = h => { const parts = [h.repo && `kho mã ${h.repo}`, h.ticket && (isWork(h) ? `việc ${h.ticket.slice(5)} ở đội xưởng` : `ticket ${h.ticket}`)].filter(Boolean); return parts.length ? `\nChi tiết kỹ thuật: ${parts.join('; ')}` : ''; };

export const askGroup = h => `sb:ask:${h.key}`;
export const handoverId = h => `sb:handover:${h.key}`;
export const blockedId = h => `sb:blocked:${h.key}`;

export const CARD = {
  asking: (h, title) => ({ ...PAGE, id: `${askGroup(h)}:${h.asked ?? ''}`, group: askGroup(h), title: short(`Trả lời đội dựng về "${title}"`, 200),
    why: `${ownerQuestion(h.detail) ?? 'Đội dựng có một câu hỏi. Nguyên văn nằm ở trang Kinh doanh.'}\nTrả lời ở trang Kinh doanh: Đồng ý, Góp ý hoặc Dừng việc này. Đội dựng chờ câu trả lời của bạn, không tự quyết.`, reraise_after_hours: 24 }),
  delivered: (h, title) => ({ ...PAGE, id: handoverId(h), title: short(`Xem lại và phát hành "${title}"`, 200),
    why: `Đội dựng đã làm và tự kiểm xong, chưa phát hành. Bạn xem lại rồi phát hành như mọi lần; xong bấm "Đã phát hành" ở trang Kinh doanh để đo kết quả từ ngày đó.${technical({ repo: h.repo, ticket: h.ticket })}`, reraise_after_hours: 72 }),
  blocked: (h, title) => ({ ...PAGE, id: blockedId(h), title: short(`Thử lại hay tự làm: "${title}" đã dừng`, 200),
    why: `${plainNote(h.detail) ?? 'Đội dựng dừng và chưa xong.'} Bấm "Thử lại" ở trang Kinh doanh để làm tiếp từ chỗ đã lưu, hoặc "Tôi tự làm" để nhận việc này.${technical({ repo: h.repo, ticket: h.ticket })}` }),
};
/** The card a state leaves behind when it moves on; `answered` is set after the card was raised. */
export const CARD_OF = { asking: askGroup, answered: askGroup, delivered: handoverId, blocked: blockedId };
