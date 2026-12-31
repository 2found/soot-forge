// A Soot's face, drawn from its id as the Soot app draws it (2agent desktop/src/modules/soots/soot-face.ts, the small
// face): the same id gives the same face, so a person knows who does a step. Colours are the app's tokens.
'use strict';
const faces = (() => {
  const INK = 'var(--soot-ink, CanvasText)', EYE = 'var(--soot-eye, Canvas)', BLUSH = 'var(--soot-blush, GrayText)';
  const n = v => Math.round(v * 10) / 10;
  function hash(text) { let h = 0x811c9dc5; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 0x01000193); return h >>> 0; }
  function stream(seed) {
    let a = hash(seed);
    const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return {
      range: (min, max) => min + next() * (max - min), chance: p => next() < p,
      pick(weights) { const e = Object.entries(weights); let roll = next() * e.reduce((s, [, w]) => s + w, 0); for (const [k, w] of e) if ((roll -= w) < 0) return k; return e[e.length - 1][0]; },
    };
  }
  const LEAD = { grains: 9, turn: .2, vary: .05, phase: 1, melt: .045, eyes: 'oval', rx: .158, ry: .246, x: .046, y: -.074, gap: .264, rise: .032, tilt: 7 };
  const EYES = { oval: [.178, .208], tall: [.168, .222], round: [.186, .19], big: [.208, .226], happy: [.15, .19], calm: [.15, .19] };
  function grainOf(seed) {
    if (seed === 'lead') return LEAD;
    const shape = stream(`${seed}:body`), look = stream(`${seed}:eyes`);
    const grains = Number(shape.pick({ 7: 2, 8: 3, 9: 3, 10: 3, 11: 2 }));
    const eyes = look.pick({ oval: 4, tall: 2, round: 3, big: 4, happy: 1.4, calm: .6 });
    const [rx, ry] = EYES[eyes], size = look.range(.96, 1.08), side = look.chance(.5) ? 1 : -1;
    return { grains, turn: shape.range(0, 2 * Math.PI / grains), vary: shape.range(.02, .08), phase: shape.range(0, 6), melt: shape.range(.06, .08), eyes, rx: rx * size, ry: ry * size, x: side * look.range(0, .07), y: look.range(.08, .14), gap: look.range(.37, .42), rise: side * look.range(0, .02), tilt: side * look.range(0, 5) };
  }
  /** The grains melted together: a smooth union of circles, found along rays from the centre. */
  function outline({ grains, turn, vary, phase, melt }, cx, cy, r) {
    const around = Array.from({ length: grains }, (_, i) => { const a = (i / grains - .25) * 2 * Math.PI + turn; return [.68 * Math.cos(a), .68 * Math.sin(a), .34 * (1 + vary * Math.sin(i * 2.4 + phase)) * (9 / grains) ** .5]; });
    const count = grains * 8, points = [];
    for (let i = 0; i < count; i++) {
      const a = i / count * 2 * Math.PI, dx = Math.cos(a), dy = Math.sin(a), nearest = Math.round((a - turn) / (2 * Math.PI) * grains + grains / 4) + grains;
      const close = [[0, 0, .8], ...[-1, 0, 1].map(k => around[(nearest + k) % grains])];
      let near = .7, far = 1.4;
      for (let s = 0; s < 11; s++) { const at = (near + far) / 2; let sum = 0; for (const [x, y, size] of close) sum += Math.exp((size - Math.hypot(at * dx - x, at * dy - y)) / melt); if (sum > 1) near = at; else far = at; }
      points.push([cx + r * near * dx, cy + r * near * dy]);
    }
    const mid = i => { const [ax, ay] = points[i % count], [bx, by] = points[(i + 1) % count]; return `${n((ax + bx) / 2)} ${n((ay + by) / 2)}`; };
    let d = `M${mid(count - 1)}`;
    for (let i = 0; i < count; i++) d += `Q${n(points[i][0])} ${n(points[i][1])} ${mid(i)}`;
    return `${d}Z`;
  }
  const NS = 'http://www.w3.org/2000/svg';
  const node = (doc, tag, attrs) => { const e = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; };
  /** The small face as an <svg> on its tinted plate. */
  function face(doc, seed) {
    const g = grainOf(seed), cx = 50, cy = 51, r = 36, scale = 1.2;
    const rx = g.rx * r * scale, ry = g.ry * r * scale, gap = Math.max(g.gap * r, rx + r * .06), mx = cx + g.x * r, my = cy + g.y * r;
    const svg = node(doc, 'svg', { viewBox: '0 0 100 100', class: 'face', 'aria-hidden': 'true' });
    svg.append(node(doc, 'circle', { cx: 50, cy: 50, r: 50, fill: `var(--soot-plate-${hash(`${seed}:plate`) % 8}, GrayText)` }), node(doc, 'path', { d: outline(g, cx, cy, r), fill: INK }));
    for (const side of [-1, 1]) {
      const x = mx + side * gap, y = my - side * g.rise * r;
      if (g.eyes === 'happy' || g.eyes === 'calm') {
        const up = g.eyes === 'happy' ? -1 : 1, h = ry * .5;
        svg.append(node(doc, 'path', { d: `M${n(x - rx)} ${n(y - up * h * .5)}Q${n(x)} ${n(y + up * h * 1.5)} ${n(x + rx)} ${n(y - up * h * .5)}`, fill: 'none', stroke: EYE, 'stroke-width': n(r * .09 * scale), 'stroke-linecap': 'round' }));
      } else svg.append(node(doc, 'ellipse', { cx: n(x), cy: n(y), rx: n(rx), ry: n(ry), fill: EYE, transform: `rotate(${n(g.tilt)} ${n(x)} ${n(y)})` }));
      svg.append(node(doc, 'ellipse', { cx: n(mx + side * (gap + rx * .72)), cy: n(my - side * g.rise * r + ry + r * .065), rx: n(r * .17), ry: n(r * .11), fill: BLUSH }));
    }
    return svg;
  }
  return { face, node };
})();
if (typeof module !== 'undefined') module.exports = faces;
