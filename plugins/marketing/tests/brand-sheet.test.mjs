// The brand sheet: three parts the person and the team's assistant edit, everything else on the page kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { world } from './desk-world.mjs';
import { readBrand, writeBrand } from '../tools/lib/brand-sheet.mjs';

test('a part that is given replaces its words; the rest of the page stays', () => {
  const page = '# Acme\n\nCũ.\n\n## Giọng\n\n- \n\n## Bảng màu\n\nXanh.\n\n## Không nói\n\n- giá\n';
  assert.deepEqual(readBrand(page), { about: 'Cũ.', voice: '', avoid: '- giá' });
  const next = writeBrand(page, 'Acme', { voice: 'ấm\ncâu ngắn' });
  assert.equal(next, '# Acme\n\nCũ.\n\n## Giọng\n\nấm\ncâu ngắn\n\n## Bảng màu\n\nXanh.\n\n## Không nói\n\n- giá\n');
  assert.equal(writeBrand(next, 'Acme', { voice: 'ấm\ncâu ngắn' }), next, 'the same words change nothing');
  assert.deepEqual(readBrand(writeBrand(next, 'Acme', { about: 'Mới.', avoid: '' })), { about: 'Mới.', voice: 'ấm\ncâu ngắn', avoid: '' });
});

test('a page with no title or sections, or none at all, gets them', () => {
  assert.deepEqual(readBrand(writeBrand('', 'Acme', { about: 'A.', voice: 'B', avoid: 'C' })), { about: 'A.', voice: 'B', avoid: 'C' });
  const loose = writeBrand('Chỉ một câu.', 'Acme', { avoid: 'C' });
  assert.deepEqual([loose.startsWith('# Acme\n\nChỉ một câu.'), readBrand(loose).avoid], [true, 'C']);
});

test('setup writes the sheet, the library shows it, and the same words twice write once', async () => {
  const w = await world({ hub: false });
  const file = join(w.root, 'acme', 'brand.md');
  await mkdir(join(w.root, 'acme'), { recursive: true });
  await writeFile(file, '# Acme\n\nCũ.\n\n## Ghi chú\n\nGiữ.\n');
  const save = { op: 'setup', change: true, product: { id: 'acme', about: 'Truyện cho người bận.', voice: 'gần gũi', avoid: 'không hứa' } };
  const out = await w.act(save);
  assert.deepEqual([out.ok, out.files, out.replayed], [true, ['products.json', 'acme/brand.md'], undefined], JSON.stringify(out));
  assert.match(await readFile(file, 'utf8'), /^# Acme\n\nTruyện cho người bận\.\n\n## Ghi chú\n\nGiữ\.\n\n## Giọng\n\ngần gũi\n\n## Không nói\n\nkhông hứa\n$/);
  assert.equal((await w.act(save)).replayed, true);
  const d = (await w.view({ view: 'library', node: 'brand:acme' })).detail;
  assert.deepEqual([d.kind, d.product, d.about, d.voice, d.avoid], ['brand', 'acme', 'Truyện cho người bận.', 'gần gũi', 'không hứa']);
  assert.equal((await w.act({ ...save, product: { id: 'acme', voice: '## Giọng\nx' } })).error.code, 'invalid_request');
  assert.equal((await w.act({ ...save, product: { id: 'acme', voice: 'x'.repeat(1501) } })).error.code, 'invalid_request');
});
