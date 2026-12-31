// Sample data for `soot miniapps preview` and `soot miniapps check`, over the desk suites' own world.
import { bundleOf, saved, world } from './desk-world.mjs';

const answers = (options, make = () => {}) => async () => {
  const w = await world({ now: Date.now(), ...options });
  await make(w);
  // Approvals and what waits for a person come from Soot itself: undefined leaves them empty.
  return ({ source, tool, input, context }) => (source && source !== 'tool' ? undefined : w.call(tool, input, context));
};
export const cases = {
  empty: answers({ hub: false }),
  full: answers({}, async w => {
    const { ref } = await saved(w);
    await w.call('publish_bundle', await bundleOf(w, ref));
  }),
};
