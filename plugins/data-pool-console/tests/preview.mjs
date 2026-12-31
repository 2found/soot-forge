// Sample data for `soot miniapps preview` and `soot miniapps check`.
import { library } from '../page/tests/world.js';

const answers = make => () => {
  const world = library();
  make(world);
  return ({ mode, input }) => {
    try { return mode === 'action' ? world.action(input) : world.view(input); }
    catch (e) { throw Object.assign(e, { code: 'tool_refused' }); }
  };
};
export const cases = {
  empty: answers(w => { w.pools.clear(); w.docs.clear(); }),
  full: answers(() => {}),
};
