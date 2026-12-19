import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const set = JSON.parse(readFileSync(`${root}tests/routing-set.json`, 'utf8'));
const router = readFileSync(`${root}skills/sb-router/SKILL.md`, 'utf8');
const skills = new Set(readdirSync(`${root}skills`));

test('the routing set has the mix the design asks for', () => {
  const n = {};
  for (const s of set.sentences) n[s.bucket] = (n[s.bucket] || 0) + 1;
  assert.deepEqual(n, { plain: 30, slang: 10, ambiguous: 10, english: 5, out_of_scope: 5 });
  assert.equal(set.pass_at, 54);
  assert.equal(new Set(set.sentences.map(s => s.text)).size, 60, 'no sentence twice');
});

test('every accepted answer is a real skill, ask or none, and the router names every job it can route to', () => {
  const jobs = new Set();
  for (const s of set.sentences) for (const a of s.accept) {
    assert.ok(a === 'ask' || a === 'none' || skills.has(a), `${s.text} -> ${a}`);
    if (skills.has(a)) jobs.add(a);
  }
  for (const j of jobs) assert.ok(router.includes('`' + j + '`'), `${j} is in the route table`);
  assert.ok(jobs.size >= 8);
});

test('the router never does the job and keeps the fences', () => {
  for (const line of [/Never do the job/i, /task send/, /Việc: <job skill id>/, /Câu của chủ/, /Never[\s\S]*Pick or praise a vendor/, /Promise a send/]) assert.match(router, line);
  assert.ok(!/gmail_send|zalo_send/.test(router));
  assert.ok(router.split('\n').length < 140);
});

test('wave 2 jobs get an honest line, not a skill that does not exist', () => {
  assert.match(router, /chưa có trong bản này/);
  for (const w2 of ['payroll-sheet', 'ads-read', 'hiring', 'contract-check']) assert.ok(!router.includes('`' + w2 + '`'), w2);
});
