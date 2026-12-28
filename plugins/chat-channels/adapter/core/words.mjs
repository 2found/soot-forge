// The adapter's words for the host's codes: an item's text, its buttons, what a
// presser is told and the edit once it is settled. The host sends codes and the
// source's own words, never a sentence of its own for these.
import {languageOf} from './copy.mjs';

const cut = (text, max) => { const s = String(text ?? ''); return [...s].length > max ? [...s].slice(0, max).join('') : s; };

const WORDS = {
  vi: {
    waiting: 'Một việc đang chờ bạn',
    head: {
      approval: (s, a) => `**Cần bạn duyệt:** ${s}${a && `\n${a} đang chờ.`}`,
      unknown_outcome: s => `**Chưa rõ kết quả:** ${s}. Cần kiểm tra trước khi thử lại.`,
      question: s => `**Câu hỏi:** ${s}`,
      grant: s => `**Cần bạn cấp quyền:** ${s}`,
      failure: s => `**Việc bị lỗi:** ${s}`,
      decision: (s, a) => a ? `**Cần quyết định (${a}):** ${s}` : `**Cần bạn chọn:** ${s}`,
      handle: (s, a) => a ? `**Cần xử lý (${a}):** ${s}` : `**Cần bạn xử lý:** ${s}`,
      take_back: (s, a) => a ? `**Cần tiếp nhận (${a}):** ${s}` : `**Cần bạn tiếp nhận:** ${s}`,
    },
    label: {
      approve: 'Duyệt và chạy', reject: 'Từ chối', deny_grant: 'Từ chối', done: 'Đã xử lý', apply: 'Áp dụng', discard: 'Bỏ',
      open_nest_check: '→ Mở ứng dụng → Cần bạn để kiểm tra', open_nest_choose: '→ Mở ứng dụng → Cần bạn để chọn',
      open_nest_grant: '→ Cấp quyền trong ứng dụng', open_nest_take_back: '→ Mở ứng dụng để nhận lại việc',
      open_nest_handle: '→ Mở ứng dụng để xử lý', open_nest_error: '→ Mở ứng dụng để xem lỗi',
      open_nest_option: v => `→ ${v} trong ứng dụng`, expired: 'Hết hạn',
    },
    toast: {
      approve: (v, a) => a ? `Đã duyệt. ${a} chạy tiếp.` : 'Đã duyệt.', reject: (v, a) => a ? `Đã từ chối. ${a} sẽ không chạy việc này.` : 'Đã từ chối.',
      answer: v => `Đã trả lời: ${cut(v, 100)}.`, choose: v => `Đã chọn: ${cut(v, 100)}.`,
      deny_grant: () => 'Đã từ chối cấp quyền.', done: () => 'Đã đánh dấu là đã xử lý.',
      apply: () => 'Đã áp dụng đề xuất.', discard: () => 'Đã bỏ đề xuất.',
      host_option: v => `Đã ${String(v).toLowerCase()}.`, wait: () => 'Được rồi. Soot chạy lại từ 0 giờ UTC.',
    },
    refused: {
      item_gone: 'Mục này không còn. Mở ứng dụng → Cần bạn để xem.',
      moved_on: 'Việc này vừa đổi trạng thái. Mở ứng dụng để xem rồi chọn lại.',
      not_allowed: 'Chỉ chủ sở hữu trả lời được mục này.',
      not_asker: 'Chỉ người hỏi mới trả lời được câu này.',
      not_authorized: 'Bạn không có quyền xử lý việc này.',
    },
    settled: {
      answered: l => `Đã trả lời · ${l}`, handled: l => `Đã xử lý · ${l}`, inNest: ' (trong ứng dụng)',
      nestOnly: 'Đã xử lý trong ứng dụng', plain: 'Đã xử lý',
      already: l => `Mục này đã được xử lý: ${l}.`, alreadyNest: l => l ? `Đã được xử lý trong ứng dụng: ${l}.` : 'Đã được xử lý trong ứng dụng.',
    },
  },
  en: {
    waiting: 'A task is waiting for you',
    head: {
      approval: (s, a) => `**Needs your approval:** ${s}${a && `\n${a} is waiting.`}`,
      unknown_outcome: s => `**Outcome unknown:** ${s}. Check it before trying again.`,
      question: s => `**Question:** ${s}`,
      grant: s => `**Needs your permission:** ${s}`,
      failure: s => `**Failed:** ${s}`,
      decision: (s, a) => a ? `**Decision needed (${a}):** ${s}` : `**Your choice:** ${s}`,
      handle: (s, a) => a ? `**Needs handling (${a}):** ${s}` : `**Needs you to handle:** ${s}`,
      take_back: (s, a) => a ? `**Needs a person (${a}):** ${s}` : `**Needs you to take over:** ${s}`,
    },
    label: {
      approve: 'Approve and run', reject: 'Decline', deny_grant: 'Decline', done: 'Handled', apply: 'Apply', discard: 'Discard',
      open_nest_check: '→ Check it in the app', open_nest_choose: '→ Choose in the app',
      open_nest_grant: '→ Grant it in the app', open_nest_take_back: '→ Take it over in the app',
      open_nest_handle: '→ Handle it in the app', open_nest_error: '→ See the error in the app',
      open_nest_option: v => `→ ${v} in the app`, expired: 'Expired',
    },
    toast: {
      approve: (v, a) => a ? `Approved. ${a} goes on.` : 'Approved.', reject: (v, a) => a ? `Declined. ${a} will not run this.` : 'Declined.',
      answer: v => `Answered: ${cut(v, 100)}.`, choose: v => `Chose: ${cut(v, 100)}.`,
      deny_grant: () => 'Permission declined.', done: () => 'Marked as handled.',
      apply: () => 'Proposal applied.', discard: () => 'Proposal discarded.',
      host_option: v => `Done: ${v}.`, wait: () => 'All right. The Soot runs again from 00:00 UTC.',
    },
    refused: {
      item_gone: 'This item is gone. Open the app to see what needs you.',
      moved_on: 'This just changed. Open the app to look, then choose again.',
      not_allowed: 'Only the owner can answer this.',
      not_asker: 'Only the person who asked can answer this.',
      not_authorized: 'You are not allowed to handle this.',
    },
    settled: {
      answered: l => `Answered · ${l}`, handled: l => `Handled · ${l}`, inNest: ' (in the app)',
      nestOnly: 'Handled in the app', plain: 'Handled',
      already: l => `Already handled: ${l}.`, alreadyNest: l => l ? `Handled in the app: ${l}.` : 'Handled in the app.',
    },
  },
};

const words = session => WORDS[languageOf(session)];

function label(w, action, value) {
  const l = w.label[action];
  if (typeof l === 'function') return cut(l(value), 64);
  return l ?? (value ? cut(value, 64) : null);
}

function head(w, a) {
  const subject = a.subject || w.waiting;
  switch (a.kind) {
    case 'approval': return w.head.approval(subject, a.actor ?? '') + (a.preview ? `\n\n${a.preview}` : '');
    case 'unknown_outcome': return w.head.unknown_outcome(subject);
    case 'question': case 'grant': case 'failure': return w.head[a.kind](subject);
    case 'decision': return w.head.decision(subject, a.actor);
    case 'handoff': return (a.stage === 'waiting_human' ? w.head.take_back : w.head.handle)(subject, a.actor);
  }
  return `**${subject}**\n${a.why ?? ''}`;
}

// What a choice said, from its action code and the source's own words for it.
const said = (w, {action, value}) => (action && label(w, action, value)) || '';

// The item with the sentences and button labels its codes stand for. Items that
// carry the host's text (reply, brief, notice, retract) are posted as they are.
export function wordItem(item, session) {
  const w = words(session);
  if (item.kind === 'attention') {
    const choices = item.attention.choices.map(c => ({...c, label: label(w, c.action, c.value)}));
    return {...item, text: head(w, item.attention), attention: {...item.attention, choices}};
  }
  if (item.kind === 'attention_resolved') {
    const r = item.resolved, chosen = said(w, r);
    let text = (r.kind === 'question' || r.kind === 'decision' ? w.settled.answered : w.settled.handled)(chosen);
    if (r.by === 'nest') text = chosen ? text + w.settled.inNest : w.settled.nestOnly;
    else if (!chosen) text = w.settled.plain;
    if (r.name && r.by === 'channel') text += ` (${cut(r.name, 64)})`;
    return {...item, text: `${text}\n${r.title}`};
  }
  return item;
}

// What the presser is told: from the applied choice's action, or the refusal's code.
export function wordToast(status, body, session) {
  const w = words(session);
  if (status === 200) return w.toast[body?.action]?.(body.value ?? '', body.actor ?? '') ?? null;
  if (body?.code === 'already_resolved') {
    const l = said(w, body.resolution);
    return body.resolution.by === 'nest' ? w.settled.alreadyNest(l) : w.settled.already(l);
  }
  return w.refused[body?.reason] ?? w.refused[body?.code] ?? null;
}
