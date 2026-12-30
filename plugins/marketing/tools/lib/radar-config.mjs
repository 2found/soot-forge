// The team's radar sources, read from the library on every run: `radar.json` under MARKETING_ROOT. A team template never
// re-syncs once it is installed, so the sources live in the library, where the founder or a Soot edits them and the next
// radar_read sees the change.
//
// radar.json: {"sources": [{"key", "kind"?, "url"}], "keywords"?: [..], "lang"?: "vi"|"any", "retire"?: [key, ..]}.
import { eq } from './store.mjs';
import { libraryRoot, readText } from './root.mjs';
import { publicHttps } from './radar.mjs';

const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_LIBRARY_SOURCES = 40;
/** A read that failed on this machine's network (no HTTP answer): the source is not at fault. */
export const NETWORK_ERRORS = new Set(['unreachable', 'timeout']);

/** A radar.json as {sources, keywords, lang, retire}, or {problem}. */
export function parseRadar(raw) {
  let j;
  try { j = JSON.parse(raw); } catch { return { problem: 'radar.json is not valid JSON.' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { problem: 'radar.json is an object with sources, keywords, lang and retire.' };
  const sources = [], bad = [];
  for (const s of Array.isArray(j.sources) ? j.sources.slice(0, MAX_LIBRARY_SOURCES) : []) {
    if (KEY.test(String(s?.key)) && String(s.key).length <= 48 && publicHttps(s?.url) && !sources.some(x => x.key === s.key)) sources.push({ key: s.key, kind: typeof s.kind === 'string' ? s.kind.slice(0, 24) : 'feed', url: s.url });
    else bad.push(String(s?.key ?? '?').slice(0, 48));
  }
  const words = a => (Array.isArray(a) ? a : []).map(k => String(k).trim()).filter(Boolean);
  return { sources, keywords: words(j.keywords).slice(0, 60).map(k => k.slice(0, 40)), lang: j.lang === 'vi' ? 'vi' : 'any', retire: words(j.retire).slice(0, 40).map(k => k.slice(0, 48)), ...(bad.length ? { problem: `ignored sources without a lowercase key and public https url: ${bad.join(', ')}` } : {}) };
}

/** The library's radar.json ({sources, keywords, lang, retire}, `problem` when it cannot be used whole), or null when there is none. */
export async function libraryRadar(env) {
  const lr = await libraryRoot(env);
  if (!lr.ok) return null;
  try { return parseRadar(await readText(lr.root, 'radar.json', 64 * 1024)); } catch (e) { return e.code === 'not_found' ? null : { problem: e.message }; }
}

/**
 * A listed source that was switched off only by network errors (this machine offline, a timeout: never the source's fault)
 * is armed again with its failures cleared. A source a person retired, or one an HTTP answer killed, stays off. Returns
 * the keys armed again.
 */
export async function rearmSources(store, sources) {
  const rearmed = [];
  for (const s of sources) {
    const row = await store.one('sources', [eq('key', s.key)]);
    if (!row?.disabled_at || !NETWORK_ERRORS.has(row.last_error)) continue;
    await store.update('sources', [eq('key', s.key)], { disabled_at: null, fails: 0, retry_after: null });
    rearmed.push(s.key);
  }
  return rearmed;
}
