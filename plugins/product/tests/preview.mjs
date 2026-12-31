// Sample data for `soot miniapps preview` and `soot miniapps check`: a shop's product over the tests' own world.
import { world, PAGE, answered } from './world.mjs';

const answers = make => async () => {
  const w = world();
  await make(w);
  return ({ tool, input }) => w.tool(tool, input, PAGE);
};
const REPO = { place: 'web', remote: 'https://git.example/shop/web', base: 'develop', production: 'main', checks: ['pnpm test'], deploy_how: 'factory', deploy_steps: 'Run ./deploy.sh', environments: [{ id: 'production', branch: 'main', url: 'https://shop.example/' }] };
export const cases = {
  empty: answers(() => {}),
  full: answers(async w => {
    await w.act({ op: 'repo_save', repo: REPO });
    const { ref: version } = await w.act({ op: 'version_add', version: { name: '1.2', goal: 'Mua nhanh hơn' } });
    const add = (title, more = {}) => w.act({ op: 'add', ...more, item: { kind: 'feature', title, repo: 'web', version, done_when: '- Khách trả được tiền', ...more.item } });
    await add('Trả tiền một chạm', { send: true });
    await add('Giỏ hàng nhớ món đã chọn khi khách đóng trang rồi mở lại trên một thiết bị khác, kể cả khi chưa đăng nhập');
    await add('Tên món bị cắt ở màn hình nhỏ', { item: { kind: 'bug' } });
    await add('Video giới thiệu bản 1.2', { item: { kind: 'video', version: undefined } });
    const settings = { flow: 'develop', base: 'develop', production: 'main', merge: 'auto', approve: 'ask', by: 'ci', when: 'manual', version: 'semver', tag: 'v' }, at = '2026-12-30T10:00:00Z';
    await w.event('release', { place: 'web', repo: 'shop/web', state: 'ready', pr: true, settings: { ...settings, check: 'pnpm test' }, live: { version: '1.1.0', at }, next: { version: '1.2.0', changes: [{ line: 'feat: trả tiền bằng mã QR' }, { line: 'fix: giỏ hàng trống sau khi tải lại' }] }, out: [{ version: '1.1.0', state: 'live', at, changes: [{ line: 'feat: tìm món' }] }] });
    await w.event('release', { place: 'api', repo: 'shop/api', state: 'failed', why: 'clone_auth', settings: { base: 'main', production: 'main', merge: 'auto' } });
    await w.event('factory', { places: ['web', 'api'] });
    await w.act({ op: 'repo_connect', source: 'https://git.example/shop/app' });
    await w.tool('items_watch');
  }),
  ready: answers(async w => {
    const { ref: version } = await w.act({ op: 'version_add', version: { name: 'Tết', goal: 'Khách đặt quà Tết và trả tiền ngay' } });
    for (const title of ['Trang quà Tết', 'Trả tiền bằng mã QR']) await w.act({ op: 'add', send: true, item: { kind: 'feature', title, version } });
    for (const t of w.f.tasks) w.f.set(answered('done', 'Xong.'), t.request_id);
    await w.tool('items_watch');
    const settings = { flow: 'develop', base: 'develop', production: 'main', merge: 'auto', approve: 'ask', by: 'ci', when: 'manual', version: 'semver', tag: 'v' }, [a, b] = w.f.tasks;
    await w.event('release', { place: 'web', settings, next: { version: '1.2.0', changes: [{ id: a.id, line: 'feat: a' }, { line: 'fix: b' }] } });
    await w.event('release', { place: 'api', settings, next: { version: '0.4.0', changes: [{ id: b.id, line: 'feat: c' }] } });
    await w.event('factory', { places: ['web', 'api'] });
    await w.tool('items_watch');
  }),
  merging: answers(async w => {
    const { ref: version } = await w.act({ op: 'version_add', version: { name: '1.3', goal: 'Khách mua lại nhanh hơn' } });
    for (const title of ['Mua lại đơn cũ', 'Nhắc khi món có hàng trở lại, gửi đúng một lần cho mỗi khách đã bấm chờ', 'Sửa giá hiện sai', 'Ghi lại lỗi trả tiền']) await w.act({ op: 'add', send: true, item: { kind: 'feature', title, version } });
    for (const t of w.f.tasks) w.f.set(answered('done', 'Xong.'), t.request_id);
    await w.tool('items_watch');
    const settings = { flow: 'trunk', base: 'main', production: 'main', merge: 'auto', approve: 'ask', by: 'ci', when: 'manual', version: 'semver', tag: 'v' }, pull = n => `https://github.com/shop/web/pull/${n}`, ids = w.f.tasks.map(t => t.id);
    await w.event('release', { place: 'web', repo: 'shop/web', pr: true, settings, works: [{ id: ids[0], state: 'open', url: pull(12) }, { id: ids[1], state: 'in', url: pull(11), commit: '4cf3af3332' }, { id: ids[2], state: 'closed', url: pull(10) }, { id: ids[3], state: 'in', commit: '0a1b2c3d4e' }] });
    await w.event('factory', { places: ['web'] });
    await w.tool('items_watch');
  }),
};
