// The runtime's work mail as this plugin sees it (Soot contract plugin-tasks): POST and GET /v1/runtime/tasks on one
// in-memory store. One request_id is one task; the same id with other words is a conflict, as in the runtime.
import { RUNTIME, TOKEN } from './stub-soot.mjs';

const FIELDS = ['to', 'title', 'detail', 'project', 'request_id', 'due', 'budget_tokens', 'guest'];
const reply = (status, json) => ({ ok: status < 300, status, json: async () => { if (json === undefined) throw new Error('not JSON'); return json; } });

export function fakeFactory({ team = 'xuong', projects = ['shop', 'studio'] } = {}) {
  const tasks = [], calls = [];
  const f = {
    tasks, calls, team, projects,
    /** {status, code, error}: every call is refused so; `only` limits it to one method. */
    refuse: null,
    /** 'before': the send never arrived; 'after': it arrived and the answer was lost; 'all': nothing answers. */
    lose: null,
    posts: () => calls.filter(c => c.method === 'POST'),
    /** What the runtime says of the work now; the newest one unless `request` names it. */
    set: (patch, request) => Object.assign(request ? tasks.find(t => t.request_id === request) : tasks.at(-1), patch),
    async fetch(url, { method, headers, body }) {
      const u = new URL(url), json = body ? JSON.parse(body) : null;
      calls.push({ method, path: u.pathname + u.search, body: json });
      if (u.origin !== RUNTIME || headers.authorization !== `Bearer ${TOKEN}`) return reply(401, { code: 'unauthorized', error: 'token' });
      if (f.lose === 'all' || (f.lose === 'before' && method === 'POST')) throw new TypeError('fetch failed');
      if (f.refuse && (!f.refuse.only || f.refuse.only === method)) return reply(f.refuse.status, f.refuse.json === null ? undefined : { code: f.refuse.code, error: f.refuse.error ?? f.refuse.code });
      if (method === 'GET') {
        const id = u.pathname.split('/tasks/')[1], t = tasks.find(x => (id ? x.id === decodeURIComponent(id) : x.request_id === u.searchParams.get('request_id')));
        return t ? reply(200, { task: view(t) }) : reply(404, { code: 'not_found', error: 'no such task' });
      }
      const extra = Object.keys(json).find(k => !FIELDS.includes(k));
      if (extra) return reply(400, { code: 'invalid_request', error: `unknown field "${extra}"` });
      if (json.to !== `team:${f.team}`) return reply(404, { code: 'mail_unknown_target', error: `no team ${json.to}` });
      if (json.project && !f.projects.includes(json.project)) return reply(400, { code: 'invalid_request', error: `unknown project "${json.project}"` });
      const had = tasks.find(t => t.request_id === json.request_id);
      if (had && (had.sent.title !== json.title || had.sent.detail !== json.detail || had.sent.to !== json.to)) return reply(409, { code: 'mail_conflict', error: 'other words' });
      const t = had ?? { id: `task-${tasks.length + 1}`, request_id: json.request_id, sent: json, to: json.to, project: json.project, state: 'doing', reason: 'run_working' };
      if (!had) tasks.push(t);
      if (f.lose === 'after') throw new TypeError('socket hang up');
      return reply(had ? 200 : 201, { task: view(t), ...(had ? { duplicate: true } : {}) });
    },
  };
  return f;
}
const view = ({ sent, ...t }) => t;
/** A finished run's answer as the runtime reads it back (work_status.go): the mail's reply is `done`, the outcome is its
 * first line and decides the state. A declined one reads as ended, like a done one. */
const READS = { done: ['done', 'reply_done'], declined: ['done', 'reply_done'], partial: ['waiting', 'task_review'], needs_input: ['waiting', 'reply_needs_person'], failed: ['failed', 'reply_failed'] };
export const answered = (outcome, text) => ({ state: READS[outcome][0], reason: READS[outcome][1], reply: { state: 'done', summary: `outcome: ${outcome}\n${text}`, at: '2026-11-09T04:00:00Z' } });
