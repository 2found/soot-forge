// The brief as work for the factory (Xưởng), the team that makes videos: `video_brief` answers {key, request_id,
// title, detail} and the Soot sends it with `task` op send. The factory works in a folder of its own and hands files back
// with its answer, at most 20 of them, so the brief asks for exactly the files marketing_video_import reads, in mvf's
// layout, with the working material left in tmp/. What the channel's own docs say is quoted here: the factory may run
// where the marketing folder is not.
import { readText, exists } from './root.mjs';

const DOC_MAX = 4000;
/** Files the factory hands back for one job at most (Soot's docs/factory.md); the layout below stays under it. */
export const HANDED_MAX = 20;
const COPY_FILE = { x: 'post.txt', facebook: 'caption.txt', tiktok: 'caption.txt' };

/** The start of the video channel's AGENTS.md, '' when it has none. */
async function channelDoc(root, vc) {
  try {
    const rel = `channels/${vc}/AGENTS.md`;
    return (await exists(root, rel)) ? (await readText(root, rel, 256 * 1024)).trim().slice(0, DOC_MAX) : '';
  } catch { return ''; }
}

export async function factoryBrief({ root, name, vc, slug, where, platforms, source, title, key, request_id, skill = null, remote = false }) {
  const doc = await channelDoc(root, vc);
  const own = `make the video your own way${remote ? '' : ' and hand back the same files'}`;
  const detail = [
    `Make ONE short vertical Vietnamese video (9x16)${name ? ` for ${name}` : ''} from the source below. Nobody answers questions while you work: decide from this brief. The video itself is in Vietnamese.`,
    skill ? `Use the marketing-video skill: read ${skill} first and follow its stages (your skill list does not show it; the skill says how to run its tool, mvf). Not there on this machine: ${own}.`
      : `Use the 2build marketing-video skill (mvf) when this machine has it: your skill list does not show it, so look for skills/marketing-video/SKILL.md in the installed 2build (bbs) plugin. Without it, ${own}.`,
    '',
    ...source,
    ...(doc ? ['', `VIDEO CHANNEL (channels/${vc}/AGENTS.md, start):`, doc] : []),
    '',
    'THE VIDEO',
    `- Platforms: ${platforms.join(', ')}. One render per platform, 9x16, with that platform's own caption; no other platform's watermark or frame.`,
    '- The promise or the surprise is on screen and said in the first three seconds: no logo, no greeting, no slow open.',
    '- Every spoken line has a burned-in caption, readable on a phone and clear of the platform\'s buttons.',
    '- State no price, quota, discount or "miễn phí" (the publish guard refuses them), and never invent a chapter number or quote: every fact comes from the source or the channel text above.',
    '- Pretest the opening line (mvf pretest). After it has written decision.json, approve the script yourself: mvf approve <sid> --verdict delegated --note "publish guard + pretest; the owner previews on the Marketing desk".',
    '- `ai_disclosure` in delivery.json says what mvf found. Never turn it on or off yourself: it is the owner\'s call.',
    '- NEVER post, upload, log in or message anybody.',
    '',
    ...(remote ? elsewhere({ vc, slug, request_id }) : here({ root, slug, where, vc, platforms, request_id })),
  ].join('\n');
  return { key, request_id, title: `Video: ${title}`.slice(0, 120), detail };
}

/** Where to work and what to hand back, for a factory on this machine: files. */
function here({ root, slug, where, vc, platforms, request_id }) {
  const out = '<your folder>/' + slug;
  return [
    'WHERE TO WORK',
    '- Keep mvf\'s campaign, its library and all working material in tmp/ of your folder (MVF_MARKETING_DIR and MVF_LIBRARY point there).',
    `- The team's marketing folder, when this machine has it, is ${root}: read channels/${vc}/docs and the brand pages there for more.`,
    '',
    'WHAT TO HAND BACK',
    `The files go into the Marketing app by themselves, so names and places matter. Copy the finished files from tmp/ to ${out}/, and only these (at most ${HANDED_MAX} files):`,
    `- result.json: {"request_id": "${request_id}"}`,
    '- campaign.json, 05-scripts/<sid>.json, 06-pretest/<round>/decision.json, and 06-pretest/<round>/microfish/judge.json when Micro Fish ran',
    '- 08-delivery/<sid>-9x16/delivery.json: {"script", "hook", "canvas": "9x16", "files": {"<platform>": {"video": "08-delivery/<sid>-9x16/<platform>/<name>.mp4", "fails": 0, "qa": []}}, "ai_disclosure"}',
    ...platforms.map(p => `- 08-delivery/<sid>-9x16/${p}/: the .mp4, captions.srt, cover.jpg (under 140 KB), ${COPY_FILE[p]} (the ${p} text)`),
    `If you hand the video back a second time, use a new folder name: ${slug}-v2, then -v3.`,
    `Only when your place is a git repository, whose uncommitted files are not handed back: put that same folder at ${root}/${where}/ instead, if ${root} exists on this machine, touch nothing else there, and say so in the answer. Never commit the video.`,
    '',
    'DONE WHEN',
    `The folder above holds a finished .mp4 for ${platforms.join(', ')} with no failed check. Say in the answer which folder it is. If the video could not be made, answer outcome: failed with one sentence on what stopped you; retry a failed stage once, not more.`,
  ];
}

/** The same for a factory on another machine: the files stay there, and its answer, which Soot cuts when it is long
 *  (`mail.reply_bytes`, 4096 bytes), says what the owner needs to post the video. */
function elsewhere({ vc, slug, request_id }) {
  return [
    'WHERE TO WORK',
    '- The team that asks is on another machine: its marketing folder is not here, and no file of yours is sent to it.',
    `- Work in the product's own repository when your place is one (its marketing folder may hold channels/${vc}/: read AGENTS.md and docs/ there first), else in your task folder. Name the video's folder ${slug}.`,
    '- Keep the finished .mp4, captions.srt and cover.jpg in a place that is still there after this work has ended: the owner takes the video from that folder and posts it by hand. Never commit the video.',
    '',
    'WHAT TO ANSWER',
    'Your answer is all that reaches the team, and a long one is cut: keep the whole of it under 3,000 bytes. Say in one or two sentences what you made, then end with exactly one fenced JSON block, with these keys and nothing after it:',
    '```json',
    JSON.stringify({ request_id, title: '<the video\'s title, at most 120 characters>', hook: '<the opening line>', caption: '<the TikTok caption with its hashtags and NO link, at most 900 characters>', first_comment: '<the comment to post under the video; the running campaign\'s link goes here when the source names one; else \"\">', duration_s: 30, file: '<where the .mp4 is on your machine>' }),
    '```',
    '',
    'DONE WHEN',
    'The .mp4 is finished with no failed check and the block above names it. If the video could not be made, answer outcome: failed with one sentence on what stopped you, and no block; retry a failed stage once, not more.',
  ];
}
