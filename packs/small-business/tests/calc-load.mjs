// Loads the ```js blocks of skills/sb-calc/SKILL.md the way the runtime's load("skill:sb-calc") does (blocks
// joined with "\n;\n", top-level declarations become globals) and hands the named functions to a test.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export function jsBlocks(name) {
  const text = readFileSync(`${root}skills/${name}/SKILL.md`, 'utf8');
  return [...text.matchAll(/```(?:js|javascript)\n([\s\S]*?)```/g)].map(m => m[1]);
}

export function loadCalc(names, flow = false) {
  const body = jsBlocks('sb-calc').concat(flow ? jsBlocks('sb-calc-flow') : []).join('\n;\n'); // every js block, as load("skill:sb-calc") evaluates them
  return new Function(`${body}\n;return {${names.join(',')}};`)();
}
