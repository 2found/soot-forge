// The real tools over a made-up store and a made-up record of runs. No runtime, no network.
import { readFileSync } from 'node:fs';
import { fakeStore } from '../../small-business/tests/fake-store.mjs';
import { run } from '../tools/ideas.mjs';
import { IdeaError } from '../tools/lib/rules.mjs';

const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
export const DAY = 86_400_000, HOUR = 3_600_000;
export const PAGE = { miniapp: { plugin: 'ideas', miniapp: 'board' }, viewer: { kind: 'operator' } };
export const PERSON = { approval: { id: 'ap-1' } };
export const BRIEF = { product: 'Mẫu báo giá Excel, 99.000 đ, tải về sau khi trả tiền.', buyers: 'Chủ xưởng mộc nhỏ, gặp ở hai nhóm nghề.', proof: '9 trên 14 bài hỏi xin mẫu có sẵn thuế.', numbers: '212 người xem, 11 người hỏi, 2 người trả tiền.', missing: 'Chưa có hóa đơn điện tử. Chưa có chính sách hoàn tiền.' };

export function world(start = Date.parse('2027-01-04T02:00:00Z')) {
  const w = { now: start, runs: [] };
  const store = fakeStore({ clock: () => w.now, plugin, Refusal: IdeaError });
  const env = { SOOT_RUNTIME_URL: 'http://soot', SOOT_RUNTIME_TOKEN: 'srt_x' };
  const fetchImpl = async () => (w.runs ? { ok: true, json: async () => ({ runs: w.runs, more: false }) } : { ok: false });
  w.store = store;
  w.call = (name, input = {}, ctx = {}) => run(name, { soot: 'main', ...ctx, input }, { store, now: w.now, env, fetchImpl });
  w.ran = (tokens, { soot = 'main', state = 'done' } = {}) => w.runs.unshift({ soot, state, started: new Date(w.now - 60_000).toISOString(), duration_ms: 120_000, weighted_tokens: tokens });
  w.add = (id, over = {}) => w.call('idea', { id, name: `Ý tưởng ${id}`, buyer: 'Chủ xưởng mộc nhỏ', why: '9 trên 14 bài hỏi xin một mẫu có sẵn thuế.', stop_when: '30 người xem mà không ai hỏi giá.', ...over });
  return w;
}
