// @ts-check
// A video another machine's factory made: its file is not here, so the player and the hand-off say where it is and open the
// factory's work, and the comment to post under it is there to copy. `u` is the desk's small parts (app.js). What the
// factory said (path, comment) is its text: shown, never followed.
import * as J from './jobs-ui.js';

const openBtn = (/** @type {any} */ r, /** @type {any} */ u, /** @type {string} */ k) => (r.task ? u.btn('Mở việc của xưởng', () => J.openTask(u, r.task), { icon: 'right', k }) : null);

/** Where the file is, in words. */
export const whereText = (/** @type {any} */ r) => `File ở máy ${r.machine}, nơi xưởng dựng video. Soot không chép file giữa hai máy.`;

/** The player's place. */
export const inFrame = (/** @type {any} */ r, /** @type {any} */ u, /** @type {any} */ why) => why(u.ic('video'), `Video nằm ở máy ${r.machine}`, 'Xem và lấy file trên máy đó.', openBtn(r, u, 'pv:remote'));

/** The step "Chọn file video" of the hand-off. */
export function fileStep(/** @type {any} */ r, /** @type {any} */ u) {
  const { h, copyBtn } = u;
  return h('li', null, h('div', { class: 'grow' }, h('b', null, `Lấy file video ở máy ${r.machine}`),
    h('span', null, r.file ? `${whereText(r)} Đường dẫn trên máy đó: ${r.file}` : `${whereText(r)} ${r.unread ? 'Xưởng không ghi rõ chú thích và chỗ để file: mở việc để xem.' : 'Mở việc để xem file nằm ở đâu.'}`),
    h('div', { class: 'row' }, r.file ? copyBtn(r.file, 'Chép đường dẫn', 'cp:video') : null, openBtn(r, u, 'tk:task'))));
}

/** The comment to post under the video (the campaign's link), when the factory wrote one. */
export const commentStep = (/** @type {any} */ r, /** @type {any} */ u) => (r?.first_comment ? u.h('li', null, u.h('div', { class: 'grow' }, u.h('b', null, 'Ghim bình luận đầu'), u.h('span', null, r.first_comment), u.h('div', null, u.copyBtn(r.first_comment, 'Chép bình luận', 'cp:comment')))) : null);
