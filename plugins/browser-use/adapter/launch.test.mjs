import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,chmod,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {launchSettings,boundedJSON,lock,defaultEngine,chromeForTesting,stealthArgs,stealthEnv,readIdentity,browserIdentity,shareAgent} from './launch.mjs';
import {agentInvocation,agent,useBundledAgent} from './agent.mjs';

test('launch cache avoids repeated resolution and refreshes stale, oversized or missing executable state',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'browser-launch-'));let resolutions=0;
 const binary=join(dir,'chromium'),cache=join(dir,'launch-stealth.json');
 const resolve=async()=>{resolutions++;await writeFile(binary,'fixture',{mode:0o700});return {binary,args:['--fixture']};};
 try {
  await launchSettings(dir,resolve);await launchSettings(dir,resolve);assert.equal(resolutions,1);
  const saved=JSON.parse(await readFile(cache));assert.deepEqual(saved.args,['--fixture']);
  await writeFile(cache,JSON.stringify({...saved,key:'outdated'}));await launchSettings(dir,resolve);assert.equal(resolutions,2);
  await rm(binary);await launchSettings(dir,resolve);assert.equal(resolutions,3);
  await writeFile(cache,' '.repeat(32769));await assert.rejects(boundedJSON(cache),/too large/);
  await launchSettings(dir,resolve);assert.equal(resolutions,4);
  await rm(binary);await mkdir(binary);await assert.rejects(launchSettings(dir,async()=>({binary,args:[]})),/not a file/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('each engine resolves and caches its own launch; the default is stealth',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'browser-engine-'));const seen=[];
 try {
  const binary=join(dir,'browser');await writeFile(binary,'fixture',{mode:0o700});
  const resolve=async engine=>{seen.push(engine);return {binary,args:['--'+engine]};};
  assert.deepEqual((await launchSettings(dir,resolve)).args,['--stealth']);
  assert.deepEqual((await launchSettings(dir,resolve,'chromium')).args,['--chromium']);
  await launchSettings(dir,resolve);await launchSettings(dir,resolve,'chromium');
  assert.deepEqual(seen,['stealth','chromium']);
  for(const name of ['firefox','cloak']) await assert.rejects(launchSettings(dir,resolve,name),/Unknown browser engine/);
  assert.equal(defaultEngine({}),'stealth');assert.equal(defaultEngine({SOOT_BROWSER_ENGINE:'chromium'}),'chromium');assert.equal(defaultEngine({SOOT_BROWSER_ENGINE:'cloak'}),'stealth');
 }finally{await rm(dir,{recursive:true,force:true});}
});
const HEADLESS='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/157.0.0.0 Safari/537.36';
const HINTS={brands:[{brand:'HeadlessChrome',version:'157'}],fullVersionList:[{brand:'HeadlessChrome',version:'157.0.8103.78'}],platform:'Linux',platformVersion:'',architecture:'x86',bitness:'64',model:'',mobile:false,wow64:false,formFactors:['Desktop']};
const dumped=value=>`<html><body><pre id="soot">${Buffer.from(JSON.stringify(value)).toString('base64')}</pre></body></html>`;
test('stealth says the version and system the browser itself reported, without the automation signs',()=>{
 const identity=readIdentity(dumped({userAgent:HEADLESS,v:HINTS}));
 assert.equal(identity.userAgent,HEADLESS.replace('Headless',''));
 assert.deepEqual(identity.metadata.fullVersionList,[{brand:'Chromium',version:'157.0.8103.78'}]);
 const args=stealthArgs(identity,'linux');
 assert.equal(args[0],'--disable-blink-features=AutomationControlled');
 assert.equal(args[1],'--user-agent='+identity.userAgent);
 assert.match(args[2],/^--screen-info=\{3840x2160 devicePixelRatio=2 workAreaTop=\d+\}$/);
 assert.match(args[3],/^--blink-settings=primaryPointerType=4/);assert.equal(stealthArgs(identity,'darwin').length,3);
 assert.deepEqual(stealthArgs(null,'linux'),['--disable-blink-features=AutomationControlled']);
 assert.doesNotMatch(JSON.stringify([args,stealthEnv(identity,true)]),/Headless/);
 for(const bad of ['',dumped({userAgent:HEADLESS,v:{...HINTS,brands:[]}}),dumped({userAgent:'curl/8',v:HINTS})]) assert.equal(readIdentity(bad),null);
});
test('only the patched agent-browser is given the client hints; the npm build would empty them',()=>{
 const identity=readIdentity(dumped({userAgent:HEADLESS,v:HINTS}));
 assert.deepEqual(stealthEnv(identity,false),{});assert.deepEqual(stealthEnv(undefined,true),{});
 const env=stealthEnv(identity,true);
 assert.equal(env.AGENT_BROWSER_QUIET,'1');assert.equal(env.AGENT_BROWSER_USER_AGENT,identity.userAgent);
 assert.deepEqual(JSON.parse(env.AGENT_BROWSER_UA_METADATA),identity.metadata);
});
test('the browser is asked who it is once, and again after it or the system changes',async()=>{
 const home=await mkdtemp(join(tmpdir(),'browser-identity-'));let asked=0;
 try {
  await mkdir(join(home,'.agent-browser'));const binary=join(home,'chrome');await writeFile(binary,'x');
  const ask=async()=>{asked++;return {userAgent:'UA'+asked,metadata:{}};};
  assert.equal((await browserIdentity(binary,{home,ask,system:'1'})).userAgent,'UA1');
  assert.equal((await browserIdentity(binary,{home,ask,system:'1'})).userAgent,'UA1');
  assert.equal((await browserIdentity(binary,{home,ask,system:'2'})).userAgent,'UA2');
  await writeFile(join(home,'.agent-browser','.soot-identity.json'),'broken');
  assert.equal((await browserIdentity(binary,{home,ask,system:'2'})).userAgent,'UA3');
 }finally{await rm(home,{recursive:true,force:true});}
});
test("the path of Soot's agent-browser is left for other tools, and npm's is not",async()=>{
 const home=await mkdtemp(join(tmpdir(),'browser-share-'));const path=join(home,'.agent-browser','.soot-agent');
 try {
  await mkdir(join(home,'.agent-browser'));
  await shareAgent(null,home);await assert.rejects(readFile(path));
  await shareAgent('/a b/agent-browser',home);assert.equal(await readFile(path,'utf8'),'/a b/agent-browser\n');
  await shareAgent('/new/agent-browser',home);assert.equal(await readFile(path,'utf8'),'/new/agent-browser\n');
 }finally{await rm(home,{recursive:true,force:true});}
});
test('Chrome for Testing is found by version, newest first, never another Chrome',async()=>{
 const home=await mkdtemp(join(tmpdir(),'browser-cft-'));
 try {
  assert.equal(await chromeForTesting(home,'linux'),null);
  for(const v of ['148.0.7778.1','157.0.8103.78','99.0.1.1']){await mkdir(join(home,'.agent-browser','browsers',`chrome-${v}`),{recursive:true});await writeFile(join(home,'.agent-browser','browsers',`chrome-${v}`,'chrome'),'x',{mode:0o700});}
  await mkdir(join(home,'.agent-browser','browsers','chrome-999'),{recursive:true});
  assert.equal(await chromeForTesting(home,'linux'),join(home,'.agent-browser','browsers','chrome-157.0.8103.78','chrome'));
  assert.equal(await chromeForTesting(home,'plan9'),null);
 }finally{await rm(home,{recursive:true,force:true});}
});
test('pinned executable selection preserves argv and falls back to its own wrapper',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'browser-bin-'));const args=['fill','@e1','literal $() text'];
 try {
  const native=join(directory,'agent-browser-darwin-arm64');await writeFile(native,'fixture',{mode:0o700});
  assert.deepEqual(agentInvocation(args,{directory,platform:'darwin',arch:'arm64',musl:false}),{program:native,args});
  await chmod(native,0o600);
  assert.deepEqual(agentInvocation(args,{directory,platform:'darwin',arch:'arm64',musl:false}),{program:process.execPath,args:[join(directory,'agent-browser.js'),...args]});
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('one first-use download at a time, and a dead holder never blocks it',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'browser-install-'));
 try {
  const release=await lock(dir);
  await assert.rejects(lock(dir,{attempts:2,busy:'still downloading'}),/still downloading/);
  await release();
  await (await lock(dir,{attempts:2}))();
  await writeFile(join(dir,'lock'),'999999999');
  await (await lock(dir,{attempts:3}))();
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('the single-file build runs the agent-browser shipped beside it',{skip:process.platform==='win32'},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'browser-bundled-'));
 try {
  const program=join(dir,'agent-browser');await writeFile(program,'#!/bin/sh\nprintf "%s|" "$@"\n',{mode:0o700});
  useBundledAgent(program);
  assert.equal((await agent(['open','literal $() text'])).stdout,'open|literal $() text|');
 }finally{useBundledAgent(undefined);await rm(dir,{recursive:true,force:true});}
});
