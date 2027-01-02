// The rules of the idea ledger, pure: what may be tried at once, when an idea has to stop, what it used.
export class IdeaError extends Error { constructor(code, message) { super(message); this.code = code; } }
export const fail = (code, message) => { throw new IdeaError(code, message); };

const DAY = 86_400_000;
export const MAX_TRYING = 3;
/** What an idea gets before it has to stop. A Soot may ask for less, never for more: more is the person's press. */
export const LIMITS = { days: 14, maxDays: 30, tokens: 2_000_000, maxTokens: 3_000_000 };
export const MORE = { days: 7, tokens: 1_000_000 };

export const text = (value, name, max) => {
  const t = String(value ?? '').trim();
  if (!t) fail('invalid_request', `${name} is empty.`);
  if ([...t].length > max) fail('invalid_request', `${name} is at most ${max} characters.`);
  return t;
};
// A customer stays a count here: the ledger is read by every Soot of the team and by the team that takes over.
const PERSON = /[\w.+-]+@[\w-]+\.[a-z]{2,}|(?<!\d)(?:\+?84|0)\d{2,3}[ .-]?\d{3}[ .-]?\d{3,4}(?!\d)/i;
export const noPerson = (value, name) => { if (PERSON.test(value)) fail('personal_data', `${name} holds an e-mail address or a phone number. Say how many people, not who.`); return value; };
export const link = value => {
  if (value === undefined || value === null || value === '') return null;
  try { const u = new URL(value); if (u.protocol === 'https:' && !u.username && !u.password) return u.href; } catch { /* said below */ }
  return fail('invalid_request', 'A link is a public https address.');
};
export const slug = value => /^[a-z0-9][a-z0-9-]{1,39}$/.test(String(value ?? '')) ? value : fail('invalid_request', 'id is 2 to 40 lower-case letters, digits and -.');
export const whole = (value, name, max, byDefault) => {
  if (value === undefined) return byDefault;
  return Number.isInteger(value) && value >= 1 && value <= max ? value : fail('invalid_request', `${name} is from 1 to ${max}. More is for the person to give, on the Ý tưởng page.`);
};
export const dueAfter = (now, days) => new Date(now + days * DAY).toISOString();

/**
 * The tokens each step used: a step belongs to the run of the same Soot that was going on when it was written, and the
 * steps of one run share what it took. A finished run's share is final and stays with the step.
 */
export function shares(steps, runs, now) {
  const open = steps.filter(s => s.tokens === null || s.tokens === undefined), byRun = new Map();
  for (const s of open) {
    const at = Date.parse(s.created_at);
    const run = runs.find(r => r.soot === s.soot && Date.parse(r.started) <= at && (r.state === 'running' || at <= Date.parse(r.started) + r.duration_ms + 1000));
    if (run) byRun.set(run, [...(byRun.get(run) ?? []), s]);
  }
  const out = new Map();
  for (const [run, mine] of byRun) for (const s of mine) out.set(s.id, { tokens: Math.round(run.weighted_tokens / mine.length), final: run.state !== 'running' && Date.parse(run.started) + run.duration_ms <= now });
  return out;
}

/** Why an idea on trial has to stop now; "" while it may go on. */
export const stopReason = (idea, used, now) => idea.state !== 'trying' ? '' : now >= Date.parse(idea.due) ? 'time' : used >= idea.token_limit ? 'tokens' : '';
