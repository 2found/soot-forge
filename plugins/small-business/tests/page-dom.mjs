// A page of this plugin run whole in a small fake DOM, over the plugin's own tools: what a person sees and can press.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Node {
  constructor(tag) { Object.assign(this, { tag, nodeType: 1, kids: [], on: {}, dataset: {}, hidden: false, className: '', classList: { toggle() {} } }); }
  append(...list) { for (const k of list) this.kids.push(k?.nodeType ? k : { nodeType: 3, textContent: String(k) }); }
  replaceChildren(...list) { this.kids = []; this.append(...list); }
  setAttribute(k, v) { this[k] = v; }
  addEventListener(type, fn) { (this.on[type] ??= []).push(fn); }
  focus() {}
  scrollIntoView() {}
  querySelector(tag) { return this.all.find(n => n.tag === tag) ?? null; }
  get textContent() { return this.kids.map(k => k.textContent).join(''); }
  set textContent(v) { this.kids = v ? [{ nodeType: 3, textContent: String(v) }] : []; }
  get all() { return this.kids.filter(k => k.nodeType === 1).flatMap(k => [k, ...k.all]); }
  querySelectorAll() { return []; }
}
const settle = () => new Promise(r => setTimeout(r, 5));

/** The refusal of a tool as the frame gets it: from an app of before (`tool_refused`, the code at the end of the words) or of now. */
export const refused = (e, old) => Object.assign(new Error(old ? `${e.message} (${e.code})` : e.message), { code: old ? 'tool_refused' : e.code });

/** Opens `folder`/ with `view(input)` and `act(input)`; `now()` answers the query of that name, `ask(message)` the team's
 * thread, `width` is the page's; `old` is an app that hides the plugin's own code. */
export async function open(folder, { view, act, now, ask = async () => ({}), width = 1200, old = false }) {
  const html = readFileSync(new URL(`../${folder}/index.html`, import.meta.url), 'utf8'), body = new Node('body'), links = [];
  for (const [, tag, id, rest] of html.matchAll(/<(\w+) id="(\w+)"[^>]*>([^<]*)/g)) { const n = new Node(tag); n.id = id; n.textContent = rest.trim(); body.append(n); }
  const byId = id => body.all.find(n => n.id === id) ?? null;
  const el = (tag, props, ...kids) => {
    const n = new Node(tag);
    for (const [k, v] of Object.entries(props ?? {})) { if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n[k] = v; }
    n.append(...kids.flat());
    return n;
  };
  let live;
  const soot = { el, open: l => links.push(l), cached: () => undefined, ready: f => f({}), live: f => { live = f; return f(); }, ask,
    view: async (name, o) => (name === 'now' ? now() : view(o?.args ?? {})), run: async (_, input) => { try { return { output: await act(input) }; } catch (e) { throw refused(e, old); } } };
  body.clientWidth = width;
  const document = { body, getElementById: byId, createElementNS: (_, tag) => new Node(tag), querySelectorAll: tag => body.all.filter(n => n.tag === tag) };
  const ResizeObserver = class { observe() {} }, matchMedia = () => ({ matches: true });
  const ctx = vm.createContext({ document, soot, ResizeObserver, matchMedia, TextEncoder, Date, Intl, setTimeout, console });
  for (const [, src] of html.matchAll(/<script src="([^_"][^"]*)">/g)) vm.runInContext(readFileSync(new URL(`../${folder}/${src}`, import.meta.url), 'utf8'), ctx, { filename: src });
  await settle();
  const find = (label, within = body) => within.all.find(n => n.tag === 'button' && n.textContent === label && !n.disabled);
  return {
    links, body, find, settle, text: id => (byId(id).hidden ? '' : byId(id).textContent), input: () => body.all.find(n => n.tag === 'input'),
    buttons: id => byId(id).all.filter(n => n.tag === 'button').map(n => n.textContent),
    reload: async () => { await live(); await settle(); },
    press: async (label, near) => { const at = near ? body.all.find(n => n.className === 'field' && n.kids[0].textContent === near) : body, b = find(label, at); if (!b) throw new Error(`no button "${label}"`); for (const f of b.on.click) f({ currentTarget: b }); await settle(); },
  };
}
