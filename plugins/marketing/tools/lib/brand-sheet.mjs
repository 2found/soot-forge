// A product's brand sheet (<product>/brand.md): what it is, how it sounds, what it never says. The person and the
// team's assistant edit those three parts; any other section somebody wrote by hand stays where it is.
import { exists, readText, writeText } from './root.mjs';

const PARTS = [['voice', 'Giọng'], ['avoid', 'Không nói']];
const head = (title) => new RegExp(`^##[ \\t]+${title}[ \\t]*$`, 'm');
/** The template's lone "- " says nothing yet. */
const said = (s) => s.split('\n').filter(l => !/^\s*[-*]?\s*$/.test(l)).join('\n').trim();

/** [start, end) of a section's words, or null. */
function span(text, title) {
  const m = head(title).exec(text);
  if (!m) return null;
  const from = m.index + m[0].length, next = /^##?[ \t]/m.exec(text.slice(from));
  return [from, next ? from + next.index : text.length];
}
/** [start, end) of the words between the title and the first section. */
function introSpan(text) {
  const h1 = /^#[ \t].*$/m.exec(text), from = h1 ? h1.index + h1[0].length : 0;
  const next = /^##[ \t]/m.exec(text.slice(from));
  return [from, next ? from + next.index : text.length];
}

/** {about, voice, avoid}: "" where nothing is said yet. */
export function readBrand(text) {
  const t = String(text ?? '').replace(/\r\n/g, '\n');
  const out = { about: said(t.slice(...introSpan(t))) };
  for (const [k, title] of PARTS) { const s = span(t, title); out[k] = s ? said(t.slice(...s)) : ''; }
  return out;
}

/** The sheet with the given parts replaced; a part left out keeps its words. */
export function writeBrand(text, name, parts) {
  let t = String(text ?? '').replace(/\r\n/g, '\n').trim() || `# ${name}`;
  if (!/^#[ \t]/m.test(t)) t = `# ${name}\n\n${t}`;
  const put = (s, body) => { t = `${t.slice(0, s[0])}\n\n${body}\n\n${t.slice(s[1])}`; };
  if (parts.about !== undefined) put(introSpan(t), parts.about);
  for (const [k, title] of PARTS) {
    if (parts[k] === undefined) continue;
    const body = parts[k] || '- ';
    const s = span(t, title);
    if (s) put(s, body); else t = `${t.trimEnd()}\n\n## ${title}\n\n${body}`;
  }
  return `${t.replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

const file = (id) => `${id}/brand.md`;
export const brandText = async (root, id) => (await exists(root, file(id)) ? readText(root, file(id), 64 * 1024) : '');
/** Writes the parts; false when the sheet already says so. */
export async function saveBrand(root, id, name, parts) {
  const before = await brandText(root, id), after = writeBrand(before, name, parts);
  if (after === before) return false;
  await writeText(root, file(id), after);
  return true;
}
