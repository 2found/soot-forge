// niche-audit: its skill carries the method without bbs, the report checker agrees with the knockout rules, the
// re-check template exists, and the bridges only draft.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkAudit, parseReport } from './niche-report.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const skill = readFileSync(`${root}skills/niche-audit/SKILL.md`, 'utf8');
const cmd = readFileSync(`${root}commands/niche-recheck.md`, 'utf8');

test('the skill keeps the method and drops bbs', () => {
  assert.ok(!/\bbbs\b|BBS_|\.babysit|yt-dlp|mlx|brew install/.test(skill.replace(/Changed:[\s\S]*$/, '')), 'no bbs bits');
  for (const s of ['## Modes', '## The thesis', '## Evidence rules', '## The nine steps', '## Scorecard and verdict', '## The report', '## Bridges to the goals', 'measured', 'observed', 'inferred', 'Knockouts', '30 real', 'stop below a third']) assert.ok(skill.includes(s), s);
  for (let i = 1; i <= 9; i++) assert.match(skill, new RegExp(`^${i}\\. \\*\\*`, 'm'), `step ${i}`);
  assert.match(skill, /Never install software/);
  assert.match(skill, /outcome: failed/);
  assert.match(skill, /Adapted from the 2build `niche-audit` skill/);
  assert.match(skill, /small-business_goal_propose/);
  assert.match(skill, /Activate a goal/);
});

test('the re-check template is quarterly, optional product, names its argument', () => {
  assert.match(cmd, /argument-hint: "\[report path\]"/);
  assert.match(cmd, /repeat: "0 9 1 \*\/3 \*"/);
  assert.match(cmd, /product: optional/);
});

const evidence = Array.from({ length: 12 }, (_, i) => `- E${i + 1} · measured · 2026-12-19 · https://example.com/${i + 1}\n  x`).join('\n');
const table = rows => ['| Criterion | Score | Level | Evidence | Ids |', '|---|---|---|---|---|', ...rows.map(([c, s, l, e, ids]) => `| ${c} | ${s} | ${l} | ${e} | ${ids} |`)].join('\n');
const good = [['Market growth', 'strong', 'measured', 'rising 5 years', 'E1'], ['Product timing', 'ok', 'measured', 'flat', 'E2'], ['Real use', 'strong', 'observed', '7 sources', 'E3'], ['Brand gap', 'strong', 'observed', '12% name a brand', 'E4'], ['Identity hook', 'ok', 'observed', 'x', 'E5'], ['Early adopters', 'ok', 'observed', 'x', 'E6'], ['Content hook', 'strong', 'inferred', 'x', 'E7'], ['One-person make path', 'ok', 'measured', 'x', 'E8'], ['Willingness to pay', 'ok', 'measured', 'x', 'E9'], ['Margin', 'unknown', '-', 'no quotes yet', '']];

test('the checker accepts a consistent GO and refuses the inconsistent ones', () => {
  const ok = `${table(good)}\n\nVerdict: AUDITED(GO, strong=4 ok=5 weak=0 unknown=1)`;
  assert.deepEqual(checkAudit(ok, evidence), []);
  assert.equal(parseReport(ok).rows.length, 10);
  const weakGrowth = good.map(r => (r[0] === 'Market growth' ? ['Market growth', 'weak', 'measured', 'falling', 'E1'] : r));
  const bad = `${table(weakGrowth)}\n\nVerdict: AUDITED(GO, strong=3 ok=5 weak=1 unknown=1)`;
  assert.match(checkAudit(bad, evidence).join(), /knockout/);
  assert.match(checkAudit(`${table(good)}\n\nVerdict: AUDITED(GO, strong=5 ok=4 weak=0 unknown=1)`, evidence).join(), /counts/);
  assert.match(checkAudit(`${table(good)}\n\nVerdict: GO`, evidence).join(), /grammar/);
  assert.match(checkAudit(`${table(good)}\n\nVerdict: AUDITED(GO, strong=4 ok=5 weak=0 unknown=1)`, evidence.replace('E4', 'E40')).join(), /E4 not in the evidence log/);
  const noWtp = good.map(r => (r[0] === 'Willingness to pay' ? ['Willingness to pay', 'weak', 'measured', 'free apps only', 'E9'] : r));
  assert.match(checkAudit(`${table(noWtp)}\n\nVerdict: AUDITED(GO, strong=4 ok=4 weak=1 unknown=1)`, evidence).join(), /willingness/);
  const wtpWatch = `${table(noWtp)}\n\nVerdict: AUDITED(WATCH, strong=4 ok=4 weak=1 unknown=1)`;
  assert.deepEqual(checkAudit(wtpWatch, evidence), []);
});

test('the checker reads a part-named verdict and an unknown level, as a live audit wrote them', () => {
  const rows = good.map(r => (r[1] === 'unknown' ? [r[0], 'unknown', 'unknown', r[3], r[4]] : r));
  const named = `${table(rows)}\n\nVerdict: AUDITED(bát gốm: WATCH, strong=4 ok=5 weak=0 unknown=1)`;
  assert.equal(parseReport(named).rows.length, 10);
  assert.deepEqual(checkAudit(named, evidence), []);
});
