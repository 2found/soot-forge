// The desk ledger's rules, in one place and with no I/O: how a note is normalized, where it goes (route) and when
// its row closes. Every tool (ledger_file, ledger_sweep, ledger_import) applies these same functions, so a row
// closes the same way whether the desk filed it a minute ago or it came from the old soot-level `support` table
// (the table a desk kept with the `data` tool before this ledger).

export class LedgerError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (code, message) => { throw new LedgerError(code, message); };

export const KINDS = ['feedback', 'bug', 'feature_request', 'question', 'lead', 'complaint'];
/** What only the founder (the person who owns the product) decides. Nothing else becomes a founder need. */
export const DECISIONS = ['money', 'account', 'policy'];
export const ROUTES = ['founder', 'engineering', 'digest'];
/** Stored as the first ledgers wrote them: `cao` is high, `thuong` is normal. */
export const SEVERITIES = ['cao', 'thuong'];
/** The ledger keeps what the customer heard in the old table's words, so imported rows need no translation. */
export const ANSWERS = ['answered', 'partly-answered', 'unanswered'];

const REF = /^FB-[A-Z0-9-]{2,40}$/;

/** `FB-…` as the event writes it, upper-cased; anything else is refused. */
export function normRef(v) {
  const ref = String(v ?? '').trim().toUpperCase();
  if (!REF.test(ref)) fail('invalid_input', 'ref is the note\'s FB-… code.');
  return ref;
}

const CHAT = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
const CHAT_LINK = 'soot://conversation/';

/** The id of the chat a note came from, out of the event's `Conversation:` value or a link to the chat; '' when none. */
export function normChat(v) {
  const given = String(v ?? '').trim().replace(/^Conversation:\s*/i, '').split(/[\s·]/)[0];
  const id = given.startsWith(CHAT_LINK) ? given.slice(CHAT_LINK.length) : given;
  if (id && !CHAT.test(id)) fail('invalid_input', 'chat is the id after "Conversation:" in the note\'s event, or soot://conversation/<id>.');
  return id;
}
/** The chat as a link the app opens; '' for a row that names none. */
export const chatLink = id => (id ? CHAT_LINK + id : '');

/** The event's yes / partly / no, or the old table's answered / partly-answered / unanswered; anything else is unknown. */
export function normAnswered(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (['yes', 'có', 'co', 'answered'].includes(s)) return 'answered';
  if (['partly', 'một phần', 'mot phan', 'partly-answered', 'partial'].includes(s)) return 'partly-answered';
  if (['no', 'chưa', 'chua', 'unanswered'].includes(s)) return 'unanswered';
  return null;
}

/** What the `product` column of a row holds: the team, which is the product; `chung` outside a team. */
export const NO_TEAM = 'chung';

/** A severity in the stored words, also from the English words an older desk table used (high, normal). */
export function normSeverity(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (SEVERITIES.includes(s)) return s;
  if (s === 'high') return 'cao';
  if (s === 'normal') return 'thuong';
  return null;
}

export const normDecision = v => (DECISIONS.includes(String(v ?? '').trim().toLowerCase()) ? String(v).trim().toLowerCase() : null);

/** Tags as a sorted, de-duplicated comma list (the old table's form). */
export function mergeTags(...lists) {
  const out = new Set();
  for (const l of lists) for (const t of String(Array.isArray(l) ? l.join(',') : l ?? '').split(',')) {
    const tag = t.trim().toLowerCase();
    if (/^[a-z0-9][a-z0-9_-]{0,31}$/.test(tag)) out.add(tag);
  }
  return [...out].sort().join(',');
}

/**
 * Where a note goes. Only a money, account or policy decision reaches the founder (a lead who left a contact is a
 * sale, so money). A technical fault is engineering's: its voc row (kind bug) is the backlog the analyst ranks into
 * the founder's product decisions; it never becomes a founder need on its own. The rest feeds the digest and voc.
 */
export function routeOf({ kind, decision, contact }) {
  if (decision && DECISIONS.includes(decision)) return 'founder';
  if (kind === 'lead' && String(contact ?? '').trim()) return 'founder';
  if (kind === 'bug') return 'engineering';
  return 'digest';
}

/** The decision a founder row carries: the one given, else money for a lead with a contact. */
export const decisionOf = ({ kind, decision, contact }) => decision ?? (kind === 'lead' && String(contact ?? '').trim() ? 'money' : null);

/**
 * Whether an open row closes, and why. A row closes when the customer already got the answer and nothing waits on
 * our side: answered in full and not a founder item. A repeat of an issue already in the ledger closes onto its
 * original. Rules only ever close: a row a person or the desk closed stays closed, and nothing here reopens one.
 */
export function closeOf(row) {
  if (row.status === 'done') return null;
  if (row.duplicate_of) return 'duplicate';
  if (row.route === 'founder') return null;
  if (row.answered === 'answered') return 'answered';
  return null;
}

// ---------- the theme for the company-wide voc row (no identity) ----------
/** The same scrub as tools/voc-record: no email, link, uuid, phone-like digit run or long id reaches voc. */
export function scrub(s) {
  return String(s ?? '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g, '')
    .replace(/(https?|soot):\/\/\S+/g, '')
    .replace(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g, '')
    .replace(/[0-9][0-9 .()+-]{6,}[0-9]/g, '')
    .replace(/[A-Za-z0-9_-]{24,}/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

// ---------- time ----------
// The ledger day is a calendar day in the zone of the plugin setting VOC_TIMEZONE (an IANA name such as
// Europe/Berlin), UTC when it is not set. A zone the platform does not know is refused, never guessed.
const DAY = 86_400_000;
export const iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
export function zoneOf(given) {
  const zone = String(given ?? '').trim() || 'UTC';
  try { new Intl.DateTimeFormat('en-CA', { timeZone: zone }); } catch { fail('invalid_config', `VOC_TIMEZONE ${JSON.stringify(zone.slice(0, 64))} is not an IANA time zone (for example Europe/Berlin).`); }
  return zone;
}
/** YYYY-MM-DD of an instant in a zone. */
export function localDay(ms, zone = 'UTC') {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? ''));
