// The desk opened again: what it showed last stands at once, and the new answer takes its place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { mount, text } from './fake-dom.mjs';
import { world } from '../../tests/desk-world.mjs';

const script = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const key = (name, input = {}) => JSON.stringify([name, input]);
const soon = () => new Promise((r) => setImmediate(r));

test('opened again, the desk is drawn before any read answers, then read again', async () => {
  const w = await world();
  try {
    const held = new Map();
    const answer = async ({ input }) => {
      const out = input === 'approvals' ? { approvals: [], total: 0 } : input === 'team_waits' ? { total: 2 } : await w.view(input);
      held.set(typeof input === 'string' ? key(input) : key('view', { args: input }), JSON.parse(JSON.stringify(out)));
      return out;
    };
    const first = mount(script, answer);
    await first.flush();
    const shown = text(first.app);
    assert.ok(!first.find('.mk-sk'), 'the first desk was read whole');

    const kept = new Map(held);
    let free; const gate = new Promise((r) => { free = r; });
    const again = mount(script, async (call) => { await gate; return answer(call); }, { kept: (name, input) => kept.get(key(name, input)) });
    await soon();
    assert.equal(text(again.app), shown, 'the last desk stands while nothing has answered');
    free(); await again.flush();
    assert.ok(again.calls.some(c => c.input?.with_summary), 'and it is read again');

    const cold = mount(script, async (call) => { await gate; return answer(call); });
    assert.notEqual(text(cold.app), shown, 'with nothing kept the page waits as before');
    await cold.flush();
  } finally { if (w.root) await rm(w.root, { recursive: true, force: true }); }
});
