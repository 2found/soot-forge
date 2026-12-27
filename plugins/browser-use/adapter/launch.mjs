import {open, readFile, readdir, access, stat, writeFile, rename, rm, mkdir, mkdtemp} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {agent, patchedAgent} from './agent.mjs';
import {homedir, tmpdir, release} from 'node:os';
import {createHash} from 'node:crypto';
// Imported rather than read from disk: the single-file build has no
// package.json beside it, and the launch cache must still follow its version.
import manifest from './package.json' with {type:'json'};

const exec=promisify(execFile);

// One holder per directory across processes; a holder that died is replaced.
export async function lock(dir, {attempts=600, busy='Browser is busy; try again after the current command finishes'}={}) {
  await mkdir(dir,{recursive:true,mode:0o700});
  const path=join(dir,'lock');
  for(let n=0;n<attempts;n++) {
    try {const f=await open(path,'wx',0o600);await f.writeFile(String(process.pid));await f.close();return ()=>rm(path,{force:true});}
    catch(e) {
      if(e.code!=='EEXIST') throw e;
      try {const pid=Number(await readFile(path,'utf8'));if(pid>0) {try{process.kill(pid,0);}catch(e){if(e.code==='ESRCH')await rm(path,{force:true});}}}catch{}
      await new Promise(r=>setTimeout(r,100));
    }
  }
  throw new Error(busy);
}

// The browser a session runs on is Chrome for Testing, the build agent-browser
// installs (~/.agent-browser/browsers): current and sandboxed. Stealth, the
// default, starts it without what tells a page it is automated (below).
// Chromium starts it plainly, lighter, on request (the call's `engine`, the
// host's SOOT_BROWSER_ENGINE).
export const ENGINES=['stealth','chromium'];
export const knownEngine=value=>ENGINES.includes(value)?value:null;
export function defaultEngine(env=process.env) {return knownEngine(env.SOOT_BROWSER_ENGINE)??'stealth';}

// Chromium starts its built-in extensions and their background pages in two
// processes no Soot uses: without them one browser takes about 40 MB less.
// Stealth keeps them, as a person's browser would have them.
export const LIGHT_ARGS=['--disable-extensions','--disable-component-extensions-with-background-pages'];

// A stealth browser says what it really is: its own version, system, graphics
// and client hints. Only what automation adds is taken away, so nothing it
// says can contradict something else it says:
// - navigator.webdriver, and the word Headless in the user agent;
// - a screen smaller than the window: headless has none, so it gets a common
//   one (4K at 200%, which fits the live view's 2x) with a menu bar or taskbar;
// - client hints emptied by a changed user agent, and the Runtime domain a page
//   can feel: both need Soot's build of agent-browser (agent-browser.patch).
// - on Linux without a display, no mouse at all: a page then takes the computer for
//   a touch screen and hides what opens on hover, though the Soot does move one.
const MOUSE='--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2';
const SCREEN={darwin:'workAreaTop=66',linux:'workAreaTop=64',win32:'workAreaBottom=96'};
export function stealthArgs(identity,platform=process.platform) {
  const flag='--disable-blink-features=AutomationControlled';
  // A browser that did not say who it is still opens, less well disguised, rather than not at all or under a made-up name.
  if(!identity) return [flag];
  return [flag,`--user-agent=${identity.userAgent}`,`--screen-info={3840x2160 devicePixelRatio=2 ${SCREEN[platform]??''}}`,...(platform==='linux'?[MOUSE]:[])];
}
/** What the patched agent-browser reads. The npm build would empty the client hints instead, so it gets the flags alone. */
export function stealthEnv(identity,patched=patchedAgent()) {
  if(!identity||!patched) return {};
  return {AGENT_BROWSER_QUIET:'1',AGENT_BROWSER_NO_WEBMCP:'1',AGENT_BROWSER_USER_AGENT:identity.userAgent,AGENT_BROWSER_UA_METADATA:JSON.stringify(identity.metadata)};
}

// The browser is asked who it is, once per version and system: a table of user
// agents and client hints kept here would be wrong at the next release.
const IDENTITY_PAGE=`<!doctype html><body><script>navigator.userAgentData.getHighEntropyValues(['architecture','bitness','formFactors','fullVersionList','model','platformVersion','wow64']).then(v=>{const o=document.createElement('pre');o.id='soot';o.textContent=btoa(unescape(encodeURIComponent(JSON.stringify({userAgent:navigator.userAgent,v}))));document.body.append(o)})</script>`;
/** The identity in a dumped page, or null. */
export function readIdentity(html) {
  try {
    const {userAgent,v}=JSON.parse(Buffer.from(/<pre id="soot">([A-Za-z0-9+/=]+)<\/pre>/.exec(html)[1],'base64').toString('utf8'));
    const {brands,fullVersionList,platform,platformVersion,architecture,bitness,model,mobile,wow64,formFactors}=v;
    if(!/ (Headless)?Chrome\/\d+\./.test(userAgent)||!Array.isArray(brands)||!brands.length||!Array.isArray(fullVersionList)||typeof platform!=='string') return null;
    const plain=list=>list.map(({brand,version})=>({brand:brand.replace('HeadlessChrome','Chromium'),version}));
    return {userAgent:userAgent.replace('HeadlessChrome/','Chrome/'),metadata:{brands:plain(brands),fullVersionList:plain(fullVersionList),platform,platformVersion:platformVersion??'',architecture:architecture??'',bitness:bitness??'',model:model??'',mobile:mobile===true,wow64:wow64===true,...(formFactors?.length?{formFactors}:{})}};
  }catch{return null;}
}
async function askIdentity(binary) {
  const dir=await mkdtemp(join(tmpdir(),'soot-browser-id-'));
  try {
    const page=join(dir,'id.html');await writeFile(page,IDENTITY_PAGE,{mode:0o600});
    // Where Chrome cannot start its own sandbox (root, most containers), agent-browser starts without it too; this page is ours.
    const {stdout}=await exec(binary,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-first-run','--use-mock-keychain','--password-store=basic',`--user-data-dir=${join(dir,'p')}`,'--virtual-time-budget=2000','--dump-dom',pathToFileURL(page).href],{timeout:60000,maxBuffer:1024*1024,windowsHide:true});
    const identity=readIdentity(stdout);
    if(!identity) throw Error('The browser did not say which version it is');
    return identity;
  } finally {await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{});}
}
/** The browser's identity, kept beside the installed browsers until the browser or the system changes. */
export async function browserIdentity(binary,{home=homedir(),ask=askIdentity,system=release()}={}) {
  const path=join(home,'.agent-browser','.soot-identity.json'), key=`1 ${binary} ${(await stat(binary)).mtimeMs} ${system}`;
  try{const saved=await boundedJSON(path);if(saved.key===key&&saved.identity?.userAgent)return saved.identity;}catch{ /* Ask again. */ }
  const identity=await ask(binary), tmp=`${path}.${process.pid}.tmp`;
  try{await writeFile(tmp,JSON.stringify({key,identity}),{mode:0o600});await rename(tmp,path);}finally{await rm(tmp,{force:true});}
  return identity;
}

const CFT_EXE={darwin:['Google Chrome for Testing.app','Contents','MacOS','Google Chrome for Testing'],linux:['chrome'],win32:['chrome.exe']};
// The newest installed Chrome for Testing, or null. Never the person's own Chrome.
export async function chromeForTesting(home=homedir(), platform=process.platform) {
  const dir=join(home,'.agent-browser','browsers'), exe=CFT_EXE[platform];
  if(!exe) return null;
  let names=[];try{names=await readdir(dir);}catch{return null;}
  const versions=names.map(n=>/^chrome-(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(n)).filter(Boolean)
    .sort((a,b)=>{for(let i=1;i<=4;i++){const d=Number(b[i])-Number(a[i]);if(d)return d;}return 0;});
  for(const m of versions) {
    const binary=join(dir,m[0],...exe);
    try{if((await stat(binary)).isFile()){await access(binary,constants.X_OK);return binary;}}catch{}
  }
  return null;
}

/** Tells other tools of this person (the 2build browse skill) where Soot's build of agent-browser is. */
export async function shareAgent(program=patchedAgent(),home=homedir()) {
  if(!program) return;
  const path=join(home,'.agent-browser','.soot-agent'), tmp=`${path}.${process.pid}.tmp`;
  if(await readFile(path,'utf8').catch(()=>'')===program+'\n') return;
  try{await writeFile(tmp,program+'\n',{mode:0o600});await rename(tmp,path);}finally{await rm(tmp,{force:true});}
}

// A browser is downloaded once per host (Chromium about 190 MB). `soot browser install` warms the default one with
// `soot-browser prepare`; a conversation's first command may arrive
// mid-download and must wait for that one download, not start another into
// the same directory.
export async function resolveBrowser(engine=defaultEngine()) {
  if(!knownEngine(engine)) throw Error('Unknown browser engine');
  const unlock=await lock(join(homedir(),'.agent-browser','.soot-install'),{attempts:850,busy:'The browser is still downloading for first use; try again in a minute'});
  try {
    let binary=await chromeForTesting();
    if(!binary) {await agent(['install'],{timeout:20*60000,maxBuffer:8*1024*1024});binary=await chromeForTesting();}
    if(!binary) throw Error('Chromium could not be installed');
    await shareAgent().catch(()=>{});
    if(engine==='chromium') return {binary,args:LIGHT_ARGS};
    const identity=await browserIdentity(binary).catch(()=>null);
    return {binary,args:stealthArgs(identity),...(identity?{identity}:{})};
  } finally {await unlock();}
}

export async function boundedJSON(path, limit=32768) {
  const file=await open(path,'r');
  try {
    const buffer=Buffer.alloc(limit+1);
    let size=0;
    while(size<buffer.length) {const {bytesRead}=await file.read(buffer,size,buffer.length-size,null);if(!bytesRead)break;size+=bytesRead;}
    if(size>limit)throw Error('Browser state is too large');
    return JSON.parse(buffer.subarray(0,size).toString('utf8'));
  }finally{await file.close();}
}

// Resolving a browser can download it. Resolve it once per session and engine;
// ordinary agent commands only need the executable, flags and identity. Cache
// no cookies, credentials, provider data, or model-authored argv.
export async function launchSettings(dir, resolve=resolveBrowser, engine=defaultEngine()) {
  if(!knownEngine(engine)) throw Error('Unknown browser engine');
  const key=createHash('sha256').update(JSON.stringify(manifest)).update(process.platform+process.arch+release()+engine).digest('hex');
  const path=join(dir,`launch-${engine}.json`);
  const executable=async binary=>{if(!(await stat(binary)).isFile())throw Error('Browser executable is not a file');await access(binary,constants.X_OK);};
  const valid=value=>value && typeof value.binary==='string' && value.binary.length<=4096 && isAbsolute(value.binary) && Array.isArray(value.args) && value.args.length<=64 && value.args.every(a=>typeof a==='string'&&a.length<=2048);
  try {
    const cached=await boundedJSON(path);
    if(cached.key===key&&valid(cached)) {await executable(cached.binary);return cached;}
  }catch { /* Re-resolve missing/stale state before any browser action. */ }
  const value=await resolve(engine);
  if(!valid(value))throw Error('Invalid browser launch settings');
  await executable(value.binary);
  const temporary=path+`.${process.pid}.tmp`;
  try {await writeFile(temporary,JSON.stringify({key,...value}),{mode:0o600});await rename(temporary,path);}
  finally {await rm(temporary,{force:true});}
  return value;
}
