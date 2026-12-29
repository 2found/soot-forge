import test from 'node:test';
import assert from 'node:assert/strict';
import { guestMiniAppProblems } from './miniapp-guests.mjs';

const app = (source, more = {}, data = {}) => ({ slot: 'team.tab', access: 'member', ...more, data: { queries: { all: { source } }, ...data } });
const says = (miniapp, asks = true) => (guestMiniAppProblems('A', miniapp, asks) ?? ['none']).join('\n');

test('a desk is for a team’s own tab, and its actions are the host’s six, with no tool and no ask', () => {
  assert.equal(says(app('desk', {}, { actions: { done: { desk: 'close' }, ask_again: { desk: 'nudge' } } })), '');
  assert.match(says(app('desk'), false), /needs\.chats/);
  assert.match(says(app('desk', { slot: 'data.tab' })), /team\.tab/);
  assert.match(says(app('desk', {}, { ask: true })), /no tool or ask/);
  for (const a of [{ desk: 'reply' }, { tool: 'send' }, { desk: 'label', tool: 'send' }]) assert.match(says(app('desk', {}, { actions: { go: a } })), /action_invalid/);
  assert.match(says({ ...app('desk'), data: { queries: { all: { source: 'desk' }, more: { source: 'tool', tool: 'x' } } } }), /only desk queries/);
});

test('a chat query stays the owner’s and does nothing; another mini app is not judged here', () => {
  assert.equal(says(app('chat', { access: 'operator' })), '');
  assert.match(says(app('chat')), /access operator/);
  assert.match(says(app('chat', { access: 'operator' }, { actions: { go: { desk: 'label' } } })), /no action/);
  assert.equal(says(app('tool')), 'none');
});
