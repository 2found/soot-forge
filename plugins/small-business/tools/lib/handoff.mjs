// The owner's yes on a product opportunity: a handoff that carries the requirement, written once in the words the plugin
// that builds understands. This plugin starts nothing on any machine. Where the product's code is, the plugin product-loop
// reads the `approved` handoffs of this team, builds, and reports back (events.mjs). A business with no such machine does
// the work itself: a person marks it done on the page, which starts the time to measure. The owner can also give a Go to a
// person from the start, and take a build that is not running away from Soot later (page op to_person).
import { eq, iso, short } from './base.mjs';
import { ASK_MARK } from './cards.mjs';

/** States in which a build has, or is about to have, uncommitted work in its checkout. */
export const HOLDING = ['draft_ready', 'spawned', 'starting', 'building', 'asking', 'answered', 'blocked', 'delivered'];

const bullets = (xs, empty) => (xs?.length ? xs.map(x => `- ${x}`).join('\n') : empty);

/** The requirement as 2build reads an agent-drafted one: the spec is confirmed by a person, the estimate is the appetite, the metric is measured after release. */
export function requirementText(rawOpp, { baseline, at }) {
  // Model-written text stays one line per field, so it cannot open a heading or a section of its own.
  const one = s => short(s, 600);
  const opp = { ...rawOpp, title: one(rawOpp.title), summary: rawOpp.summary ? one(rawOpp.summary) : rawOpp.summary, evidence_refs: (rawOpp.evidence_refs ?? []).map(one) };
  const half = Number.isFinite(opp.expected_delta) ? Math.round((opp.expected_delta / 2) * 100) / 100 : null;
  return `# REQ-${opp.ref}: ${opp.title}

Source: opportunity ${opp.ref} (product ${opp.product}), approved by the owner at ${at}.
Status: draft written by Soot. The owner approved the idea, not this spec: confirm the spec with them once before planning.

## Outcome

${opp.summary || opp.title}

Target outcome: \`${opp.target_outcome}\`, expected change ${opp.expected_delta} within ${opp.check_after_days} days of release${baseline != null ? ` (baseline when approved: ${baseline})` : ''}.

## Audience

People who use ${opp.product} and produced the signals under Evidence.

## Scope

- ${opp.summary || opp.title}
- Estimate when proposed: effort ${opp.est_effort}, value ${opp.est_value}, confidence ${opp.confidence}, ${opp.signal_count} signal(s).

## Non-goals

- Anything the outcome does not need: no pricing, billing or data-model change unless the outcome requires it.
- No commit, push or release: the change is left uncommitted for the owner to review and ship.

## Constraints

- Follow the repo's AGENTS.md / CLAUDE.md hard constraints.
- Prices, quotas and plan benefits stay served by the api, never compiled into a client.

## Asking the owner

The owner reads your questions on a page, not in a terminal, and is not an engineer. Start every question or spec to confirm (the ticket's approval note) with \`${ASK_MARK}\` and one or two plain sentences in the owner's language, the one the Outcome above is written in: what changes for the people who use the product, and what you need decided. No file path, command, ticket or requirement id, code name or English term in that part. Anything an engineer needs goes after it, starting with \`Chi tiết:\`.

## Acceptance criteria

1. A person using the product can complete the journey this change serves (${short(opp.title, 100)}), checked by using it.
2. Existing tests and QA lanes of the repo pass, with at least one non-happy-path case.

## Measured after release

- \`${opp.target_outcome}\` moves by at least ${half} (half of ${opp.expected_delta}) within ${opp.check_after_days} days of release${baseline != null ? `, from ${baseline}` : ''}. Soot reads it on the product scoreboard; it is not a QA criterion.

## Evidence

${bullets(opp.evidence_refs, '- (none given)')}

## Open questions

None recorded; decide Mechanical and Taste questions as assumptions and list them when confirming the spec.
`;
}

async function upsert(store, opp, set) {
  const row = await store.one('handoffs', [eq('opportunity', opp.ref)]);
  if (row) { await store.update('handoffs', row.id, set); return { ...row, ...set }; }
  await store.insert('handoffs', { opportunity: opp.ref, product: opp.product ?? null, ...set });
  return { opportunity: opp.ref, product: opp.product ?? null, ...set };
}

/**
 * The owner's yes: `approved`, with the requirement, the product and the outcome it is measured by, for the machine that
 * builds. The ticket of an earlier try stays on the row, so "Thử lại" continues it. `person` makes it a task no machine takes.
 */
export async function startHandoff(opp, { store, now }, { baseline = null, person = false } = {}) {
  const clear = { repo: null, requirement_path: null, team_id: null, command: null, detail: null, asked: null, answer: null, answer_note: null, answer_for: null };
  if (person) return upsert(store, opp, { ...clear, ticket: null, state: 'task', note: PERSON_NOTE });
  return upsert(store, opp, { ...clear, state: 'approved', note: TASK_NOTE, requirement: requirementText(opp, { baseline, at: iso(now) }), target_outcome: opp.target_outcome ?? null, expected_delta: Number.isFinite(opp.expected_delta) ? opp.expected_delta : null });
}

export const TASK_NOTE = 'Đã ghi quyết định và yêu cầu. Máy dựng của sản phẩm (nếu có) sẽ nhận yêu cầu này. Nếu bạn không có máy dựng, bạn hoặc người trong nhóm làm, xong thì đánh dấu đã xong để Soot đo kết quả từ ngày đó.';
export const PERSON_PREFIX = 'Đã ghi quyết định và một việc cho người làm.';
export const PERSON_NOTE = PERSON_PREFIX + ' Bạn chọn giao việc này cho người: xong thì đánh dấu đã xong để Soot đo kết quả từ ngày đó, hoặc bấm Thử lại để Soot nhận lại.';
/** A handoff waiting for a person or for a build runtime: `approved`, the older `task`, or `no_repo` written before tasks existed with no repo set. */
export const isTask = h => h.state === 'approved' || h.state === 'task' || (h.state === 'no_repo' && !h.repo);
