// `video_brief` (no model): the next video to make, as work for the factory (brief-factory.mjs): {key, request_id,
// title, detail}, which the Soot sends to the factory team with `task` op send. With `send: true` the plugin sends it itself
// (factory-send.mjs) and answers what was sent; a brief that carries an outsider's words, or a host without tasks.send,
// still goes to the Soot. With `maker: "claude-code"`, for a machine
// that runs videos through the claude-code plugin, it answers exactly that plugin's start input ({key, title, dir, prompt})
// so a schedule chains it: video_brief → claude-code_start → (watch) → marketing_video_import. Both share one memo and one
// ledger: a source that is with one maker is never briefed to the other.
// It picks the next source with no video yet on the target channels (brief-sources.mjs: plan items, graded
// signals, live hub posts, then published articles), at most one brief per
// `every_days` for each video channel, and remembers what it briefed in settings.video_brief so a rerun the
// same day answers {done: true, reason}. With `channels` left out it covers every live TikTok account of the team:
// each fire briefs the account whose turn is next (one brief per fire). It answers that brief or
// {done: true, reason}; what stops it (no root, no skill for claude-code, a missing folder) is a thrown refusal
// (`not_configured`, `not_found`), so a chain fails loudly instead of handing on half an input. It never reads the
// post's page, runs nothing and writes only that setting and, for the factory, the ledger.
import { stat } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { fail, eq, MarketingError } from './store.mjs';
import { platformOf, fold } from './guard.mjs';
import { setSetting, getSettings } from './ops.mjs';
import { VIDEO_PLATFORMS } from './video.mjs';
import { libraryRoot, readText, exists, makeFolder } from './root.mjs';
import { brandText } from './brand-sheet.mjs';
import { loadSetup, tiktokChannelId, SLUG } from './library.mjs';
import { runningTiktok, localDay } from './campaign.mjs';
import { createHash } from 'node:crypto';
import { requestIdOf, noteBrief, dropBrief, readJobs, openSources, atFactory, isOpen, MAKERS } from './video-jobs.mjs';
import { TEAM, isRemote } from './factory-task.mjs';
import { remoteSources } from './factory-remote.mjs';
import { deliver, fits, reviveFailed, factoryAddress, setFactoryAddress } from './factory-send.mjs';
import { factoryBrief } from './brief-factory.mjs';
import { gather } from './desk.mjs';
import { madeFrom } from './desk-posts.mjs';
import { channelOf } from './video-posted.mjs';
import { videoSources, planSources, guestOf, MAX_FAILS } from './brief-sources.mjs';

/** A path as one shell word (quoted only when it needs it: a team folder can sit under a name with spaces). */
const shq = (s) => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
const DAY = 86_400_000;
const KEEP_MS = 14 * DAY;
/** A brief whose video never came back (no draft carries the source) is offered again after this long. */
const RETRY_MS = 3 * DAY;
const PLATFORM_NAME = { tiktok: 'tiktok', facebook: 'facebook', x: 'x' };
const KEY_MAX = 64;
/** Finished videos not posted yet on one account before the plugin sends no more for it. */
const MAX_WAITING = 3;
/** With ask_plan a Soot is asked for the week's episode at most this often. */
const PLAN_MS = 6 * DAY;

const dayNum = (day) => Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY);
const mmdd = (day) => `${day.slice(5, 7)}${day.slice(8, 10)}`;
/** "Địa ngục cấm nói đời" → "dia-nguc-cam-noi-doi", at most `max` characters, no trailing hyphen. */
const slugOf = (s, max) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, max).replace(/-+$/, '');

async function fileExists(path) { try { return (await stat(path)).isFile(); } catch { return false; } }

/** The mvf skill's absolute path: MVF_SKILL, else 2build/skills/marketing-video/SKILL.md beside `dir` (the folder that
 *  holds MARKETING_ROOT, where an old repository layout keeps it), or an error sentence. */
async function skillPath(env, dir) {
  const given = typeof env?.MVF_SKILL === 'string' ? env.MVF_SKILL.trim() : '';
  if (given) {
    if (!isAbsolute(given) || given.includes('\0')) return { error: 'MVF_SKILL must be the absolute path of the 2build marketing-video SKILL.md.' };
    return (await fileExists(given)) ? { path: given } : { error: `MVF_SKILL points at ${given}, which is not a file.` };
  }
  const guess = join(dir, '2build', 'skills', 'marketing-video', 'SKILL.md');
  return (await fileExists(guess)) ? { path: guess } : { error: `MVF_SKILL is not set and ${guess} does not exist: set MVF_SKILL to the absolute path of the 2build marketing-video SKILL.md.` };
}

/** What the video is about, in the team's own words: setup.json's goal and about, then the start of the brand page. */
async function aboutOf(root) {
  let setup = null;
  try { setup = JSON.parse(await readText(root, 'setup.json', 64 * 1024)); } catch { /* the brand page below may still say */ }
  const lines = ['goal', 'about'].map(k => setup?.[k]).filter(s => typeof s === 'string' && s.trim()).map(s => s.trim().slice(0, 600));
  let brand = '';
  try { brand = (await brandText(root)).trim().slice(0, 1200); } catch { /* none */ }
  return { lines, brand };
}

/** The team's live TikTok account channels (not the retired legacy `tiktok` row): setup.json's accounts and every
 *  tiktok-* row, oldest-briefed first so each fire takes the account whose turn is next. */
async function tiktokCandidates(store, setup) {
  const rows = (await store.query('channels', [], { limit: 500 })).filter(c => platformOf(c.key) === 'tiktok' && c.key !== 'tiktok');
  const keys = new Set([...setup.tiktok_accounts.map(a => tiktokChannelId(a.handle)), ...rows.map(c => c.key)]);
  const retired = new Set(rows.filter(c => c.paused_reason === 'retired').map(c => c.key));
  return [...keys].filter(k => !retired.has(k)).sort();
}

export async function video_brief(input, deps) {
  const { store, now, env } = deps;
  const given = input.channels !== undefined;
  const channels = Array.isArray(input.channels) ? [...new Set(input.channels)] : [];
  if (given && (!channels.length || channels.length > 4 || channels.some(c => typeof c !== 'string' || !/^[a-z0-9-]{1,32}$/.test(c)))) fail('invalid_request', 'channels lists 1–4 video channels (tiktok-<account>, x-<account>, facebook-<account>), or is left out to cover every TikTok account of the team.');
  for (const c of channels) if (!VIDEO_PLATFORMS.includes(platformOf(c))) fail('invalid_request', `${c} is not a video channel (X, Facebook and TikTok accounts take video).`);
  if (channels.filter(c => platformOf(c) === 'tiktok').length > 1) fail('invalid_request', 'One TikTok account per brief: each account has its own video channel folder and its own series.');
  const every = input.every_days ?? 1;
  if (!Number.isInteger(every) || every < 1 || every > 30) fail('invalid_request', 'every_days is a whole number from 1 to 30.');
  const sourceState = input.source_state ?? 'published';
  if (!['published', 'scheduled', 'ready'].includes(sourceState)) fail('invalid_request', 'source_state is published, scheduled or ready.');

  const maker = input.maker ?? 'factory';
  if (!MAKERS.includes(maker)) fail('invalid_request', 'maker is factory or claude-code.');
  const send = input.send === true;
  if (!send && (input.to !== undefined || input.ask_plan !== undefined)) fail('invalid_request', 'to and ask_plan go with send: true.');
  if (send && maker !== 'factory') fail('invalid_request', 'send goes to the factory; a claude-code brief is chained into claude-code_start.');
  if (input.to !== undefined && !TEAM.test(input.to)) fail('invalid_request', 'to is the factory team: team:<id> on this machine, team:<id>@<machine> on another one.');

  const lr = await libraryRoot(env ?? {});
  if (!lr.ok) fail('not_configured', `MARKETING_ROOT is ${lr.error === 'not_configured' ? 'not set' : lr.error}: the video is made in the team's marketing folder (MARKETING_ROOT).`);
  const root = lr.root;
  // Claude Code never offers this skill by itself (it runs only when named), so the factory is given its path too when this
  // machine has it; without one the factory still makes the video its own way.
  const skill = await skillPath(env, dirname(root));
  if (skill.error && maker === 'claude-code') fail('not_configured', skill.error);
  const setup = await loadSetup(root, deps.team);

  // A failed video whose work somebody started again is that video, not a source to brief once more.
  if (!(await reviveFailed(deps))) return { done: true, reason: 'runtime_unreachable' };
  const ctx = { store, now, root, skill, setup, every, sourceState, maker, send, ...(await briefState(store, now)) };
  if (send) return sendBriefs(given ? channels : null, input, ctx, deps);
  if (given) return briefFor(channels, ctx);
  // Every TikTok account of the team, one brief per fire: the account whose turn is next, then the others in turn
  // when it has nothing to brief. The memo is per video channel folder, so an account briefed today waits.
  const accounts = await tiktokCandidates(store, setup);
  if (!accounts.length) fail('not_found', NO_TIKTOK);
  const last = ctx.memo.last ?? {};
  const turn = turnOf(last);
  // An account that cannot be briefed (no folder, a folder that is not there) never stops the others: it is never
  // briefed, so its turn would come first on every fire. Its refusal is thrown only when no account got a brief.
  let quiet = null, broken = null;
  for (const k of [...accounts].sort((a, b) => turn(a).localeCompare(turn(b)) || a.localeCompare(b))) {
    let out;
    try { out = await briefFor([k], ctx); } catch (e) {
      if (!(e instanceof MarketingError) || !['not_configured', 'not_found'].includes(e.code)) throw e;
      broken ??= e;
      continue;
    }
    if (!out.done) return out;
    quiet = quiet && quiet.reason !== 'already_briefed' ? quiet : out;
  }
  if (broken) throw broken;
  return quiet;
}

const NO_TIKTOK = 'The team has no TikTok account channel: list its accounts in setup.json (accounts.tiktok), or name channels.';
const turnOf = (last) => (k) => Object.values(last).filter(v => v?.channel === k).map(v => v.at ?? '').sort().pop() ?? '';
/** What earlier briefs left: the memo, the ledger and the sources somebody is making. Read again after each brief sent. */
const briefState = async (store, now) => ({ memo: (await store.one('settings', [eq('key', 'video_brief')]))?.value ?? {}, jobs: await readJobs(store, now), open: await openSources(store, now) });
/** The memo of a brief: its slot, and its source as briefed. */
const remember = (memo, now, j) => ({ ...memo, last: { ...(memo.last ?? {}), [j.folder]: { day: localDay(now), at: new Date(now).toISOString(), parent: j.parent, key: j.key, channel: j.channels[0] } },
  parents: Object.fromEntries(Object.entries({ ...(memo.parents ?? {}), [`${j.parent}|${j.folder}`]: new Date(now).toISOString() }).filter(([, at]) => Date.parse(at) >= now - KEEP_MS)) });

/**
 * Why the plugin sends no video for an account now: it is signed out, or enough finished ones wait to be posted. A video
 * waits as a draft here, or as a delivered file the founder posts by hand (the desk's hand-off); one that is both is one.
 */
async function heldAccount(store, key, W) {
  const row = await store.one('channels', [eq('key', key)]);
  // An account the person posts to by hand needs no sign-in, though its row still says so from before.
  if (row?.paused && row.paused_reason === 'signed_out' && row.publisher !== 'hand') return 'signed_out';
  const waiting = (await Promise.all(['draft', 'ready', 'scheduled'].map(s => store.query('posts', [eq('kind', 'video'), eq('channel', key), eq('state', s)], { limit: 50 })))).flat();
  const files = W.items.filter(i => i.format === 'video' && i.state === 'handoff' && channelOf(W, i)?.channel === key);
  return files.length + waiting.filter(p => !files.some(i => madeFrom(p, i))).length >= MAX_WAITING ? 'enough_waiting' : null;
}

/**
 * `video_brief {send: true}`: what an earlier fire could not send goes first, as it was written; then one brief for each
 * account whose turn it is (or for `channels`), each sent before the next is made. Answers
 *   {ok, notify: false, sent, reason?}: nothing for a Soot to do;
 *   {ok, notify: true, needs: 'to' | 'episode' | 'send', …}: one thing the Soot does, said in `say`; `send` carries `brief`;
 *   {ok: false, notify, sent, error}: the runtime refused or could not be reached; the same request goes again later.
 */
async function sendBriefs(channels, input, ctx, deps) {
  const { store, now, env } = deps;
  const sent = [];
  const quiet = (reason) => ({ ok: true, notify: false, sent, ...(sent.length ? {} : { reason }) });
  if ((await getSettings(store)).paused_all) return quiet('paused_all');
  if (input.to) await setFactoryAddress(store, input.to);
  const to = ctx.to = input.to ?? await factoryAddress(store);
  const hand = (brief, why, say) => ({ ok: true, notify: true, needs: 'send', why, sent, brief, say: `${say} Gửi brief này bằng task op send (title, detail, request_id y nguyên), rồi video_job {key, task}.` });
  const NO_GRANT = 'Máy này chưa cho plugin marketing tự gửi việc (quyền tasks.send), nên Soot gửi thay. Chủ mở quyền tasks.send và tasks.read cho plugin marketing trong app Soot, hoặc chạy soot grant marketing.';
  /** null when it was sent, else the answer that ends this call. */
  const give = async (entry) => {
    const r = await deliver(entry, deps, fits(entry, to) ? to : null);
    if (r.sent) { sent.push(r.sent); return null; }
    if (r.hand) return hand(r.hand, 'no_grant', NO_GRANT);
    if (r.stopped) return { ok: false, notify: true, sent, error: `${r.stopped}: mã ${entry.request_id} đã thuộc việc khác, nên plugin không gửi "${entry.title}". Xem việc đó bằng task op list; đúng là video này thì video_job {key: "${entry.key}", task}, không thì video_job {key: "${entry.key}", error}.` };
    if (r.wait === 'no_grant') return { ok: false, notify: r.news, sent, error: `no_grant: "${entry.title}" có thể đã tới xưởng nên không giao cho ai gửi thay; plugin gửi lại đúng đề bài đó khi được mở lại quyền tasks.send.` };
    return { ok: false, notify: r.news && !r.unsure, sent, error: `${r.wait}: chưa gửi được "${entry.title}" cho ${to}. Đề bài được giữ và gửi lại y nguyên; đừng gửi tay.${r.wait === 'mail_unknown_target' || r.wait === 'address_unknown' ? ' Không có đội này: gọi lại video_brief với to là đội xưởng đúng.' : ''}` };
  };

  // A video on another machine comes back as a hand-off to post by hand, which the desk has for TikTok alone.
  if (isRemote(to) && channels?.some(c => platformOf(c) !== 'tiktok')) fail('invalid_request', `${to} is on another machine: only a TikTok account takes a video from there, one the owner posts by hand.`);
  const canSend = !!env?.SOOT_RUNTIME_TOKEN;
  if (!to && canSend) return { ok: true, notify: true, needs: 'to', sent, say: 'Chưa biết đội xưởng nào dựng video: tìm bằng task op directory, rồi gọi lại video_brief {send: true, to: "team:<id>"}. Chỉ cần nói một lần.' };
  for (const j of ctx.jobs.filter(x => atFactory(x) && isOpen(x) && x.out)) {
    if (!fits(j, to) && !j.out.unsure) { await dropBrief(store, now, j); Object.assign(ctx, await briefState(store, now)); continue; }
    const stop = await give(j);
    if (stop) return stop;
    // The fire that wrote it may have ended before the memo did.
    if (ctx.memo.last?.[j.folder]?.key !== j.key) await setSetting(store, 'video_brief', remember(ctx.memo, now, j));
    Object.assign(ctx, await briefState(store, now));
  }
  const accounts = channels ? [channels] : (await tiktokCandidates(store, ctx.setup)).map(k => [k]);
  if (!accounts.length) fail('not_found', NO_TIKTOK);
  const held = new Map();
  if (!channels) {
    const W = await gather(deps, { hub: false, profiles: false });
    for (const [k] of accounts) held.set(k, await heldAccount(store, k, W));
    // Nobody is asked to choose an episode for accounts that take no video now.
    if (accounts.every(([k]) => held.get(k))) return quiet(held.get(accounts[0][0]));
  }
  if (input.ask_plan === true && !(await planSources(store)).length && !(now - Date.parse(ctx.memo.planned ?? '') < PLAN_MS)) {
    await setSetting(store, 'video_brief', { ...ctx.memo, planned: new Date(now).toISOString() });
    return { ok: true, notify: true, needs: 'episode', sent, say: 'Tuần này chưa có tập nào được xếp: chọn tập theo kỹ năng marketing-video và lưu bằng item_save, rồi gọi video_brief {send: true, every_days: 2}.' };
  }

  const turn = turnOf(ctx.memo.last ?? {});
  accounts.sort(([a], [b]) => turn(a).localeCompare(turn(b)) || a.localeCompare(b));
  let why = null, broken = null;
  for (const set of accounts) {
    if (held.get(set[0])) { why ??= held.get(set[0]); continue; }
    let out;
    try { out = await briefFor(set, ctx); } catch (e) {
      if (!(e instanceof MarketingError) || !['not_configured', 'not_found'].includes(e.code)) throw e;
      broken ??= e;
      continue;
    }
    if (out.done) { why = !why || why === 'already_briefed' ? out.reason : why; continue; }
    if (out.outside) return hand(out.brief, 'outside_words', 'Nguồn này là tin người ngoài viết (tín hiệu Radar). Plugin tự gửi thì xưởng giữ việc lại và đội không mở được tệp, nên Soot gửi.');
    const stop = await give(out.entry);
    if (stop) return stop;
    Object.assign(ctx, await briefState(store, now));
  }
  if (broken && !sent.length) throw broken;
  return quiet(why ?? 'no_source');
}

/** The brief for one set of channels (at most one TikTok account), or {done: true, reason}. With `send`: {entry} to deliver, or {outside: true, brief}. */
async function briefFor(channels, { store, now, root, skill, setup, every, sourceState, memo, maker, open, jobs, send, to = null }) {
  const dir = root;
  const tiktok = channels.filter(c => platformOf(c) === 'tiktok');
  // The video channel folder: the TikTok account's own, else the team's first.
  const chRow = tiktok.length ? await store.one('channels', [eq('key', tiktok[0])]) : null;
  const acct = tiktok.length ? setup.tiktok_accounts.find(a => tiktokChannelId(a.handle) === tiktok[0]) : null;
  const vc = chRow?.rules?.video_channel ?? acct?.video_channel ?? setup.video_channels[0] ?? null;
  if (!vc || !SLUG.test(vc)) fail('not_configured', `No video channel folder is named for ${channels.join(', ')} (setup.json video_channels, or the TikTok channel's rules.video_channel).`);
  const remote = send && isRemote(to);
  // The other machine holds the channel's own files; here the folder only takes the hand-offs.
  if (remote) await makeFolder(root, `channels/${vc}`);
  else if (!(await exists(root, `channels/${vc}`))) fail('not_found', `The video channel folder channels/${vc} does not exist under MARKETING_ROOT.`);

  // One brief per every_days for each video channel.
  const last = memo.last ?? {};
  const today = localDay(now);
  if (last[vc]?.day && dayNum(today) - dayNum(last[vc].day) < every) return { done: true, reason: 'already_briefed' };

  // The newest published article with no video yet on these channels (and not briefed in the last days).
  const sources = await videoSources(store, { sourceState,
    articles: rows => rows.filter(p => p.kind === 'article' && (sourceState !== 'published' || p.url)) });
  const made = new Set((await store.query('posts', [eq('kind', 'video')], { order: 'updated_at', limit: 500 }))
    .filter(v => v.parent && channels.includes(v.channel) && v.state !== 'removed').map(v => v.parent));
  const briefed = memo.parents ?? {}, elsewhere = await remoteSources(store);
  const source = sources.find(p => !made.has(p.ref) && !elsewhere.has(`${p.ref}|${vc}`) && !open.has(`${p.ref}|${vc}`) && !(now - Date.parse(briefed[`${p.ref}|${vc}`] ?? '') < RETRY_MS) && (memo.failed?.[`${p.ref}|${vc}`] ?? 0) < MAX_FAILS);
  if (!source) return { done: true, reason: sources.length ? 'all_sources_have_videos' : 'no_source' };

  const title = String(source.brief?.title ?? source.title ?? source.ref).replace(/\s+/g, ' ').trim();
  // The factory's second try is new work: the same id would answer with the task that failed.
  const attempt = (memo.failed?.[`${source.ref}|${vc}`] ?? 0) + 1;
  const again = maker === 'factory' && attempt > 1 ? `-r${attempt}` : '';
  const slug = `${slugOf(title, 40) || 'video'}-${mmdd(today)}${again}`;
  // Each account's folder has its own key (a second account's job is never "already running" as the first's); the
  // team's first folder keeps the plain key.
  const tag = vc === setup.video_channels[0] ? '' : `-${slugOf(vc, 20)}`;
  const base = `video${tag}-`;
  // The day and the try end the key whatever is cut: a try that lost its -r2 would carry the failed one's name. Another
  // source's key with the same start gets a mark of its own.
  const seed = `${source.ref}|${vc}|${[...channels].sort().join(',')}|${today}`;
  const keyOf = (mark) => {
    const end = `${mark}-${mmdd(today)}${again}`;
    return `${`${base}${slugOf(title, tag ? Math.max(8, KEY_MAX - base.length - end.length) : 40) || 'video'}`.slice(0, KEY_MAX - end.length).replace(/[-._]+$/, '')}${end}`;
  };
  const plain = keyOf('');
  const key = jobs.some(j => j.key === plain && j.parent && j.parent !== source.ref) ? keyOf(`-${short(seed)}`) : plain;
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(key)) fail('invalid_request', `Could not make a valid key from "${title}".`);
  const request_id = maker === 'factory' ? tryId(seed, attempt, jobs) : requestIdOf(key);
  const about = await aboutOf(root);
  const running = tiktok.length ? await runningTiktok(store, now) : null;
  const where = `channels/${vc}/campaigns/${slug}`;
  // mvf reads where to work from these two: the marketing folder and its reusable library (the root holds both).
  const mvfEnv = `MVF_MARKETING_DIR=${shq(root)} MVF_LIBRARY=${shq(`${root}/.mvf-library`)}`;
  const platforms = [...new Set(channels.map(c => PLATFORM_NAME[platformOf(c)]))];
  const excerpt = String(source.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 1500);

  const sourceText = [
    'SOURCE (a published post of the product, a market signal Radar graded for video, or a video the plan asked for)',
    `- Title: ${title}`,
    ...(source.url ? [`- URL: ${source.url}`] : []),
    ...(setup.name ? [`- Product: ${setup.name}${setup.site ? `, ${setup.site}` : ''}`] : []),
    ...about.lines.map(l => `- Product goal: ${l}`),
    ...(source.plan ? ['- Source: a video the editor asked for in the weekly plan (not yet a published post): work from the title and the product goal above.'] : []),
    ...(source.signal ? ['- Source: a market signal (news or a trend) Radar graded for a video, not the product\'s own words. Hook on the signal, then link it to the product only as far as the product goal and the channel\'s docs support; never claim the product has a title, feature or number the source does not show.'] : []),
    `- Source ref (parent): ${source.ref}`,
    ...(excerpt ? [`- Start of the post: ${excerpt}`] : []),
    ...(about.brand ? ['', 'BRAND PAGE (brand.md, start):', about.brand] : []),
    ...(running ? ['', `RUNNING CAMPAIGN: "${running.campaign.name}". The TikTok caption (caption.txt) carries NO link, because a link in a TikTok caption does not click. Keep it out of the caption; the Poster pins this link as a comment after posting: ${running.link}`] : []),
  ];
  const prompt = maker === 'factory' ? null : [
    `Make ONE short vertical Vietnamese video (9x16)${setup.name ? ` for ${setup.name}` : ''} from the source below, with the 2build marketing-video skill. Run unattended: nobody answers questions, so decide from this brief and the channel's own docs. The video itself is in Vietnamese.`,
    '',
    ...sourceText,
    '',
    'HOW TO RUN',
    `1. Read the skill first, by this absolute path, and follow its stages: ${skill.path}`,
    `2. You start in ${dir}, the team's marketing folder (MARKETING_ROOT): setup.json, brand.md, channels/<channel>/, each campaign under channels/<channel>/campaigns/<slug>/ with 00-material … 08-delivery. Read channels/${vc}/AGENTS.md and its docs/ first: they answer the brief before you decide anything.`,
    `3. Put this in front of EVERY mvf command, so its files and its reusable library stay under this folder: ${mvfEnv} mvf …`,
    `4. Open the episode: ${mvfEnv} mvf init ${slug} --product ${shq(setup.name ?? vc)} --channel ${vc} (add --series <name> when the channel's AGENTS.md says which series fits). Expected campaign folder: ${where}/. Work only inside it (and mvf's own library, ${root}/.mvf-library).`,
    `5. The brief answers itself from the source: platforms ${platforms.join(', ')}, language vi, canvas 9x16. State no price, quota, discount or "miễn phí" (the publish guard refuses them), and never invent a chapter number or quote: every fact comes from the source or the channel's docs.`,
    '6. After the pretest has written its decision.json, approve the script yourself: mvf approve <sid> --verdict delegated --note "publish guard + Micro Fish pretest; founder previews on the Marketing desk". Never wait for a person.',
    '7. Loop `mvf next` until 08-delivery/<script>-9x16/ has the files for every platform above. Retry a failed stage ONCE; a second FAIL ends the run (write the error result below).',
    '7b. `ai_disclosure` in delivery.json is the owner\'s call: let mvf write what it finds, report it, and never turn it on (or off) yourself to suit a platform.',
    '8. NEVER post, upload, log in or message anything, and never commit or push. Do not change files outside the campaign folder, apart from what mvf itself writes.',
    '',
    'RESULT',
    'When it is done write ONE JSON object to the result file (the path comes at the end of this message), with exactly these keys and no others:',
    `{"request_id": "${request_id}", "campaign": "<the folder that holds campaign.json, relative to ${dir} (MARKETING_ROOT): find it with ls, do not guess; expected ${where}>", "channels": ${JSON.stringify(channels)}, "parent": "${source.ref}"}`,
    'If the video could not be made, write instead {"ok": false, "error": "<mvf\'s FAIL line, or one sentence on what stopped you>"} and stop.',
  ].join('\n');

  // Remember it only now that there is a brief: a rerun the same day (or inside every_days) answers done.
  const entry = { key, title: `Video: ${title}`.slice(0, 120), request_id, channels, parent: source.ref, folder: vc, campaign: where, ...(remote ? { to } : {}) };
  const note = () => setSetting(store, 'video_brief', remember(memo, now, entry));
  if (maker === 'claude-code') { await note(); return { key, title: entry.title, dir, prompt }; }
  const brief = await factoryBrief({ root, name: setup.name, vc, slug, where, platforms, source: sourceText, title, key, request_id, skill: remote ? null : skill.path ?? null, remote });
  const guest = send && guestOf(source);
  // The ledger first, with the whole request: a fire that ends here is taken up by the next one, not briefed anew.
  if (send && !guest) entry.out = { to, title: brief.title, detail: brief.detail, guest };
  await noteBrief(store, now, entry);
  await note();
  return !send ? brief : guest ? { outside: true, brief } : { entry };
}

const short = (s) => createHash('sha256').update(s).digest('hex').slice(0, 6);
/** The request id of one try at one source: the same until its work ended, another after it failed, since a request id sent
 *  again answers with the work it already names. Taken from the source, folder, channels, day and try, never from the cut key. */
function tryId(seed, attempt, jobs) {
  for (let n = attempt; ; n++) {
    const id = requestIdOf(`${seed}|${n}`);
    if (!jobs.some(j => j.request_id === id && j.task)) return id;
  }
}
