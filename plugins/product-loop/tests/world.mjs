// The two halves: the team that keeps the goals (small-business, its real tools) and the machine that has the code (this
// plugin), each with its own store, and the wire between them. The `soot` CLI is a stub (data query, data insert against
// a file), `bbs` a fake that records its argv.
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fakeStore } from '../../small-business/tests/fake-store.mjs';
import { world, ITEM, PAGE, T0 } from '../../small-business/tests/loop-world.mjs';
import { LoopError } from '../tools/lib/base.mjs';
import { run } from '../tools/loop.mjs';
import { fakeBbs, scratchRepo } from './fake-bbs.mjs';
import { RUNTIME, TOKEN, stubSoot } from './stub-soot.mjs';

export { DAY, ITEM, PAGE, world } from '../../small-business/tests/loop-world.mjs';
export const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));

/** This plugin on one machine: its own tables, a clock and the env the host would grant. */
export function machine({ env = {}, home } = {}) {
  const w = { now: T0 };
  w.store = fakeStore({ clock: () => w.now, plugin, Refusal: LoopError });
  w.env = { PATH: process.env.PATH, HOME: home ?? '/nonexistent-home', BABYSIT_HOME: mkdtempSync(join(tmpdir(), 'babysit-home-')), ...env };
  /** Where a Go writes the requirement of a ticket: beside the tickets, never in the product repo. */
  w.reqPath = (repo, ref) => join(w.env.BABYSIT_HOME, 'requirements', basename(repo), `REQ-${ref}.md`);
  w.call = (name, input = {}, extra = {}) => run(name, { input, ...extra }, { store: w.store, now: w.now, env: w.env });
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

/** The machine with the code: repo, bbs, and soot with a runtime token. */
export function mac(over = {}, repo = scratchRepo()) {
  const b = fakeBbs(), cli = stubSoot();
  const w = machine({ env: { PRODUCT_REPO: repo, BBS_BIN: b.bin, LOOP_SOOT_BIN: cli.bin, SOOT_RUNTIME_URL: RUNTIME, SOOT_RUNTIME_TOKEN: TOKEN, ...over } });
  return { w, b, cli, repo };
}

/**
 * Both halves with the wire between them: every tool call on the machine reads the team's handoffs as they are at that
 * moment, and what it inserted into the queue is there right after. Every opportunity is approved (Go) first.
 */
export async function pair({ items = [ITEM.product], macEnv = {}, repo } = {}) {
  const s = await server({}, items);
  for (const ref of s.refs) await s.go(ref);
  const m = mac(macEnv, repo);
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
    s, m, ref: s.ref, refs: s.refs,
    pull: () => tick('builds_pull'), watch: () => tick('team_watch'), fold: () => s.w.call('handoff_events_apply'),
    h: (ref = s.ref) => s.w.rows('handoffs').find(x => x.opportunity === ref),
    build: (ref = s.ref) => m.w.rows('builds').find(x => x.handoff === ref),
    page: (op, extra = {}, ref = s.ref) => s.w.call('overview_action', { op, id: ref, ...extra }, PAGE),
    events: () => m.cli.inserts(),
  };
}
