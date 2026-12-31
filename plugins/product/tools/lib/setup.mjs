// Whether this team and the factory can work together: the page may send, it looks by itself, and the factory listens. What is
// missing is a setting of the machine, so the page writes the request to the Lead whole and a person says yes to each card.
import { factoryTeam } from './factory.mjs';

export function setupOf({ env, factory, watching, heard }) {
  const team = env.SOOT_TEAM ?? '', to = factoryTeam(env), send = factory?.ok ?? null, parts = [];
  if (send !== true) parts.push('- Cho plugin product quyền tasks.send và tasks.read (plugin.grant).');
  if (!watching) parts.push('- Bật việc lặp từ mẫu items-watch của plugin product cho đội này: 10 phút một lần, không dùng AI.');
  if (!heard) parts.push(`- Thêm vào shares của đội này, giữ các mục đang có: ${JSON.stringify([{ name: 'product_brief', plugin: 'product', table: 'brief', with: [to] }, { name: 'product_from_factory', plugin: 'product', table: 'factory_events', with: [to], can: 'request', fields: ['kind', 'request_id', 'body', 'at'] }])}`);
  return { send, watch: watching, hear: !!heard, ask: parts.length ? `Nối đội ${team} với xưởng ${to} để tab Sản phẩm dùng được. Chưa có đội xưởng nào thì lập xưởng trước (factory.create). Xưởng ở máy khác thì đặt FACTORY_TEAM của plugin là <đội>@<máy> và dùng tên đó trong shares.\n${parts.join('\n')}` : null };
}
