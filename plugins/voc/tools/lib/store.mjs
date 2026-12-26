// The two runtime services the ledger tools use: this plugin's own tables (contract plugin-storage v1, per-call
// SOOT_STORAGE_URL/TOKEN) and, for the one-time import only, the plugin's folder in the team's Files (runtime scope
// files.write, per-call SOOT_RUNTIME_URL/TOKEN). Neither address nor token is ever tool input.
import { fail } from './rules.mjs';
import { storageClient } from './plugin-storage.mjs';

export const { storage, wrap } = storageClient({ fail, order: 'day' });
export { eq, gte, lte } from './plugin-storage.mjs';

function runtimeFiles(env) {
  const base = env.SOOT_RUNTIME_URL, token = env.SOOT_RUNTIME_TOKEN;
  if (!base || !String(token ?? '').startsWith('srt_')) {
    fail('runtime_token_required', 'Reading the import file needs the runtime scope files.write, which this call was not given: pass the rows inline instead (rows, as operator/ledger-export --stdout prints them).');
  }
  return { url: path => `${base.replace(/\/+$/, '')}/v1/runtime/files?path=${encodeURIComponent(path)}`, auth: `Bearer ${token}` };
}

/** Read one file of this plugin's folder in the calling team's Files (else the calling Soot's): `voc/<path>`. */
export async function readPluginFile(env, path, fetchImpl = fetch) {
  const f = runtimeFiles(env);
  const res = await fetchImpl(f.url(path), { method: 'GET', headers: { Authorization: f.auth } });
  if (res.status === 404) fail('not_found', `No file voc/${path} in the Files of this call (a schedule of one Soot reads that Soot's own Files, soot:<id>; a call inside a team reads the team's). Run operator/ledger-export first (--to names the level).`);
  if (!res.ok) fail('files_failed', `runtime files answered ${res.status}`);
  return res.text();
}

/** Replace one file of this plugin's folder (the import empties its file so no contact stays in the Files). */
export async function writePluginFile(env, path, body, fetchImpl = fetch) {
  const f = runtimeFiles(env);
  const res = await fetchImpl(f.url(path), { method: 'PUT', headers: { Authorization: f.auth, 'Content-Type': 'application/json' }, body });
  return res.ok;
}
