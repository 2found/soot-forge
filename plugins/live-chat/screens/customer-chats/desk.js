// What the desk's rows mean to whoever reads them. No page in here, so the tests read it.
const CHANNELS = { discord: "Discord", telegram: "Telegram", zalo: "Zalo", messenger: "Messenger", slack: "Slack", email: "Email", app: "App", sdk: "App", web: "Website", widget: "Website" };
const channelName = c => CHANNELS[c] || c || "Chat";
// The groups of unfinished customers, in the order somebody has to act.
const GROUPS = ["mine", "fault", "other", "reply", "work", "visitor"];
const LABELS_MAX = 3;

// groupOf: what is anybody's of the team is the reader's too.
function groupOf(row, me) {
  const step = row.next.step, has = row.next.holders || [];
  if (step === "person") return !has.length || has.includes("person") || has.includes(me) ? "mine" : "other";
  return GROUPS.includes(step) ? step : "visitor";
}
// Where somebody wrote in, as its owner calls it: the website or product, else what kind of way in it is.
const sourceName = s => s ? s.name || channelName(s.channel) : "";
// What a piece of work is called: its kind, where the title starts with one, and what is to be done. What was written down
// says it whole where the title was cut short; else it is the title over again.
function matterWords(title, summary, kinds) {
  const kind = (kinds.map(k => k.title).filter(t => t && title.startsWith(t + ": ")).sort((a, b) => b.length - a.length))[0] || "";
  const words = kind ? title.slice(kind.length + 2) : title, note = (summary || "").trim(), start = words.replace(/(\.\.\.|…)$/, "").trim();
  return note.startsWith(start) ? { kind, words: note, note: "" } : { kind, words, note };
}
const isOpen = m => !m.ended_at && m.status !== "done" && m.status !== "canceled";
const theirs = m => /^(team|soot):/.test(m.assignee || "");
const free = m => !m.assignee || m.assignee === "person";
// The reader's own first, then what nobody has, then the rest as they came.
function openMatters(guest, me) {
  const rank = m => m.assignee === me ? 0 : free(m) ? 1 : 2;
  return guest.matters.filter(isOpen).sort((a, b) => rank(a) - rank(b));
}
// Who has it, in the reader's words.
function holderName(id, about, W) {
  if (!id || id === "person") return W.anyone;
  if (id === about.me) return W.you;
  if (id.startsWith("team:")) { const t = about.teams.find(t => t.id === id.slice(5)); return t ? W.team(t.name || t.id) : W.assistant; }
  if (id.startsWith("soot:")) return W.assistant;
  const p = about.people.find(p => p.id === id);
  return p && p.name || (id === "operator" ? W.owner : W.someone);
}
function span(ms, W) {
  const m = Math.max(1, Math.floor(ms / 6e4));
  return m < 60 ? W.minutes(m) : m < 1440 ? W.hours(Math.floor(m / 60)) : W.days(Math.floor(m / 1440));
}
// mergeLines keeps one of each line, the oldest first: a later read wins.
function mergeLines(was, now) {
  const all = new Map([...was, ...now].map(l => [l.chat + " " + l.id, l]));
  return [...all.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.chat === b.chat ? a.id - b.id : 0));
}
// timeline puts what was said in all of a customer's chats, and what was done for them, in one order.
function timeline(guest, lines, more) {
  const from = more && lines.length ? Date.parse(lines[0].at) : -Infinity, out = lines.map(l => ({ at: Date.parse(l.at), line: l }));
  for (const m of guest.matters) {
    out.push({ at: Date.parse(m.since), event: "opened", title: m.title });
    if (m.ended_at) out.push({ at: Date.parse(m.ended_at), event: m.status === "canceled" ? "endedDrop" : "endedDone", title: m.title });
  }
  return out.filter(x => x.at >= from).sort((a, b) => a.at - b.at);
}
