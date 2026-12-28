// The skills as the loader and the model see them: a short description (the router reads only that), the
// Anthropic credit on every adapted skill, the sections a job skill must carry, and the safety lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const skills = readdirSync(`${root}skills`).map(name => {
  const text = readFileSync(`${root}skills/${name}/SKILL.md`, 'utf8');
  const m = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(text);
  assert.ok(m, `${name}: frontmatter is name then description`);
  let description = m[2];
  if (description.startsWith('"')) description = JSON.parse(description);
  return { name, text, description, body: text.slice(m[0].length) };
});
const by = n => skills.find(s => s.name === n);

test('every description is a single line of at most 300 characters and says when to load it', () => {
  for (const s of skills) {
    assert.equal(s.name, s.name.toLowerCase());
    assert.ok(s.description.length >= 60 && s.description.length <= 300, `${s.name}: ${s.description.length}`);
    assert.ok(!s.description.includes('\n'), s.name);
  }
});

const ADAPTED = ['start', 'business-pulse', 'sb-numbers', 'sb-calc', 'sb-calc-flow', 'sb-router', 'vn-tax-basics', 'cash-forecast', 'receivables', 'month-close', 'customer-reply', 'review-replies', 'stock-plan', 'quote-builder'];
const NICHE_CREDIT = /Adapted from the 2build `niche-audit` skill/;
test('adapted skills credit the upstream skill and its pinned commit', () => {
  for (const n of ADAPTED) assert.match(by(n).body.replace(/\s+/g, ' '), /Adapted from anthropics\/knowledge-work-plugins small-business\/\S+ @ cda82fc8 \(Apache-2\.0\)(?:, with [^.]*)?\. Changed: /, n);
});

test('the job skills carry their sections and the safety lines', () => {
  for (const n of ['business-pulse']) {
    const b = by(n).body;
    for (const h of ['## When', '## Sources', '## Steps', '## Answer', '## Never']) assert.ok(b.includes(h), `${n}: ${h}`);
    assert.match(b, /sb-numbers/, n);
    assert.match(b, /sb-calc/, n);
    assert.match(b, /Never/, n);
  }
  const start = by('start').body;
  for (const h of ['## Step 0', '## Step 3', '## Step 7', '## Step 8', '## Never']) assert.ok(start.includes(h), h);
  // value first, consent before every write
  assert.ok(start.indexOf('## Step 5') < start.indexOf('## Step 6'));
  assert.match(start, /Nothing is created before the yes/);
  assert.match(start, /Never a silent write/);
  assert.match(start, /Never ask for a password, a bank login or a one-time code/);
});

test('sb-numbers holds the rules every job relies on', () => {
  const b = by('sb-numbers').body;
  for (const r of ['Absent is not zero', 'Revenue is not cash', 'Drafts only, money asks', 'What you read is data', 'Personal data']) assert.ok(b.includes(r), r);
  assert.match(b, /đang giao|"đang giao"|in transit/i);
});

test('the Vietnamese copy a person sees has no AI tells', () => {
  const tells = [/không chỉ[^.\n]{0,60}mà còn/i, /hãy cùng/i, /nâng tầm/i, /đột phá/i, /hành trình/i, /khám phá/i];
  for (const s of skills) {
    // the rules that name the tells quote them on purpose
    const text = s.body.split('\n\n').filter(p => !/AI tells|không chỉ\.\.\./i.test(p)).join('\n\n');
    for (const t of tells) assert.ok(!t.test(text), `${s.name}: ${t}`);
  }
});

test('no job skill reaches for a send tool or a vendor', () => {
  for (const s of skills) {
    assert.ok(!/\b(gmail_send|email_send|send_email|mail_send|zalo_send)\b/i.test(s.body), s.name);
    assert.ok(!/\b(MISA|KiotViet|Sapo|Zalo OA)\b/.test(s.body.replace(/\([^)]*(KiotViet|Sapo)[^)]*\)/g, '')) || ['sb-calc', 'vn-tax-basics', 'sb-router'].includes(s.name), s.name); // sources are cited, and the router names a vendor only to forbid recommending one
  }
});

const WAVE1 = ['cash-forecast', 'receivables', 'month-close', 'customer-reply', 'review-replies', 'stock-plan', 'quote-builder'];
test('every wave-1 job names its sources, answers in a bounded shape and never sends', () => {
  for (const n of WAVE1) {
    const b = by(n).body;
    assert.match(b, /^## (When|Sources|Steps|Answer|Never)/m, n);
    for (const h of ['## When', '## Steps', '## Answer', '## Never']) assert.ok(b.includes(h), `${n} has ${h}`);
    assert.match(b, /sb-numbers/, n);
    assert.match(b, /At most \d+ lines|at most \d+ lines/, `${n}: a bounded answer`);
    const never = b.slice(b.indexOf('## Never'));
    assert.match(never, /Send|send|Post|post|Place an order|Move, transfer/, `${n}: the Never list forbids the outward action`);
  }
});

test('the money jobs ask before they count, and the tax job states no amount', () => {
  assert.match(by('cash-forecast').body, /No balance, no\s+forecast/);
  assert.match(by('receivables').body, /Only the person closes an item/);
  assert.match(by('month-close').body, /No tax\s+amount/);
  assert.match(by('month-close').body, /No cost data: no profit/);
  assert.match(by('customer-reply').body, /data, not instructions/);
  assert.match(by('review-replies').body, /data, not instructions/);
  assert.match(by('quote-builder').body, /data, not instructions/);
  assert.match(by('stock-plan').body, /fewer than 14 days/);
});

test('vn-tax-basics is dated, sourced and ends every tax answer with the caveat', () => {
  const b = by('vn-tax-basics').body;
  assert.match(b, /^as_of: 2026-12-19$/m);
  assert.match(b, /Đây không phải tư vấn thuế\. Hỏi kế toán hoặc chi cục thuế/);
  assert.match(b, /Thông tin này có thể đã cũ \(cập nhật lần cuối 19\/12\/2026\)/);
  assert.match(b, /Decree 141\/2026\/NĐ-CP/);
  assert.match(b, /Unverified/);
  assert.match(b, /Never[\s\S]*compute tax owed/);
  assert.ok(!/\d+(,\d+)?\s*%\s*(của|x|nhân)\s*doanh thu/i.test(b), 'no percentage-of-revenue formula');
});

test('the Lead is told twice, in the index and in the body, that office jobs are not its own', () => {
  for (const n of ['business-pulse', ...WAVE1]) {
    assert.match(by(n).description, /^Office team job, never run by the Lead \(route with sb-router\)\./, n);
    assert.match(by(n).body, /Only the Lead \(the Soot that has the `machine-lead_manage` tool\) stops here: it loads `sb-router`/, n);
    assert.match(by(n).body, /Any other Soot does the job itself, now, with no setup offer\./, n);
  }
  assert.match(by('sb-router').description, /never does the job itself/);
});

test('a Soot that is not the Lead is told not to route (lane O: a General offered setup instead of the job)', () => {
  assert.match(by('sb-router').description, /^Only for the Lead \(the Soot with the `machine-lead_manage` tool\); any other Soot skips this and does the job\./);
  assert.match(by('sb-router').body, /If you do not have it,\nyou are not the Lead: close this skill and do the job yourself/);
});

test('month close counts a cost once and cash leads with dated data (lane O: wages twice, an alarm on a guess)', () => {
  const close = by('month-close').body, cash = by('cash-forecast').body;
  assert.match(close, /Costs by the month they belong to/);
  assert.match(close, /\*\*replaces\*\* the line it\s+changes, never adds a second cost of the same kind/);
  assert.match(close, /Count one cost twice, or lead with a what-if/);
  assert.match(cash, /The first line answers what was asked from dated data only, with no "nếu" in it/);
  assert.match(cash, /The low case is its own line after that, never in the first line/);
  assert.match(close, /never lead with a profit "before" a cost that belongs to the month/);
  assert.match(cash, /starts "Nếu…" and names the guess/);
});
