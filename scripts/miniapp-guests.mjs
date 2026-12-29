// A mini app that shows people from outside a team (a query of source chat or desk) has no tool at all: the host answers it.
// Mirrors the host's validateChatMiniApp and MiniAppDeskActs.
const ACTS = ['label', 'flag', 'close', 'reopen', 'take', 'nudge'];
const bindingName = /^[a-z][a-z0-9_]{0,31}$/;

/** The problems of such a mini app, or null for any other. */
export function guestMiniAppProblems(at, miniapp, asksChats) {
  const queries = Object.entries(miniapp.data?.queries ?? {}), sources = queries.map(([, q]) => q?.source);
  const source = ['desk', 'chat'].find(s => sources.includes(s));
  if (!source) return null;
  const problems = [], { queries: _, actions = {}, ...rest } = miniapp.data, desk = source === 'desk';
  if (!asksChats) problems.push(`${at}: query_invalid a ${source} query needs needs.chats true`);
  if (miniapp.slot !== 'team.tab' || !desk && miniapp.access !== 'operator') problems.push(`${at}: query_invalid a ${source} query is for a team.tab${desk ? '' : ' with access operator'}`);
  if (Object.keys(rest).length || queries.length > 8 || queries.some(([name, q]) => !bindingName.test(name) || q?.source !== source || Object.keys(q).length > 1)) problems.push(`${at}: query_invalid a mini app with a ${source} query has only ${source} queries and no tool or ask`);
  const acts = Object.entries(actions);
  if (!desk && acts.length) problems.push(`${at}: query_invalid a mini app with a chat query has no action`);
  else if (acts.length > 8 || acts.some(([name, a]) => !bindingName.test(name) || !ACTS.includes(a?.desk) || Object.keys(a).length > 1)) problems.push(`${at}: action_invalid an action at a desk is {desk: ${ACTS.join('|')}}`);
  return problems;
}
