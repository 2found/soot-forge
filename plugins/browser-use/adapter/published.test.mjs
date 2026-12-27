// Soot runs this adapter as a downloaded, versioned program, never from the plugin folder. A change that keeps the version
// reaches nobody: the plugin's new input is silently ignored by the old program. So the sources are pinned to the version.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const SOURCES=['agent-browser.json','agent.mjs','browser.mjs','build.mjs','bundle.mjs','input.mjs','launch.mjs','npm-shrinkwrap.json','page.mjs','profile.mjs','proxy.mjs'];
const read=name=>readFile(new URL(name,import.meta.url),'utf8');

test('changed adapter sources come with a new version to publish',async()=>{
  const {version}=JSON.parse(await read('package.json')), pinned=JSON.parse(await read('published.json'));
  const hash=createHash('sha256');
  for (const name of SOURCES) hash.update(name+'\0'+(await read(name)).replaceAll('\r\n','\n')+'\0');
  const sources=hash.digest('hex');
  assert.equal(JSON.parse(await read('npm-shrinkwrap.json')).version,version,'npm-shrinkwrap.json carries another version than package.json');
  assert.deepEqual(pinned,{version,sources},`The adapter changed: raise the version in package.json and npm-shrinkwrap.json, set published.json to ${JSON.stringify({version:'<new version>',sources})}, then publish soot-browser from 2agent (scripts/publish-browser.mjs) and pin it there.`);
});

test("2build's agent-browser is of the release the adapter uses",async()=>{
  const pin=JSON.parse(await read('agent-browser.json')), {dependencies}=JSON.parse(await read('package.json'));
  assert.equal(pin.version.replace(/-\d+$/,''),dependencies['agent-browser'],'copy the pin of the new release from 2build: docs/browser-stealth.md');
});
