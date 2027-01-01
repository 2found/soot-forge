// How a picture post looks: each slide is a tree of boxes (satori's flexbox subset) on a 1080 x 1920 frame. Text stays in
// the part TikTok leaves free: its tabs cover the top, its caption the bottom, its buttons the right edge. A look is its
// colours and the grounds the slides take in turn; a channel may set its own in channels/<channel>/brand/slides.json.
export const W = 1080, H = 1920;
/** Where text may stand: x 72 to 940, y 150 to 1480. */
export const SAFE = { left: 72, top: 150, width: 868, bottom: 1480 };
export const LOOK = { text: '#f6f4ef', accent: '#ffcf4a', paper: '#f3ead6', ink: '#1b1712', grounds: ['#15132e', '#3d1026', '#0c3236', '#33220c', '#1f1744'] };
export const HEX = /^#[0-9a-f]{6}$/i;

const mix = (a, b, k) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
const box = (style, ...children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: children.flat().filter(c => c !== null && c !== undefined && c !== false) } });
/** Lines of even length. A lone word is left out: balancing it halves the room it takes, and its neighbour is drawn over it. */
const wrapOf = value => (/\s/.test(String(value).trim()) ? 'balance' : 'wrap');
const text = (value, size, weight, color, style = {}) => (value ? box({ fontSize: size, fontWeight: weight, color, lineHeight: 1.18, textWrap: wrapOf(value), ...style }, String(value)) : null);
/** A longer line is set smaller: [up to this many characters, size]. */
const sizeOf = (value, steps) => (steps.find(([n]) => String(value ?? '').length <= n) ?? steps.at(-1))[1];

const picture = (s, k) => (s.image ? { type: 'img', props: { src: s.image.src, width: SAFE.width, height: Math.round(Math.min(SAFE.width * s.image.ratio, 900) * k), style: { objectFit: 'cover', borderRadius: 28, marginTop: 40 } } } : null);

/** The disc behind each slide: on a cover it is the post's mark, after it a lighter spot of the ground that moves with the swipe. */
const disc = (size, at, background, ...inside) => box({ position: 'absolute', width: size, height: size, borderRadius: size, background, alignItems: 'center', justifyContent: 'center', ...at }, ...inside);
const DISCS = [{ right: -260, top: -180 }, { left: -320, top: 1120 }, { right: -380, top: 900 }, { left: -240, top: -260 }];

const KINDS = {
  /** What the post is about, readable at a quarter of its size. */
  cover: (s, c, k) => [
    text(s.kicker, 44 * k, 700, c.ground, { background: c.accent, padding: '12px 28px', borderRadius: 14, alignSelf: 'flex-start' }),
    text(s.title, sizeOf(s.title, [[24, 158], [44, 132], [70, 108], [120, 88]]) * k, 900, c.text, { marginTop: 56, lineHeight: 1.08, letterSpacing: '-0.02em' }),
    picture(s, k),
    text(s.text, 50 * k, 500, mix(c.ground, c.text, 0.78), { marginTop: 48, lineHeight: 1.34 }),
  ],
  /** One thing of the list: its number, its name, what it is, and up to three facts. */
  item: (s, c, k) => [
    box({ alignItems: 'flex-end', marginBottom: 28 },
      text(s.mark, 300 * k, 900, c.accent, { lineHeight: 0.82, letterSpacing: '-0.05em' }),
      text(s.badge, 42 * k, 700, c.accent, { border: `4px solid ${c.accent}`, borderRadius: 999, padding: '10px 30px', marginLeft: 36, marginBottom: 14 })),
    text(s.title, sizeOf(s.title, [[18, 112], [30, 96], [48, 80], [120, 64]]) * k, 900, c.text, { lineHeight: 1.1, letterSpacing: '-0.01em' }),
    text(s.subtitle, 42 * k, 500, mix(c.ground, c.text, 0.66), { marginTop: 18 }),
    picture(s, k),
    s.text ? box({ background: c.paper, borderRadius: 28, padding: '44px 48px', marginTop: 48 }, text(s.text, sizeOf(s.text, [[110, 56], [170, 50], [320, 44]]) * k, 500, c.ink, { lineHeight: 1.36 })) : null,
    s.facts?.length ? box({ marginTop: 44 }, s.facts.map((f, i) => box({ flexDirection: 'column', flex: 1, ...(i ? { borderLeft: `3px solid ${mix(c.ground, c.text, 0.22)}`, paddingLeft: 30, marginLeft: 30 } : {}) },
      text(f.value, sizeOf(f.value, [[7, 58], [11, 46], [30, 36]]) * k, 900, c.text), text(f.label, 34 * k, 500, mix(c.ground, c.text, 0.62), { marginTop: 6 })))) : null,
    text(s.note, 44 * k, 700, c.accent, { marginTop: 44, lineHeight: 1.32 }),
  ],
  /** Several at a glance. */
  list: (s, c, k) => [
    text(s.title, sizeOf(s.title, [[30, 92], [120, 72]]) * k, 900, c.text, { lineHeight: 1.1, marginBottom: 36 }),
    ...(s.rows ?? []).map((r, i) => box({ alignItems: 'center', padding: `${20 * k}px 0`, ...(i ? { borderTop: `3px solid ${mix(c.ground, c.text, 0.16)}` } : {}) },
      text(r.mark, 64 * k, 900, c.accent, { width: 130 }),
      box({ flexDirection: 'column', flex: 1 }, text(r.title, sizeOf(r.title, [[26, 48], [120, 40]]) * k, 700, c.text), text(r.note, 36 * k, 500, mix(c.ground, c.text, 0.66), { marginTop: 4 })))),
    text(s.note, 42 * k, 700, c.accent, { marginTop: 36, lineHeight: 1.32 }),
  ],
  /** What to do next: one question or one line, and where to go. */
  end: (s, c, k) => [
    text(s.title, sizeOf(s.title, [[40, 116], [70, 96], [120, 80]]) * k, 900, c.text, { lineHeight: 1.1, letterSpacing: '-0.02em' }),
    picture(s, k),
    text(s.text, 50 * k, 500, mix(c.ground, c.text, 0.78), { marginTop: 44, lineHeight: 1.36 }),
    text(s.note, 56 * k, 900, c.ground, { background: c.accent, padding: '24px 44px', borderRadius: 20, marginTop: 56, alignSelf: 'flex-start' }),
  ],
};
export const SLIDE_KINDS = Object.keys(KINDS);

/** The boxes of slide `i` of `n`, its text set at `k` of its full size. */
export function slideNode(s, { look = LOOK, i, n, k = 1 }) {
  const ground = look.grounds[i % look.grounds.length], c = { ...look, ground };
  const low = s.kind === 'cover' && s.mark;
  return box({ width: W, height: H, background: ground, position: 'relative', overflow: 'hidden', fontFamily: 'Slide, Slide latin, Slide latin-ext' },
    low ? disc(760, { right: -90, top: 70 }, look.accent, text(s.mark, s.mark.length > 2 ? 250 : 430, 900, ground, { letterSpacing: '-0.05em', lineHeight: 1 }))
      : disc(1000, DISCS[i % DISCS.length], mix(ground, look.text, 0.07)),
    box({ position: 'absolute', left: SAFE.left, top: SAFE.top, width: SAFE.width }, ...Array.from({ length: n }, (_, j) => box({ flex: 1, height: 10, borderRadius: 5, marginRight: j === n - 1 ? 0 : 10, background: j <= i ? (low ? look.text : look.accent) : mix(ground, look.text, 0.3) }))),
    box({ position: 'absolute', left: SAFE.left, top: SAFE.top + 60, width: SAFE.width, height: SAFE.bottom - SAFE.top - 60, flexDirection: 'column', justifyContent: low ? 'flex-end' : 'center' },
      { type: 'div', key: 'content', props: { style: { display: 'flex', flexDirection: 'column', flexShrink: 0, width: SAFE.width }, children: KINDS[s.kind](s, c, k).filter(Boolean) } }));
}
/** The height the words of a slide may take. */
export const roomOf = (s) => SAFE.bottom - SAFE.top - 60 - (s.kind === 'cover' && s.mark ? 640 : 0);
