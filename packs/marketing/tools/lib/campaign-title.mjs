// A video campaign's title as the founder reads it. A campaign folder is a slug
// without diacritics ("truyen-tien-hiep-hay-nhat-4-goi-y-dang-d-1205": brief.mjs
// names it <title slug cut at 40>-<MMDD>), so the folder name is the last
// resort: campaign.json's own title, then the title of the source the video was
// made from (mvf's `source.title`), then the first line of the delivered TikTok
// caption, and only then the folder name, cleaned.

const MAX = 300;
/** brief.mjs cuts a title slug at this many characters before the date. */
const BRIEF_CUT = 40;

/** A campaign folder name as a title: "hook-test-1" reads "Hook test 1" (the founder never sees a bare slug). */
export const slugTitle = (slug) => { const w = String(slug ?? '').replace(/[-_]+/g, ' ').trim(); return w ? w[0].toUpperCase() + w.slice(1) : String(slug ?? ''); };

const line = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** The caption's first line that says something: not a link, not only hashtags; trailing hashtags and links dropped. */
export function captionHeadline(caption) {
  for (const raw of String(caption ?? '').split('\n')) {
    const text = line(raw.replace(/https?:\/\/\S+/g, '').replace(/(?:^|\s)#[^\s#]+/g, ' '));
    if (/[\p{L}\p{N}]/u.test(text)) return text;
  }
  return '';
}

/**
 * The folder name cleaned: the brief's trailing day ("-1205") goes, and a slug cut at the brief's limit loses its
 * last, probably cut, word and ends with "…". Diacritics cannot come back.
 */
export function folderTitle(folder) {
  const name = String(folder ?? '');
  const m = /^(.+)-(\d{2})(\d{2})$/.exec(name);
  const dated = m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31;
  let base = dated ? m[1] : name;
  let cut = false;
  if (dated && base.length === BRIEF_CUT && base.includes('-')) { base = base.slice(0, base.lastIndexOf('-')); cut = true; }
  const title = slugTitle(base);
  return cut ? `${title}…` : title;
}

/** The title of one campaign from its campaign.json, folder name and delivered TikTok caption (or null). */
export function campaignTitle(json, folder, caption) {
  const title = line(json?.title) || line(json?.source?.title) || captionHeadline(caption) || folderTitle(json?.slug || folder);
  return title.slice(0, MAX);
}
