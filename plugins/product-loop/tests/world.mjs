// The two halves: the team that keeps the goals (small-business, its real tools) and the machine that has the factory (this
// plugin), each with its own store, and the wire between them. The `soot` CLI is a stub (data query, data insert against
// a file), the runtime's work mail a fake in memory, `bbs` a fake that answers for the tickets of older builds.
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fakeStore } from '../../small-business/tests/fake-store.mjs';
import { world, ITEM, PAGE, T0 } from '../../small-business/tests/loop-world.mjs';
import { LoopError } from '../tools/lib/base.mjs';
import { run } from '../tools/loop.mjs';
import { fakeBbs } from './fake-bbs.mjs';
import { fakeFactory } from './fake-factory.mjs';
import { RUNTIME, TOKEN, stubSoot } from './stub-soot.mjs';

export { DAY, ITEM, PAGE, world } from '../../small-business/tests/loop-world.mjs';
export const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));

/** This plugin on one machine: its own tables, a clock and the env the host would grant. */
export function machine({ env = {}, home, fetchImpl } = {}) {
  const w = { now: T0 };
  w.store = fakeStore({ clock: () => w.now, plugin, Refusal: LoopError });
  w.env = { PATH: process.env.PATH, HOME: home ?? '/nonexistent-home', BABYSIT_HOME: mkdtempSync(join(tmpdir(), 'babysit-home-')), ...env };
  w.call = (name, input = {}, extra = {}) => run(name, { input, ...extra }, { store: w.store, now: w.now, env: w.env, ...(fetchImpl ? { fetchImpl } : {}) });
  w.rows = table => w.store.data[table];
  return w;
}

/** The team that keeps the goals: decides and folds. */
export async function server(env = {}, items = [ITEM.product]) {
  const w = world({ env });
  await w.call('digest_save', { opportunities: items });
  const refs = w.rows('opportunities').map(o => o.ref);
  const ref = refs[0];
  return { w, ref, refs, go: (id = ref) => w.call('overview_action', { op: 'go', id }, PAGE) };
}

/** The machine with the factory: its work mail, soot with a runtime token, and bbs for older builds. */
export function mac(over = {}) {
  const b = fakeBbs(), cli = stubSoot(), f = fakeFactory();
  const w = machine({ env: { BBS_BIN: b.bin, LOOP_SOOT_BIN: cli.bin, SOOT_RUNTIME_URL: RUNTIME, SOOT_RUNTIME_TOKEN: TOKEN, ...over }, fetchImpl: f.fetch });
  return { w, b, cli, f };
}

/**
 * Both halves with the wire between them: every tool call on the machine reads the team's handoffs as they are at that
 * moment, and what it inserted into the queue is there right after. Every opportunity is approved (Go) first.
 */
export async function pair({ items = [ITEM.product], macEnv = {} } = {}) {
  const s = await server({}, items);
  for (const ref of s.refs) await s.go(ref);
  const m = mac(macEnv);
  m.cli.flag('filter', true);
  let told = 0;
  const tick = async tool => {
    m.cli.rows(s.w.rows('handoffs'));
    const out = await m.w.call(tool);
    const sent = m.cli.inserts();
    for (const r of sent.slice(told)) await s.w.store.insert('handoff_events', r);
    told = sent.length;
    return out;
  };
  return {
    s, m, f: m.f, ref: s.ref, refs: s.refs,
    pull: () => tick('builds_pull'), watch: () => tick('team_watch'), fold: () => s.w.call('handoff_events_apply'),
    h: (ref = s.ref) => s.w.rows('handoffs').find(x => x.opportunity === ref),
    build: (ref = s.ref) => m.w.rows('builds').find(x => x.handoff === ref),
    page: (op, extra = {}, ref = s.ref) => s.w.call('overview_action', { op, id: ref, ...extra }, PAGE),
    events: () => m.cli.inserts(),
  };
}
