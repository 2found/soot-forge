// Runs the plugin's POSIX sh checks (tools/voc-record, operator/ledger-export) inside the node lane, so
// scripts/test-plugins.mjs and `node --test plugins/voc/tests/*.test.mjs` cover them. Each script fakes curl; both need jq.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const jq = spawnSync('jq', ['--version']).status === 0;
for (const name of ['voc-record.test.sh', 'ledger-export.test.sh']) {
  test(name, { skip: jq ? false : 'jq is not installed' }, () => {
    const out = spawnSync('sh', [new URL(name, import.meta.url).pathname], { encoding: 'utf8' });
    assert.equal(out.status, 0, `${out.stdout}${out.stderr}`);
    assert.match(out.stdout, /checks ok/);
  });
}
