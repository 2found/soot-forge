// The business record: one row per project, the operating facts of a small business that job skills read on
// demand (business_get) and that must never reach a writer's prompt: legal form, payday, payroll, personal
// transfer rules, the places its numbers come from. The customer-safe half (what it sells, to whom, the voice)
// is the Nest's project profile, not this table. Every save keeps the previous revision in business_history, so
// the page can show it and restore it.
//
// What is never stored: citizen ID numbers, bank account numbers, other people's phone numbers or addresses.
// Any text that carries a run of nine or more digits (formatted or not) is refused by code `personal_data`; the
// refusal names the field, never the value. A tax code is kept only as `tax_code` (10 or 13 digits) for the
// accountant packet and is never returned: reads say `tax_code_set`.
import { eq, fail, callerOf, short } from './base.mjs';

const PROJECT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const TEAM = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const LEGAL_FORMS = ['ho-kinh-doanh', 'cong-ty', 'chua-dang-ky', 'unknown'];
export const TAX_FILING = ['tu-khai', 'ke-toan', 'unknown'];
export const OUTPUTS = ['chat', 'xlsx', 'page'];
export const SOURCE_KINDS = ['mcp', 'sheet', 'file', 'pasted', 'none'];
/** The plugin's job skills a record may hand to a team of the company's own (`owners`); the rest go to the office team. */
export const JOBS = ['business-pulse', 'cash-forecast', 'receivables', 'month-close', 'customer-reply', 'review-replies', 'stock-plan', 'quote-builder', 'niche-audit'];
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const CATEGORY = /^[a-z][a-z0-9_]{0,31}$/;
const FIELDS = ['name', 'what', 'channels', 'legal_form', 'tax_filing', 'country', 'currency', 'timezone', 'fy_end', 'staff', 'payday', 'payroll_monthly', 'personal_mixed', 'personal_rules', 'headaches', 'sources', 'cadence', 'output', 'office_team', 'owners', 'tax_code'];
const JSON_FIELDS = new Set(['channels', 'personal_rules', 'headaches', 'sources', 'cadence', 'owners']);
export const HISTORY_KEEP = 50;

// ---------- personal data ----------
const ID_WORDS = /(cccd|cmnd|cmt|can cuoc|căn cước|chung minh|chứng minh|so tai khoan|số tài khoản|stk)\D{0,12}\d/i;
const BARE_RUN = /(^|[^\d.,])\d{9,}([^\d.,]|$)/;
const GROUPED_RUN = /(^|[^\d])\d{2,4}([ -]\d{2,4}){2,5}([^\d]|$)/;
const digitsIn = s => (s.match(/\d/g) ?? []).length;
/** True when a text carries something that looks like an ID, an account or a phone number. */
export function looksPersonal(text) {
  const s = String(text ?? '');
  if (/^https?:\/\//i.test(s.trim())) return false;
  if (ID_WORDS.test(s) || BARE_RUN.test(s)) return true;
  const g = GROUPED_RUN.exec(s);
  return !!g && digitsIn(g[0]) >= 9;
}
function scanPersonal(value, path, out) {
  if (typeof value === 'string') { if (looksPersonal(value)) out.push(path); return; }
  if (Array.isArray(value)) { value.forEach((v, i) => scanPersonal(v, `${path}[${i}]`, out)); return; }
  if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) scanPersonal(v, `${path}.${k}`, out);
}

// ---------- shape ----------
const text = (v, field, max) => {
  if (typeof v !== 'string') fail('invalid_request', `${field} is text.`);
  const t = v.trim();
  if (!t) fail('invalid_request', `${field} is empty; leave it out instead.`);
  if ([...t].length > max) fail('invalid_request', `${field} is at most ${max} characters.`);
  return t;
};
const list = (v, field, maxItems, maxLen) => {
  if (!Array.isArray(v)) fail('invalid_request', `${field} is a list.`);
  if (v.length > maxItems) fail('invalid_request', `${field} has at most ${maxItems} entries.`);
  return v.map(x => text(x, field, maxLen));
};
const whole = (v, field, lo, hi) => {
  if (!Number.isInteger(v) || v < lo || v > hi) fail('invalid_request', `${field} is a whole number from ${lo} to ${hi}.`);
  return v;
};
const validZone = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };

/** Checks and normalizes the fields of a patch. Returns only the fields that were sent. */
export function checkPatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('invalid_request', 'patch is an object of fields to set.');
  const unknown = Object.keys(patch).filter(k => !FIELDS.includes(k));
  if (unknown.length) fail('invalid_request', `Unknown field: ${unknown.join(', ')}. Fields: ${FIELDS.join(', ')}.`);
  const out = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) { out[k] = null; continue; }
    switch (k) {
      case 'name': out.name = text(v, k, 120); break;
      case 'what': out.what = text(v, k, 400); break;
      case 'channels': out.channels = list(v, k, 12, 40); break;
      case 'legal_form': if (!LEGAL_FORMS.includes(v)) fail('invalid_request', `legal_form is one of ${LEGAL_FORMS.join(', ')}.`); out.legal_form = v; break;
      case 'tax_filing': if (!TAX_FILING.includes(v)) fail('invalid_request', `tax_filing is one of ${TAX_FILING.join(', ')}.`); out.tax_filing = v; break;
      case 'country': if (!/^[A-Z]{2}$/.test(v)) fail('invalid_request', 'country is a two-letter code such as VN.'); out.country = v; break;
      case 'currency': if (!/^[A-Z]{3}$/.test(v)) fail('invalid_request', 'currency is a three-letter code such as VND.'); out.currency = v; break;
      case 'timezone': if (typeof v !== 'string' || !validZone(v)) fail('invalid_request', 'timezone is an IANA name such as Asia/Ho_Chi_Minh.'); out.timezone = v; break;
      case 'fy_end': {
        const m = /^(\d{2})-(\d{2})$/.exec(String(v));
        const ok = m && new Date(Date.UTC(2024, Number(m[1]) - 1, Number(m[2]))).toISOString().slice(5, 10) === v;
        if (!ok) fail('invalid_request', 'fy_end is MM-DD, such as 12-31.');
        out.fy_end = v; break;
      }
      case 'staff': out.staff = whole(v, k, 0, 500); break;
      case 'payday': out.payday = whole(v, k, 1, 31); break;
      case 'payroll_monthly': if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1e12) fail('invalid_request', 'payroll_monthly is a number of dong the owner gave.'); out.payroll_monthly = Math.round(v); break;
      case 'personal_mixed': if (typeof v !== 'boolean') fail('invalid_request', 'personal_mixed is true or false.'); out.personal_mixed = v; break;
      case 'personal_rules': out.personal_rules = list(v, k, 10, 80); break;
      case 'headaches': out.headaches = list(v, k, 8, 80); break;
      case 'output': if (!OUTPUTS.includes(v)) fail('invalid_request', `output is one of ${OUTPUTS.join(', ')}.`); out.output = v; break;
      case 'office_team': if (typeof v !== 'string' || !TEAM.test(v)) fail('invalid_request', 'office_team is a team id.'); out.office_team = v; break;
      case 'owners': {
        // A company that already runs teams says which of them does each job (business-pulse → the team that reads
        // the numbers); a job with no owner goes to office_team. A null owner removes that job's line.
        if (!v || typeof v !== 'object' || Array.isArray(v)) fail('invalid_request', `owners is an object of job: team id, jobs from ${JOBS.join(', ')}.`);
        out.owners = {};
        for (const [job, team] of Object.entries(v)) {
          if (!JOBS.includes(job)) fail('invalid_request', `owners.${short(job, 30)} is not a job of this plugin; jobs: ${JOBS.join(', ')}.`);
          if (team !== null && (typeof team !== 'string' || !TEAM.test(team))) fail('invalid_request', `owners.${job} is a team id.`);
          out.owners[job] = team;
        }
        break;
      }
      case 'tax_code': if (typeof v !== 'string' || !/^\d{10}(-\d{3})?$/.test(v)) fail('invalid_request', 'tax_code is 10 digits, or 10 digits, a dash and 3 digits.'); out.tax_code = v; break;
      case 'cadence': {
        if (!v || typeof v !== 'object' || Array.isArray(v)) fail('invalid_request', 'cadence is {day, time}.');
        const { day, time, ...rest } = v;
        if (Object.keys(rest).length || !DAYS.includes(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(time))) fail('invalid_request', `cadence is {day: ${DAYS.join('|')}, time: "HH:MM"}.`);
        out.cadence = { day, time }; break;
      }
      case 'sources': {
        if (!v || typeof v !== 'object' || Array.isArray(v)) fail('invalid_request', 'sources is an object keyed by category.');
        const cats = Object.keys(v);
        if (cats.length > 16) fail('invalid_request', 'sources has at most 16 categories.');
        out.sources = {};
        for (const c of cats) {
          if (!CATEGORY.test(c)) fail('invalid_request', `Source category ${short(c, 20)} is lowercase letters, digits and _.`);
          const s = v[c];
          if (s === null) { out.sources[c] = null; continue; }
          if (!s || typeof s !== 'object' || Array.isArray(s)) fail('invalid_request', `sources.${c} is {kind, ref, columns, read_at}.`);
          const { kind, ref, columns, read_at, ...rest } = s;
          if (Object.keys(rest).length) fail('invalid_request', `sources.${c} has unknown keys: ${Object.keys(rest).join(', ')}.`);
          if (!SOURCE_KINDS.includes(kind)) fail('invalid_request', `sources.${c}.kind is one of ${SOURCE_KINDS.join(', ')}.`);
          const one = { kind };
          if (ref !== undefined && ref !== null) one.ref = text(ref, `sources.${c}.ref`, 300);
          if (columns !== undefined && columns !== null) {
            if (!columns || typeof columns !== 'object' || Array.isArray(columns) || Object.keys(columns).length > 40) fail('invalid_request', `sources.${c}.columns is an object of at most 40 role: column pairs.`);
            one.columns = Object.fromEntries(Object.entries(columns).map(([role, col]) => {
              if (!CATEGORY.test(role) || (typeof col !== 'string' && !Number.isInteger(col))) fail('invalid_request', `sources.${c}.columns.${short(role, 20)} maps a role to a header or an index.`);
              return [role, typeof col === 'string' ? text(col, `sources.${c}.columns.${role}`, 120) : col];
            }));
          }
          if (read_at !== undefined && read_at !== null) {
            if (typeof read_at !== 'string' || Number.isNaN(Date.parse(read_at))) fail('invalid_request', `sources.${c}.read_at is a date.`);
            one.read_at = read_at;
          }
          out.sources[c] = one;
        }
        break;
      }
      default: break;
    }
  }
  return out;
}

/** Refuses a patch whose texts look like an ID, an account or a phone number. Names the field, never the value. */
export function refusePersonal(patch) {
  const hits = [];
  for (const [k, v] of Object.entries(patch)) if (k !== 'tax_code') scanPersonal(v, k, hits);
  if (hits.length) fail('personal_data', `Not saved: ${hits.slice(0, 3).join(', ')} looks like an ID number, a bank account or a phone number. The record never holds those; say what it is for in words ("tiền nhà", "lương Lan") instead.`);
}

// ---------- rows ----------
const asRow = (patch, current = {}, replace = false) => {
  const row = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'owners' && v && !replace) {
      const merged = { ...(current.owners ?? {}) };
      for (const [job, team] of Object.entries(v)) { if (team === null) delete merged[job]; else merged[job] = team; }
      row.owners = Object.keys(merged).length ? merged : null;
    } else if (k === 'sources' && v && !replace) {
      const merged = { ...(current.sources ?? {}) };
      for (const [c, s] of Object.entries(v)) { if (s === null) delete merged[c]; else merged[c] = { ...(merged[c] ?? {}), ...s, ...(s.columns ? { columns: { ...(merged[c]?.columns ?? {}), ...s.columns } } : {}) }; }
      row.sources = Object.keys(merged).length ? merged : null;
    } else row[k] = v;
  }
  return row;
};

const FIELD_SET = new Set(FIELDS);
/** The record as the tools return it: no tax code, only whether one is set. */
export function recordOf(r) {
  if (!r) return null;
  const out = { project: r.project };
  for (const k of FIELDS) {
    if (k === 'tax_code') continue;
    if (r[k] !== null && r[k] !== undefined) out[k] = r[k];
  }
  out.tax_code_set = !!r.tax_code;
  out.onboarded_at = r.onboarded_at ?? null;
  out.revision = r.revision;
  out.updated_at = r.updated_at ?? null;
  return out;
}
const snapshot = r => Object.fromEntries(FIELDS.filter(k => r[k] !== null && r[k] !== undefined).map(k => [k, r[k]]));

async function resolveProject(input, deps, { write }) {
  const raw = input.project ?? deps.project;
  if (raw !== undefined && raw !== null && raw !== '') {
    if (typeof raw !== 'string' || !PROJECT.test(raw)) fail('invalid_request', 'project is a project id.');
    return raw;
  }
  if (write) fail('needs_product', 'Name the business\'s project (project): the record belongs to one project.');
  const rows = await deps.store.query('business', [], { limit: 3 });
  if (rows.length === 0) return null;
  if (rows.length === 1) return rows[0].project;
  fail('needs_product', `There is more than one business record (${rows.map(r => r.project).join(', ')}); name one with project.`);
  return null;
}

async function load(store, project) { return project ? store.one('business', [eq('project', project)]) : null; }

export async function business_get(input, deps) {
  const project = await resolveProject(input, deps, { write: false });
  const row = await load(deps.store, project);
  return row ? { exists: true, business: recordOf(row) } : { exists: false, project, business: null };
}

async function writeRecord(deps, project, patch, { expect, by, replace = false }) {
  const current = await load(deps.store, project);
  const now = new Date(deps.now).toISOString();
  if (!current) {
    if (expect !== undefined && expect !== 0) fail('stale', 'The record does not exist yet.');
    if (!patch.name) fail('invalid_request', 'A first save needs a name.');
    const row = { project, ...asRow(patch, {}, replace), revision: 1, onboarded_at: now };
    try { await deps.store.insert('business', row); } catch (e) { if (e.code === 'conflict') fail('stale', 'The record was just created by another call; read it again.'); throw e; }
    return { created: true, row: { ...row }, changed: Object.keys(patch) };
  }
  if (expect !== undefined && Number(expect) !== current.revision) fail('stale', 'The record changed since it was read; read it again.');
  const set = { ...asRow(patch, current, replace), revision: current.revision + 1 };
  const changed = Object.keys(patch).filter(k => k === 'sources' || JSON.stringify((k === 'owners' ? set.owners : patch[k]) ?? null) !== JSON.stringify(current[k] ?? null));
  const hit = await deps.store.update('business', [eq('project', project), eq('revision', current.revision)], set);
  if (!hit) fail('stale', 'The record changed since it was read; read it again.');
  await deps.store.insert('business_history', { project, revision: current.revision, data: snapshot(current), by: String(by ?? ''), at: now });
  return { created: false, row: { ...current, ...set }, changed };
}

export async function business_save(input, deps) {
  const project = await resolveProject(input, deps, { write: true });
  const who = callerOf(deps.ctx);
  let patch;
  if (input.restore !== undefined) patch = await restorePatch(deps, project, input.restore);
  else patch = checkPatch(input.patch);
  if (!Object.keys(patch).length) fail('invalid_request', 'Nothing to save: patch is empty.');
  if (input.restore === undefined) refusePersonal(patch);
  const out = await writeRecord(deps, project, patch, { expect: input.expect_revision, by: who.by, replace: input.restore !== undefined });
  return { saved: true, created: out.created, changed: out.changed, business: recordOf(out.row) };
}

/** A past revision as a patch: every field of the snapshot, and null for what the snapshot did not have. */
async function restorePatch(deps, project, revision) {
  if (!Number.isInteger(revision) || revision < 1) fail('invalid_request', 'restore is a revision number.');
  const past = await deps.store.one('business_history', [eq('project', project), eq('revision', revision)]);
  if (!past) fail('not_found', `There is no saved revision ${revision}.`);
  const data = past.data ?? {};
  const patch = {};
  for (const k of FIELDS) {
    if (k === 'tax_code') continue; // the tax code is changed by saving it, never by restoring
    patch[k] = data[k] === undefined ? null : data[k];
  }
  // A restore may set a field back to unset; `sources` is replaced whole, not merged.
  return { ...patch };
}

// ---------- the Hồ sơ page ----------
export const SAMPLES = ['Tuần này bán sao?', 'Tháng này có đủ tiền trả lương không?', 'Ai còn nợ tiền mình?', 'Khách đang giận, giúp mình trả lời'];

export async function business_view(input, deps) {
  const project = await resolveProject(input, deps, { write: false }).catch(e => { if (e.code === 'needs_product') return null; throw e; });
  const row = await load(deps.store, project);
  const who = callerOf(deps.ctx);
  const revisions = project ? (await deps.store.query('business_history', [eq('project', project)], { order: 'revision', desc: true, limit: 20 }))
    .map(h => ({ revision: h.revision, at: h.at, by: h.by })) : [];
  return { project, exists: !!row, can_act: who.onPage, samples: SAMPLES, business: recordOf(row), revisions };
}

export async function business_action(input, deps) {
  const who = callerOf(deps.ctx);
  if (!who.onPage) fail('forbidden', 'Only the person, on the Hồ sơ page, acts here.');
  const project = await resolveProject(input, deps, { write: true });
  if (input.revision !== undefined && input.op !== 'restore') {
    const current = await load(deps.store, project);
    if (!current || Number(input.revision) !== current.revision) fail('stale', 'The record changed since the page read it.');
  }
  switch (input.op) {
    case 'restore': {
      const patch = await restorePatch(deps, project, input.revision);
      const out = await writeRecord(deps, project, patch, { by: 'person', replace: true });
      return { saved: true, changed: out.changed, business: recordOf(out.row) };
    }
    case 'edit': {
      const patch = checkPatch(input.patch);
      refusePersonal(patch);
      if (!Object.keys(patch).length) fail('invalid_request', 'Nothing to save: patch is empty.');
      const out = await writeRecord(deps, project, patch, { by: 'person' });
      return { saved: true, changed: out.changed, business: recordOf(out.row) };
    }
    default: return fail('invalid_request', 'op is restore or edit.');
  }
}

export { FIELDS, FIELD_SET, JSON_FIELDS };
