// Sample data for `soot miniapps preview` and `soot miniapps check`: the tests' shoe shop, and a team on its first day.
import { world, PAGE } from './loop-world.mjs';
import { seed } from './overview-seed.mjs';
import { MAP, NOW } from './flow-seed.mjs';

// `now` is what the runtime itself answers (source attention): what the team runs, there also before a map is drawn.
const answers = make => async () => {
  const w = await make();
  return ({ name, tool, input, miniapp, mode }) => (tool ? w.call(tool, input, { ...PAGE, miniapp: { ...PAGE.miniapp, miniapp, mode } }) : name === 'now' ? NOW() : undefined);
};
const full = async () => { const w = await seed(); await w.call('flow_save', MAP); return w; };
export const cases = { empty: answers(world), full: answers(full) };
