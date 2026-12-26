// The chat as the visitor sees it, inside its own frame. The page's loader runs
// the chat (browser.js) and hands over what it reads; this draws it and says
// what the visitor did. No credential enters this frame.
import { isAgentTranscriptAtEnd } from "./agent-behavior.js";
import { copy } from "./frame-copy.js";
import { prose } from "./frame-prose.js";
import { createCards } from "./frame-cards.js";
import { createIslands } from "./frame-islands.js";

(() => {
  const params = new URLSearchParams(location.search);
  const parentOrigin = params.get('parent');
  const $ = id => document.getElementById(id);

  let language = (params.get('lang') || navigator.language || '').toLowerCase().split('-')[0] === 'vi' ? 'vi' : 'en'; // until the host page's language arrives
  const t = key => copy[language][key] || copy.en[key] || key;

  let nonce = '';
  let opened = false;
  let follow = true;
  // What is on its way to the host: 'send', 'retry' or 'reset'. An answer on
  // its way is the cards' to know.
  let doing = '';
  // The text on its way: the composer's own, or an earlier question asked again.
  let asked = null;
  // A message that was sent and not confirmed. It holds the composer until
  // Resend settles it; it can never arrive twice.
  let unsure = null;
  let held = '';
  let errorKind = '';
  let again = null;
  let lastAsked = '', lastAskedID = 0;
  let widget = null;
  let removeThemeListener = () => {};
  const messages = new Map();
  const echoes = new Map();
  const sharedFiles = new Map();

  const post = (type, extra = {}) => {
    if (parentOrigin) parent.postMessage({ soot_chat: 1, type, nonce, ...extra }, parentOrigin);
  };

  const islands = createIslands({
    // A browser may keep a failed import: another address asks again.
    load: attempt => import(attempt ? './widget-composer.js?' + attempt : './widget-composer.js'),
    drawn() {
      if (errorKind === 'load') error();
      controls();
      if (follow) bottom();
    },
    failed() { error(t('connect_error'), 'load', t('reconnect'), () => { error(); islands.want(); }); },
  });

  const cards = createCards({
    t, draw: islands.question,
    place(line, after) {
      $('transcript').insertBefore(line, [...messages].find(([id]) => id > after)?.[1] || tail());
    },
    submit(item, choices) {
      if (doing || unsure || !nonce) return false;
      error();
      $('activity').textContent = t('sending');
      post('answer', { item, choices });
      return true;
    },
  });

  const composer = islands.composer($('composer'), submit, text => {
    if (errorKind === 'text' && valid(text)) error();
    controls();
    if (follow) bottom();
    post('draft', { text });
  });

  function error(value = '', kind = '', label = '', run = null) {
    errorKind = kind;
    again = run;
    $('error').textContent = value;
    $('error-bar').hidden = !value;
    $('retry').hidden = !label;
    $('retry').textContent = label || t('retry');
    // A reply that never came is not the draft's fault, so the composer is not marked.
    composer.update({ invalid: kind === 'text', error: !!value && kind !== 'reply' });
    // The line takes room from the transcript.
    if (follow) bottom();
  }

  function controls() {
    const locked = !!unsure || !!held || doing === 'reset', sending = doing === 'send' || doing === 'retry';
    composer.update({ disabled: doing === 'reset', readOnly: !!unsure || !!held, sending, canSend: !locked,
      sendLabel: sending ? t('sending_label') : t('send_label'), message: t('message'), placeholder: t('placeholder'),
      name: $('name').textContent, hint: t('composer_hint'), files: [...sharedFiles.values()].slice(-256),
      skillLabel: t('skills'), fileLabel: t('files'), emptyLabel: t('no_match'), mobile: document.documentElement.dataset.layout === 'mobile' });
    $('retry').disabled = $('reset').disabled = $('confirm-reset').disabled = !!doing;
    $('keep').disabled = doing === 'reset';
    for (const b of $('quick').children) b.disabled = locked || !!composer.value.trim();
  }

  function bottom() {
    $('transcript').scrollTop = $('transcript').scrollHeight;
    follow = true;
    $('jump').hidden = true;
  }
  const grown = () => { if (follow) bottom(); else $('jump').hidden = false; };

  function expanded(value) {
    const changed = opened !== value;
    opened = value;
    if (value) islands.want();
    $('chat').hidden = !value;
    $('launcher').hidden = value;
    $('launcher').setAttribute('aria-expanded', String(value));
    if (!value) { $('options').open = false; $('reset-confirm').hidden = true; }
    post(value ? 'open' : 'close');
    if (changed) (value ? $('chat') : $('launcher')).focus({ preventScroll: true });
    if (value && follow) bottom();
  }

  // ---- the transcript ----

  // What a new message is put before: the lines the transcript does not have
  // yet, then the working row.
  const tail = () => [...echoes.values()][0] || $('working');

  function bubble(role, label, created, id) {
    const article = document.createElement('article'), meta = document.createElement('small');
    article.className = 'message ui-agent-message ' + role;
    article.dataset.agentRole = role === 'customer' ? 'user' : 'assistant';
    meta.className = 'ui-agent-message-label';
    meta.id = 'message-label-' + id;
    article.setAttribute('aria-labelledby', meta.id);
    meta.textContent = label;
    const date = new Date(created);
    if (Number.isFinite(date.getTime())) {
      const time = document.createElement('time');
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleTimeString(language === 'vi' ? 'vi' : 'en-US', { hour: '2-digit', minute: '2-digit' });
      meta.append(' · ', time);
    }
    article.append(meta);
    return article;
  }

  // A visitor's own words stay verbatim; replies from Soot or staff are prose.
  function ownWords(text, created, id) {
    const article = bubble('customer', t('you'), created, id), body = document.createElement('p');
    body.textContent = text;
    article.append(body);
    return article;
  }

  function collectFiles(text) {
    for (const match of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)) {
      try { const url = new URL(match[2]); if (!url.username && !url.password && /\.[a-z0-9]{1,8}$/i.test(url.pathname)) sharedFiles.set(url.href, { value: url.href, label: match[1] }); } catch {}
      if (sharedFiles.size > 256) sharedFiles.delete(sharedFiles.keys().next().value);
    }
  }

  function render(message) {
    const id = Number(message.id);
    // A card read again takes its resolution in place.
    if (cards.known(message) || messages.has(id)) return false;
    const text = String(message.text || '');
    collectFiles(text);
    let article;
    if (message.from === 'visitor') {
      article = ownWords(text, message.created_at, id);
      if (id > lastAskedID) { lastAsked = text; lastAskedID = id; }
    } else {
      const member = message.from === 'member';
      article = bubble(member ? 'member' : 'assistant', member ? message.name || t('staff') : $('name').textContent, message.created_at, id);
      // The card replaces the text bubble; `text` only says the same in words.
      if (message.question) { cards.render(article, message.question); article.dataset.question = message.question.item; }
      else article.append(prose(text, t));
    }
    article.dataset.message = String(id);
    messages.set(id, article);
    $('transcript').insertBefore(article, tail());
    return true;
  }

  // The visitor's lines the host has and the transcript does not show yet.
  function echo(list) {
    let added = false;
    for (const [id, node] of echoes) if (!list.some(a => a.id === id)) { node.remove(); echoes.delete(id); }
    for (const { id, text } of list) if (!echoes.has(id)) {
      const node = ownWords(text, Date.now(), id);
      echoes.set(id, node);
      $('transcript').insertBefore(node, $('working'));
      added = true;
    }
    return added;
  }

  function clear() {
    cards.clear();
    for (const node of [...messages.values(), ...echoes.values()]) node.remove();
    messages.clear(); echoes.clear(); sharedFiles.clear();
    lastAsked = ''; lastAskedID = 0;
    showProgress(null);
    $('welcome').hidden = false;
  }

  // What the reply is doing now: a phase and a count from the server, never a
  // tool name or text. The seconds tick here so a long lookup still looks alive.
  let progress = null, progressTimer = null;
  function showProgress(next) {
    const phase = next && ['queued', 'thinking', 'working', 'writing'].includes(next.phase) ? next.phase : '';
    const box = $('working');
    clearInterval(progressTimer);
    if (!phase) { progress = null; box.hidden = true; return; }
    // The start is read once against this device's clock, so a skewed clock
    // shows neither a negative wait nor an hour-long one.
    const started = progress?.since === next.since ? progress.started
      : Date.now() - Math.min(Math.max(0, Date.now() - (Date.parse(next.since) || Date.now())), 600000);
    progress = { since: next.since, phase, steps: Number(next.steps) || 0, started };
    $('working-label').textContent = t('phase_' + phase) + '…';
    box.dataset.phase = phase;
    const tick = () => {
      const seconds = Math.round((Date.now() - progress.started) / 1000), meta = [];
      if (progress.steps > 0) meta.push(t('phase_step')(progress.steps));
      if (seconds >= 3) meta.push(t('phase_seconds')(seconds));
      $('working-meta').textContent = meta.length ? ' · ' + meta.join(' · ') : '';
    };
    tick();
    progressTimer = setInterval(tick, 1000);
    const appeared = box.hidden;
    box.hidden = false;
    $('transcript').append(box);
    if (appeared) grown();
  }

  // Where the chat stands, in the visitor's words.
  let standing = null;
  function activity() {
    const idle = ['', 'active', 'idle', 'completed', 'failed', 'stopped'].includes(standing?.state ?? '');
    const waits = !idle && { approval: 'waiting_approval', not_ready: 'not_ready' }[standing.waiting?.reason];
    $('activity').textContent = standing?.progress && copy.en['phase_' + standing.progress.phase]
      ? t('phase_' + standing.progress.phase) + '…'
      : t(waits || (copy.en[standing?.state] ? standing.state : 'connected'));
  }

  function read(chat) {
    if (chat.restarted) clear();
    for (const id of chat.withdrawn || []) {
      const node = messages.get(Number(id));
      if (!node) continue;
      if (node.dataset.question) cards.drop(node.dataset.question);
      node.remove();
      messages.delete(Number(id));
    }
    let added = false;
    for (const m of chat.messages || []) added = render(m) || added;
    added = echo(chat.accepted || []) || added;
    if (added) { $('welcome').hidden = true; grown(); }
    cards.point(chat.pointers || []);
    standing = chat;
    showProgress(chat.progress);

    if (!doing && !cards.busy) {
      activity();
      settleUnsure(chat.pending || null);
      // Today's allowance used up after the visitor's last message is said by its
      // pointer; asking again would only be refused again.
      const paused = Math.max(-1, ...(chat.pointers || []).filter(p => p.class === 'unavailable').map(p => p.after_message));
      if (unsure || !['', 'connection', 'reply'].includes(errorKind)) { /* what is shown still holds */ }
      else if (chat.state === 'failed' && lastAsked && paused < lastAskedID) error(t('reply_error'), 'reply', t('resend'), () => ask(lastAsked, false));
      else if (errorKind) error();
    }
    controls();
  }

  // The unconfirmed message or answer, after a failure here, a reload, or in
  // another tab. That tab may have settled it, too.
  function settleUnsure(pending) {
    cards.hold(pending?.answer);
    if (!pending) {
      if (!unsure) return;
      if (unsure.text && sameAsDraft(unsure.text)) composer.setValue('');
      unsure = null;
      if (errorKind === 'unsure') error();
      return;
    }
    unsure = pending;
    if (!pending.answer && !composer.value) composer.setValue(pending.text);
    error(t('send_error'), 'unsure', t('resend'), retry);
  }

  // ---- what the visitor does ----

  function valid(value) {
    return new TextEncoder().encode(value).length <= 4000 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
  }

  function start(what, extra) {
    doing = what;
    error();
    $('activity').textContent = t(what === 'reset' ? 'connecting' : 'sending');
    controls();
    // Where a check for a person may stand without covering what they wrote, and in which colours.
    post(what, { ...extra, foot: innerHeight - $('composer').getBoundingClientRect().top, dark: document.documentElement.dataset.appearance === 'dark' });
  }

  function submit() {
    if (doing || held || cards.busy) return;
    if (unsure) { retry(); return; }
    const value = composer.value.trim();
    if (!value) return;
    if (!valid(value)) { error(t('validation_error'), 'text'); return; }
    // The loader takes nothing without its nonce: kept until it says hello.
    if (!nonce) { held = value; $('activity').textContent = t('connecting'); controls(); return; }
    ask(value, true);
  }

  function ask(text, own) {
    if (doing || cards.busy) return;
    asked = { text, own };
    start('send', { text });
  }
  function retry() { if (!doing) start('retry'); }
  function reset() { if (!doing) start('reset'); }

  const sameAsDraft = text => composer.value.trim() === text.trim();

  function done({ what, item }) {
    if (what === doing) doing = '';
    if (what === 'reset') {
      clear();
      composer.setValue('');
      standing = null;
      $('reset-confirm').hidden = true;
      activity();
    } else {
      // A question asked again never came from the composer, so what the visitor
      // is typing stays.
      if (what === 'send' ? asked?.own : unsure && sameAsDraft(unsure.text)) composer.setValue('');
      const answered = item ?? unsure?.answer?.item;
      if (answered) cards.settle(answered);
      bottom();
    }
    unsure = null;
    cards.hold(null);
    error();
    controls();
  }

  // The host's and the client's codes, worded; anything else is an outage.
  const gone = { already_resolved: 'already_resolved', moved_on: 'moved_on', not_asker: 'not_asker', item_gone: 'moved_on', invalid_answer: 'moved_on' };
  function refused({ what, item, code, retryAfter, pending }) {
    if (what === doing) doing = '';
    activity();
    const answered = item ?? (what === 'retry' ? unsure?.answer?.item : undefined);
    if (answered) cards.settle(answered, gone[code] || 'refused');
    // Nobody knows whether it arrived: only the same request again can tell.
    if (pending && what !== 'reset') {
      if (what === 'send') unsure = { text: code === 'send_pending' ? '' : asked.text };
      $('activity').textContent = t('reconnecting');
      error(t('send_error'), 'unsure', t('resend'), retry);
      controls();
      return;
    }
    // Nothing was stored. The composer still has the words, unless they were an
    // earlier question asked again.
    const text = what === 'retry' ? unsure?.text ?? '' : asked?.text ?? '';
    const repeat = answered ? () => cards.again(answered) : sameAsDraft(text) ? submit : () => ask(text, false);
    if (what !== 'reset') { unsure = null; cards.hold(null); }
    if (what === 'reset') error(t('reset_error'), 'reset', t('retry'), reset);
    else if (gone[code]) error();
    else if (code === 'challenge_failed' || code === 'challenge_required') error(t('challenge_error'), 'send', t('resend'), repeat);
    else if (code === 'secret_detected') error(t('secret_error'), 'text');
    else if (code === 'invalid_request' || code === 'http_413') error(t('send_validation_error'), 'text');
    else if (code === 'guest_budget') error(t('pointer_unavailable'), 'rate');
    else if (code === 'rate_limited' || code === 'site_busy') error(retryAfter > 90 ? t('rate_later')(Math.ceil(retryAfter / 60)) : t('rate_error'), 'rate', t('retry'), repeat);
    else if (code === 'conversation_closed') error(t('expired_error'), 'over', t('new_conversation'), () => $('reset').click());
    else error(t('connect_error'), 'send', t('resend'), repeat);
    controls();
  }

  // ---- the look ----

  // "Powered by Soot": the brand word links to the product site (a normal tab;
  // the frame's sandbox allows popups that escape it).
  function poweredBy() {
    const label = t('powered_by'), at = label.lastIndexOf('Soot'), link = document.createElement('a');
    link.href = 'https://trysoot.com';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Soot';
    $('chat').querySelector('footer').replaceChildren(label.slice(0, at), link, label.slice(at + 4));
  }

  function applyLanguage(next) {
    if (copy[next]) { language = next; document.documentElement.lang = next; }
    $('transcript').setAttribute('aria-label', t('transcript'));
    $('quick').setAttribute('aria-label', t('suggestions'));
    $('close').setAttribute('aria-label', t('close_label'));
    $('options').querySelector('summary').setAttribute('aria-label', t('options_label'));
    $('reset').textContent = t('new_conversation');
    $('reset-title').textContent = t('reset_title');
    $('reset-confirm').querySelector('p').textContent = t('reset_desc');
    $('keep').textContent = t('keep_chat');
    $('confirm-reset').textContent = t('confirm_reset');
    if (progress) $('working-label').textContent = t('phase_' + progress.phase) + '…';
    poweredBy();
    $('jump').replaceChildren($('jump').querySelector('svg') || '', t('new_messages'));
    cards.translate();
  }

  function applyWidget(raw) {
    if (!raw) return;
    widget = raw;
    // The page's language picks the greeting and suggestions; the rest follows it too.
    const cfg = { ...raw, ...Object.fromEntries(Object.entries(raw.translations?.[language] || {}).filter(([, v]) => v && v.length)) };
    const name = cfg.name || 'Soot', system = cfg.theme === 'auto' || cfg.theme === 'system';
    $('name').textContent = name;
    $('launcher').setAttribute('aria-label', t('open_label') + name);
    $('greeting').textContent = cfg.greeting || '';
    removeThemeListener();
    const appearance = matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => { document.documentElement.dataset.appearance = system ? appearance.matches ? 'dark' : 'light' : cfg.theme || 'light'; };
    applyTheme();
    if (system) {
      appearance.addEventListener('change', applyTheme);
      removeThemeListener = () => appearance.removeEventListener('change', applyTheme);
    }
    if (cfg.logo) {
      const image = document.createElement('img');
      image.src = cfg.logo;
      image.alt = '';
      $('logo').replaceChildren(image);
    } else $('logo').textContent = name.slice(0, 1);
    $('quick').replaceChildren(...(Array.isArray(cfg.quick_replies) ? cfg.quick_replies : []).map(title => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = title;
      // A suggestion is a question the visitor picked: ask it. A draft they are
      // typing is never replaced (the chips are disabled meanwhile).
      b.onclick = () => {
        if (unsure || held || doing || composer.value.trim()) return;
        composer.setValue(title);
        submit();
      };
      return b;
    }));
  }

  // ---- the page ----

  $('launcher').onclick = () => expanded(true);
  // A pointer or the keyboard on the button: the chat is about to be opened.
  $('launcher').onpointerenter = $('launcher').onfocus = () => islands.want();
  $('close').onclick = () => expanded(false);
  $('transcript').onscroll = () => {
    follow = isAgentTranscriptAtEnd($('transcript'));
    if (follow) $('jump').hidden = true;
  };
  $('jump').onclick = () => { bottom(); $('transcript').focus({ preventScroll: true }); };
  const transcriptResize = new ResizeObserver(() => { if (follow) bottom(); });
  transcriptResize.observe($('transcript'));
  transcriptResize.observe($('composer'));
  $('retry').onclick = () => again?.();
  $('reset').onclick = () => { $('options').open = false; $('reset-confirm').hidden = false; $('keep').focus(); };
  $('keep').onclick = () => { $('reset-confirm').hidden = true; $('options').querySelector('summary').focus(); };
  $('confirm-reset').onclick = reset;

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('reset-confirm').hidden) { if (doing !== 'reset') $('keep').click(); }
    else if ($('options').open) { $('options').open = false; $('options').querySelector('summary').focus(); }
    else expanded(false);
  });
  document.addEventListener('click', e => { if (!$('options').contains(e.target)) $('options').open = false; });

  addEventListener('message', event => {
    if (event.source !== parent || event.origin !== parentOrigin || event.data?.soot_chat !== 1) return;
    const msg = event.data;
    const hello = msg.type === 'init' || msg.type === 'unavailable';
    if (hello && typeof msg.nonce === 'string') nonce ||= msg.nonce;
    if (!nonce || msg.nonce !== nonce) return;
    if (hello) {
      applyLanguage(msg.language);
      if (typeof msg.draft === 'string' && !composer.value) composer.setValue(msg.draft);
    }
    switch (msg.type) {
      case 'init': {
        applyWidget(msg.config);
        if (errorKind === 'connection') error();
        if (!doing && !cards.busy) activity();
        const text = held;
        held = '';
        controls();
        if (text) ask(text, true);
        break;
      }
      case 'unavailable':
        held = '';
        $('activity').textContent = t('cannot_connect');
        error(t('connect_error'), 'connection', t('reconnect'), () => post('connect'));
        controls();
        break;
      case 'chat': read(msg.chat); break;
      case 'trouble':
        // A failed read leaves the last known phase on screen.
        if (doing || cards.busy || !['', 'connection', 'reply'].includes(errorKind)) break;
        $('activity').textContent = t('reconnecting');
        error(t('connect_error'), 'connection', t('reconnect'), () => post('connect'));
        break;
      case 'done': done(msg); break;
      case 'refused': refused(msg); break;
      case 'language': applyLanguage(msg.language); applyWidget(widget); activity(); controls(); break;
      case 'open': expanded(true); break;
      case 'close': expanded(false); break;
      case 'reset': reset(); break;
      case 'layout':
        document.documentElement.dataset.layout = msg.mobile ? 'mobile' : 'desktop';
        controls();
        if (follow) bottom();
        break;
    }
  });

  addEventListener('pagehide', () => {
    composer.destroy();
    transcriptResize.disconnect();
    removeThemeListener();
    clearInterval(progressTimer);
  });

  applyLanguage(language);
  if (parentOrigin) parent.postMessage({ soot_chat: 1, type: 'ready' }, parentOrigin);
})();
