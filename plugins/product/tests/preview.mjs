// Sample data for `soot miniapps preview` and `soot miniapps check`: a shop's product over the tests' own world.
import { world, PAGE } from './world.mjs';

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
  }),
};
