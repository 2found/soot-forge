// The chats people outside had with this team, to read. This screen sends nothing: "Open chat" shows the chat in the
// app, where one box writes to the person or leaves the assistant a private note.
const WORDS = {
  vi: {
    title: "Chat của khách", search: "Tìm tên hoặc nội dung", list: "Danh sách", openChat: "Mở chat", more: "Xem chat cũ hơn", retry: "Thử lại", clear: "Xóa tìm kiếm",
    waiting: "Đang chờ bạn", today: "Hôm nay", yesterday: "Hôm qua", week: "7 ngày qua", older: "Cũ hơn", nameless: "Khách không tên",
    replying: "Trợ lý đang trả lời", held: "Người của đội đang trả lời", assistant: "Trợ lý", person: "Người của đội", visitor: "Khách",
    loading: "Đang tải…", none: "Chưa có khách nào nhắn.\nKhi khách nhắn cho đội, chat hiện ở đây.", noMatch: s => `Không thấy chat nào có “${s}”.`, notYet: "Chưa thấy trong phần đã tìm.",
    partial: "Chat cũ chỉ được tìm theo tin đầu tiên, nên có thể còn thiếu.", listFailed: "Chưa đọc được danh sách chat.", chatFailed: "Chưa đọc được chat này.",
    pick: "Chọn một chat để đọc.", noWords: "Chat này chưa có tin nào.", cut: "Chat này dài, ở đây chưa hiện hết. Bấm Mở chat để đọc trọn.", fresh: "Có tin mới ↓",
    count: n => `${n} tin`, images: n => `Xem ${n} ảnh trong app`,
  },
  en: {
    title: "Customer chats", search: "Search a name or words", list: "Chats", openChat: "Open chat", more: "Show older chats", retry: "Try again", clear: "Clear search",
    waiting: "Waiting for you", today: "Today", yesterday: "Yesterday", week: "Last 7 days", older: "Older", nameless: "Unnamed visitor",
    replying: "The assistant is replying", held: "Someone on the team is replying", assistant: "Assistant", person: "Team", visitor: "Visitor",
    loading: "Loading…", none: "No customer has written yet.\nTheir chats with the team show here.", noMatch: s => `No chat has “${s}”.`, notYet: "Not found in what was searched so far.",
    partial: "Older chats are searched by their first message only, so some may be missing.", listFailed: "The chats could not be read.", chatFailed: "This chat could not be read.",
    pick: "Choose a chat to read.", noWords: "Nothing has been said in this chat yet.", cut: "This chat is long and is cut short here. Open chat shows all of it.", fresh: "New message ↓",
    count: n => `${n} ${n === 1 ? "message" : "messages"}`, images: n => `See ${n} ${n === 1 ? "picture" : "pictures"} in the app`,
  },
};
const CHANNELS = { discord: "Discord", telegram: "Telegram", zalo: "Zalo", messenger: "Messenger", slack: "Slack", app: "App", web: "Website", widget: "Website", sdk: "Website" };
const $ = id => document.getElementById(id), el = soot.el;
let W = WORDS.vi, lang = "vi-VN";

let search = "", rows = [], waiting = [], next, listRun = 0, listed = false;
let asksWaiting = true;      // an older Soot has no `waiting`: its list is all there is
let open = null;             // the chat being read: {chat, pages: [{at, messages}], cut}
let chatRun = 0;
const narrow = matchMedia("(max-width: 640px)");

// ---- words and times
const dayOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysAgo = d => Math.round((dayOf(new Date()) - dayOf(d)) / 864e5);
const clock = d => d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
const date = d => [d.getDate(), d.getMonth() + 1, ...(d.getFullYear() === new Date().getFullYear() ? [] : [d.getFullYear()])].join("/");
const nameOf = c => c.name || W.nameless;
const channelOf = c => CHANNELS[c.channel] || c.channel || "";
// A website's visitor gives no name: the chat goes by their first words, which name nobody.
const unnamed = c => c.channel === "widget" || c.channel === "web";
function stateOf(c) {
  if (c.waiting) return W.waiting;
  if (c.state === "queued" || c.state === "running") return W.replying;
  return c.state === "waiting_human" ? W.held : "";
}
function groupOf(d) {
  const n = daysAgo(d);
  return n <= 0 ? W.today : n === 1 ? W.yesterday : n < 7 ? W.week : W.older;
}
function dayTitle(d) {
  const n = daysAgo(d);
  return n <= 0 ? W.today : n === 1 ? W.yesterday : d.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
}
// note says one thing where a list or a chat would be, with what to do about it.
function note(box, text, action, run) {
  box.replaceChildren(...(text ? [text, action && el("button", { type: "button", onclick: run }, action)].filter(Boolean) : []));
}

// ---- the list
function row(c) {
  const at = new Date(c.at), state = stateOf(c);
  // A chat with no name is called by its first words: they are not said twice.
  return el("li", {}, el("button", { type: "button", class: c.waiting ? "chat waits" : "chat", "data-id": c.id, "aria-current": open && open.chat.id === c.id ? "true" : "false", onclick: () => pick(c) },
    el("span", { class: "line" }, el("span", { class: "who" }, nameOf(c)), el("time", { datetime: at.toISOString() }, daysAgo(at) <= 1 ? clock(at) : date(at))),
    (c.product || c.last && c.last !== c.name) && el("span", { class: "last" }, [c.product, c.last !== c.name && c.last].filter(Boolean).join(" · ")),
    state && (search || !c.waiting) && el("span", { class: c.waiting ? "state wait" : "state muted" }, state)));
}
function drawList() {
  const held = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : "";
  // Whoever waits comes first, the longest wait on top; a search keeps the order of its answer.
  const first = search ? [] : waiting, top = new Set(first.map(c => c.id)), groups = [];
  if (first.length) groups.push([W.waiting + " · " + first.length, first, true]);
  for (const c of rows) {
    if (top.has(c.id)) continue;
    const name = groupOf(new Date(c.at)), g = groups.find(g => g[0] === name);
    if (g) g[1].push(c); else groups.push([name, [c]]);
  }
  $("list").replaceChildren(...groups.map(([name, chats, wait]) => el("section", {}, el("h3", { class: wait ? "wait" : "" }, name), el("ul", {}, chats.map(row)))));
  $("more").hidden = next === undefined;
  if (held) { const b = $("list").querySelector(`[data-id="${CSS.escape(held)}"]`); if (b) b.focus({ preventScroll: true }); }
}
const read = args => soot.view("chats", args);
const byTime = (a, b) => new Date(b.at) - new Date(a.at);

async function readWaiting() {
  if (!asksWaiting || search) return null;
  try { return (await read({ args: { waiting: true } })).chats || []; }
  catch (err) { if (err.code !== "timeout" && err.code !== "error") asksWaiting = false; return null; }
}
// loadList reads the newest chats over what is held; older ones already shown stay.
async function loadList(fresh) {
  const run = ++listRun;
  $("scroll").classList.toggle("busy", !!fresh && listed);
  try {
    const [page, asked] = await Promise.all([read(search ? { args: { search } } : {}), readWaiting()]);
    if (run !== listRun) return;
    const got = page.chats || [], ids = new Set(got.map(c => c.id));
    const kept = fresh ? [] : rows.filter(c => !ids.has(c.id));
    if (!kept.length) next = page.next_offset;
    rows = got.concat(kept);
    if (!search) rows.sort(byTime);
    waiting = (asked || rows.filter(c => c.waiting)).slice().sort((a, b) => byTime(b, a));
    listed = true;
    $("hint").hidden = !(search && page.partial);
    settle();
    const now = open && rows.concat(waiting).find(c => c.id === open.chat.id);
    if (now) { open.chat = now; drawHead(); }
    if (!open && !search && !narrow.matches && (waiting[0] || rows[0])) pick(waiting[0] || rows[0], true);
  } catch (err) {
    if (run === listRun && (fresh || !listed)) { rows = []; waiting = []; next = undefined; drawList(); note($("listNote"), W.listFailed + "\n" + err.message, W.retry, () => { note($("listNote"), W.loading); loadList(true); }); }
  } finally {
    if (run === listRun) $("scroll").classList.remove("busy");
  }
}
function settle() {
  drawList();
  if (rows.length || waiting.length) note($("listNote"), "");
  else if (!search) note($("listNote"), W.none);
  else note($("listNote"), next === undefined ? W.noMatch(search) : W.notYet, W.clear, () => { $("search").value = ""; find(); $("search").focus(); });
}
async function older() {
  const run = ++listRun;
  $("more").disabled = true;
  try {
    const page = await read({ offset: next, ...(search ? { args: { search } } : {}) });
    if (run !== listRun) return;
    const have = new Set(rows.map(c => c.id));
    rows = rows.concat((page.chats || []).filter(c => !have.has(c.id)));
    next = page.next_offset;
    settle();
  } catch (err) {
    if (run === listRun) note($("listNote"), W.listFailed + "\n" + err.message);
  } finally { $("more").disabled = false; }
}
function find() {
  const now = $("search").value.trim();
  if (now === search) return;
  search = now;
  loadList(true);
}

// ---- one chat
function drawHead() {
  const c = open.chat, state = stateOf(c), n = open.pages.reduce((sum, p) => sum + p.messages.length, 0);
  $("head").hidden = false;
  $("name").textContent = $("name").title = nameOf(c);
  $("meta").replaceChildren(...[state && el("span", { class: c.waiting ? "wait" : "" }, state), channelOf(c), c.product, n > 0 && W.count(n)].filter(Boolean).flatMap((x, i) => i ? [" · ", x] : [x]));
  $("open").className = c.waiting ? "primary" : "";
}
function bubble(m) {
  const n = Array.isArray(m.images) ? m.images.length : Number(m.images) || 0;
  return el("div", { class: "text" }, m.text && soot.markdown(m.text), n > 0 && el("button", { type: "button", onclick: openInApp }, W.images(n)));
}
function drawThread() {
  const out = [];
  let day = "", turn = null, last = null;
  for (const m of open.pages.flatMap(p => p.messages)) {
    const at = new Date(m.at), d = dayTitle(at);
    if (d !== day) { day = d; turn = null; out.push(el("p", { class: "day" }, d)); }
    // One turn holds what the same side said within five minutes.
    if (!turn || last.from !== m.from || last.name !== m.name || at - new Date(last.at) > 3e5) {
      const who = m.from === "visitor" ? m.name || !unnamed(open.chat) && open.chat.name || W.visitor : m.from === "person" ? m.name || W.person : W.assistant;
      turn = el("article", { class: "turn " + (m.from === "visitor" ? "" : "ours ") + m.from }, el("p", { class: "said" }, el("b", {}, who.length > 40 ? W.visitor : who), " · " + clock(at)));
      out.push(turn);
    }
    turn.append(bubble(m));
    last = m;
  }
  if (open.cut) out.push(el("p", { class: "day" }, W.cut));
  $("thread").replaceChildren(...out);
  note($("chatNote"), out.length ? "" : W.noWords);
}
const atEnd = () => { const t = $("thread"); return t.scrollHeight - t.scrollTop - t.clientHeight < 40; };
function toEnd() { $("thread").scrollTop = $("thread").scrollHeight; $("fresh").hidden = true; }

// loadChat reads a chat to its end; again, it reads only its last page, where anything new is.
async function loadChat() {
  const it = open, run = ++chatRun, first = !it.pages.length;
  try {
    const pages = it.pages.slice(0, -1);
    let at = first ? undefined : it.pages[it.pages.length - 1].at, out;
    do {
      out = await read({ ...(at === undefined ? {} : { offset: at }), args: { chat: it.chat.id } });
      if (run !== chatRun) return;
      pages.push({ at, messages: out.messages || [] });
      const on = out.next_offset;
      if (on === undefined || on === null || on === at) break;
      at = on;
    } while (true);
    const was = JSON.stringify([it.pages, it.cut]), stay = first || atEnd();
    it.pages = pages; it.cut = !!out.partial;
    if (out.chat) it.chat = out.chat;
    drawHead();
    if (!first && was === JSON.stringify([it.pages, it.cut])) return;
    const y = $("thread").scrollTop;
    drawThread();
    if (stay) toEnd(); else { $("thread").scrollTop = y; $("fresh").hidden = false; }
  } catch (err) {
    // What is on screen stays when a later read fails.
    if (run === chatRun && first) note($("chatNote"), W.chatFailed + "\n" + err.message, W.retry, () => { note($("chatNote"), W.loading); loadChat(); });
  }
}
function pick(c, quiet) {
  if (!quiet) $("app").classList.add("reading");
  if (open && open.chat.id === c.id && open.pages.length) return;
  open = { chat: c, pages: [], cut: false };
  $("thread").replaceChildren();
  $("fresh").hidden = true;
  drawHead();
  note($("chatNote"), W.loading);
  for (const b of $("list").querySelectorAll(".chat")) b.setAttribute("aria-current", String(b.dataset.id === c.id));
  loadChat();
}
const openInApp = () => open && soot.open("nest://conversation/" + open.chat.id);

soot.ready(() => {
  if (soot.locale === "en") { W = WORDS.en; lang = "en-GB"; }
  $("heading").textContent = document.title = W.title;
  $("search").placeholder = W.search;
  $("search").setAttribute("aria-label", W.search);
  $("hint").textContent = W.partial;
  $("more").textContent = W.more;
  $("open").textContent = W.openChat;
  $("fresh").textContent = W.fresh;
  $("back").setAttribute("aria-label", W.list);
  note($("listNote"), W.loading);
  note($("chatNote"), W.pick);

  let timer;
  $("search").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(find, $("search").value ? 300 : 0); });
  $("more").addEventListener("click", older);
  $("open").addEventListener("click", openInApp);
  $("fresh").addEventListener("click", toEnd);
  $("thread").addEventListener("scroll", () => { if (atEnd()) $("fresh").hidden = true; });
  $("back").addEventListener("click", () => {
    $("app").classList.remove("reading");
    const b = open && $("list").querySelector(`[data-id="${CSS.escape(open.chat.id)}"]`);
    if (b) b.focus();
  });
  // Up and down walk the list, as in any inbox.
  $("list").addEventListener("keydown", ev => {
    const step = ev.key === "ArrowDown" ? 1 : ev.key === "ArrowUp" ? -1 : 0, all = [...$("list").querySelectorAll(".chat")], to = all[all.indexOf(ev.target) + step];
    if (!step || !to) return;
    ev.preventDefault();
    to.focus();
    if (!narrow.matches) to.click();
  });
  // Only chats moving matters here; anything else the machine does is no reason to read again.
  soot.live(change => {
    if (listed && change.lists.length && !change.lists.includes("conversations")) return;
    return Promise.all([loadList(!listed), open && open.pages.length ? loadChat() : null]);
  });
});
