// A fake app: answers bridge v2 calls from its own frame over an in-memory library (world.js), with a host receipt
// store keyed by request id (soot-pages §3). window.library is the test driver.
import { library, now } from './world.js';
const frame = document.getElementById('frame');
const { docs, receipts, state, view, action } = library(), hostReceipts = new Map();
const post = m => frame.contentWindow.postMessage(m, '*');
const tokens = { '--background': '#ffffff', '--foreground': '#1f1f1f', '--primary': '#2f5bd3' };
window.addEventListener('message', e => {
  if (e.source !== frame.contentWindow) return;
  const m = e.data, keys = Object.keys(m ?? {});
  if (m?.v !== 2) return;
  if (m.type === 'ready') { post({ v: 2, type: 'init', level: m.level ?? 1, theme: 'light', locale: 'vi', tokens, viewer: { kind: 'operator' }, project: null }); return; }
  if (m.type !== 'call' || keys.some(k => !['v', 'type', 'id', 'mode', 'input', 'request_id'].includes(k))) return;
  state.calls.push({ mode: m.mode, kind: m.input?.kind, request_id: m.request_id });
  const reply = r => setTimeout(() => post({ v: 2, type: 'result', id: m.id, ...r }), 30);
  if (state.busyNext) { state.busyNext = false; reply({ ok: false, error: { code: 'busy', message: 'busy' } }); return; }
  try {
    if (m.mode === 'action') {
      const seen = hostReceipts.get(m.request_id);
      const output = seen ? seen.output : action(m.input);
      const receipt = seen ? seen.receipt : { request_id: m.request_id, status: 'done', at: now() };
      if (!seen && output.status === 'succeeded') hostReceipts.set(m.request_id, { output, receipt });
      if (state.dropNext) { state.dropNext = false; return; } // the answer is lost on the way back
      reply({ ok: true, output, ...(output.status === 'succeeded' ? { receipt } : {}) });
    } else reply({ ok: true, output: view(m.input) });
  } catch (err) { reply({ ok: false, error: { code: 'tool_refused', message: err.message } }); }
});
window.library = {
  state, docs, receipts,
  dropNext() { state.dropNext = true; }, busyNext() { state.busyNext = true; },
  externalEdit(pool, id, content) { const d = docs.get(pool).get(id); Object.assign(d, { content, revision: d.revision + 1, updated_at: now() }); return d.revision; },
  doc(pool, id) { return docs.get(pool).get(id); },
  reloadFrame() { frame.src = '/page/index.html?' + Date.now(); },
};
