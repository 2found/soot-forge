// Sample data for `soot miniapps preview` and `soot miniapps check`: the tests' shoe shop, and a team on its first day.
import { world, PAGE } from './loop-world.mjs';
import { seed } from './overview-seed.mjs';

const answers = make => async () => {
  const w = await make();
  return ({ tool, input, miniapp, mode }) => w.call(tool, input, { ...PAGE, miniapp: { ...PAGE.miniapp, miniapp, mode } });
};
export const cases = { empty: answers(world), full: answers(seed) };
