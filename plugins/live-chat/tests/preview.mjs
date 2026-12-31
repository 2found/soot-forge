// Sample data for `soot miniapps preview` and `soot miniapps check`: a shop's desk, in the shapes of the runtime's desk
// query (Soot repository, docs/contracts/miniapp-data.md).
const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString();
const about = { me: 'operator', acts: true, labels: [{ id: 'refund', name: 'Hoàn tiền' }, { id: 'size', name: 'Đổi cỡ' }], kinds: [{ id: 'refund', title: 'Hoàn tiền', to: 'person', hours: 24 }], people: [{ id: 'operator', name: 'Chủ cửa hàng' }, { id: 'p-lan', name: 'Lan' }], teams: [{ id: 'shop', name: 'Cửa hàng' }] };
const sources = [{ id: 'web', name: 'Cửa hàng giày', channel: 'web' }, { id: 'zalo', channel: 'zalo' }];

const guest = (id, name, next, more = {}) => ({ id, name, channels: ['web'], sources: ['web'], next, labels: [], matters_open: 0, chat: `c-${id}`, chats: 1, last: 'Cảm ơn shop.', at: next.since, ...more });
const people = () => [
  guest('mai', 'Mai', { step: 'person', holders: ['person'], since: ago(35) }, { labels: ['refund'], matters_open: 1, wants: 'Hoàn tiền: Hoàn 450.000 đồng cho đơn 214', due: ago(-300), last: 'Đơn 214 của mình bị trừ tiền hai lần.' }),
  guest('hung', 'Hùng', { step: 'person', holders: ['p-lan'], since: ago(200) }, { matters_open: 1, wants: 'Đổi đôi cỡ 42 sang 43', due: ago(20), last: 'Shop đổi giúp mình cỡ 43 nhé.' }),
  guest('khach', '', { step: 'person', holders: [], since: ago(8) }, { channels: ['zalo'], sources: ['zalo'], flag: { reason: 'Khách nói sẽ đánh giá xấu', by: 'operator', at: ago(5) }, last: 'Mình chờ từ hôm qua tới giờ chưa ai trả lời, đôi giày đã đặt có còn giao đúng hẹn cuối tuần này không?' }),
  guest('thu', 'Thu', { step: 'visitor', holders: [], since: ago(1500) }),
];
const matter = (task, title, more = {}) => ({ task, title, status: 'todo', assignee: 'person', chats: ['c-mai'], since: ago(35), ...more });
const threads = { mai: [matter('t-1', 'Hoàn tiền: Hoàn 450.000 đồng cho đơn 214', { due: ago(-300), summary: 'Khách bị trừ tiền hai lần, đã có ảnh sao kê.' }), matter('t-0', 'Gửi lại hoá đơn', { status: 'done', ended_at: ago(20), result: 'Đã gửi qua email.' })] };
const line = (id, chat, from, minutes, text) => ({ id, chat, from, text, at: ago(minutes) });

function desk(guests, input) {
  const { read = 'guests', guest: id, state = 'open', search = '' } = input.args ?? {};
  const row = guests.find(g => g.id === id);
  switch (read) {
    case 'about': return about;
    case 'guests': {
      const found = state === 'done' ? [] : guests.filter(g => `${g.name} ${g.last}`.toLowerCase().includes(search.toLowerCase()));
      return { guests: found, total: found.length, open: guests.length, done: 0, sources, ...(state === 'done' ? { labels: {} } : {}) };
    }
    case 'guest': return { ...row, ways: [{ id: `w-${id}`, channel: row.channels[0], name: row.name, proof: 'none', seen_at: row.at }], matters: threads[id] ?? [],
      threads: [{ id: row.chat, channel: row.channels[0], source: row.sources[0], last: row.last, at: row.at, step: row.next.step, labels: row.labels, flag: row.flag, revision: 1 }] };
    case 'lines': return { more: false, lines: [line(1, row.chat, 'visitor', 50, 'Chào shop.'), line(2, row.chat, 'assistant', 49, 'Chào bạn, mình giúp gì được cho bạn?'), line(3, row.chat, 'visitor', 35, row.last)] };
  }
  throw Object.assign(new Error(`no read ${read}`), { code: 'query_invalid' });
}
const answers = guests => () => ({ mode, input }) => (mode === 'view' ? desk(guests, input) : {});
export const cases = { empty: answers([]), full: answers(people()) };
