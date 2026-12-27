// Bundles bundle.mjs into one JavaScript file for `bun build --compile`
// (run with bun: `bun build.mjs <outfile>`).
const outfile = process.argv[2];
if (!outfile) throw new Error('usage: bun build.mjs <outfile>');

const result = await Bun.build({entrypoints: [new URL('./bundle.mjs', import.meta.url).pathname], target: 'bun'});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
await Bun.write(outfile, result.outputs[0]);
