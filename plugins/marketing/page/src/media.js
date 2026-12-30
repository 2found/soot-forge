// @ts-check
// Reading a file of the team's folder for the page. The host's `soot.media` reads it in ranges (chunks of at most 8 MiB,
// through the app, never a path the page chooses) and hands back one Blob; this keeps what was read as blob URLs: small
// covers in a bounded cache, and one video at a time, released when the sheet closes. Nothing here draws or fetches, so
// the page tests run it in node with a fake `soot.media`.

/** The app previews a video of at most 1 GB; a larger one is never asked for (the host refuses it too). */
export const VIDEO_CAP = 1024 ** 3;
/** Covers kept as blob URLs (each is small); the oldest is let go past this. */
const COVERS = 80;
/** Covers read at once: a list of rows must not queue the host's one bridge behind many small reads. */
const AT_ONCE = 2;

/** What the host's refusal code means for the frame the sheet draws. */
const FRAME = { not_found: 'missing', outside_root: 'refused', type_refused: 'refused', too_large: 'big' };
/** The frame state for a media error code: a refusal has its own words, anything else is "could not read". */
export const frameOf = (/** @type {any} */ code) => FRAME[code] ?? 'down';

const keyOf = (/** @type {any} */ ref) => `${ref?.root}/${ref?.path}`;
const usable = (/** @type {any} */ ref) => !!ref && typeof ref.root === 'string' && ref.root !== '' && typeof ref.path === 'string' && ref.path !== '';
const fail = (/** @type {string} */ code) => Object.assign(new Error(code), { code });

/**
 * The page's reader. `soot` is the kit's object; one without `media` (an app below bridge level 3, the page opened
 * alone) answers every read `unsupported`, and the page keeps its icon tiles and its covers-less sheet.
 * @param {any} soot
 */
export function createMedia(soot) {
  /** @type {Map<string, {state: string, url: string | null, waiters: Array<(url: string | null) => void>}>} */
  const covers = new Map();
  /** @type {Array<() => Promise<void>>} */
  const queue = [];
  let busy = 0;
  /** @type {{key: string, url: string | null, promise: Promise<any>} | null} */
  let video = null;

  const release = () => {
    if (video?.url) URL.revokeObjectURL(video.url);
    video = null;
  };
  const pump = () => {
    while (busy < AT_ONCE && queue.length) {
      busy++;
      /** @type {() => Promise<void>} */ (queue.shift())().finally(() => { busy--; pump(); });
    }
  };

  return {
    /** Whether this page's host can read files at all. */
    available: () => typeof soot?.media === 'function',
    /**
     * The cover of a row or a sheet, as a blob URL given to `done` (null when it cannot be read: the caller keeps its
     * tile). Read once per file; a repeat is answered from the cache, in the same turn.
     * @param {any} ref {root, path}
     * @param {(url: string | null) => void} done
     */
    cover(ref, done) {
      if (!usable(ref) || typeof soot?.media !== 'function') { done(null); return; }
      const key = keyOf(ref);
      const hit = covers.get(key);
      if (hit) { if (hit.state === 'wait') hit.waiters.push(done); else done(hit.url); return; }
      const entry = { state: 'wait', url: /** @type {string | null} */ (null), waiters: [done] };
      covers.set(key, entry);
      queue.push(async () => {
        try {
          const r = await soot.media(ref.path, { root: ref.root });
          entry.url = URL.createObjectURL(r.blob);
          entry.state = 'ready';
        } catch (e) {
          // A file that is not there (or never will be) stays answered; a busy host is asked again on the next draw.
          if (/** @type {any} */ (e)?.code in FRAME) entry.state = 'failed'; else covers.delete(key);
        }
        for (const fn of entry.waiters.splice(0)) fn(entry.url);
        for (const [k, c] of covers) {
          if (covers.size <= COVERS) break;
          if (c.state === 'wait') continue;
          if (c.url) URL.revokeObjectURL(c.url);
          covers.delete(k);
        }
      });
      pump();
    },
    /**
     * Read a video for playback: {url, size, type}. Rejects with `{code}`: the host's (not_found, outside_root,
     * type_refused, too_large, unavailable), `too_large` before any byte is asked for when the size is already known to
     * pass the cap, or `unsupported`. Asking for a different file lets the previous one go.
     * @param {any} ref {root, path, size?}
     * @param {(p: {loaded: number, total: number}) => void} [onprogress]
     * @returns {Promise<{url: string, size: number, type: string}>}
     */
    load(ref, onprogress) {
      if (!usable(ref)) return Promise.reject(fail('not_found'));
      const key = keyOf(ref);
      if (video?.key === key) return video.promise;
      release();
      if (typeof soot?.media !== 'function') return Promise.reject(fail('unsupported'));
      if (Number.isFinite(ref.size) && ref.size > VIDEO_CAP) return Promise.reject(fail('too_large'));
      /** @type {{key: string, url: string | null, promise: Promise<any>}} */
      const mine = { key, url: null, promise: /** @type {any} */ (null) };
      mine.promise = soot.media(ref.path, { root: ref.root, onprogress }).then((/** @type {any} */ r) => {
        if (video !== mine) throw fail('released');
        mine.url = URL.createObjectURL(r.blob);
        return { url: mine.url, size: r.size, type: r.type };
      });
      video = mine;
      mine.promise.catch(() => { if (video === mine) video = null; });
      return mine.promise;
    },
    /** Let the video go (the sheet closed, or another opened): its blob URL is revoked, the memory is the browser's again. */
    release,
  };
}
