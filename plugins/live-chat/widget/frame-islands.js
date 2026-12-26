// The writing box and the question cards are one React bundle, most of what the
// chat weighs. It is asked for when the visitor opens the chat or is about to,
// not by every page that shows the button. Until it is here an island keeps
// what it was told, and is drawn with that.

/**
 * `load(attempt)` imports the bundle, `drawn()` is told once the islands are on
 * the page, `failed()` each time the bundle did not come.
 */
export function createIslands({ load, drawn, failed }) {
  const waiting = new Set();
  let bundle = null, asking = false, attempt = 0;

  function island(make) {
    let real = null;
    const start = () => { real = make(bundle); };
    if (bundle) start(); else waiting.add(start);
    return { get real() { return real; }, destroy() { waiting.delete(start); real?.destroy(); } };
  }

  return {
    /** Asks for the bundle; after a failure the next call asks again. */
    want() {
      if (bundle || asking) return;
      asking = true;
      load(attempt++).then(got => {
        bundle = got;
        for (const start of waiting) start();
        waiting.clear();
        drawn();
      }, () => { asking = false; failed(); });
    },
    /** The writing box; `value` is what is in it, drawn or not. */
    composer(container, onSend, onDraft) {
      let value = '', props = {};
      const box = island(({ createWidgetComposer }) => {
        const made = createWidgetComposer(container, onSend, text => { value = text; onDraft(text); });
        made.update(props);
        if (value) made.setValue(value);
        return made;
      });
      return {
        get value() { return value; },
        setValue(next) { value = next; box.real?.setValue(next); },
        update(next) { props = { ...props, ...next }; box.real?.update(next); },
        destroy: box.destroy,
      };
    },
    question(container, initial) {
      let props = initial;
      const box = island(({ createWidgetQuestion }) => createWidgetQuestion(container, props));
      return { update(next) { props = { ...props, ...next }; box.real?.update(next); }, destroy: box.destroy };
    },
  };
}
