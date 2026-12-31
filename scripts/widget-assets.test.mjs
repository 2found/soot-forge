import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { shouldSubmitAgentMessage, isAgentTranscriptAtEnd } from '../plugins/live-chat/widget/agent-behavior.js';

test('the widget ships the exact shared 2ui assets recorded at import', async () => {
  const root = new URL('../plugins/live-chat/widget/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('ui-manifest.json', root), 'utf8'));
  assert.equal(manifest.package, '@tofound/ui');
  assert.ok(manifest.version);
  assert.deepEqual(Object.keys(manifest.files).sort(), ['agent-behavior.js', 'agent.css']);
  const sourcePackage = JSON.parse(await readFile(new URL('../plugins/live-chat/widget-src/package.json', import.meta.url), 'utf8'));
  assert.equal(manifest.version, sourcePackage.dependencies['@tofound/ui']);
  assert.equal(manifest.composer.version, sourcePackage.dependencies['@tofound/ui']);
  assert.equal(createHash('sha256').update(await readFile(new URL('widget-composer.js', root))).digest('hex'), manifest.composer.sha256);
  for (const [file, hash] of Object.entries(manifest.files)) {
    assert.equal(createHash('sha256').update(await readFile(new URL(file, root))).digest('hex'), hash, file);
  }
});

test('the shipped keyboard contract preserves IME, modifiers and touch newlines', () => {
  for (const event of [{key:'Enter',isComposing:true},{key:'Enter',keyCode:229},{key:'Enter',shiftKey:true},{key:'Enter',ctrlKey:true}]) {
    assert.equal(shouldSubmitAgentMessage(event), false);
  }
  assert.equal(shouldSubmitAgentMessage({key:'Enter'}, false), false);
  assert.equal(shouldSubmitAgentMessage({key:'Enter'}), true);
  assert.equal(isAgentTranscriptAtEnd({scrollHeight:2000,scrollTop:0,clientHeight:600}), false);
});

// browser.js is @tofound/soot-sdk/channel/browser as one file. Soot's
// sync-public-widget.mjs writes it here and checks that both copies are equal.
test('the widget ships the browser client and the question island', async () => {
  const root = new URL('../plugins/live-chat/widget/', import.meta.url);
  const source = await readFile(new URL('browser.js', root), 'utf8');
  assert.match(source, /^\/\/ @tofound\/soot-sdk\/channel\/browser/);
  assert.doesNotMatch(source, /\bimport\b|innerHTML|scb_/, 'one file, no page access, no server credential');
  const sdk = await import(new URL('browser.js', root));
  assert.equal(typeof sdk.BrowserChannel, 'function');
  // A team item (any kind but question) never becomes a card.
  assert.equal(sdk.questionOf({ kind: 'approval', item: 'a', prompt: 'p', multi: false, options: [{ label: 'x' }] }), undefined);
  const composer = await readFile(new URL('widget-composer.js', root), 'utf8');
  assert.match(composer, /createWidgetQuestion/);
  assert.match(composer, /ui-agent-question/);
});

// iOS zooms the page when a field under 16px takes focus. 2ui sets the writing box to 1rem on touch, so the root decides.
test('the writing box is at least 16px on touch', async () => {
  const root = new URL('../plugins/live-chat/widget/', import.meta.url);
  const [css, agent] = await Promise.all(['widget.css', 'agent.css'].map(name => readFile(new URL(name, root), 'utf8')));
  const rem = Number(/^html\{font-size:(\d+)px\}$/m.exec(css)?.[1]);
  const field = Number(/@media \(pointer:coarse\) \{\s*\.ui-agent-composer-field \{ font-size:([\d.]+)rem; \}/.exec(agent)?.[1]);
  assert.ok(rem * field >= 16, `${field}rem of ${rem}px`);
});

test('the widget loads its React bundle on demand only', async () => {
  const root = new URL('../plugins/live-chat/widget/', import.meta.url);
  for (const name of ['loader.js', 'frame.js', 'frame-copy.js', 'frame-prose.js', 'frame-cards.js', 'frame-islands.js']) {
    assert.doesNotMatch(await readFile(new URL(name, root), 'utf8'), /^\s*(import|export)\b.*from.*widget-composer/m, name);
  }
});

test('no hand-written widget file is over the budget', async () => {
  const root = new URL('../plugins/live-chat/widget/', import.meta.url);
  for (const name of ['loader.js', 'frame.js', 'frame-copy.js', 'frame-prose.js', 'frame-cards.js', 'frame-islands.js']) {
    assert.ok((await readFile(new URL(name, root), 'utf8')).split('\n').length <= 800, name);
  }
});

// 2ui opens the scope menu in the top layer, where the browser centres it (inset:0; margin:auto) unless told not to.
test('the scope menu stands where 2ui places it, not in the middle of the frame', async () => {
  const css = await readFile(new URL('../plugins/live-chat/widget/widget.css', import.meta.url), 'utf8');
  assert.match(css, /\.widget-scope-menu\[popover\] \{ position:fixed; inset:auto; margin:0; \}/);
});
