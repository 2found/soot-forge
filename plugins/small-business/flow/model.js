// What the map says and what is so now, put together. The map is what a Soot wrote; `runs` and `items` are what the
// runtime answers (docs/contracts/miniapp-data.md, source attention). Pure: no page here.
'use strict';
const model = (() => {
  // The worst of a flow's repeats is what the flow says: a person looks for what is wrong first. One that never ran is
  // no news beside one that did.
  const RANK = ['new', 'ok', 'draft', 'paused', 'gone', 'held', 'failed'];
  const worse = (a, b) => (RANK.indexOf(b) > RANK.indexOf(a) ? b : a);
  const idsOf = f => [...new Set(f.repeats ?? [])];
  const sootsOf = f => [...new Map([...f.by, ...(f.steps ?? []).map(s => s.who)].filter(w => w.id).map(w => [w.id, w])).values()];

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
    return { ...flow, repeats, state: repeats.map(r => r.now).reduce(worse), last: time('last').at(-1) ?? null, comes: time('next')[0] ?? null,
      fires: repeats.reduce((n, r) => n + (r.fires_7d ?? 0), 0), woke: repeats.reduce((n, r) => n + (r.woke_7d ?? 0), 0) };
  }

  // What began a run, by who starts the flow: a repeat's runs are counted at the repeat itself.
  const BEGAN = { customer: ['channel', 'widget', 'sdk'], team: ['task', 'event'], person: ['app'] };
  const keyOf = t => `${t.place}|${t.name ?? ''}`;

  /**
   * What a flow reaches: what its repeats and its assistants' runs really did (`calls`, or set to run and not counted
   * yet), and what the map says of what nobody here can count (`said`). The log does not say which flow a chat was of:
   * where an assistant answers customers in several, its runs stand at each and `shared` says so.
   */
  function reach(flow, flows, runs, product) {
    const found = new Map(), own = new Set(product?.plugins ?? []);
    const add = (raw, said) => {
      const t = own.has(raw.plugin) ? { ...raw, place: 'product', name: product.name } : raw;
      const k = `${keyOf(t)}|${t.how}`, at = found.get(k) ?? { place: t.place, how: t.how, ...(t.name ? { name: t.name } : {}), calls: 0, does: [], said: true };
      at.calls += t.calls ?? 0; at.said &&= said; at.does = [...new Set([...at.does, ...(t.does ?? [])])]; found.set(k, at);
    };
    for (const r of flow.repeats) for (const t of r.touches ?? []) add(t, false);
    const kinds = BEGAN[flow.when.kind] ?? [], began = [];
    let shared = null;
    for (const { id, name } of sootsOf(flow)) {
      const alike = flows.filter(f => f.when.kind === flow.when.kind && sootsOf(f).some(w => w.id === id));
      for (const w of runs?.work ?? []) if (w.soot === id && kinds.includes(w.from)) {
        began.push(w); for (const t of w.touches) add(t, false);
        if (alike.length > 1) shared = { name, flows: alike.length };
      }
    }
    for (const t of flow.touches ?? []) add(t, true);
    return { touches: [...found.values()].sort((a, b) => b.calls - a.calls), began, shared };
  }

  /** The page: rows in their groups with how each goes now, what the map does not show yet, and who waits for the owner. */
  function build(map, now) {
    const runs = now?.runs ?? null, byId = runs ? new Map(runs.repeats.map(r => [r.id, r])) : null;
    const flows = map.flows.map(f => live(f, byId)), used = new Set(map.flows.flatMap(idsOf));
    for (const f of flows) Object.assign(f, reach(f, flows, runs, map.product));
    const waiting = new Map();
    for (const it of now?.items ?? []) if (it.soot) waiting.set(it.soot, (waiting.get(it.soot) ?? 0) + 1);
    // What a Soot waits for stands at a row only where it can be but that one; elsewhere the total at the top says it.
    for (const [soot, n] of waiting) { const at = flows.filter(f => f.you && sootsOf(f).some(w => w.id === soot)); if (at.length === 1) at[0].waits = (at[0].waits ?? 0) + n; }
    const groups = [];
    for (const f of flows) { if (groups.at(-1)?.name !== (f.group ?? '')) groups.push({ name: f.group ?? '', flows: [] }); groups.at(-1).flows.push(f); }
    return {
      title: map.title, summary: map.summary, flows, groups, total: now?.total ?? 0,
      wrong: flows.filter(f => ['failed', 'held', 'gone'].includes(f.state)), gaps: flows.filter(f => f.gap),
      ways: new Map((runs?.ways ?? []).map(w => [w.id, w.name])),
      missing: runs ? runs.repeats.filter(r => r.state === 'active' && !used.has(r.id)) : [],
      gone: flows.filter(f => f.repeats.some(r => r.now === 'gone')),
    };
  }

  /** Before anybody drew a map: what already runs by itself, by who does it. */
  function sketch(runs) {
    if (!runs) return [];
    return runs.members.map(m => ({ ...m, ways: runs.ways.filter(w => w.soot === m.id), repeats: runs.repeats.filter(r => r.soot === m.id && r.state !== 'draft').map(r => ({ ...r, now: stateOf(r) })) })).filter(m => m.ways.length || m.repeats.length);
  }
  /** What the team is told with the ask to draw: what runs and what it reached, as far as one message holds it. */
  function facts(runs, limit = 5500) {
    if (!runs) return undefined;
    const out = { work: [], repeats: [] }, size = v => new TextEncoder().encode(JSON.stringify(v)).length;
    let left = limit;
    const put = (list, row) => { const n = size(row) + 1; if (n > left) return; left -= n; list.push(row); };
    for (const w of runs.work ?? []) put(out.work, { soot: w.soot, from: w.from, way: w.way, runs: w.runs, touches: w.touches.slice(0, 8).map(t => `${t.name ?? t.place}:${t.how}`) });
    for (const r of runs.repeats) if (r.state === 'active') put(out.repeats, [r.id, r.title, r.soot]);
    return out;
  }
  return { build, sketch, stateOf, idsOf, facts };
})();
if (typeof module !== 'undefined') module.exports = model;
