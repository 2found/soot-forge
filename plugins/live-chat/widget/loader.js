/* Soot Live chat: the embed script. It places the chat's frame on the page and
 * runs the chat for it with Soot's browser client (browser.js), which keeps the
 * conversation in this site's storage. The frame only draws; the two speak over
 * postMessage. Only a publishable key (spk_*) is ever here.
 */
(() => {
  const script = document.currentScript;
  const app = script?.dataset.app;
  if (!app || !/^spk_[A-Za-z0-9_-]{20,124}$/.test(app)) return;

  const base = new URL(script.src).origin;
  const instances = window.SootChat ?? (window.SootChat = {});
  if (instances[app]) return;

  const frame = document.createElement('iframe');
  // Screen readers announce the frame by this title: name the site's chat, not the vendor.
  const frameTitle = name => (document.documentElement.lang?.toLowerCase().startsWith('vi') ? 'Chat hỗ trợ' : 'Support chat') + (name ? ' · ' + name : '');
  frame.title = frameTitle();
  frame.src = `${base}/public/widget/frame/${encodeURIComponent(app)}?parent=${encodeURIComponent(location.origin)}`;
  // Popups let a reply's https link open in a normal, unsandboxed tab.
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
  frame.referrerPolicy = 'no-referrer';
  // A reply's command can be copied with one tap.
  frame.allow = 'clipboard-write';
  frame.loading = 'lazy';
  Object.assign(frame.style, {
    position: 'fixed',
    bottom: '16px',
    right: '16px',
    width: '80px',
    height: '80px',
    border: '0',
    zIndex: '2147483000',
    colorScheme: 'normal',
    // Shown once the chat says hello: a page the site does not list gets no box
    // with an error in it.
    visibility: 'hidden',
  });

  if (document.body) document.body.append(frame);
  else addEventListener('DOMContentLoaded', () => document.body.append(frame), { once: true });

  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16)).join('');
  // The chat of this page, and what reads it on while the frame is open.
  let chat = null;
  let watch = null;
  let loading = null;
  let expanded = false;
  let ready = false;
  let position = 'right';
  let scrollLock = null;
  // What the frame said of itself with the last message: the height of its writing box, and its colours.
  let foot = 120;
  let dark = false;

  const detectLanguage = () => document.documentElement.lang?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
  let detectedLanguage = detectLanguage();

  const send = (type, extra = {}) => {
    frame.contentWindow?.postMessage({ soot_chat: 1, type, nonce, ...extra }, base);
  };

  function unlock() {
    if (!scrollLock) return;
    for (const [element, value, priority] of scrollLock) {
      if (element.style.getPropertyValue('overflow') !== 'hidden') continue;
      if (value) element.style.setProperty('overflow', value, priority);
      else element.style.removeProperty('overflow');
    }
    scrollLock = null;
  }

  function resize() {
    const mobile = innerWidth <= 600;
    if (expanded && mobile) {
      const viewport = window.visualViewport;
      Object.assign(frame.style, {
        width: (viewport?.width ?? innerWidth) + 'px',
        height: (viewport?.height ?? innerHeight) + 'px',
        top: (viewport?.offsetTop ?? 0) + 'px',
        left: (viewport?.offsetLeft ?? 0) + 'px',
        right: 'auto',
        bottom: 'auto',
      });
      if (!scrollLock && document.body) {
        scrollLock = [document.documentElement, document.body].map(element => [
          element,
          element.style.getPropertyValue('overflow'),
          element.style.getPropertyPriority('overflow'),
        ]);
        for (const [element] of scrollLock) element.style.setProperty('overflow', 'hidden');
      }
    } else {
      unlock();
      Object.assign(frame.style, {
        width: expanded ? Math.min(380, innerWidth - 32) + 'px' : '80px',
        height: expanded ? Math.min(600, innerHeight - 32) + 'px' : '80px',
        top: 'auto',
        bottom: '16px',
        left: position === 'left' ? '16px' : 'auto',
        right: position === 'right' ? '16px' : 'auto',
      });
    }
    send('layout', { mobile });
  }

  // Nothing is sent before the proof, so one quiet second attempt cannot send
  // anything twice.
  async function solve(challenge) {
    try {
      return await turnstileProof(challenge);
    } catch (err) {
      if (!err?.retryable) throw err;
      return turnstileProof(challenge);
    }
  }

  async function turnstileProof(challenge) {
    if (challenge.provider !== 'turnstile' || !challenge.site_key) throw new Error('Unknown challenge');

    if (!window.turnstile) {
      await new Promise((resolve, reject) => {
        const existing = document.querySelector('script[src*="turnstile/v0/api.js"]');
        const s = existing || document.createElement('script');
        const finish = error => {
          clearTimeout(timeout);
          s.removeEventListener('load', loaded);
          s.removeEventListener('error', failed);
          if (error) { if (!existing) s.remove(); reject(error); }
          else resolve();
        };
        const loaded = () => finish(window.turnstile ? undefined : new Error('Turnstile unavailable'));
        const failed = () => finish(new Error('Failed to load Turnstile script'));
        const timeout = setTimeout(() => finish(new Error('Turnstile script load timed out')), 15000);
        s.addEventListener('load', loaded, { once: true });
        s.addEventListener('error', failed, { once: true });
        if (!existing) {
          s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
          s.async = true;
          s.defer = true;
          document.head.appendChild(s);
        }
      });
    }

    return new Promise((resolve, reject) => {
      const container = document.createElement('div');
      // It stands in the chat, above the writing box, and follows the chat when that moves or changes size.
      const place = () => {
        const box = frame.getBoundingClientRect();
        Object.assign(container.style, { left: Math.max(0, box.left + (box.width - 300) / 2) + 'px', bottom: innerHeight - box.bottom + foot + 8 + 'px' });
      };
      container.style.cssText = 'position:fixed;z-index:2147483001;';
      place();
      const placing = new ResizeObserver(place);
      placing.observe(frame);
      addEventListener('resize', place);
      document.body.appendChild(container);
      let widgetId;
      let settled = false;
      const finish = (error, token) => {
        if (settled) return;
        settled = true;
        if (widgetId !== undefined) { try { window.turnstile.remove(widgetId); } catch {} }
        placing.disconnect();
        removeEventListener('resize', place);
        container.remove();
        if (error) reject(error);
        else resolve(token);
      };
      try {
        widgetId = window.turnstile.render(container, {
          sitekey: challenge.site_key,
          action: challenge.action,
          language: detectedLanguage,
          theme: dark ? 'dark' : 'light',
          appearance: 'interaction-only',
          callback: token => finish(undefined, token),
          'error-callback': () => finish(Object.assign(new Error('Turnstile challenge failed'), { retryable: true })),
          'expired-callback': () => finish(Object.assign(new Error('Turnstile token expired'), { retryable: true })),
          'timeout-callback': () => finish(Object.assign(new Error('Turnstile challenge timed out'), { retryable: true })),
        });
        // Test transports and cached providers may finish during render.
        if (settled) { try { window.turnstile.remove(widgetId); } catch {} }
      } catch (err) {
        finish(err);
      }
    });
  }

  // What the frame may word: the host's or the client's code, and the wait.
  const refusal = err => ({ code: err?.code || 'unavailable', ...(err?.retryAfter ? { retryAfter: err.retryAfter } : {}) });

  // One client for the page. A frame that loads again shows nothing yet, so it
  // gets a client that reads the chat from its start.
  function client(fresh = false) {
    if (fresh) { pause(); chat?.close(); chat = loading = null; }
    return loading ??= import(`${base}/public/widget/browser.js`).then(sdk => {
      chat = new sdk.BrowserChannel({ host: base, key: app, language: detectedLanguage, proof: solve });
      return chat;
    }).catch(err => { loading = null; throw err; });
  }

  // Reads only while the visitor has the chat open.
  function follow() {
    if (!chat || !expanded || watch) return;
    watch = chat.watch({
      sync: state => send('chat', { chat: state }),
      error: err => send('trouble', refusal(err)),
    }, { hidden: () => document.visibilityState === 'hidden' });
  }
  function pause() { watch?.stop(); watch = null; }

  // The site's name, colours and greeting need no visitor: the first message
  // makes one, and only then is a challenge asked.
  async function connect({ frameLoaded = false, fresh = false } = {}) {
    if (!ready) return;
    let c;
    try {
      c = await client(frameLoaded);
      const { widget } = await c.site(fresh);
      if (c !== chat) return;
      position = widget.position === 'left' ? 'left' : 'right';
      frame.title = frameTitle(widget.name);
      resize();
      send('init', { config: widget, language: detectedLanguage, draft: c.draft });
      if (expanded) send('open');
      follow();
      watch?.wake();
    } catch (err) {
      if (c && c !== chat) return;
      resize();
      send('unavailable', { language: detectedLanguage, draft: c?.draft ?? '', ...refusal(err) });
      if (expanded) send('open');
    }
  }

  function expand(value) {
    expanded = value;
    resize();
    if (value) follow(); else pause();
  }

  // One thing the visitor asked for: done, or refused with the reason and
  // whether it may have arrived all the same.
  async function act(what, extra, run) {
    try {
      const c = await client();
      await run(c);
      send('done', { what, ...extra });
    } catch (err) {
      send('refused', { what, ...extra, ...refusal(err), pending: !!chat?.pending });
    }
    watch?.wake();
  }

  const api = {
    open: () => { expand(true); send('open'); },
    close: () => { expand(false); send('close'); },
    reset: () => send('reset'),
    retry: () => void connect({ fresh: true }),
  };

  instances[app] = api;
  addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('scroll', resize);
  addEventListener('pagehide', unlock);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') watch?.wake(); });
  const languageObserver = new MutationObserver(() => {
    const next = detectLanguage();
    if (next === detectedLanguage) return;
    detectedLanguage = next;
    if (chat) chat.language = next;
    send('language', { language: next });
  });
  languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  addEventListener('message', async event => {
    if (event.origin !== base || event.source !== frame.contentWindow || event.data?.soot_chat !== 1) return;
    const msg = event.data;
    if (msg.type === 'ready') { ready = true; frame.style.visibility = 'visible'; await connect({ frameLoaded: true }); return; }
    if (msg.nonce !== nonce) return;
    if (Number.isFinite(msg.foot)) { foot = Math.max(0, Math.min(msg.foot, innerHeight - 160)); dark = msg.dark === true; }
    switch (msg.type) {
      case 'connect': await connect({ fresh: true }); break;
      case 'open': expand(true); break;
      case 'close': expand(false); break;
      case 'draft': if (chat && typeof msg.text === 'string') chat.draft = msg.text; break;
      case 'send': await act('send', {}, c => c.send({ text: String(msg.text) })); break;
      case 'answer': await act('answer', { item: msg.item }, c => c.answer(String(msg.item), Array.isArray(msg.choices) ? msg.choices : [])); break;
      case 'retry': await act('retry', {}, c => c.retry()); break;
      case 'reset': await act('reset', {}, c => c.end()); break;
    }
  });
})();
