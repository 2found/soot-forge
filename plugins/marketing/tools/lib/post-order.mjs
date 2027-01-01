// "Đăng giúp tôi": one order to post one finished episode, given by the person on the desk. The order says what goes out
// and the rules that keep one post one post; whoever takes it (a factory: a coding agent with a browser on this machine)
// chooses how: an API it has, or the browser. The plugin never learns a site's buttons, so a new way to post, or a site
// that changes its page, changes nothing here. What comes back is a link, or why not.
//   - Pressed on the desk only: the press is the approval to publish these very files and words.
//   - The same files and words are one request to the runtime, so a lost answer or a second press never posts twice. Only an
//     order that ended without a post may be given again.
//   - `followOrders` (each library_scan, no model) reads the answer: a link is recorded as if the person had pasted it.
import { createHash } from 'node:crypto';
import { stat } from 'node:fs/promises';
import { eq, fail } from './store.mjs';
import { setSetting } from './ops.mjs';
import { libraryRoot, resolveInside } from './root.mjs';
import { gather } from './desk.mjs';
import { channelOf, accountsOf } from './video-posted.mjs';
import { factoryAddress } from './factory-send.mjs';
import { sendTask, readTask, standingOf, isRemote } from './factory-task.mjs';

/** The link an answer carries, per place. */
const LINK = { tiktok: /https:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9._]{1,30}\/(?:video|photo)\/\d{5,25}/ };
/** Where a person sees the account's posts without guessing: the order has the sender look there first. */
const LOOK = { tiktok: 'https://www.tiktok.com/tiktokstudio/content' };
const START = { tiktok: 'https://www.tiktok.com/tiktokstudio/upload' };
const DEFAULT_TO = 'team:factory';
const KEEP = 60;
const OPEN = ['sending', 'running', 'needs_you'];
const iso = (ms) => new Date(ms).toISOString();

export const readOrders = async (store) => (await store.one('settings', [eq('key', 'post_orders')]))?.value?.orders ?? [];
export const orderOf = (orders, ref) => orders.find(o => o.ref === ref) ?? null;
async function save(store, order) {
  const rest = (await readOrders(store)).filter(o => o.ref !== order.ref);
  await setSetting(store, 'post_orders', { orders: [order, ...rest].slice(0, KEEP) });
  return order;
}

/** What the sender reads. Words of this plugin only, but for the caption, which it is told to take from its file. */
export function orderText({ platform, account, profile, folder, pictures, video, caption }) {
  const media = pictures.length
    ? [`- ${pictures.join(', ')}: ${pictures.length} ảnh, đăng đúng thứ tự này thành một bài nhiều ảnh.`, ...(video ? [`- ${video}: chỉ dùng khi trang không nhận ảnh; nói rõ trong câu trả lời.`] : [])]
    : [`- ${video}: video cần đăng.`];
  return [
    `Đăng MỘT bài lên ${platform} bằng tài khoản ${account}. Chủ đã bấm duyệt đúng bài này và cho đăng công khai. Việc này không cần kho mã, không cần kế hoạch, không sửa tệp nào trong thư mục bài.`,
    ['THƯ MỤC BÀI: ' + folder, ...media, ...(caption ? [`- ${caption}: chú thích, dùng nguyên văn.`] : [])].join('\n'),
    ['CÁCH LÀM: bạn tự chọn. Có sẵn đường đăng bằng API cho tài khoản này thì dùng. Không có thì dùng trình duyệt:',
      `- Tài khoản này là kết nối trình duyệt "${profile}" của Soot. Việc của bạn có lệnh mở kết nối đó (soot factory browser) thì dùng lệnh ấy, chủ đã đăng nhập sẵn ở đó.`,
      `- Không có lệnh đó: agent-browser, cửa sổ thật (--headed), luôn với --session post-${profile} --profile "$HOME/.soot-browser/${profile}" để lần sau không phải đăng nhập lại. Bắt đầu ở ${START[platform]}.`,
      '- Không dùng trình duyệt của chủ, không đọc hay chép cookie từ hồ sơ trình duyệt nào khác.'].join('\n'),
    ['LUẬT',
      `1. Chưa đăng nhập, hoặc không phải ${account}: không gõ mật khẩu, không giải captcha. Đưa cửa sổ đăng nhập lên trước (ưu tiên mã QR) và chờ chủ đăng nhập tới 5 phút ngay trong lượt này. Chưa được thì trả lời outcome: needs_input.`,
      `2. Trước khi bấm Đăng, xem danh sách bài của tài khoản (${LOOK[platform]}). Bài này đã có thì không đăng nữa, trả link của nó.`,
      '3. Bấm Đăng đúng một lần. Bài mới có thể hiện chậm vài phút hoặc ghi "đang xét duyệt": tải lại danh sách mà xem, không bấm lại.',
      '4. Ai xem được: mọi người. Không thêm nhạc có bản quyền, không bật nhãn nội dung AI.',
      '5. Chỉ làm đúng bài này: không xoá, sửa bài khác, trả lời bình luận hay đổi cài đặt tài khoản.'].join('\n'),
    'TRẢ LỜI: một dòng "url: <link bài đã đăng>", hoặc "reason: <vì sao chưa đăng, chủ cần làm gì>". Không chắc bài đã lên hay chưa thì nói đúng như vậy.',
  ].join('\n\n');
}

/** page_action post_out {ref, channel?}: {ok, op, ref, order}. */
export async function postOut(input, deps) {
  const { store, env, now, fetch: fetchImpl } = deps;
  if (!deps.page) fail('owner_only', 'Chỉ chủ bàn Marketing cho đăng bài, ngay trên bàn.');
  const was = orderOf(await readOrders(store), input.ref);
  if (was && ['running', 'needs_you'].includes(was.state)) return { ok: true, op: 'post_out', ref: input.ref, order: was, already: true };
  if (was?.state === 'unclear') fail('conflict', 'Lần trước chưa rõ bài đã lên hay chưa. Xem trên kênh, rồi dán link hoặc đăng tay.');
  const W = await gather(deps, { hub: false });
  const it = W.items.find(i => i.ref === input.ref && i.format === 'video');
  if (!it) fail('not_found', `Không có video ${input.ref}.`);
  if (it.state !== 'handoff') fail('conflict', 'Video này không chờ đăng.');
  const lr = await libraryRoot(env);
  const tk = it.video?.tiktok, files = [...(tk?.pictures ?? []), ...(tk?.file ? [tk.file] : [])];
  if (!lr.ok || it.video?.remote || !files.length) fail('conflict', 'File của video không nằm trên máy này nên chưa nhờ đăng được.');
  // A folder that belongs to no one account: the person says which, by pressing that account's button.
  const picked = input.channel ? accountsOf(W).find(c => c.key === input.channel) : null;
  const to = picked ? { channel: picked.key, account: picked.account } : channelOf(W, it), platform = 'tiktok';
  if (!to?.account) fail('no_account', 'Chưa biết đăng lên tài khoản nào. Thêm tài khoản ở Kênh đăng.');
  const sizes = await Promise.all(files.map(async f => `${f}:${(await stat(await resolveInside(lr.root, f))).size}`));
  const sha = createHash('sha256').update(JSON.stringify([to.channel, sizes, tk.caption ?? ''])).digest('hex').slice(0, 12);
  const folder = files[0].split('/').slice(0, -1).join('/'), name = (f) => f.slice(folder.length + 1);
  const given = await factoryAddress(store), team = given && !isRemote(given) ? given : DEFAULT_TO;
  // The same files and words while nobody knows whether the first request arrived: the same request again.
  if (was?.state === 'sending' && was.sha !== sha) fail('conflict', 'Bài đã đổi sau một lần gửi chưa rõ kết quả. Xem trên kênh, rồi dán link hoặc đăng tay.');
  const same = was?.sha === sha, n = same ? was.n + (was.state === 'sending' ? 0 : 1) : 1;
  const order = { ref: it.ref, sha, n, to: team, channel: to.channel, account: to.account, platform, title: it.title, state: 'sending', at: iso(now) };
  await save(store, order);
  const sent = await sendTask(env, fetchImpl, {
    to: team, title: `Đăng bài: ${it.title}`.slice(0, 180), request_id: `post-${it.ref}-${sha}-${n}`, guest: false,
    detail: orderText({ platform, account: to.account, profile: to.channel, folder: await resolveInside(lr.root, folder), pictures: (tk.pictures ?? []).map(name), video: tk.file && tk.file.startsWith(`${folder}/`) ? name(tk.file) : null, caption: tk.caption ? 'caption.txt' : null }),
  });
  if (sent.ok) return { ok: true, op: 'post_out', ref: it.ref, order: await save(store, { ...order, state: 'running', task: sent.task }) };
  if (!sent.unsure) await save(store, { ...order, state: 'failed', error: sent.why });
  const why = { no_grant: 'Máy này chưa cho Marketing gửi việc. Mở quyền đó trong phần cài đặt plugin Marketing.', mail_unknown_target: 'Không thấy xưởng nào trên máy này để nhờ đăng.', address_unknown: 'Không thấy xưởng nào trên máy này để nhờ đăng.' }[sent.why];
  return fail(sent.unsure ? 'unsure' : 'not_sent', why ?? (sent.unsure ? 'Chưa rõ xưởng đã nhận việc chưa. Bấm lại: cùng một bài không bị đăng hai lần.' : `Xưởng chưa nhận việc (${sent.why}).`));
}

/** Reads the open orders' answers. `confirm` records a link (actions.mjs). {posted, stopped, waiting}. */
export async function followOrders(deps, confirm) {
  const { store, env, now, fetch: fetchImpl } = deps, out = { posted: [], stopped: [], waiting: [] };
  for (const o of (await readOrders(store)).filter(x => OPEN.includes(x.state) && x.task)) {
    const r = await readTask(env, fetchImpl, o.task);
    if (!r.ok) continue;
    const s = standingOf(r.task), words = String(r.task.reply?.summary ?? ''), url = LINK[o.platform]?.exec(words)?.[0] ?? null;
    if (s.phase === 'done' && url) {
      const res = await confirm({ ref: o.ref, outcome: 'posted', url }, deps).catch(e => ({ error: e.message }));
      if (res.error) { await save(store, { ...o, state: 'unclear', url, error: res.error }); out.stopped.push(o.ref); continue; }
      await save(store, { ...o, state: 'posted', url, ended_at: s.ended_at ?? iso(now) });
      out.posted.push({ ref: o.ref, title: o.title, url });
    } else if (s.phase === 'done' || s.phase === 'failed' || s.phase === 'canceled') {
      // Said to be done with no link, or ended after a press nobody is sure of: a person looks before anything is sent again.
      const none = s.phase !== 'done' && /^\W*(?:outcome:\s*\w+\W+)?reason:/im.test(words);
      await save(store, { ...o, state: none ? 'failed' : 'unclear', error: s.error ?? (words.replace(/\s+/g, ' ').trim().slice(0, 300) || s.reason || null), ended_at: s.ended_at ?? iso(now) });
      out.stopped.push(o.ref);
    } else {
      const state = s.phase === 'needs_you' ? 'needs_you' : 'running', error = state === 'needs_you' ? s.question?.missing ?? null : null;
      if (state !== o.state || (o.error ?? null) !== error) await save(store, { ...o, state, error });
      out.waiting.push(o.ref);
    }
  }
  return out;
}
