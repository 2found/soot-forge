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

export async function factoryBrief({ root, name, vc, slug, where, platforms, source, title, key, request_id, skill = null }) {
  const doc = await channelDoc(root, vc);
  const out = '<your folder>/' + slug;
  const detail = [
    `Make ONE short vertical Vietnamese video (9x16)${name ? ` for ${name}` : ''} from the source below. Nobody answers questions while you work: decide from this brief. The video itself is in Vietnamese.`,
    skill ? `Use the marketing-video skill: read ${skill} first and follow its stages (your skill list does not show it; the skill says how to run its tool, mvf). Not there on this machine: make the video your own way and hand back the same files.`
      : 'Use the 2build marketing-video skill (mvf) when this machine has it: your skill list does not show it, so look for skills/marketing-video/SKILL.md in the installed 2build (bbs) plugin. Without it, make the video your own way and hand back the same files.',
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
  ].join('\n');
  return { key, request_id, title: `Video: ${title}`.slice(0, 120), detail };
}
