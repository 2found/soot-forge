// RELEASE.md of a repository says its git and release settings to whoever works outside the factory (Soot docs/factory-product.md,
// "RELEASE.md"). The factory reads that block and keeps the two alike, but it leaves a repository that has none alone. One press
// on the page has it written, as an item like any other: through the checks, a pull request and the next release.
import { eq, fail, insertNumbered } from './base.mjs';

export const fileTitle = place => `RELEASE.md của ${place}: ghi cài đặt git và phát hành`;

/** The block, from the settings the factory told. Addresses of environments stay out: the factory keeps what a block does not say. */
export function blockOf({ pr, settings: s }) {
  const q = v => JSON.stringify(v), line = (k, v, pad = '  ') => (v ? [`${pad}${k}: ${v}`] : []), checks = (s.check ?? '').split('\n').filter(Boolean);
  return ['---', 'delivery:', ...line('flow', s.flow), ...line('base', s.base && q(s.base)), ...line('production', s.production && q(s.production)), `  pr: ${pr}`, ...line('land', s.merge),
    ...(checks.length ? ['  check:', ...checks.map(c => `    - ${q(c)}`)] : []),
    '  release:', ...['by', 'when', ...(s.when === 'weekly' ? ['on'] : [])].flatMap(k => line(k, s[k], '    ')), ...(s.when === 'weekly' ? line('at', s.at && q(s.at), '    ') : []), ...line('tag', s.tag && q(s.tag), '    '), ...line('version', s.version, '    '), '---'].join('\n');
}

/** The item that writes it: the one under way, tried again when it stopped, else a new one. */
export async function fileItem({ store }, p) {
  if (p.folder || !p.settings.flow) fail('invalid_request', 'Chọn mã đi đường nào trước đã.');
  if (p.file) fail('stale', 'RELEASE.md có phần cài đặt rồi. Trang đã đọc lại.');
  const title = fileTitle(p.place), had = (await store.query('items', [eq('title', title)], { order: 'no', desc: true })).find(i => !['live', 'done', 'dropped'].includes(i.state));
  const detail = `Đặt đúng khối dưới đây ở đầu tệp RELEASE.md trong gốc kho, để người và agent làm ngoài xưởng theo cùng cách. Đã có khối delivery thì thay khối đó. Phần khác ở đầu tệp và toàn bộ phần chữ giữ nguyên, trừ câu nào nói khác khối này về nhánh, ai gộp hay khi nào phát hành thì sửa cho khớp. Chưa có RELEASE.md thì tạo tệp có khối này, một tiêu đề và một dòng nói bản được phát hành thế nào. Không sửa gì khác.\n\n${blockOf(p)}`;
  if (had) { if (['planned', 'stopped'].includes(had.state)) await store.update('items', had.id, { detail }); return had.ref; }
  return insertNumbered(store, 'items', 'P', { title, detail, kind: 'other', done_when: 'RELEASE.md mở đầu bằng đúng khối này.', version: null, repo: p.place, state: 'planned', source: 'person', tries: 1 });
}
