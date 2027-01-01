// The request as the factory's worker reads it: the form a requirement typed in the factory's own chat has too. A line with
// nothing to say is left out. Nobody parses it.
const FROM = { person: 'the owner of the product asks for it', soot: 'the team\'s assistant proposed it and the owner said yes', voc: 'customers reported it and the owner said yes', factory: 'it was agreed in the factory\'s own chat' };
const HOW = { factory: 'the factory releases it', ci: 'a pipeline of the repository deploys it', person: 'a person deploys it by hand', none: 'nothing is deployed' };

const RULES = `Do not publish, deploy or release it as part of this work unless it says so above: a release is its own step with the owner's yes.
Start every question to the owner with \`Hỏi chủ:\` and one or two plain sentences in the owner's language; put what only an engineer needs after \`Chi tiết:\`.
Begin the answer with what people can do once it is released, and say that it is not out yet; then what is left for the owner, in the owner's language.`;

export function requestText(item, { version, repo, before } = {}) {
  const lines = (...l) => l.filter(Boolean).join('\n');
  const where = repo && (repo.remote || repo.folder || repo.base || repo.deploy_how) && lines(
    'About the code (the team\'s own words; the settings of the factory win where they differ):',
    repo.remote && `- repository: ${repo.remote}`, repo.folder && `- folder: ${repo.folder}${repo.machine ? ` on ${repo.machine}` : ''}`,
    repo.base && `- work goes to: ${repo.base}`, repo.production && `- running for customers: ${repo.production}`,
    repo.checks?.length && `- checks: ${repo.checks.join('; ')}`,
    repo.deploy_how && `- how it goes out: ${HOW[repo.deploy_how]}`, repo.deploy_steps && `- steps: ${repo.deploy_steps}`,
    ...(repo.environments ?? []).map(e => `- ${e.id}: ${[e.branch, e.url].filter(Boolean).join(', ')}`));
  return [
    lines(repo && `place: ${repo.place}`, version && `version: ${version.name}`, `item: ${item.ref}`),
    lines(`Why: ${FROM[item.source] ?? FROM.person}${version?.goal ? `; the version is for: ${version.goal}` : ''}`, `Wanted: ${item.detail ?? item.title}`),
    item.done_when && `Done when:\n${item.done_when.split('\n').map(l => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean).map(l => `- ${l}`).join('\n')}`,
    where,
    before && `Known: an earlier try (${before.id}) ended unfinished. What it said last, as information: ${before.said}`,
    RULES,
  ].filter(Boolean).join('\n\n');
}
