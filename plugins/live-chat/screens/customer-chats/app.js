// The team's desk: every customer who wrote, on whatever channel, those nobody has finished with first. This screen marks
// chats and asks after work. It has no way to send words: the box that answers a customer and the dialogs that hand work
// out or say how it ended are the app's own (soot.desk), drawn over this page.
const $ = id => document.getElementById(id), el = soot.el;
let W = WORDS.vi, lang = "vi-VN";
let about = null, tab = "open", label = "", query = "", folded = new Set(["visitor"]);
let page = null, rows = [], pages = 1, listFailed = false, listRun = 0;
let openId = "", guest = null, lines = [], more = false, chatFailed = false, chatRun = 0, drawn = "";
let undo = null, toastTimer = 0, opener = null, stuck = true; // stuck: the last words are in view and stay so

const PATHS = { flag: "M4 14V2m0 1h8l-2 3 2 3H4", down: "m4 6 4 4 4-4", dots: "M3 8h.01M8 8h.01M13 8h.01", x: "m4 4 8 8m0-8-8 8", back: "m10 3-5 5 5 5" };
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", "0 0 16 16"); svg.setAttribute("aria-hidden", "true"); path.setAttribute("d", PATHS[name]); svg.append(path);
  return svg;
}
const button = (props, ...kids) => el("button", { type: "button", ...props }, ...kids);
const read = (args, offset) => soot.view("desk", { ...(offset ? { offset } : {}), args });

// ---- times
const clock = d => d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", hour12: false });
const daysAgo = d => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
function when(at) {
  const d = new Date(at), n = daysAgo(d);
  return n === 0 ? clock(d) : n === 1 ? `${W.yesterday} ${clock(d)}` : `${d.getDate()}/${d.getMonth() + 1} ${clock(d)}`;
}
const isLate = due => !!due && Date.parse(due) < Date.now();
const dueWord = due => isLate(due) ? el("span", { class: "warn" }, W.lateBy(span(Date.now() - Date.parse(due), W))) : due ? W.due(when(due)) : "";

// put draws a box again and leaves the focus on the same thing (data-k).
function put(box, ...kids) {
  const on = document.activeElement, key = on && box.contains(on) && on.dataset ? on.dataset.k : "";
  box.replaceChildren(...kids.flat().filter(Boolean));
  const again = key && box.querySelector(`[data-k="${CSS.escape(key)}"]`);
  if (again) again.focus({ preventScroll: true });
}
const state = (head, text, action, run) => el("div", { class: "state" }, head && el("b", {}, head), text, action && button({ onclick: run }, action));
const bones = (n, css) => Array.from({ length: n }, (_, i) => el("div", { class: "bone " + (css || ""), "data-n": String(i % 4) }));
const nameOf = g => g.name && g.name.trim() || W.guest;
const labelName = id => { const l = about.labels.find(l => l.id === id); return l ? l.name : id; };

// ---- the list
function drawTabs() {
  put($("tabs"), ["open", "done"].map(k => button({ role: "tab", "data-k": k, "aria-selected": String(tab === k), tabindex: tab === k ? "0" : "-1", onclick: () => setTab(k) }, W[k], el("span", { class: "muted" }, page ? page[k].toLocaleString(lang) : "–"))));
  $("filter").replaceChildren(label ? labelName(label) : W.label);
  $("filter").classList.toggle("on", !!label);
}
function rowNode(r) {
  const late = isLate(r.due), first = (r.next.holders || [])[0], group = groupOf(r, about.me);
  const tail = tab === "done" ? "" : late ? el("span", { class: "warn" }, W.late) : group === "other" || group === "work" ? el("span", {}, holderName(first, about, W)) : "";
  return el("li", {}, button({ class: "guest", "data-k": r.id, "aria-current": String(r.id === openId), onclick: () => pick(r.id) },
    el("span", { class: "line" }, r.flag && el("span", { class: "warn", title: W.flagged }, icon("flag")), el("b", { class: "cut" }, nameOf(r)), el("time", {}, tab === "done" ? when(r.at) : span(Date.now() - Date.parse(r.next.since), W))),
    el("span", { class: "line sub" }, el("span", { class: "cut" }, r.wants ? r.wants + (r.matters_open > 1 ? ` +${r.matters_open - 1}` : "") : r.last || r.labels.map(labelName).join(", ")), tail)));
}
function drawList() {
  drawTabs();
  const box = $("list");
  if (listFailed && !page) return put(box, state(W.listFailed, "", W.retry, () => { listFailed = false; drawList(); load(true); }));
  if (!page || !about) return put(box, bones(9, "row"));
  const out = [];
  if (listFailed || page.partial) out.push(el("div", { class: "notice" }, el("span", {}, listFailed ? W.listFailed : W.partial), listFailed && button({ onclick: () => load(true) }, W.retry)));
  const asked = query || label;
  if (!rows.length) out.push(asked ? state("", W.noMatch, W.clear, clearAsk) : page.open + page.done === 0 ? state(W.none, W.noneHow) : state("", W.allDone));
  else if (tab === "done") out.push(el("ul", {}, rows.map(rowNode)));
  else for (const key of GROUPS) {
    const set = rows.filter(r => groupOf(r, about.me) === key);
    if (!set.length) continue;
    const shut = folded.has(key) && !asked;
    out.push(button({ class: "group " + key, "data-k": "g:" + key, "aria-expanded": String(!shut), onclick: () => { folded.has(key) ? folded.delete(key) : folded.add(key); drawList(); } }, W[key], el("span", {}, set.length + (page.next ? "+" : "")), icon("down")));
    if (!shut) out.push(el("ul", {}, set.map(rowNode)));
  }
  if (page.next) out.push(button({ class: "quiet more", "data-k": "more", onclick: () => { pages++; loadList(); } }, W.more));
  put(box, out);
}
function setTab(k) { if (tab === k) return; tab = k; again(); drawTabs(); }
function again() { pages = 1; rows = []; const was = page; page = null; drawList(); page = was && { ...was, next: 0 }; drawTabs(); page = null; loadList(); }
function clearAsk() { label = query = $("search").value = ""; again(); }

async function loadList() {
  const run = ++listRun, args = { state: tab, ...(label ? { label } : {}), ...(query ? { search: query } : {}) };
  try {
    let got = [], one, offset = 0;
    for (let n = 0; n < pages; n++) {
      one = await read(args, offset);
      if (run !== listRun) return;
      const have = new Set(got.map(r => r.id));
      got = got.concat(one.guests.filter(r => !have.has(r.id)));
      if (!(offset = one.next)) break;
    }
    if (!about) about = await read({ read: "about" });
    if (run !== listRun) return;
    page = one; rows = got; listFailed = false;
  } catch (e) { if (run !== listRun) return; listFailed = true; }
  drawList();
  if (!page) return drawChat();
  if (!openId && rows.length && !narrow.matches) pick(rows.find(r => tab === "done" || groupOf(r, about.me) === "mine")?.id || rows[0].id, true);
  else if (!openId) drawChat();
}

// ---- one customer
async function loadChat() {
  const run = ++chatRun, id = openId;
  if (!id) return;
  try {
    const [who, said] = await Promise.all([read({ read: "guest", guest: id }), read({ read: "lines", guest: id })]);
    if (run !== chatRun) return;
    const first = !lines.length;
    guest = who; lines = mergeLines(lines, said.lines); chatFailed = false;
    if (first) more = said.more;
  } catch (e) { if (run !== chatRun) return; chatFailed = true; }
  drawChat(); drawInfo();
}
async function older() {
  const id = openId, was = $("thread").scrollHeight;
  try {
    const said = await read({ read: "lines", guest: id, before: lines[0].at });
    if (id !== openId) return;
    lines = mergeLines(said.lines, lines); more = said.more;
    drawThread();
    $("thread").scrollTop = $("thread").scrollHeight - was;
  } catch (e) { toast(W.errors.other); }
}
function pick(id, quiet) {
  if (!quiet) { $("app").classList.add("reading"); $("app").classList.remove("info"); }
  if (id !== openId) { openId = id; guest = null; lines = []; more = false; chatFailed = false; drawn = ""; drawChat(); drawInfo(); loadChat(); }
  for (const b of $("list").querySelectorAll(".guest")) b.setAttribute("aria-current", String(b.dataset.k === openId));
  dock();
}
const mineFirst = () => guest ? openMatters(guest, about.me) : [];
const finishes = m => !theirs(m) && (free(m) || m.assignee === about.me);
const allDone = () => guest.threads.every(t => t.done_by) && !mineFirst().length;

function drawChat() {
  const box = $("chat");
  if (!openId && (page && about || listFailed)) { drawn = ""; return put(box, page && page.open + page.done ? state("", W.pick) : null); }
  if (chatFailed && !guest) { drawn = ""; return put(box, state(W.chatFailed, "", W.retry, () => { chatFailed = false; drawChat(); loadChat(); })); }
  if (!guest) { drawn = ""; return put(box, openId || !page && !listFailed ? el("div", { id: "wait", "aria-hidden": "true" }, bones(5, "talk")) : null); }
  if (drawn !== openId) {
    box.replaceChildren(el("header", { id: "head" }), el("div", { id: "next" }), el("div", { id: "thread", tabindex: "0", role: "region", "aria-labelledby": "name" }), el("p", { id: "foot", class: "muted" }), button({ id: "fresh", hidden: true, onclick: toEnd }, W.fresh));
    $("thread").addEventListener("scroll", () => { if (stuck = atEnd()) $("fresh").hidden = true; });
    drawn = openId;
    drawHead(); drawThread(); toEnd();
  } else { drawHead(); drawThread(); }
  dock();
}
function drawHead() {
  const open = mineFirst(), mine = open.find(finishes), closed = allDone(), channels = [...new Set(guest.channels.map(channelName))].join(", ");
  put($("head"), button({ id: "back", class: "quiet", "data-k": "back", "aria-label": W.list, onclick: backToList }, icon("back")),
    el("div", { class: "grow" }, el("h2", { id: "name", class: "cut", title: nameOf(guest) }, nameOf(guest)), el("span", { class: "muted cut" }, channels)),
    button({ id: "toInfo", "data-k": "toInfo", onclick: () => showInfo(true) }, W.work_n(open.length)),
    about.acts && !narrow.matches && (closed ? button({ "data-k": "close", onclick: reopen }, W.reopen) : button({ "data-k": "close", ...(open.length ? { "aria-haspopup": "menu", "aria-expanded": "false" } : {}), onclick: ev => close(ev.currentTarget) }, W.close)),
    button({ class: "quiet", "data-k": "dots", "aria-label": W.menu, "aria-haspopup": "menu", "aria-expanded": "false", onclick: ev => overMenu(ev.currentTarget) }, icon("dots")));
  put($("next"), mine && about.acts && [el("b", { class: "cut" }, mine.title), button({ class: "primary", "data-k": "finish", onclick: () => finish(mine) }, W.finish)]);
  const old = about.acts && soot.level < 6;
  put($("foot"), !about.acts ? [W.readOnly] : old ? [W.oldApp, " ", button({ onclick: () => openChat(guest.chat) }, W.openChat)] : null);
}
function speaker(l) {
  if (l.from === "visitor") return W.guest;
  if (l.from === "assistant") return W.assistant;
  const who = l.person ? holderName(l.person, about, W) : l.name || (about.me === "operator" ? W.you : W.owner);
  return l.from === "note" ? W.noted(who) : who;
}
function drawThread() {
  const box = $("thread"), y = box.scrollTop, stay = atEnd(), many = guest.threads.length > 1, by = new Map(guest.threads.map(t => [t.id, channelName(t.channel)]));
  const sig = JSON.stringify([lines, more, guest.matters.map(m => [m.title, m.status, m.since, m.ended_at]), guest.name]), had = box.dataset.sig, last = box.dataset.last;
  if (sig === had) return;
  box.dataset.sig = sig;
  const out = more ? [button({ class: "quiet more", "data-k": "older", onclick: older }, W.older)] : [];
  let chat = "", turn = null, prev = null;
  for (const x of timeline(guest, lines, more)) {
    if (x.event) { turn = null; out.push(el("p", { class: "event" }, W[x.event](x.title), " · ", when(x.at))); continue; }
    const l = x.line;
    if (many && l.chat !== chat) { turn = null; out.push(el("p", { class: "chan" }, by.get(l.chat) || "Chat")); }
    chat = l.chat;
    if (l.from === "handover") { turn = null; out.push(el("p", { class: "event warn" }, W.handed, l.text ? ": " + l.text.split("\n")[0].slice(0, 200) : "", " · ", when(x.at))); continue; }
    if (!turn || prev.from !== l.from || prev.person !== l.person || x.at - Date.parse(prev.at) > 3e5) {
      turn = el("article", { class: "turn " + (l.from === "visitor" ? "" : "ours ") + l.from }, el("p", { class: "by" }, speaker(l), " · ", when(x.at)));
      out.push(turn);
    }
    turn.append(el("div", { class: "text" }, l.text && soot.markdown(l.text), l.images > 0 && button({ class: "link", onclick: () => openChat(l.chat) }, W.images(l.images))));
    prev = l;
  }
  put(box, out.length ? out : state("", W.noWords));
  const end = lines.length ? lines[lines.length - 1] : null;
  box.dataset.last = end ? end.chat + " " + end.id : "";
  if (stay || had === undefined) toEnd();
  else { box.scrollTop = y; if (box.dataset.last !== last) $("fresh").hidden = false; }
}
const atEnd = () => { const t = $("thread"); return !t || t.scrollHeight - t.scrollTop - t.clientHeight < 40; };
function toEnd() { const t = $("thread"); if (t) { stuck = true; t.scrollTop = t.scrollHeight; $("fresh").hidden = true; } }

// ---- their work, labels and channels
function matterNode(m, main) {
  const said = (m.quote || "").trim(), note = (m.summary || "").trim(), who = holderName(m.assignee, about, W);
  return el("div", { class: "matter" }, button({ class: "title", "data-k": "t:" + m.task, onclick: () => soot.open("nest://task/" + m.task) }, m.title),
    el("p", { class: "muted" }, who[0].toUpperCase() + who.slice(1), m.due && " · ", dueWord(m.due)),
    (said || note && note !== m.title) && el("dl", {}, note && note !== m.title && [el("dt", {}, W.note), el("dd", {}, note)], said && [el("dt", {}, W.said), el("dd", {}, said)]),
    about.acts && el("div", { class: "act" },
      finishes(m) ? button({ class: main ? "primary" : "", "data-k": "f:" + m.task, onclick: () => finish(m) }, W.finish) : button({ "data-k": "n:" + m.task, onclick: () => act("nudge", { task: m.task }, W.didNudge(who)) }, W.nudge),
      free(m) && button({ class: "quiet", "data-k": "k:" + m.task, onclick: () => act("take", { task: m.task }, W.didTake) }, W.take),
      !finishes(m) && button({ class: "quiet", "data-k": "d:" + m.task, onclick: () => finish(m) }, theirs(m) ? W.dropOne : W.finish)));
}
function drawInfo() {
  const box = $("info");
  if (!guest) return put(box, openId && !chatFailed ? [bones(1, "row"), bones(1, "talk")].flat() : null);
  const open = mineFirst(), ended = guest.matters.filter(m => !isOpen(m)).slice(-5).reverse(), flag = guest.flag, main = open.find(finishes), ways = guest.ways.filter(w => w.name);
  put(box, button({ id: "shutInfo", "data-k": "shut", onclick: () => showInfo(false) }, icon("back"), W.back), el("b", { id: "whose", class: "cut" }, nameOf(guest)),
    flag && el("div", { class: "flag warn" }, icon("flag"), el("span", {}, flag.by === "host" && flag.reason === "late" ? W.lateFlag : flag.reason || W.flagged), about.acts && button({ class: "quiet", "data-k": "unflag", "aria-label": W.unflag, title: W.unflag, onclick: () => setFlag("") }, icon("x"))),
    el("section", { "aria-label": W.works }, el("h3", {}, W.works, about.acts && button({ class: "quiet", "data-k": "assign", onclick: () => soot.desk.open("work", guest.id) }, W.assign)),
      open.length ? open.map(m => matterNode(m, m === main)) : el("p", { class: "muted" }, W.noWork),
      ended.length > 0 && el("details", {}, el("summary", {}, W.ended(guest.matters.filter(m => !isOpen(m)).length)), ended.map(m => el("p", { class: "muted" }, button({ class: "link", onclick: () => soot.open("nest://task/" + m.task) }, m.title), m.ended_at && " · " + when(m.ended_at))))),
    (about.acts || guest.labels.length > 0) && el("section", { "aria-label": W.labels }, el("h3", {}, W.labels), el("div", { class: "chips" },
      guest.labels.map(id => about.acts ? button({ class: "chip", "data-k": "l:" + id, "aria-label": W.unlabel(labelName(id)), title: W.unlabel(labelName(id)), onclick: () => setLabel(id, false) }, labelName(id), icon("x")) : el("span", { class: "chip" }, labelName(id))),
      about.acts && about.labels.length > 0 && guest.labels.length < LABELS_MAX && button({ class: "chip add", "data-k": "addlabel", "aria-haspopup": "menu", "aria-expanded": "false", onclick: ev => menu(ev.currentTarget, about.labels.filter(l => !guest.labels.includes(l.id)).map(l => item(l.name, () => setLabel(l.id, true)))) }, W.addLabel),
      !about.labels.length && el("span", { class: "muted" }, W.noLabels))),
    ways.length > 0 && el("section", { "aria-label": W.ways }, el("h3", {}, W.ways), el("dl", { class: "ways" }, ways.flatMap(w => [el("dt", {}, channelName(w.channel || guest.channels[0])), el("dd", { class: "cut" }, w.name)]))));
}

// ---- what a press does
async function act(name, input, done, back) {
  try { await soot.run(name, input); toast(done, back); }
  catch (e) { toast(W.errors[e.code] || W.errors.other); }
  await Promise.all([loadList(), loadChat()]);
}
// Something done to several of a customer's chats is one press.
async function each(name, chats, done, back) {
  try { for (const [chat, more] of chats) await soot.run(name, { chat: chat.id, expect_revision: chat.revision, ...more }); toast(done, back); }
  catch (e) { toast(W.errors[e.code] || W.errors.other); }
  await Promise.all([loadList(), loadChat()]);
}
const finish = m => soot.desk.open("finish", guest.id, { task: m.task });
const openChat = id => soot.open("nest://conversation/" + id);
function setLabel(id, on) {
  const chats = on ? guest.threads.filter(t => t.id === guest.chat) : guest.threads.filter(t => t.labels.includes(id));
  shut();
  each("label", chats.map(t => [t, { labels: on ? [...t.labels, id] : t.labels.filter(l => l !== id) }]), W.didLabel, () => setLabel(id, !on));
}
function setFlag(reason) {
  const chats = reason ? guest.threads.filter(t => t.id === guest.chat) : guest.threads.filter(t => t.flag);
  shut();
  each("flag", chats.map(t => [t, { reason }]), reason ? W.didFlag : W.didUnflag);
}
function close(at) {
  const open = mineFirst(), mine = open.find(finishes);
  if (!open.length) return each("close", guest.threads.filter(t => !t.done_by).map(t => [t, {}]), W.didClose, reopen);
  menu(at, [el("p", {}, W.stillOpen(open.length)), mine && item(open.length > 1 ? W.finishOf(mine.title) : W.finish, () => { shut(); finish(mine); }), item(W.drop(open.length), () => { shut(); soot.desk.open("drop", guest.id); })]);
}
const reopen = () => each("reopen", guest.threads.filter(t => t.id === guest.chat).map(t => [t, {}]), W.didOpen);
function overMenu(at) {
  const each = [...new Map(guest.threads.map(t => [channelName(t.channel), t])).values()];
  // On a phone the name needs the room, so closing is in here.
  const end = about.acts && narrow.matches && (allDone() ? item(W.reopen, () => { shut(); reopen(); }) : item(W.close, () => { shut(); close(at); }));
  menu(at, [end, about.acts && !guest.flag && item(W.flag, () => flagForm(at)), ...each.map(t => item(W.full(channelName(t.channel)), () => { shut(); openChat(t.id); }))]);
}
function flagForm(at) {
  const input = el("input", { id: "reason", maxlength: "120", autocomplete: "off" });
  shut();
  // No form: the frame a mini app is in lets none be sent.
  const go = () => { if (input.value.trim()) setFlag(input.value.trim()); };
  input.addEventListener("keydown", ev => { if (ev.key === "Enter" && !ev.isComposing) go(); });
  popup(at, "dialog", [el("div", { class: "ask" }, el("label", { for: "reason" }, W.reason), input, button({ class: "primary", onclick: go }, W.flag))]);
  $("menu").setAttribute("aria-label", W.flag);
  input.focus();
}
async function filterMenu() {
  let done = page && page.labels;
  try { if (!done) done = (await read({ state: "done" })).labels; } catch (e) { done = {}; }
  const pickLabel = id => () => { shut(); label = id; again(); };
  menu($("filter"), [el("p", {}, W.week), item(W.all, pickLabel(""), "", !label), ...about.labels.map(l => item(l.name, pickLabel(l.id), String(done && done[l.id] || 0), label === l.id))]);
}

// ---- small parts
const item = (text, run, n = "", on) => button({ role: on === undefined ? "menuitem" : "menuitemradio", ...(on === undefined ? {} : { "aria-checked": String(on) }), onclick: run }, text, n && el("span", { class: "muted" }, n));
function popup(at, role, kids) {
  opener = at;
  const m = $("menu"), a = $("app").getBoundingClientRect(), r = at.getBoundingClientRect();
  m.setAttribute("role", role); m.removeAttribute("aria-label"); m.replaceChildren(...kids.filter(Boolean)); m.hidden = false;
  m.style.left = Math.max(8, Math.min(r.left - a.left, a.width - m.offsetWidth - 8)) + "px";
  m.style.top = Math.max(8, Math.min(r.bottom - a.top + 4, a.height - m.offsetHeight - 8)) + "px";
  at.setAttribute("aria-expanded", "true");
}
function menu(at, kids) {
  if (!$("menu").hidden && opener === at) return shut();
  shut(); popup(at, "menu", kids);
  $("menu").querySelector("button")?.focus();
}
function shut(back) {
  if ($("menu").hidden) return;
  $("menu").hidden = true; opener.setAttribute("aria-expanded", "false");
  if (back) (opener.isConnected ? opener : document.querySelector(`[data-k="${CSS.escape(opener.dataset.k || "")}"]`))?.focus();
}
function toast(text, back) {
  undo = back;
  $("toast").replaceChildren(text, ...(back ? [button({ onclick: () => { $("toast").hidden = true; const run = undo; undo = null; run(); } }, W.undo)] : []));
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 6000);
}
const narrow = matchMedia("(max-width: 620px)"), tight = matchMedia("(max-width: 980px)");
function showInfo(on) { $("app").classList.toggle("info", on); dock(); $(on ? "shutInfo" : "toInfo")?.focus(); }
function backToList() { $("app").classList.remove("reading"); dock(); $("list").querySelector(`[data-k="${CSS.escape(openId)}"]`)?.focus(); }
// dock has the app draw its box under the chat; a layer over the chat takes it away.
function dock() {
  const covered = tight.matches && $("app").classList.contains("info");
  soot.desk.reply(guest && about.acts && !covered ? guest.id : null, $("chat"), guest ? { chat: guest.chat } : {});
}

soot.ready(() => {
  if (soot.locale === "en") { W = WORDS.en; lang = "en-GB"; document.documentElement.lang = "en"; }
  $("heading").textContent = document.title = W.title;
  $("search").placeholder = W.search; $("search").setAttribute("aria-label", W.search);
  $("info").setAttribute("aria-label", W.works);
  let timer;
  $("search").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { const now = $("search").value.trim(); if (now !== query) { query = now; again(); } }, $("search").value ? 300 : 0); });
  $("filter").addEventListener("click", () => about && filterMenu());
  // An item that opened the next menu is gone from the page by now: that press is not one outside.
  document.addEventListener("click", ev => { if (ev.target.isConnected && !$("menu").contains(ev.target) && !(opener && opener.contains(ev.target))) shut(); });
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape") return $("menu").hidden ? $("app").classList.contains("info") && showInfo(false) : shut(true);
    const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[ev.key], t = ev.target;
    if (!step || !t.closest) return;
    const side = ev.key === "ArrowLeft" || ev.key === "ArrowRight", set = t.closest("#tabs") ? side && "#tabs button" : side ? "" : t.closest("#menu") && t.tagName === "BUTTON" ? "#menu button" : t.classList.contains("guest") ? "#list .guest" : "";
    if (!set) return;
    const all = [...document.querySelectorAll(set)], to = all[all.indexOf(t) + step];
    if (!to) return;
    ev.preventDefault(); to.focus();
    if (set.startsWith("#tabs") || set.startsWith("#list") && !narrow.matches) to.click();
  });
  tight.addEventListener("change", dock);
  soot.on("dock", () => { if (stuck) toEnd(); });
  narrow.addEventListener("change", () => { if (guest) drawHead(); });
  drawList(); drawChat();
  soot.live(change => {
    if (page && change.lists.length && !change.lists.some(l => l === "conversations" || l === "tasks")) return;
    return Promise.all([loadList(), loadChat()]);
  });
});
