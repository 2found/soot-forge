// The one card this plugin raises: a build the owner said yes to that never started. Every other card (a question, a
// finished build, a session that stopped) is raised by the team that keeps the goals, from the events it receives.
import { short } from './base.mjs';

const PAGE = { link: 'nest://miniapp/overview', link_label: 'Mở Kinh doanh', options: [{ id: 'seen', label: 'Đã xem', recommended: true }] };
export const unstartedId = h => `sb:unstarted:${h.handoff}`;

/** A build that never started this long gets one reminder (the id is the dedup and a closed id is never raised again). */
export const NUDGE_AFTER_MS = 2 * 3_600_000;
export function unstartedCard(h, now) {
  if (now - Date.parse(h.updated_at ?? h.created_at ?? 0) < NUDGE_AFTER_MS) return null;
  return { ...PAGE, id: unstartedId(h), title: short(`Việc "${h.title ?? h.handoff}" chưa bắt đầu dựng`, 200),
    why: `Bạn đã chọn làm nhưng phiên dựng chưa mở được (máy dựng chưa có bbs, hoặc Orca chưa chạy). Mở trang Kinh doanh và bấm "Thử lại".${h.command ? `\nChi tiết kỹ thuật: lệnh: ${h.command}` : ''}` };
}
