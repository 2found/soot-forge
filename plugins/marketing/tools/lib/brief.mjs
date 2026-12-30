// `video_brief` (no model): the next video to make, as work for the factory (brief-factory.mjs): {key, request_id, project,
// title, detail}, which the Soot sends to the factory team with `task` op send. With `maker: "claude-code"`, for a machine
// that runs videos through the claude-code plugin, it answers exactly that plugin's start input ({key, title, dir, prompt})
// so a schedule chains it: video_brief → claude-code_start → (watch) → marketing_video_import. Both share one memo and one
// ledger: a source that is with one maker is never briefed to the other.
// It picks the next source of a product with no video yet on the target channels (brief-sources.mjs: plan items, graded
// signals, live hub posts, then published articles), at most one brief per
// `every_days` for each product and video channel, and remembers what it briefed in settings.video_brief so a rerun the
// same day answers {done: true, reason}. With `channels` left out it covers every live TikTok account of the product:
// each fire briefs the account whose turn is next (one brief per fire). It answers that brief or
// {done: true, reason}; what stops it (no root, no skill for claude-code, an unknown product, a missing folder) is a thrown refusal
// (`not_configured`, `not_found`), so a chain fails loudly instead of handing on half an input. It never reads the
// post's page, runs nothing and writes only that setting and, for the factory, the ledger.
import { stat } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { fail, eq, MarketingError } from './store.mjs';
import { platformOf, fold } from './guard.mjs';
import { setSetting, getSettings } from './ops.mjs';
import { VIDEO_PLATFORMS } from './video.mjs';
import { libraryRoot, readText, exists } from './root.mjs';
import { loadProducts, tiktokChannelId, SLUG } from './library.mjs';
import { runningTiktok, localDay } from './campaign.mjs';
import { requestIdOf, noteBrief, openSources, MAKERS } from './video-jobs.mjs';
import { factoryBrief } from './brief-factory.mjs';
import { videoSources, MAX_FAILS } from './brief-sources.mjs';

/** A path as one shell word (quoted only when it needs it: a team folder can sit under a name with spaces). */
const shq = (s) => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
const DAY = 86_400_000;
const KEEP_MS = 14 * DAY;
/** A brief whose video never came back (no draft carries the source) is offered again after this long. */
const RETRY_MS = 3 * DAY;
const PLATFORM_NAME = { tiktok: 'tiktok', facebook: 'facebook', x: 'x' };
const KEY_MAX = 64;

const dayNum = (day) => Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY);
const mmdd = (day) => `${day.slice(5, 7)}${day.slice(8, 10)}`;
/** "Địa ngục cấm nói đời" → "dia-nguc-cam-noi-doi", at most `max` characters, no trailing hyphen. */
const slugOf = (s, max) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, max).replace(/-+$/, '');

/** The product a post belongs to: its channel's account part (`blog-lohi`, `x-lohi` → lohi), else the project the team names. */
const productOfPost = (p, project) => /^(?:blog|x|facebook|reddit|tiktok)-([a-z0-9-]+)$/.exec(p.channel ?? '')?.[1] ?? (project ? slugOf(project, 32) : null);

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

/** What the product is for, in its own words: the products.json entry's goal or about, then the start of its brand page. */
async function aboutOf(root, id) {
  let entry = null;
  try {
    const raw = JSON.parse(await readText(root, 'products.json', 64 * 1024));
    entry = (Array.isArray(raw) ? raw : raw?.products ?? []).find(p => p?.id === id) ?? null;
  } catch { /* the brand page below may still say */ }
  const lines = [];
  for (const k of ['goal', 'about']) if (typeof entry?.[k] === 'string' && entry[k].trim()) lines.push(entry[k].trim().slice(0, 600));
  let brand = '';
  try { if (await exists(root, `${id}/brand.md`)) brand = (await readText(root, `${id}/brand.md`, 64 * 1024)).trim().slice(0, 1200); } catch { /* none */ }
  return { lines, brand };
}

/** A product's live TikTok account channels (not the retired legacy `tiktok` row): its products.json accounts and any
 *  tiktok-* row that names it, oldest-briefed first so each fire takes the account whose turn is next. */
async function tiktokCandidates(store, prod) {
  const rows = (await store.query('channels', [], { limit: 500 })).filter(c => platformOf(c.key) === 'tiktok' && c.key !== 'tiktok');
  const keys = new Set([...(prod.tiktok_accounts ?? []).map(a => tiktokChannelId(a.handle)), ...rows.filter(c => c.rules?.product === prod.id).map(c => c.key)]);
  const retired = new Set(rows.filter(c => c.paused_reason === 'retired').map(c => c.key));
  return [...keys].filter(k => !retired.has(k)).sort();
}

export async function video_brief(input, { store, now, env }) {
  const product = input.product;
  if (typeof product !== 'string' || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(product)) fail('invalid_request', 'product is a product id.');
  const given = input.channels !== undefined;
  const channels = Array.isArray(input.channels) ? [...new Set(input.channels)] : [];
  if (given && (!channels.length || channels.length > 4 || channels.some(c => typeof c !== 'string' || !/^[a-z0-9-]{1,32}$/.test(c)))) fail('invalid_request', 'channels lists 1–4 video channels (tiktok-<account>, x-<account>, facebook-<account>), or is left out to cover every TikTok account of the product.');
  for (const c of channels) if (!VIDEO_PLATFORMS.includes(platformOf(c))) fail('invalid_request', `${c} is not a video channel (X, Facebook and TikTok accounts take video).`);
  if (channels.filter(c => platformOf(c) === 'tiktok').length > 1) fail('invalid_request', 'One TikTok account per brief: each account has its own video channel folder and its own series.');
  const every = input.every_days ?? 1;
  if (!Number.isInteger(every) || every < 1 || every > 30) fail('invalid_request', 'every_days is a whole number from 1 to 30.');
  const sourceState = input.source_state ?? 'published';
  if (!['published', 'scheduled', 'ready'].includes(sourceState)) fail('invalid_request', 'source_state is published, scheduled or ready.');

  const maker = input.maker ?? 'factory';
  if (!MAKERS.includes(maker)) fail('invalid_request', 'maker is factory or claude-code.');

  const lr = await libraryRoot(env ?? {});
  if (!lr.ok) fail('not_configured', `MARKETING_ROOT is ${lr.error === 'not_configured' ? 'not set' : lr.error}: the video is made in the team's marketing folder (MARKETING_ROOT).`);
  const root = lr.root;
  // The factory has its own skills; only a Claude Code session is pointed at one.
  const skill = maker === 'claude-code' ? await skillPath(env, dirname(root)) : {};
  if (skill.error) fail('not_configured', skill.error);
  const prod = (await loadProducts({ root })).find(p => p.id === product);
  if (!prod) fail('not_found', `${product} is not in products.json.`);

  const memo = (await store.one('settings', [eq('key', 'video_brief')]))?.value ?? {};
  const ctx = { store, now, root, skill, prod, every, sourceState, memo, maker, open: await openSources(store, now) };
  if (given) return briefFor(channels, ctx);
  // Every TikTok account of the product, one brief per fire: the account whose turn is next, then the others in turn
  // when it has nothing to brief. The memo is per product and video channel folder, so an account briefed today waits.
  const accounts = await tiktokCandidates(store, prod);
  if (!accounts.length) fail('not_found', `${product} has no TikTok account channel: list its accounts in products.json (accounts.tiktok), or name channels.`);
  const last = memo.last ?? {};
  const turn = (k) => Object.values(last).filter(v => v?.channel === k).map(v => v.at ?? '').sort().pop() ?? '';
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

/** The brief for one set of channels (at most one TikTok account), or {done: true, reason}. */
async function briefFor(channels, { store, now, root, skill, prod, every, sourceState, memo, maker, open }) {
  const product = prod.id, dir = root;
  const tiktok = channels.filter(c => platformOf(c) === 'tiktok');
  // The video channel folder: the TikTok account's own, else the product's first.
  const chRow = tiktok.length ? await store.one('channels', [eq('key', tiktok[0])]) : null;
  const acct = tiktok.length ? (prod.tiktok_accounts ?? []).find(a => tiktokChannelId(a.handle) === tiktok[0]) : null;
  const vc = chRow?.rules?.video_channel ?? acct?.video_channel ?? prod.video_channels[0] ?? null;
  if (!vc || !SLUG.test(vc)) fail('not_configured', `${product} names no video channel folder for ${channels.join(', ')} (products.json video_channels, or the TikTok channel's rules.video_channel).`);
  if (!(await exists(root, `channels/${vc}`))) fail('not_found', `The video channel folder channels/${vc} does not exist under MARKETING_ROOT.`);

  // One brief per every_days for each product and video channel.
  const last = memo.last ?? {};
  const slot = `${product}/${vc}`;
  const today = localDay(now);
  if (last[slot]?.day && dayNum(today) - dayNum(last[slot].day) < every) return { done: true, reason: 'already_briefed' };

  // The newest published article of the product with no video yet on these channels (and not briefed in the last days).
  const settings = await getSettings(store);
  const sources = await videoSources(store, { product, sourceState,
    articles: rows => rows.filter(p => p.kind === 'article' && (sourceState !== 'published' || p.url) && productOfPost(p, settings.project) === product) });
  const made = new Set((await store.query('posts', [eq('kind', 'video')], { order: 'updated_at', limit: 500 }))
    .filter(v => v.parent && channels.includes(v.channel) && v.state !== 'removed').map(v => v.parent));
  const briefed = memo.parents ?? {};
  const source = sources.find(p => !made.has(p.ref) && !open.has(`${p.ref}|${vc}`) && !(now - Date.parse(briefed[`${p.ref}|${vc}`] ?? '') < RETRY_MS) && (memo.failed?.[`${p.ref}|${vc}`] ?? 0) < MAX_FAILS);
  if (!source) return { done: true, reason: sources.length ? 'all_sources_have_videos' : 'no_source' };

  const title = String(source.brief?.title ?? source.title ?? source.ref).replace(/\s+/g, ' ').trim();
  // The factory's second try is new work: the same id would answer with the task that failed.
  const again = maker === 'factory' && memo.failed?.[`${source.ref}|${vc}`] ? `-r${memo.failed[`${source.ref}|${vc}`] + 1}` : '';
  const slug = `${slugOf(title, 40) || 'video'}-${mmdd(today)}${again}`;
  // Each account's folder has its own key (a second account's job is never "already running" as the first's); the
  // product's first folder keeps the plain key.
  const tag = vc === prod.video_channels[0] ? '' : `-${slugOf(vc, 20)}`;
  const base = `video-${product}${tag}-`;
  const key = (tag ? `${base}${slugOf(title, Math.max(8, KEY_MAX - base.length - 5 - again.length)) || 'video'}-${mmdd(today)}${again}` : `${base}${slug}`).slice(0, KEY_MAX).replace(/[-._]+$/, '');
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(key)) fail('invalid_request', `Could not make a valid key from "${title}".`);
  const request_id = requestIdOf(key);
  const about = await aboutOf(root, product);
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
    `- Product: ${prod.name} (${product})${prod.site ? `, ${prod.site}` : ''}`,
    ...about.lines.map(l => `- Product goal: ${l}`),
    ...(source.plan ? ['- Source: a video the editor asked for in the weekly plan (not yet a published post): work from the title and the product goal above.'] : []),
    ...(source.signal ? ['- Source: a market signal (news or a trend) Radar graded for a video, not the product\'s own words. Hook on the signal, then link it to the product only as far as the product goal and the channel\'s docs support; never claim the product has a title, feature or number the source does not show.'] : []),
    `- Source ref (parent): ${source.ref}`,
    ...(excerpt ? [`- Start of the post: ${excerpt}`] : []),
    ...(about.brand ? ['', `BRAND PAGE (${product}/brand.md, start):`, about.brand] : []),
    ...(running ? ['', `RUNNING CAMPAIGN: "${running.campaign.name}". The TikTok caption (caption.txt) carries NO link, because a link in a TikTok caption does not click. Keep it out of the caption; the Poster pins this link as a comment after posting: ${running.link}`] : []),
  ];
  const prompt = maker === 'factory' ? null : [
    `Make ONE short vertical Vietnamese video (9x16) for ${prod.name} from the source below, with the 2build marketing-video skill. Run unattended: nobody answers questions, so decide from this brief and the channel's own docs. The video itself is in Vietnamese.`,
    '',
    ...sourceText,
    '',
    'HOW TO RUN',
    `1. Read the skill first, by this absolute path, and follow its stages: ${skill.path}`,
    `2. You start in ${dir}, the team's marketing folder (MARKETING_ROOT): products.json, brand pages, channels/<channel>/, each campaign under channels/<channel>/campaigns/<slug>/ with 00-material … 08-delivery. Read channels/${vc}/AGENTS.md and its docs/ first: they answer the brief before you decide anything.`,
    `3. Put this in front of EVERY mvf command, so its files and its reusable library stay under this folder: ${mvfEnv} mvf …`,
    `4. Open the episode: ${mvfEnv} mvf init ${slug} --product "${product}" --channel ${vc} (add --series <name> when the channel's AGENTS.md says which series fits). Expected campaign folder: ${where}/. Work only inside it (and mvf's own library, ${root}/.mvf-library).`,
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
  const cut = now - KEEP_MS;
  const parents = Object.fromEntries(Object.entries({ ...briefed, [`${source.ref}|${vc}`]: new Date(now).toISOString() }).filter(([, at]) => Date.parse(at) >= cut));
  await setSetting(store, 'video_brief', { ...(memo.failed ? { failed: memo.failed } : {}), last: { ...last, [slot]: { day: today, at: new Date(now).toISOString(), parent: source.ref, key, channel: channels[0] } }, parents });
  if (maker === 'claude-code') return { key, title: `Video: ${title}`.slice(0, 120), dir, prompt };
  const brief = await factoryBrief({ root, prod, vc, slug, where, platforms, source: sourceText, title, key, request_id });
  await noteBrief(store, now, { key, title: brief.title, product, request_id, channels, parent: source.ref, folder: vc, campaign: where });
  return brief;
}
