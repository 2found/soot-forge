// Video posts from a 2build marketing-video (mvf) campaign folder (design §8,
// lead direction 2026-11-08). mvf makes the video; this only reads what it left
// on disk — the pretest decision, the delivery files and their QA — and turns
// them into `assets` rows and one `kind:"video"` draft per channel. A render
// failure or a hook under the pretest bar stays a draft with the reason; the
// guard rule below keeps it out of the queue at check and claim.
import { randomBytes } from 'node:crypto';
import { dirname, basename } from 'node:path';
import { fail, eq, isNull } from './store.mjs';
import { platformOf } from './guard.mjs';
import { postChannel, getSettings, hashOf, postAssets, STATE_LABEL } from './ops.mjs';
import { runningTiktok } from './campaign.mjs';
import { recordEnd, factoryJob } from './video-jobs.mjs';
import { takeCampaign } from './video-take.mjs';
import { readCovers } from './video-covers.mjs';
import { clean, rootReader, campaignIn, deliveries, pickDelivery } from './video-root.mjs';

export const VIDEO_PLATFORMS = ['x', 'facebook', 'tiktok'];
export const POSTER_MAX = 200 * 1024; // the data URI, not the file
export const DEFAULT_BAR = 35; // % of the simulated panel that would keep watching
/** Panels that score a hook with simulated readers; a Micro Fish round also needs its judge numbers. */
const PANELS = ['simulated-panel', 'micro-fish'];

// ---------- mvf's artifacts ----------

const hookText = (script, id) => {
  if (!script) return null;
  if (id === 'H1') { const b = (script.beats ?? []).find(x => x.role === 'hook') ?? script.beats?.[0]; return (b?.onscreen || b?.vo || '').trim() || null; }
  const v = (script.variants ?? []).find(x => x.id === id);
  return (v?.onscreen || v?.vo || '').trim() || null;
};

/** Micro Fish's judged candidates of a script: each hook with the share that would keep watching. */
const judgedHooks = (judge, sid, script) => Object.values(judge?.stimuli ?? {}).filter(x => x?.kind === 'candidate' && String(x.id).startsWith(`${sid}/`)).map(x => {
  const id = String(x.id).split('/')[1];
  return { id, text: hookText(script, id), score: typeof (x.watch_pct ?? x.watch_through) === 'number' ? Math.round(x.watch_pct ?? x.watch_through) : null, intent_top2: x.intent_top2 ?? null, n: x.n ?? null };
});
/** An agent panel's candidates of a script, in the order its first reader ranked them (no score, only a rank). */
const rankedHooks = (decision, sid, script) => {
  const ranks = Object.values(decision.feed?.ranks ?? {}).find(Array.isArray) ?? [];
  const ids = [...new Set([...ranks, decision.winner].filter(x => typeof x === 'string' && x.startsWith(`${sid}/`)).map(x => x.split('/')[1]))];
  return ids.map((id, i) => ({ id, text: hookText(script, id), score: null, rank: i + 1, intent_top2: null, n: Object.keys(decision.feed?.ranks ?? {}).length || null }));
};

/** The latest pretest round: its decision and, when Micro Fish ran, the judged numbers per hook. */
export async function readPretest(ws, dir, sid, script, bar) {
  const rounds = await ws.dirs(`${dir}/06-pretest`);
  let best = null;
  for (const r of rounds) {
    const d = await ws.json(`${dir}/06-pretest/${r}/decision.json`);
    if (!d) continue;
    const key = `${d.decided_at ?? ''}|${r}`;
    if (!best || key > best.key) best = { key, round: r, decision: d };
  }
  if (!best) return { passed: false, bar, method: null, hooks: [], reason: 'Chưa thử câu mở đầu với Micro Fish; vẫn là nháp.' };
  const { decision, round } = best;
  const judge = await ws.json(`${dir}/06-pretest/${round}/microfish/judge.json`);
  const winner = typeof decision.winner === 'string' && decision.winner.includes('/') ? decision.winner : null;
  const agent = decision.method === 'agent-panel';
  const hooks = (agent ? rankedHooks(decision, sid, script) : judgedHooks(judge, sid, script)).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const chosen = winner?.startsWith(`${sid}/`) ? winner.split('/')[1] : null;
  for (const h of hooks) h.chosen = h.id === chosen;
  const top = hooks.find(h => h.chosen) ?? null;
  const out = { round, method: decision.method ?? null, sim: judge?.sim ?? decision.sim ?? null, n: hooks.find(h => h.n)?.n ?? null, bar, chosen, hooks, caveat: judge?.caveat ?? decision.caveat ?? null };
  // A fresh-context agent panel has no watch-through number: its winner and evidence are the pretest (mvf's own gate for a run without Micro Fish).
  if (agent) return chosen ? { ...out, passed: true, reason: null } : { ...out, passed: false, reason: winner ? `Panel chọn kịch bản khác (${winner}); video này vẫn là nháp.` : 'Panel chưa chọn câu mở đầu; vẫn là nháp.' };
  if (!PANELS.includes(decision.method) || !judge) return { ...out, passed: false, reason: 'Chưa thử câu mở đầu với Micro Fish (cần một vòng panel mô phỏng); vẫn là nháp.' };
  if (!chosen) return { ...out, passed: false, reason: winner ? `Micro Fish chọn kịch bản khác (${winner}); video này vẫn là nháp.` : 'Micro Fish không tách được câu mở đầu khỏi bản đối chứng; vẫn là nháp.' };
  if (top?.score == null || top.score < bar) {
    const bestScore = Math.max(...hooks.map(h => h.score ?? 0), 0);
    return { ...out, passed: false, reason: `Câu tốt nhất chỉ ${bestScore}% muốn xem tiếp (cần ≥ ${bar}%). Vẫn là nháp.` };
  }
  return { ...out, passed: true, reason: null };
}

const firstFail = items => (items ?? []).find(i => i?.level === 'FAIL')?.msg ?? null;
const durationOf = items => { for (const i of items ?? []) { const m = /(\d+(?:\.\d+)?)s\b/.exec(i?.code === 'Q0' ? i.msg : ''); if (m) return Number(m[1]); } return null; };

/** One platform's delivered files, or why there are none. */
async function readPlatform(ws, dir, delivery, platform) {
  const f = delivery?.files?.[platform];
  if (!f?.video) return { error: `mvf chưa xuất tệp cho ${platform}.` };
  const video = String(f.video).startsWith(`${dir}/`) ? f.video : `${dir}/${f.video}`;
  if (f.fails) return { error: `Kiểm tra tệp ${platform} báo lỗi: ${firstFail(f.qa) ?? `${f.fails} lỗi`}.` };
  const sum = await ws.sha256(video);
  if (!sum) return { error: `Không thấy tệp video ${basename(video)}.` };
  const folder = dirname(video);
  const captions = await ws.text(`${folder}/captions.srt`, 64 * 1024);
  let poster = null;
  for (const name of ['cover.jpg', 'contact.jpg']) {
    const b = await ws.bytes(`${folder}/${name}`, POSTER_MAX);
    if (!b || b[0] !== 0xff || b[1] !== 0xd8) continue;
    const uri = 'data:image/jpeg;base64,' + b.toString('base64');
    if (uri.length <= POSTER_MAX) { poster = { path: `${folder}/${name}`, data_uri: uri }; break; }
  }
  // X's post.txt carries the thread as "[reply n]" paragraphs; the post is the first one.
  const copy = (await ws.text(`${folder}/post.txt`, 16 * 1024))?.split(/\n\n\[reply \d+\]/)[0] ?? (await ws.text(`${folder}/caption.txt`, 16 * 1024));
  const ai = delivery.ai_disclosure?.[platform] ?? (delivery.ai_disclosure?.photoreal ? 'ON' : 'off');
  const covers = await readCovers(ws, dir, folder, f);
  return { video, ...sum, captions, poster, covers, copy: copy?.trim() || null, duration_s: durationOf(f.qa), ai_label: ai === 'ON' };
}

// ---------- the tool ----------

const assetRef = () => 'A-' + randomBytes(5).toString('hex').toUpperCase();

/** Parse SRT into at most `max` cues for the page. */
export function srtCues(text, max = 40) {
  const out = [];
  for (const block of String(text ?? '').replace(/\r/g, '').split(/\n\n+/)) {
    const lines = block.trim().split('\n');
    const i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) continue;
    const [start, end] = lines[i].split('-->').map(s => s.trim().replace(',', '.'));
    out.push({ start, end, text: lines.slice(i + 1).join(' ').trim() });
    if (out.length >= max) break;
  }
  return out;
}

/** The keys of a session's result that video_import reads (its own parameters, less job, result and notify). */
const IMPORT_KEYS = ['request_id', 'campaign', 'script', 'hook', 'canvas', 'channels', 'parent', 'title', 'error'];

/**
 * `video_import`: the finished video as drafts, and the ledger's end of the job (video-jobs.mjs). For a video the factory
 * made it takes {request_id, files} or {request_id, error} (importHanded). For claude-code it takes the
 * session's result itself (claude-code_watch emit "result", or a Soot's call) or watch's emit "job" answer: {job, result}
 * on success, {job, notify} when the job failed. A failed job is recorded with its reason and the session's last words,
 * then answered {ok: false, notify: true, error: "job_failed: …"} so the chain fails loudly and wakes the Soot.
 */
export async function video_import(input, deps) {
  const { store, now } = deps;
  if (input.job === undefined) {
    const sent = await factoryJob(store, now, input.request_id);
    if (sent) return importHanded(input, deps, sent);
    if (input.files !== undefined) fail('not_found', `Không có video nào gửi xưởng mang request_id ${String(input.request_id ?? '').slice(0, 31)}: lấy đúng request_id video_brief đã trả.`);
    return importOrRecord(input, deps, null);
  }
  const job = input.job;
  if (!job || typeof job !== 'object' || Array.isArray(job)) fail('invalid_request', 'job is the job claude-code_watch answered.');
  const extra = Object.keys(input).filter(k => !['job', 'result', 'notify'].includes(k));
  if (extra.length) fail('invalid_request', `With job, video_import takes only job and result (and notify); not ${extra.join(', ')}.`);
  const why = typeof job.error === 'string' && job.error.trim() ? job.error.trim()
    : job.state && job.state !== 'done' ? job.state : !input.result || typeof input.result !== 'object' || Array.isArray(input.result) ? 'the job left no result' : null;
  if (why) {
    await recordEnd(store, now, { job, state: 'failed', error: why });
    return { ok: false, notify: true, error: `job_failed: Claude Code job ${String(job.key ?? job.id ?? '').slice(0, 64)} ${String(job.state ?? 'failed').slice(0, 16)}: ${why.replace(/\s+/g, ' ').slice(0, 300)}`,
      job: { id: job.id ?? null, key: job.key ?? null, state: job.state ?? 'failed' } };
  }
  const unknown = Object.keys(input.result).filter(k => !IMPORT_KEYS.includes(k));
  if (unknown.length) {
    await recordEnd(store, now, { job, state: 'failed', error: `result has fields video_import does not take: ${unknown.join(', ')}` });
    fail('invalid_request', `The job's result has fields video_import does not take: ${unknown.join(', ')}.`);
  }
  return importOrRecord(input.result, deps, job);
}

/**
 * A video the factory made: `files` is the folder `storage` pull answered, copied to the brief's own campaign folder; with
 * no `files` the factory left it there itself. Channels and source are the brief's. `error` is the factory's word that
 * there is no video. A refusal here (nothing pulled, a wrong folder, no grant) records no end: the video may well exist.
 */
async function importHanded(input, deps, sent) {
  const { store, now, env } = deps;
  let error = typeof input.error === 'string' && input.error.trim() ? input.error.trim() : null;
  if (!error && input.files !== undefined) error = (await takeCampaign({ env, files: input.files, to: sent.campaign, request_id: sent.request_id })).error ?? null;
  if (error) {
    const end = await recordEnd(store, now, { request_id: sent.request_id, state: 'failed', error });
    return { ok: true, state: 'failed', key: sent.key, error: end.error, retry: !!end.retry, next: end.retry ? 'video_brief sẽ đưa lại nguồn này thành đề bài mới, một lần.' : 'Không dựng lại nguồn này nữa.' };
  }
  if (input.files === undefined && !(await (await rootReader(env)).stat(`${sent.campaign}/campaign.json`))) fail('not_found', `Chưa có video ở ${sent.campaign}: lấy tệp trong câu trả lời của xưởng về bằng storage op pull, rồi truyền thư mục đó vào files.`);
  const { script, hook, canvas, title } = input;
  const out = await importVideo({ request_id: sent.request_id, campaign: sent.campaign, channels: input.channels ?? sent.channels, parent: sent.parent, script, hook, canvas, title }, deps);
  await recordEnd(store, now, { request_id: sent.request_id, state: 'done', posts: out.posts.map(p => p.id) });
  return out;
}

/** The import, with the ledger's end: done (the drafts it made), or failed when mvf's FAIL line came back or it refused. */
async function importOrRecord(input, deps, job) {
  const { store, now } = deps;
  let out;
  try { out = await importVideo(input, deps); }
  catch (e) { await recordEnd(store, now, { job, request_id: input.request_id, state: 'failed', error: e?.message ?? 'import failed' }).catch(() => {}); throw e; }
  const failed = typeof input.error === 'string' && input.error.trim();
  await recordEnd(store, now, { job, request_id: input.request_id, state: failed ? 'failed' : 'done', error: failed || null, posts: out.posts.map(p => p.id) });
  return out;
}

/** The mvf campaign at `campaign` → assets + one video draft per channel. */
async function importVideo(input, deps) {
  const { store, env, soot, now } = deps;
  const { request_id, channels, parent, error } = input;
  // Each channel's draft is keyed `<request_id>:<channel>`, which must fit 64 characters.
  if (typeof request_id !== 'string' || !request_id || request_id.length > 31) fail('invalid_request', 'request_id is 1–31 characters.');
  clean(input.campaign, 'campaign');
  if (!Array.isArray(channels) || !channels.length || channels.length > 4) fail('invalid_request', 'channels lists 1–4 channels.');
  const chans = [];
  for (const key of channels) {
    const ch = await postChannel(store, key);
    const platform = platformOf(ch.key);
    if (!VIDEO_PLATFORMS.includes(platform)) fail('invalid_request', `Video đăng tự động trên X, Facebook và TikTok (kênh tiktok-<tài khoản>); ${key} là kênh khác.`);
    chans.push({ ch, platform });
  }
  const ws = await rootReader(env);
  const campaign = await campaignIn(ws, input.campaign);
  const camp = await ws.json(`${campaign}/campaign.json`);
  if (!camp) fail('not_found', `Không thấy ${campaign}/campaign.json (thư mục chiến dịch mvf, tính từ MARKETING_ROOT).`);
  const settings = await getSettings(store);
  const bar = Number.isFinite(settings.video_pretest_bar) ? settings.video_pretest_bar : DEFAULT_BAR;
  // The script and hook: the caller's, else the pretest winner, else the first script mvf delivered.
  const made = await deliveries(ws, campaign);
  let sid = input.script ?? null;
  if (!sid) {
    for (const r of (await ws.dirs(`${campaign}/06-pretest`)).reverse()) {
      const d = await ws.json(`${campaign}/06-pretest/${r}/decision.json`);
      if (typeof d?.winner === 'string' && d.winner.includes('/')) { sid = d.winner.split('/')[0]; break; }
    }
  }
  sid ??= made[0]?.script ?? null;
  if (!sid || !/^[A-Za-z0-9_-]{1,80}$/.test(sid)) fail('invalid_request', 'Không xác định được kịch bản (script); truyền script.');
  const script = await ws.json(`${campaign}/05-scripts/${sid}.json`);
  const pretest = await readPretest(ws, campaign, sid, script, bar);
  const canvas = input.canvas ?? '9x16';
  if (!/^[0-9]{1,2}x[0-9]{1,2}$/.test(canvas)) fail('invalid_request', 'canvas is like 9x16.');
  // mvf renders one video per script and canvas: 08-delivery/<sid>-<canvas>/delivery.json names its script, hook and canvas
  // (older runs: 08-delivery/<sid>/<canvas>/ and, from v1.119, 08-delivery/<sid>/<hook>/<canvas>/).
  let hook = input.hook ?? pretest.chosen ?? script?.hook ?? 'H1';
  if (!/^H[0-9]{1,2}$/.test(hook)) fail('invalid_request', 'hook is H1, H2, …');
  const found = pickDelivery(made, { script: sid, canvas, hook });
  const delivery = found?.delivery ?? null;
  if (/^H[0-9]{1,2}$/.test(delivery?.hook ?? '')) hook = delivery.hook;
  // The pretest judged the hook mvf rendered; a different one has no score.
  if (pretest.passed && pretest.chosen !== hook) Object.assign(pretest, { passed: false, reason: `Video dựng câu mở đầu ${hook}, nhưng Micro Fish chọn ${pretest.chosen}; vẫn là nháp.` });
  const title = String(input.title ?? script?.spine?.question ?? camp.product ?? sid).slice(0, 200);
  const key = `${campaign}#${sid}/${hook}/${canvas}`;
  const out = [];
  // A TikTok video goes out with the running campaign's TikTok link (its short link, utm_source=tiktok) unless the caption already holds it.
  const tiktok = chans.some(c => c.platform === 'tiktok') ? await runningTiktok(store, now) : null;
  for (const { ch, platform } of chans) {
    let hold = null, reason = null, files = null;
    if (typeof error === 'string' && error.trim()) { hold = 'render_failed'; reason = `Dựng video lỗi: ${error.trim().slice(0, 300)}. Vẫn là nháp.`; }
    else if (!delivery) { hold = 'render_failed'; reason = `Chưa có video đã dựng (${sid}/${hook}); mvf export chưa xong. Vẫn là nháp.`; }
    else if (delivery.draft) { hold = 'render_failed'; reason = 'Bản dựng là bản nháp (--draft); cần xuất bản đầy đủ. Vẫn là nháp.'; }
    else {
      files = await readPlatform(ws, campaign, delivery, platform);
      if (files.error) { hold = 'render_failed'; reason = `${files.error} Vẫn là nháp.`; files = null; }
    }
    if (!hold && !pretest.passed) { hold = 'weak_hook'; reason = pretest.reason; }
    const copy = files?.copy ?? String(script?.platforms?.[platform]?.post ?? script?.platforms?.[platform]?.caption ?? '').trim();
    // A TikTok caption holds no link (the guard's link_in_caption): a URL in mvf's caption moves to `link`, which the Poster pins as a comment.
    const urls = platform === 'tiktok' ? copy.match(/https?:\/\/\S+/g) ?? [] : [];
    const text = urls.length ? copy.replace(/[ \t]*https?:\/\/\S+/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : copy;
    const body = text || `Video "${title}"`;
    const brief = { title, video_key: key, script: sid, hook, canvas, campaign_dir: campaign, ...(hold ? { hold } : {}) };
    const tk = platform === 'tiktok' ? tiktok : null;
    const fields = { kind: 'video', channel: ch.key, campaign: tk?.campaign.key ?? null, parent: typeof parent === 'string' && /^(?:P-[0-9A-F]{10}|MK-[0-9A-Z]{6}|RS-[0-9A-F]{8})$/.test(parent) ? parent : null, brief, title, body, link: tk ? tk.link : urls[0]?.replace(/[.,;)]+$/, '') ?? null };
    const hash = hashOf(fields);
    const mine = (await store.query('posts', [eq('kind', 'video'), eq('channel', ch.key)], { limit: 200 })).find(p => p.brief?.video_key === key && !['removed'].includes(p.state));
    const assetsNow = files ? [
      { kind: 'video', path: files.video, meta: { sha256: files.sha256, bytes: files.bytes, duration_s: files.duration_s, platform, canvas, ...(files.ai_label ? { ai_label: true } : {}) }, pretest },
      ...(files.captions ? [{ kind: 'captions', path: `${dirname(files.video)}/captions.srt`, meta: { text: files.captions } }] : []),
      ...(files.poster ? [{ kind: 'poster', path: files.poster.path, meta: { data_uri: files.poster.data_uri } }] : []),
      ...files.covers.map(c => ({ kind: 'cover', path: c.path, meta: { sha256: c.sha256, at_s: c.at_s, kind: c.kind } })),
    ] : [{ kind: 'video', path: null, meta: { platform, canvas, error: reason }, pretest }];
    if (mine) {
      if (['publishing', 'published', 'unpublishing', 'uncertain'].includes(mine.state)) { out.push({ id: mine.ref, channel: ch.key, state: mine.state, label: STATE_LABEL[mine.state], unchanged: true }); continue; }
      const old = await postAssets(store, mine);
      // Cover candidates are not the post's content: a change in them alone never bumps the revision or unqueues the post.
      const core = list => JSON.stringify(list.filter(a => a.kind !== 'cover').map(a => [a.kind, a.path, a.meta?.sha256 ?? null]).sort());
      const covers = list => JSON.stringify(list.filter(a => a.kind === 'cover').map(a => [a.path, a.meta?.sha256 ?? null, a.meta?.at_s ?? null]).sort());
      // The owner's save on the desk owns the caption, cover and music: a re-import keeps them and changes only mvf's files.
      const own = mine.brief?.review?.edited ? { ...fields, body: mine.body, brief: { ...fields.brief, review: mine.brief.review } } : fields;
      const ownHash = own === fields ? hash : hashOf(own);
      const same = mine.content_hash === ownHash && (mine.reason ?? null) === reason && core(old) === core(assetsNow)
        && JSON.stringify(old.find(a => a.kind === 'video')?.pretest ?? null) === JSON.stringify(pretest);
      if (same) {
        if (covers(old) !== covers(assetsNow)) {
          await store.remove('assets', [eq('post', mine.ref), eq('kind', 'cover')]);
          const ids = old.filter(a => a.kind !== 'cover').map(a => a.ref);
          for (const a of assetsNow.filter(x => x.kind === 'cover')) { const ref = assetRef(); await store.insert('assets', { ref, post: mine.ref, ...a, pretest: null }); ids.push(ref); }
          await store.update('posts', [eq('ref', mine.ref)], { asset_ids: ids });
        }
        out.push({ id: mine.ref, channel: ch.key, revision: mine.revision, state: mine.state, hold, reason, unchanged: true });
        continue;
      }
      await store.remove('assets', [eq('post', mine.ref)]);
      const ids = [];
      for (const a of assetsNow) { const ref = assetRef(); await store.insert('assets', { ref, post: mine.ref, ...a, pretest: a.pretest ?? null }); ids.push(ref); }
      const revision = mine.revision + 1;
      await store.update('posts', [eq('ref', mine.ref)], { ...own, asset_ids: ids, content_hash: ownHash, state: 'draft', reason, revision });
      await store.remove('queue', [eq('post', mine.ref), isNull('intent_id')]);
      out.push({ id: mine.ref, channel: ch.key, revision, state: 'draft', hold, reason, assets: ids });
      continue;
    }
    const rid = `${request_id}:${ch.key}`;
    const seen = await store.one('posts', [eq('request_id', rid)]);
    if (seen) { out.push({ id: seen.ref, channel: ch.key, revision: seen.revision, state: seen.state, replayed: true }); continue; }
    const ref = 'P-' + randomBytes(5).toString('hex').toUpperCase();
    const ids = [];
    for (const a of assetsNow) { const aref = assetRef(); await store.insert('assets', { ref: aref, post: ref, ...a, pretest: a.pretest ?? null }); ids.push(aref); }
    await store.insert('posts', { ...fields, ref, request_id: rid, asset_ids: ids, content_hash: hash, state: 'draft', reason, revision: 1, author_soot: soot ?? null });
    out.push({ id: ref, channel: ch.key, revision: 1, state: 'draft', hold, reason, assets: ids });
  }
  return {
    posts: out, script: sid, hook,
    pretest: { method: pretest.method, passed: pretest.passed, bar, chosen: pretest.chosen, hooks: pretest.hooks.map(({ id, score }) => ({ id, score })) },
    next: out.some(p => !p.hold && p.state === 'draft') ? 'Editor: marketing_check từng bài (đúng revision), rồi marketing_schedule.' : 'Không có bài nào đủ điều kiện xếp hàng; lý do ở từng bài.',
  };
}

/** A stored asset path as MARKETING_ROOT-relative: a draft imported before the root moved to the team folder kept the
 * old layout's leading `marketing/` (relative to the repo that held the marketing folder). */
export const rootPath = p => typeof p === 'string' && /^marketing\/channels\//.test(p) ? p.slice('marketing/'.length) : p;

/** The signed claim's media: what the browser uploads, with its hash. `root` says what `path` is relative to. */
export const claimAssets = assets => (assets ?? []).filter(a => a.kind === 'video' && a.path && a.meta?.sha256)
  .map(a => ({ kind: 'video', root: 'MARKETING_ROOT', path: rootPath(a.path), sha256: a.meta.sha256, bytes: a.meta.bytes ?? null }));

/**
 * The page's video block (Hàng đợi, Bài viết detail). `media` is what a mini app asks the host to stream
 * (`soot.media`: a path under MARKETING_ROOT and its size, never an absolute path); `poster` is a small data URI; `hooks`
 * and `method` are the pretest's, flat for the card (the full `pretest` stays).
 */
export function videoView(assets) {
  const v = (assets ?? []).find(a => a.kind === 'video');
  if (!v) return null;
  const poster = assets.find(a => a.kind === 'poster')?.meta?.data_uri ?? null;
  const captions = assets.find(a => a.kind === 'captions')?.meta?.text ?? null;
  const p = v.pretest ?? {};
  const hooks = (p.hooks ?? []).map(h => ({ id: h.id, text: h.text, score: h.score, chosen: !!h.chosen, ...(h.rank ? { rank: h.rank } : {}) }));
  return {
    path: v.path, media: v.path ? { root: 'MARKETING_ROOT', path: rootPath(v.path), size: v.meta?.bytes ?? null } : null,
    duration_s: v.meta?.duration_s ?? null, platform: v.meta?.platform ?? null, poster, captions: captions ? srtCues(captions) : [],
    method: p.method ?? null, hooks,
    pretest: { method: p.method ?? null, n: p.n ?? null, bar: p.bar ?? DEFAULT_BAR, passed: !!p.passed, caveat: p.caveat ?? null, hooks },
  };
}
