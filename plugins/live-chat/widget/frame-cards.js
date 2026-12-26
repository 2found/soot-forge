// Question cards and pointers (live-chat-attention v1). The client hands over
// checked cards only; prompt and labels are the Soot's words, everything around
// them is this frame's own copy.
const pointerCopy = { approval: 'pointer_approval', team: 'pointer_team', not_ready: 'pointer_not_ready', unavailable: 'pointer_unavailable' };
const refusals = new Set(['not_asker', 'already_resolved', 'moved_on']);

/**
 * `draw(box, props)` makes one question island, `place(node, afterMessage)`
 * puts a line into the transcript after that message, `submit(item, choices)`
 * asks for the answer to be sent and says whether it was.
 */
export function createCards({ t, draw, place, submit }) {
  const cards = new Map(), pointers = new Map();
  // The card whose answer is on its way, and the one whose answer nobody confirmed.
  let answering = null, unsure = null;

  function footer({ resolution: r }) {
    if (!r) return '';
    if (r.outcome === 'closed') return t('q_closed');
    return r.labels?.length ? t('q_answered') + ' · ' + r.labels.join(', ') : t('q_answered');
  }

  function props(entry) {
    const { card } = entry;
    return {
      title: t('q_title'), prompt: card.prompt, multiple: card.multi,
      options: card.options.map((o, i) => ({ value: String(i), label: o.label, ...(o.description ? { description: o.description } : {}) })),
      value: entry.value, confirmLabel: t('q_confirm'), selectionLabel: t('q_choices'),
      busy: answering === card.item || unsure === card.item,
      answered: !!card.resolution, footer: footer(card),
      onValueChange: next => { if (card.resolution || answering === card.item) return; entry.value = next; redraw(entry); },
      onConfirm: () => answer(entry),
    };
  }
  const redraw = entry => entry.island.update(props(entry));

  function note(entry, code) {
    entry.note.textContent = code ? t(code) : '';
    entry.note.dataset.code = code || '';
    entry.note.hidden = !code;
  }

  function answer(entry) {
    if (entry.card.resolution || answering || unsure || !entry.value.length) return;
    const choices = entry.value.map(Number).sort((a, b) => a - b);
    if (!submit(entry.card.item, choices)) return;
    answering = entry.card.item;
    entry.sent = choices.map(i => entry.card.options[i]?.label);
    note(entry, '');
    redraw(entry);
  }

  function freeze(entry, card) {
    entry.card = card;
    const r = card.resolution, sent = entry.sent;
    if (r) {
      // A frozen card shows what was chosen; a typed answer selects nothing.
      if (r.outcome === 'answered') entry.value = card.options.flatMap((o, i) => r.labels?.includes(o.label) ? [String(i)] : []);
      // Our answer lost a race (second tab, a newer question): one plain line
      // says what happened, never an error.
      if (sent) {
        if (r.outcome === 'closed') note(entry, 'moved_on');
        else if (sent.length !== (r.labels || []).length || !sent.every(l => r.labels.includes(l))) note(entry, 'already_resolved');
        entry.sent = null;
      }
    }
    redraw(entry);
  }

  return {
    /** Whether an answer is on its way. */
    get busy() { return !!answering; },
    /** A card already on the page takes what its message says now. */
    known(message) {
      const entry = message.question && cards.get(message.question.item);
      if (entry) freeze(entry, message.question);
      return !!entry;
    },
    render(article, card) {
      const box = document.createElement('div'), line = document.createElement('p');
      box.className = 'question-island';
      line.className = 'question-note';
      line.setAttribute('role', 'status');
      line.hidden = true;
      article.className += ' question-card';
      article.append(box, line);
      const entry = { card, value: [], sent: null, note: line, island: null };
      cards.set(card.item, entry);
      entry.island = draw(box, props(entry));
      freeze(entry, card);
    },
    /** The answer arrived, or was refused with a code. */
    settle(item, code) {
      answering = null;
      const entry = cards.get(item);
      if (!entry) return;
      if (code) { entry.sent = null; if (refusals.has(code)) note(entry, code); }
      redraw(entry);
    },
    /** Tries the same choices again after a refusal that stored nothing. */
    again(item) { const entry = cards.get(item); if (entry) answer(entry); },
    /** The card whose answer is not confirmed stays busy; `null` frees it. */
    hold(pending) {
      const item = pending?.item ?? null;
      if (item === unsure) return;
      const before = cards.get(unsure), entry = cards.get(item);
      unsure = item;
      if (before) redraw(before);
      if (!entry) return;
      if (!entry.card.resolution) entry.value = pending.choices.map(String);
      redraw(entry);
    },
    // One line per pointer, after the message it follows. With `reply` the Soot
    // wrote its own status, so nothing is added.
    point(list) {
      for (const p of list) {
        if (p.reply || pointers.has(p.item) || !pointerCopy[p.class]) continue;
        const line = document.createElement('p');
        line.className = 'pointer';
        line.dataset.pointer = p.item;
        line.dataset.class = p.class;
        line.setAttribute('role', 'status');
        line.setAttribute('aria-live', 'polite');
        line.textContent = t(pointerCopy[p.class]);
        place(line, p.after_message);
        pointers.set(p.item, line);
      }
    },
    translate() {
      for (const entry of cards.values()) { redraw(entry); if (entry.note.dataset.code) note(entry, entry.note.dataset.code); }
      for (const line of pointers.values()) line.textContent = t(pointerCopy[line.dataset.class]);
    },
    /** A message that is no longer shown takes its card along. */
    drop(item) { cards.get(item)?.island.destroy(); cards.delete(item); },
    clear() {
      for (const entry of cards.values()) entry.island.destroy();
      for (const line of pointers.values()) line.remove();
      cards.clear(); pointers.clear();
      answering = unsure = null;
    },
  };
}
