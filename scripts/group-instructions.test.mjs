import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPacks, instructionProblems } from './group-instructions.mjs';
import { validateGroup } from './groups.mjs';

const root = new URL('..', import.meta.url).pathname;
const packs = loadPacks(root);
const growth = validateGroup(JSON.parse(readFileSync(new URL('../groups/growth/group.source.json', import.meta.url), 'utf8')));

// AC2 for the growth template: a member's mission, and every skill that mission reaches, names only tools the member holds.

test('AC2: every tool a growth member\'s mission or the skills it reaches name is granted to that member', () => {
  const rows = instructionProblems(growth, packs);
  assert.deepEqual(rows, [], 'a mission, and every skill it reaches, names only tools, skills and packs its member can use');
});

test('AC2: the missions name each role\'s own skills, and every named skill ships', () => {
  const want = { editor: ['marketing-edit', 'marketing-publish'], researcher: ['marketing-research', 'marketing-measure', 'marketing-radar'], writer: ['marketing-write'], producer: ['marketing-video'], poster: ['marketing-browser-post', 'marketing-replies'] };
  for (const [id, skills] of Object.entries(want)) {
    const mission = growth.members.find(m => m.id === id).mission;
    for (const s of skills) assert.match(mission, new RegExp(`\`${s}\``), `${id} is directed to ${s}`);
  }
  for (const s of Object.values(want).flat()) assert.ok([...packs.values()].some(p => p.skills.has(s)), `${s} ships in a pack`);
});

// A tiny pack and group, so the failure cases do not depend on what the real packs say today.
const fixturePacks = new Map([
  ['p', { tools: new Map([['look', 'read'], ['post', 'write']]), skills: new Map([['p-skill', 'Use `look`, then p_post {id}.'], ['p-handoff', 'See p-skill.'], ['p-quiet', 'Only `look` here.']]) }],
  ['q', { tools: new Map([['go', 'write']]), skills: new Map([['q-skill', 'Needs q_go.']]) }],
]);
const fixture = (packRefs, mission) => ({ packs: [{ id: 'p' }, { id: 'q' }], schedules: [], members: [{ id: 'm', packs: packRefs, mission }] });

test('AC2 fixture: a member with one ungranted tool fails, in the mission and through a skill', () => {
  const ok = instructionProblems(fixture(['p', 'q'], 'Follow `p-skill`; call `p_look` and q_go.'), fixturePacks);
  assert.deepEqual(ok, [], 'a whole-pack grant covers every tool of the pack');
  // The mission names a tool of a pack the member does not select.
  assert.deepEqual(instructionProblems(fixture(['p'], 'Call q_go.'), fixturePacks).map(r => [r.source, r.kind, r.tool]), [['mission', 'ungranted', 'q.go']]);
  // Narrowed by tools=: look is granted, post is not.
  assert.deepEqual(instructionProblems(fixture(['p:tools=look'], 'Call p_post.'), fixturePacks).map(r => r.tool), ['p.post']);
  // The mission is clean but the skill it names uses the ungranted tool.
  assert.deepEqual(instructionProblems(fixture(['p:tools=look'], 'Follow `p-skill`.'), fixturePacks).map(r => [r.source, r.tool]), [['p-skill', 'p.post']]);
  // A skill reached through another skill counts.
  assert.deepEqual(instructionProblems(fixture(['p:tools=look'], 'Follow `p-handoff`.'), fixturePacks).map(r => [r.source, r.tool]), [['p-skill', 'p.post']]);
  // A bare backticked tool name counts in the pack's own skill and in the mission of a member that selects the pack.
  assert.deepEqual(instructionProblems(fixture(['p:tools=post'], 'Follow `p-quiet`.'), fixturePacks).map(r => [r.source, r.tool]), [['p-quiet', 'p.look']]);
  assert.deepEqual(instructionProblems(fixture(['p:tools=look'], 'Run `post {id}` then `look`.'), fixturePacks).map(r => r.tool), ['p.post']);
});

test('AC2 fixture: ":read" grants only read tools, a skill of an unselected pack and an unknown name are refused', () => {
  assert.deepEqual(instructionProblems(fixture(['p:read'], 'Call p_look and p_post.'), fixturePacks).map(r => r.tool), ['p.post']);
  assert.deepEqual(instructionProblems(fixture(['p'], 'Follow `q-skill`.'), fixturePacks).map(r => [r.kind, r.skill]), [['unselected_skill', 'q-skill']]);
  assert.deepEqual(instructionProblems(fixture(['p'], 'Call `p_nope {x}`.'), fixturePacks).map(r => [r.kind, r.name]), [['unknown', 'p_nope']]);
  // The member's own schedule id looks like a skill name and is not one.
  const g = fixture(['p'], 'The `p-radar` schedule runs.');
  g.schedules = [{ id: 'p-radar' }];
  assert.deepEqual(instructionProblems(g, fixturePacks), []);
});

test('AC2: a tool of a pack the team does not ship is optional ("when available"), not a gap', () => {
  const g = { ...fixture(['p'], 'Follow `p-skill`.'), packs: [{ id: 'p' }] };
  assert.deepEqual(instructionProblems({ ...g, members: [{ ...g.members[0], mission: 'Call p_look. Use q_go when you have it.' }] }, fixturePacks), []);
});
