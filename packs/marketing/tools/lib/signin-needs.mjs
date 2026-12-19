// Sign-in needs. One per signed-out account, no duplicates, none for a channel nobody uses.
//
// `due` files a need per signed-out channel and groups them by browser profile into ONE card (ops.mjs, raise): X, Facebook
// and Reddit rows bound to the same profile are one thing for the person to do, not three. What this module decides is
// which signed-out rows count at all. A channel that is off raises none: a person posts it by hand (publisher hand, or
// set so with publisher_by person) or it is retired. A pause for another reason (layout, captcha) is not a sign-in.

/** A channel row that is off for sign-in purposes. */
export const isOff = c => c.paused_reason === 'retired' || c.publisher === 'hand' || c.rules?.publisher_by === 'person';

/** The sign-in names of a set of needs, each once, in order: "X, Facebook", never "X, X, Facebook, Facebook" when two
 * channels share one account (a legacy row, a second product on the same profile). */
export function uniqueLabels(needs) {
  return [...new Set(needs.map(n => signInLabel(n, needs)))];
}

/** A need's sign-in name; when two accounts of one platform share a label, the account tells them apart. */
export function signInLabel(n, all) {
  const twins = all.filter(o => o.platform_label === n.platform_label && (o.account ?? null) !== (n.account ?? null));
  return twins.length && n.account ? `${n.platform_label} ${n.account}` : n.platform_label;
}
