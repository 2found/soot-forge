// Sample data for `soot miniapps preview` and `soot miniapps check`, over the desk suites' own world.
import { bundleOf, saved, world } from './desk-world.mjs';
import { slides_make } from '../tools/lib/slides.mjs';

const answers = (options, make = () => {}) => async () => {
  const w = await world({ now: Date.now(), ...options });
  await make(w);
  // Approvals and what waits for a person come from Soot itself: undefined leaves them empty.
  return ({ source, tool, input, context }) => (source && source !== 'tool' ? undefined : w.call(tool, input, context));
};
export const cases = {
  empty: answers({ hub: false }),
  full: answers({}, async w => {
    const { ref } = await saved(w);
    await w.call('publish_bundle', await bundleOf(w, ref));
  }),
  // The Video tab and the sheet of a picture post: one waits to be posted, one went out. Pictures are stand-ins.
  videos: answers({ hub: false }, async w => {
    const kit = { draw: async (_, { onNode }) => { onNode({ key: 'content', top: 0, height: 10 }); return ''; }, png: () => Buffer.alloc(8) };
    for (const [slug, title] of [['thang-12', 'Tháng 12, độc giả bầu cho truyện nào?'], ['ba-bo-ngan', 'Ba bộ ngắn đọc hết trong một tối, dành cho người mới bắt đầu đọc tiên hiệp'], ['cap-doi', 'Năm cặp đôi được nhắc nhiều nhất']]) {
      await slides_make({ channel: 'acme-video', slug, title, caption: 'Chú thích của bài, kèm vài thẻ #docsach', slides: [{ kind: 'cover', title }, { kind: 'end', title: 'Bạn chọn bộ nào?' }] }, { store: w.store, env: { ...w.env, PATH: '/nowhere' }, now: w.now, team: null }, { kit });
    }
    const made = (await w.store.query('library', [{ column: 'kind', op: 'eq', value: 'campaign' }], { limit: 20 })).filter(r => /thang-12|ba-bo-ngan/.test(r.path));
    await w.store.insert('settings', { key: 'post_orders', value: { orders: made.map((r, i) => ({ ref: r.ref, sha: 'a', n: 1, state: ['needs_you', 'failed'][i], task: 't-1', error: ['Quét mã QR ở cửa sổ TikTok trên máy này', 'TikTok chưa nhận ảnh'][i], channel: 'tiktok-acme', account: '@acme.app' })) } });
  }),
};
