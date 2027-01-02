// Sample data for `soot miniapps preview` and `check`: the real tools over a made-up store.
import { BRIEF, DAY, HOUR, PAGE, PERSON, world } from './world.mjs';

const answers = make => async () => { const w = await make(); return ({ tool, input }) => w.call(tool, input, PAGE); };
async function full() {
  const w = world(Date.now() - 9 * DAY);
  await w.add('card', { name: 'Thiệp mừng theo tên', why: '6 người hỏi trong một nhóm 4.000 người.' });
  await w.call('idea', { id: 'card', state: 'dropped', learned: '41 người xem, không ai hỏi giá. Họ quen dùng thiệp miễn phí.' });
  await w.add('quote', { name: 'Mẫu báo giá cho xưởng mộc', state: 'trying', url: 'https://example.com/bao-gia' });
  await w.call('step', { id: 'quote', did: 'Đưa trang lên, 212 người xem, 11 người hỏi.', next: 'Chờ người đầu tiên trả tiền.' }); w.ran(640_000); w.now += HOUR;
  await w.call('sale', { id: 'quote', ref: 'P1', amount: 99000, currency: 'VND', what: 'Một mẫu báo giá' }, PERSON);
  await w.call('sale', { id: 'quote', ref: 'P2', amount: 99000, currency: 'VND', what: 'Một mẫu báo giá' }, PERSON);
  await w.call('handover', { id: 'quote', ...BRIEF });
  await w.add('menu', { name: 'Thực đơn tuần cho bếp trường', buyer: 'Hiệu phó phụ trách bếp bán trú', why: '5 trường đăng tìm mẫu thực đơn đủ chất trong tháng 12.', state: 'trying', days: 8 });
  w.now += 8 * DAY + HOUR;
  await w.call('step', { id: 'menu', did: 'Gửi bản thử cho 2 trường, chưa ai trả lời.', next: 'Hỏi lại.' }); w.ran(1_310_000); w.now += HOUR;
  await w.add('stock', { name: 'Sổ kho qua tin nhắn', buyer: 'Chủ tiệm tạp hóa', why: '23 bình luận hỏi cách ghi kho không cần máy tính.', state: 'trying' });
  await w.call('step', { id: 'stock', did: 'Đọc 3 nhóm, ghi lại 23 câu hỏi.', url: 'https://example.com/nhom', next: 'Dựng một trang giới thiệu, xem có ai để lại câu hỏi.' }); w.ran(420_000);
  await w.add('tutor', { name: 'Đề ôn theo lỗi sai', why: '8 phụ huynh hỏi đề riêng cho con ở hai nhóm lớp.' });
  w.now = Date.now();
  return w;
}
export const cases = {
  empty: answers(async () => world(Date.now())), full: answers(full),
  first: answers(async () => { const w = world(Date.now()); await w.add('stock', { name: 'Sổ kho qua tin nhắn cho tiệm tạp hóa chưa dùng phần mềm', state: 'trying' }); w.runs = null; await w.call('step', { id: 'stock', did: 'Đọc 3 nhóm.', next: 'Dựng trang.' }); return w; }),
};
