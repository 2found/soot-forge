// The few cards this plugin raises itself. A question, a finished build and one that stopped are raised by the team that
// keeps the goals, from the events it receives; these are for what it cannot tell that team.
import { short } from './base.mjs';

const seen = [{ id: 'seen', label: 'Đã xem', recommended: true }];
/** The reminder an older version raised for a session that never started: only settled now. */
export const unstartedId = h => `sb:unstarted:${h.handoff}`;

/** This plugin was given no way to reach the team that keeps the goals: approved work waits there unread. */
export const RIGHTS_CARD = 'pl:rights';
export const rightsCard = (why, id = RIGHTS_CARD) => ({ id, title: 'Cấp quyền cho Cầu nối với xưởng để việc đã duyệt được dựng', options: seen, reraise_after_hours: 72,
  why: `${why} Plugin cần bốn quyền: data.read, data.insert, tasks.send và tasks.read. Không thấy hai quyền tasks thì cập nhật Soot trước. Việc bạn đã duyệt vẫn được giữ và tự chạy khi đủ quyền.` });

/** The owner took a build for themselves while the factory still works on it: only they can stop that work. */
export const bothId = b => `pl:both:${b.handoff}`;
export const bothCard = b => ({ id: bothId(b), title: short(`Đội xưởng vẫn đang làm "${b.title ?? b.handoff}"`, 200), options: seen,
  why: 'Bạn đã nhận tự làm việc này, nhưng đội xưởng chưa dừng. Mở việc đó ở đội xưởng và hủy nếu bạn không muốn hai bên cùng làm.' });
