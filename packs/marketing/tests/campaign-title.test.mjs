// A video campaign's title: never the bare folder slug when the campaign says something better (dogfood: a
// TikTok series read "Truyen tien hiep hay nhat 4 goi y dang d 1205", the brief's cut slug of a real title).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { world } from './desk-world.mjs';
import { eq } from '../tools/lib/store.mjs';
import { campaignTitle, captionHeadline, folderTitle } from '../tools/lib/campaign-title.mjs';

const BRIEF_SLUG = 'truyen-tien-hiep-hay-nhat-4-goi-y-dang-d-1205';

test('a campaign title: its own, then its source post, then the caption, then the folder name cleaned', () => {
  const source = { title: 'Truyện tiên hiệp hay nhất: 4 gợi ý đáng đọc' };
  assert.equal(campaignTitle({ title: 'Tập 1', source }, BRIEF_SLUG, 'Hook'), 'Tập 1');
  assert.equal(campaignTitle({ slug: BRIEF_SLUG, source }, BRIEF_SLUG, 'Hook'), source.title);
  assert.equal(campaignTitle({ slug: BRIEF_SLUG }, BRIEF_SLUG, '#tienhiep #truyen\nBạn từng bỏ một bộ giữa chừng? #kiemlai\nhttps://example.com/r/x'), 'Bạn từng bỏ một bộ giữa chừng?');
  assert.equal(campaignTitle({ slug: BRIEF_SLUG }, BRIEF_SLUG, null), 'Truyen tien hiep hay nhat 4 goi y dang…');
  assert.equal(campaignTitle({ title: '  ', source: { title: 7 } }, 'ep-1', ''), 'Ep 1');
  assert.equal(campaignTitle({ title: 'x'.repeat(400) }, 'ep-1', null).length, 300);
});

test('the folder fallback drops the brief\'s day and its cut word, and leaves other slugs as they read', () => {
  assert.equal(folderTitle(BRIEF_SLUG), 'Truyen tien hiep hay nhat 4 goi y dang…');
  assert.equal(folderTitle('kiem-lai-ban-co-1208'), 'Kiem lai ban co', 'a short title is whole: no ellipsis');
  assert.equal(folderTitle('mua-dong-2026'), 'Mua dong 2026', 'a year is not a day');
  assert.equal(folderTitle('ep-1'), 'Ep 1');
  assert.equal(captionHeadline('#a #b\n\n  https://x.example  \n'), '', 'hashtags and links alone say nothing');
});

test('a rescan retitles a campaign indexed by an older desk, though its campaign.json did not change', async () => {
  const w = await world({ hub: false });
  const file = join(w.root, 'channels/acme-video/campaigns/ep-1/campaign.json');
  await writeFile(file, JSON.stringify({ ...JSON.parse(await readFile(file, 'utf8')), source: { kind: 'blog-post', title: 'Một bộ hay để nghe' } }));
  await w.call('library_scan', { hub: false });
  const path = 'channels/acme-video/campaigns/ep-1/campaign.json';
  // What the desk stored before it read source.title: the folder slug as a title, same sha and meta.
  await w.store.update('library', [eq('path', path)], { title: 'Ep 1' });
  assert.equal((await w.store.one('library', [eq('path', path)])).title, 'Ep 1');
  await w.call('library_scan', { hub: false });
  const video = (await w.view({ view: 'content' })).items.find(i => i.format === 'video' && i.product === 'acme');
  assert.equal(video.title, 'Một bộ hay để nghe');
});
