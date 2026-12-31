// What the map says and what is so now, put together. The map is what a Soot wrote; `runs` and `items` are what the
// runtime answers (docs/contracts/miniapp-data.md, source attention). Pure: no page here.
'use strict';
const model = (() => {
  // The worst of a flow's repeats is what the flow says: a person looks for what is wrong first. One that never ran is
  // no news beside one that did.
  const RANK = ['new', 'ok', 'draft', 'paused', 'gone', 'held', 'failed'];
  const worse = (a, b) => (RANK.indexOf(b) > RANK.indexOf(a) ? b : a);
  const idsOf = f => [...new Set([...(f.start.repeats ?? []), ...f.steps.flatMap(s => s.repeats ?? [])])];

  function stateOf(r) {
    if (!r) return 'gone';
    if (r.state === 'draft' || r.state === 'paused') return r.state;
    if (r.last_status === 'failed' || r.last_status === 'held') return r.last_status;
    return r.last ? 'ok' : 'new';
  }

  /** One flow with its repeats as they are now; `state` is null when nothing on it can be followed here. */
  function live(flow, byId) {
    const ids = idsOf(flow);
    if (!byId || !ids.length) return { ...flow, state: null, repeats: [] };
    const repeats = ids.map(id => ({ id, ...(byId.get(id) ?? {}), now: stateOf(byId.get(id)) }));
    const time = pick => repeats.map(r => r[pick]).filter(Boolean).sort();
    return { ...flow, repeats, state: repeats.map(r => r.now).reduce(worse), last: time('last').at(-1) ?? null, next: flow.next, comes: time('next')[0] ?? null,
      fires: repeats.reduce((n, r) => n + (r.fires_7d ?? 0), 0), woke: repeats.reduce((n, r) => n + (r.woke_7d ?? 0), 0) };
  }

  /** The page: stages with their flows, what the map does not show yet, and who waits for the owner. */
  function build(map, now) {
    const runs = now?.runs ?? null, byId = runs ? new Map(runs.repeats.map(r => [r.id, r])) : null;
    const flows = map.flows.map(f => live(f, byId)), used = new Set(map.flows.flatMap(idsOf));
    const waiting = new Map();
    for (const it of now?.items ?? []) if (it.soot) waiting.set(it.soot, (waiting.get(it.soot) ?? 0) + 1);
    // A Soot's waiting items stand at the owner's step only where it can be but one flow; elsewhere the page total says it.
    for (const [soot, n] of waiting) {
      const at = flows.filter(f => f.steps.some(s => s.who.id === soot) && f.steps.some(s => s.who.kind === 'person'));
      if (at.length === 1) (at[0].waits ??= []).push({ soot, name: at[0].steps.find(s => s.who.id === soot).who.name, n });
    }
    return {
      title: map.title, summary: map.summary, loop: map.loop,
      stages: map.stages.map(s => { const own = flows.filter(f => f.stage === s.id); return { ...s, flows: own }; }),
      starts: new Set(map.flows.map(f => f.start.kind)),
      names: new Map(map.flows.map(f => [f.id, f.name])),
      total: now?.total ?? 0,
      missing: runs ? runs.repeats.filter(r => r.state === 'active' && !used.has(r.id)) : [],
      gone: flows.filter(f => f.repeats.some(r => r.now === 'gone')), gaps: map.flows.filter(f => f.gap),
    };
  }

  /** Before anybody drew a map: what already runs by itself, by who does it. */
  function sketch(runs) {
    if (!runs) return [];
    return runs.members.map(m => ({ ...m, ways: runs.ways.filter(w => w.soot === m.id), repeats: runs.repeats.filter(r => r.soot === m.id && r.state !== 'draft').map(r => ({ ...r, now: stateOf(r) })) })).filter(m => m.ways.length || m.repeats.length);
  }
  return { build, sketch, stateOf, idsOf };
})();
if (typeof module !== 'undefined') module.exports = model;
