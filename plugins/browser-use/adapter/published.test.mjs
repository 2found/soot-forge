// Soot runs this adapter as a downloaded, versioned program, never from the plugin folder. A change that keeps the version
// reaches nobody: the plugin's new input is silently ignored by the old program. So the sources are pinned to the version.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const SOURCES=['agent-browser.json','agent-browser.patch','agent.mjs','browser.mjs','build.mjs','bundle.mjs','input.mjs','launch.mjs','npm-shrinkwrap.json','page.mjs','profile.mjs','proxy.mjs'];
const read=name=>readFile(new URL(name,import.meta.url),'utf8');

test('changed adapter sources come with a new version to publish',async()=>{
  const {version}=JSON.parse(await read('package.json')), pinned=JSON.parse(await read('published.json'));
  const hash=createHash('sha256');
  for (const name of SOURCES) hash.update(name+'\0'+(await read(name)).replaceAll('\r\n','\n')+'\0');
  const sources=hash.digest('hex');
  assert.equal(JSON.parse(await read('npm-shrinkwrap.json')).version,version,'npm-shrinkwrap.json carries another version than package.json');
  assert.deepEqual(pinned,{version,sources},`The adapter changed: raise the version in package.json and npm-shrinkwrap.json, set published.json to ${JSON.stringify({version:'<new version>',sources})}, then publish soot-browser from 2agent (scripts/publish-browser.mjs) and pin it there.`);
});

test('the agent-browser patch is pinned to the release the adapter uses',async()=>{
  const pin=JSON.parse(await read('agent-browser.json')), {dependencies}=JSON.parse(await read('package.json'));
  assert.equal(pin.version,dependencies['agent-browser'],'move agent-browser.patch to the new release: docs/browser-stealth.md');
  assert.match(pin.commit,/^[0-9a-f]{40}$/);
  // What launch.mjs asks for by name is what the patch reads.
  const patch=await read('agent-browser.patch'), launch=await read('launch.mjs');
  for(const name of ['AGENT_BROWSER_QUIET','AGENT_BROWSER_UA_METADATA']) {assert.ok(patch.includes(name),name);assert.ok(launch.includes(name),name);}
});
