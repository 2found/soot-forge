import { agent } from './agent.mjs';
import { sendInput, textEvents } from './input.mjs';
import { idleTimeoutMs, assertProfileFree, sessionNames } from './profile.mjs';
import { launchSettings, boundedJSON, lock, resolveBrowser, ENGINES, LEGACY_ENGINE, knownEngine, defaultEngine } from './launch.mjs';
import { readFile, writeFile, rm, access, lstat, realpath, open, mkdir } from 'node:fs/promises';
import { join, resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { compact, pageArgs, checkRead } from './page.mjs';
import { parseProxies, proxyPlan, launchEnv, readLaunched, writeLaunched, mapFailure, scrub } from './proxy.mjs';

// Profiles, daemon names and session files live in the Plugin's state directory,
// which the host keeps across configuration revisions; the working directory
// is a revision's execution cache, replaced on every activation, so state kept
// there loses the conversation's login and orphans its browser. A host without
// SOOT_PLUGIN_STATE runs the Plugin from its install, which is then the root.
// Installations never share profiles merely because they share this binary.
const root = process.env.SOOT_PLUGIN_STATE || process.cwd();
const SAFE_ID = /^[a-zA-Z0-9_-]{1,128}$/;
// Frames the viewer shows on a Retina screen must carry 2x the pixels of the
// CSS viewport, or text is a blur. The screencast captures the window at the
// browser's own scale (an emulated scale alone leaves frames at 1x), so the
// browser starts at 2x, the stream's size caps leave room for it, and JPEG
// quality is high enough to keep small text legible.
export const DENSITY='2';
export const DENSITY_ARGS=['--force-device-scale-factor='+DENSITY];
export const STREAM_ENV={AGENT_BROWSER_STREAM_MAX_WIDTH:'4800',AGENT_BROWSER_STREAM_MAX_HEIGHT:'4800',AGENT_BROWSER_STREAM_QUALITY:'85'};

// CloakBrowser (older sign-in profiles) hides page exceptions and console calls
// from the DevTools protocol, so agent-browser's `errors` and `console` stay
// empty there: a Soot checking a page it built cannot
// see that its script never parsed. This init script records them, only on a
// loopback page (the Soot's own server), in a symbol-keyed array a site
// cannot find by name. Nothing is recorded on any other site.
export const PAGE_LOG_KEY='soot.page.log';
export const PAGE_LOG_SCRIPT=`(()=>{const h=location.hostname;if(h!=='127.0.0.1'&&h!=='localhost'&&h!=='[::1]')return;
const log=[],add=e=>{if(log.length<200)log.push(e);};Object.defineProperty(window,Symbol.for('${PAGE_LOG_KEY}'),{value:log});
addEventListener('error',e=>{if(e instanceof ErrorEvent)add({text:String(e.message||e.error||'error'),url:e.filename||null,line:e.lineno||null,column:e.colno||null});},true);
addEventListener('unhandledrejection',e=>add({text:'Unhandled rejection: '+String(e.reason&&e.reason.stack||e.reason).slice(0,2000)}));
for(const level of ['error','warn','log','info','debug']){const f=console[level];console[level]=function(...a){add({type:level,text:a.map(x=>{try{return typeof x==='string'?x:JSON.stringify(x)}catch{return String(x)}}).join(' ').slice(0,2000)});return f.apply(this,a);};}
})();`;
const PAGE_LOG_READ=`JSON.stringify(window[Symbol.for('${PAGE_LOG_KEY}')]||null)`;
/** Splits the page log into agent-browser's errors and console shapes; null when the page records none. */
export function pageLog(raw) {
  let log; try { log=JSON.parse(typeof raw==='string'?raw:'null'); } catch { return null; }
  if (!Array.isArray(log)) return null;
  return {errors:log.filter(e=>!e.type).map(({text,url,line,column})=>({text,url,line,column})),messages:log.filter(e=>e.type).map(({type,text})=>({type,text}))};
}

/** Soot ids the host lists in SOOT_BROWSER_PERSISTENT_SOOTS (comma separated). */
export function persistentSoots(value = process.env.SOOT_BROWSER_PERSISTENT_SOOTS) {
  return new Set(String(value ?? '').split(',').map(s => s.trim()).filter(s => SAFE_ID.test(s)));
}
// Named profiles (contract browser-profiles): a person signs a profile in once
// and grants it to teams or Soots in Nest. The host passes the ids the calling
// Soot may open in SOOT_BROWSER_PROFILES on every call; a host that predates
// profiles passes nothing, and then no profile opens.
export const PROFILE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
export function grantedProfiles(value = process.env.SOOT_BROWSER_PROFILES) {
  return new Set(String(value ?? '').split(',').map(s => s.trim()).filter(s => PROFILE_ID.test(s)));
}
// A conversation that asked for a profile keeps working in it: its later
// calls, its live view and a person's input in Nest follow this link.
export function profileLink(pluginRoot, conversation) { return join(pluginRoot,'.browser','named-links',conversation); }
export async function linkedProfile(pluginRoot, conversation) {
  try { const v=(await readFile(profileLink(pluginRoot,conversation),'utf8')).trim(); return PROFILE_ID.test(v)?v:''; } catch { return ''; }
}
/** The profile the host bound this conversation to (SOOT_BROWSER_PROFILE), '' for none. A malformed value refuses rather than falls back. */
export function boundProfile(value = process.env.SOOT_BROWSER_PROFILE) {
  const v = String(value ?? '').trim();
  if (!v) return '';
  if (!PROFILE_ID.test(v)) throw Object.assign(new Error('browser_profile_bound: the host bound this task to an invalid browser profile id; nothing ran'), {decided:true});
  return v;
}
/** How the profile was chosen: the host's binding, else the call's own ask, else the conversation's link. */
export function profileSource(input, linked, bound = '') { return bound ? 'bound' : input?.profile ? 'asked' : linked ? 'linked' : ''; }
/**
 * The profile this call works in: bound (host), else asked (input.profile), else linked. A task bound to a
 * profile cannot ask for another (the host refuses first; this is the second check). Refused unless granted now.
 */
export function chooseProfile(input, linked, granted = grantedProfiles(), bound = '') {
  const asked = input?.profile;
  if (asked !== undefined && (typeof asked !== 'string' || !PROFILE_ID.test(asked))) throw new Error('Invalid browser profile');
  if (bound && asked && asked !== bound) throw Object.assign(new Error(`browser_profile_bound: this task works in browser profile "${bound}" and cannot use "${asked}"; nothing ran. Omit profile, or ask a person to change the task's profile`), {decided:true});
  const name = bound || asked || linked || '';
  if (name && !granted.has(name)) throw Object.assign(new Error(`browser_profile_not_granted: this Soot may not use browser profile "${name}"; nothing ran. Work without a profile, or ask a person to grant it in the Soot app › Cài đặt › Trình duyệt`), {decided:true});
  return name;
}
// A Soot the host lists keeps one profile across all its conversations (a
// Publisher signed in once); every other Soot keeps one per conversation. A
// named profile is one browser shared by every conversation working in it (a
// browser profile folder cannot open twice). Only host context and a granted
// name decide: the model's input never names a path, session or daemon.
export function identity(call, pluginRoot = root, persistent = persistentSoots(), named = '') {
  const conversation = call?.event?.subject;
  if (call?.api_version !== 'soot/v1' || call?.hook !== 'tool.call' || call?.event?.source !== 'conversation' || !SAFE_ID.test(conversation || '')) throw new Error('A host conversation context is required');
  const scope = createHash('sha256').update(pluginRoot).digest('hex').slice(0,12);
  if (named) {
    if (!PROFILE_ID.test(named)) throw new Error('Invalid browser profile');
    return { session: `sootn-${scope}-${named}`, profile: join(pluginRoot,'.browser','named-profiles',named), state: join(pluginRoot,'.browser','named-sessions',named), id: `profile-${named}`, persistent: true, named };
  }
  // Persistent state has its own directories and daemon prefix, so no
  // conversation id (whatever its spelling) can reach a Soot's profile.
  if (typeof call.soot === 'string' && SAFE_ID.test(call.soot) && persistent.has(call.soot)) {
    const id = call.soot;
    return { session: `sootp-${scope}-${id}`, profile: join(pluginRoot,'.browser','soot-profiles',id), state: join(pluginRoot,'.browser','soot-sessions',id), id: `soot-${id}`, persistent: true };
  }
  return { session: `soot-${scope}-${conversation}`, profile: join(pluginRoot,'.browser','profiles',conversation), state: join(pluginRoot,'.browser','sessions',conversation), id: conversation, persistent: false };
}
// Input is data only. Restrict global launch/connection flags so a model cannot
// change the host-selected browser, profile, executable, or daemon identity.
export function command(input) {
  if (input.action !== 'command') throw new Error('Expected command');
  const args = input.args;
  const verbs = new Set(['open','snapshot','read','click','dblclick','fill','type','press','hover','select','check','uncheck','scroll','scrollintoview','get','eval','back','forward','reload','tab','wait','errors','console','find']);
  const flags = new Set(['-i','-c','-d','-s','--interactive','--compact','--depth','--selector','--name','--exact','--new-tab','--url','--load','--fn','--text','--timeout','--delta','-u','--urls','--outline','--filter']);
  if (!Array.isArray(args) || !args.length || args.length>32 || args.some(x=>typeof x!=='string'||x.length>8000)) throw new Error('A command is a list of 1 to 32 strings, e.g. ["open","https://example.com"]');
  if (!verbs.has(args[0])) throw new Error(`Unsupported browser command ${JSON.stringify(args[0])}; commands: ${[...verbs].join(', ')}${input.step?', and as steps screenshot and resize':''}`);
  for (const arg of args.slice(1)) if (arg.startsWith('-') && !flags.has(arg)) throw new Error(`Unsupported browser flag ${JSON.stringify(arg)}; flags: ${[...flags].join(', ')}`);
  if(args[0]==='read') checkRead(args);
  if(args[0]==='open') navigationUrl(args[1]);
  if(args[0]==='tab' && args[1]==='new') navigationUrl(args[2]??'about:blank');
  return args;
}
// Commands that change nothing on the site: when no answer comes back, running
// one again is harmless, so its loss is a plain failure and never a question for a person.
const REPEATABLE=new Set(['open','snapshot','read','get','wait','errors','console','screenshot','stream','session']);
export const repeatable=args=>REPEATABLE.has(args[0])||(args[0]==='set'&&args[1]==='viewport');
/**
 * What a failed agent-browser call means. Its own refusal is final: nothing was
 * applied. A lost answer (a timeout, or "it may or may not have run") is
 * uncertain for a command that can act on the site: a click on Post may have posted.
 */
export function commandFailure(args,error) {
  let refusal;
  try {const result=JSON.parse(error.stdout);if(result.success===false)refusal=String(result.error||'Browser command failed');}catch{}
  const lost=refusal===undefined||/may or may not have run/i.test(refusal);
  const failure=refusal===undefined?error:new Error(refusal);
  failure.uncertain=lost&&!repeatable(args);
  return failure;
}
// steps runs several commands in one call (fill a form, then submit) instead
// of one model turn each; every step passes the same check as args.
export const MAX_STEPS=32;
export function commandSteps(input) {
  if(input.steps===undefined) return [command(input)];
  if(input.args!==undefined) throw new Error('Pass args or steps, not both');
  if(!Array.isArray(input.steps)||!input.steps.length||input.steps.length>MAX_STEPS) throw new Error(`steps takes 1 to ${MAX_STEPS} commands`);
  const list=input.steps.map(args=>{
    // A viewport change between frames, as action resize does.
    if(Array.isArray(args)&&args[0]==='resize') {
      if(args.length!==3) throw new Error('A resize step is ["resize", "<width>", "<height>"]');
      validateInput({action:'resize',width:Number(args[1]),height:Number(args[2])});
      return ['resize',String(Number(args[1])),String(Number(args[2]))];
    }
    if(!Array.isArray(args)||args[0]!=='screenshot') return command({action:'command',args,step:true});
    // A frame between steps, written by the adapter like action screenshot.
    // Frames are not counted: the host bounds what one result shows by size,
    // and the model's provider decides how many pictures it reads.
    const full=args[2]==='--full';
    if(args.length>(full?3:2)) throw new Error('A screenshot step is ["screenshot", "<path>.png"] or ["screenshot", "<path>.png", "--full"]');
    screenshotSpec({path:args[1]});
    return args;
  });
  return list;
}
// A loopback page is the Soot's own work in progress: opening or reloading it
// must show the file as it is now, not what Chromium cached on the last visit
// (a stale script reads as a bug the Soot then chases through more edits).
export const LOOPBACK=new Set(['127.0.0.1','localhost','[::1]']);
export function localReopen(args) {
  if(args[0]==='reload') return true;
  if(args[0]!=='open'||typeof args[1]!=='string') return false;
  try{return LOOPBACK.has(new URL(args[1]).hostname);}catch{return false;}
}
// Network.clearBrowserCache over the session's own DevTools endpoint. Best
// effort: the HTTP cache only, never cookies or storage, and a failure leaves
// the open to proceed as before.
export async function clearCache(run, connect=url=>new WebSocket(url)) {
  try {
    const cdp=(await run(['get','cdp-url']))?.cdpUrl;
    const u=new URL(cdp);
    if(u.protocol!=='ws:'||!LOOPBACK.has(u.hostname)) return false;
    return await new Promise(resolve=>{
      const ws=connect(cdp);let id=0;const waiting=new Map();
      const done=ok=>{clearTimeout(timer);try{ws.close();}catch{}resolve(ok);};
      const timer=setTimeout(()=>done(false),3000);
      const send=(method,params={},sessionId)=>new Promise((res,rej)=>{const n=++id;waiting.set(n,{res,rej});ws.send(JSON.stringify({id:n,method,params,...(sessionId?{sessionId}:{})}));});
      ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch{return;}const w=waiting.get(m.id);if(!w)return;waiting.delete(m.id);m.error?w.rej(new Error(m.error.message)):w.res(m.result);};
      ws.onerror=()=>done(false);
      ws.onopen=async()=>{
        try {
          const page=(await send('Target.getTargets')).targetInfos.find(t=>t.type==='page');
          if(!page) return done(false);
          const {sessionId}=await send('Target.attachToTarget',{targetId:page.targetId,flatten:true});
          await send('Network.clearBrowserCache',{},sessionId);
          done(true);
        } catch {done(false);}
      };
    });
  } catch {return false;}
}
export function navigationUrl(value='about:blank') {
  if(typeof value!=='string'||value.length>4096)throw new Error('Invalid URL');
  const url=new URL(value);
  if(!['http:','https:','about:'].includes(url.protocol)||url.protocol==='about:'&&url.href!=='about:blank'||url.username||url.password)throw new Error('Use an http or https URL without credentials');
  return url.href;
}
// Upload (marketing video posts): only a clean relative file under the
// host-bound FILE_ROOT (the workspace), or under MARKETING_ROOT when the call
// says root:"MARKETING_ROOT" (a claim's asset names its root), never a
// model-chosen absolute path, hidden file or symlink, of a media type a post
// can carry, at most 512 MiB.
export const UPLOAD_EXT = new Set(['.mp4','.mov','.m4v','.jpg','.jpeg','.png','.webp']);
export const UPLOAD_MAX = 512 * 1024 * 1024;
export const UPLOAD_ROOTS = ['MARKETING_ROOT'];
/** The real path of a root folder (FILE_ROOT or MARKETING_ROOT). One that is not there, or is not a folder, is refused by name with code root_missing, never as a raw ENOENT from realpath. */
export async function rootOf(name, base) {
  const refuse=()=>Object.assign(new Error(`root_missing: ${name} is set but its folder does not exist or is not a folder; the host has not made it for this Soot's team, or the Soot is in another team than the files`),{code:'root_missing',root:name});
  const st=await lstat(base).catch(()=>null);
  if (!st) throw refuse();
  const real=await realpath(base).catch(()=>null);
  if (!real||!(await lstat(real).catch(()=>null))?.isDirectory()) throw refuse();
  return real;
}
export function uploadSpec(input) {
  const {selector, path, sha256, root} = input;
  if (root!==undefined&&!UPLOAD_ROOTS.includes(root)) throw new Error(`Upload root is ${UPLOAD_ROOTS.join(' or ')}, or left out for the workspace`);
  if (typeof selector!=='string'||!selector||selector.length>500||selector.startsWith('-')) throw new Error('Invalid upload selector');
  if (typeof path!=='string'||!path||path.length>512||path.startsWith('/')||path.includes('\\')||path.includes('\0')) throw new Error('Upload path must be relative to the workspace');
  const parts=path.split('/');
  if (parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.'))) throw new Error('Upload path must be a clean workspace path without hidden parts');
  if (!UPLOAD_EXT.has(extname(path).toLowerCase())) throw new Error('Upload accepts mp4, mov, m4v, jpg, jpeg, png or webp');
  // The claim's hash is required: the file uploaded is the one the Editor checked.
  if (typeof sha256!=='string'||!/^(sha256:)?[0-9a-f]{64}$/.test(sha256)) throw new Error('Upload needs the sha256 from the claim');
  return {selector, parts, root, sha256: sha256.replace(/^sha256:/,'')};
}
/** The absolute file to upload, after the same checks against the real disk. */
export async function uploadFile(input, fileRoot = process.env.FILE_ROOT, marketingRoot = process.env.MARKETING_ROOT) {
  const spec=uploadSpec(input);
  // A claim's asset says which folder its path is relative to; without a root the path is the workspace's, as before.
  const base=spec.root==='MARKETING_ROOT'?marketingRoot:fileRoot;
  if (typeof base!=='string'||!base.startsWith('/')) throw new Error(spec.root==='MARKETING_ROOT'?'The host gave this Soot no marketing folder for uploads (MARKETING_ROOT)':'The host gave this Soot no workspace for uploads (FILE_ROOT)');
  const root=await rootOf(spec.root==='MARKETING_ROOT'?'MARKETING_ROOT':'FILE_ROOT',base);
  let at=root;
  for (const part of spec.parts) {
    at=join(at,part);
    const st=await lstat(at).catch(()=>null);
    if (!st) throw new Error(`Upload file not found under ${spec.root??'the workspace (FILE_ROOT)'}`);
    if (st.isSymbolicLink()) throw new Error('Upload path must not contain a symlink');
  }
  const st=await lstat(at);
  if (!st.isFile()) throw new Error('Upload path is not a file');
  if (st.size>UPLOAD_MAX) throw new Error('Upload file is larger than 512 MiB');
  if (!resolve(at).startsWith(root+sep)) throw new Error('Upload path leaves the workspace');
  const hash=createHash('sha256'), fh=await open(at,'r');
  try { for await (const chunk of fh.createReadStream()) hash.update(chunk); } finally { await fh.close().catch(()=>{}); }
  if (hash.digest('hex')!==spec.sha256) throw new Error('Upload file changed: sha256 does not match the claim');
  return {selector: spec.selector, file: at, bytes: st.size};
}
// Screenshot (seeing what a page draws, such as one the Soot is building): the
// PNG lands at a clean workspace-relative path under the host-bound FILE_ROOT,
// where the Soot reads it with the read tool. Never an absolute, hidden or
// symlinked path, and never a file written through a symlink.
export const SCREENSHOT_MAX = 32 * 1024 * 1024;
const PNG_MAGIC = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
export function screenshotSpec(input) {
  const {path} = input;
  if (typeof path!=='string'||!path||path.length>512||path.startsWith('/')||path.includes('\\')||path.includes('\0')) throw new Error('Screenshot path must be relative to the workspace');
  const parts=path.split('/');
  if (parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.'))) throw new Error('Screenshot path must be a clean workspace path without hidden parts');
  if (extname(path).toLowerCase()!=='.png') throw new Error('Screenshot path must end in .png');
  if (input.full_page!==undefined&&typeof input.full_page!=='boolean') throw new Error('Invalid full_page');
  return {parts};
}
/** Writes a PNG into the workspace: missing folders are made, nothing is followed through a symlink. */
export async function saveScreenshot(input, png, fileRoot = process.env.FILE_ROOT) {
  const spec=screenshotSpec(input);
  if (typeof fileRoot!=='string'||!fileRoot.startsWith('/')) throw new Error('The host gave this Soot no workspace for screenshots (FILE_ROOT)');
  if (!Buffer.isBuffer(png)||png.length<PNG_MAGIC.length||!png.subarray(0,PNG_MAGIC.length).equals(PNG_MAGIC)) throw new Error('The browser did not produce a PNG');
  if (png.length>SCREENSHOT_MAX) throw new Error('The screenshot is larger than 32 MiB');
  const root=await rootOf('FILE_ROOT',fileRoot);
  let at=root;
  for (const part of spec.parts.slice(0,-1)) {
    at=join(at,part);
    const st=await lstat(at).catch(()=>null);
    if (!st) { await mkdir(at,{mode:0o700}); continue; }
    if (st.isSymbolicLink()||!st.isDirectory()) throw new Error('Screenshot path must not pass through a symlink or a file');
  }
  at=join(at,spec.parts.at(-1));
  if (!resolve(at).startsWith(root+sep)) throw new Error('Screenshot path leaves the workspace');
  const st=await lstat(at).catch(()=>null);
  if (st&&(st.isSymbolicLink()||!st.isFile())) throw new Error('Screenshot path is a symlink or not a file');
  const fh=await open(at,constants.O_WRONLY|constants.O_CREAT|constants.O_TRUNC|constants.O_NOFOLLOW,0o600);
  try { await fh.writeFile(png); } finally { await fh.close(); }
  // IHDR: width and height follow the 8-byte magic and the 8-byte chunk head.
  const width=png.length>=24?png.readUInt32BE(16):0, height=png.length>=24?png.readUInt32BE(20):0;
  return {path:input.path,bytes:png.length,width,height,scale:Number(DENSITY)};
}
export function validateInput(input) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid browser input');
  if(input.tab!==undefined && (typeof input.tab!=='string'||!/^t[0-9]+$/.test(input.tab)))throw new Error('Invalid tab');
  if(input.profile!==undefined && (typeof input.profile!=='string'||!PROFILE_ID.test(input.profile)))throw new Error('Invalid browser profile');
  const number=(key,min,max)=>{const n=input[key];if(!Number.isInteger(n)||n<min||n>max)throw new Error(`Invalid ${key}`);};
  if(input.engine!==undefined && !ENGINES.includes(input.engine))throw new Error(`Invalid engine: use ${ENGINES.join(' or ')}`);
  switch(input.action) {
    case 'command':commandSteps(input);break;
    case 'navigate':case 'tab_new':navigationUrl(input.url??'about:blank');break;
    case 'tab_select':case 'tab_close':if(typeof input.tab!=='string'||!/^t[0-9]+$/.test(input.tab))throw new Error('Invalid tab');break;
    case 'resize':number('width',240,2400);number('height',240,2400);break;
    // click is a pointer press at page coordinates. A model that names the
    // element instead is told the element-level command, not just "Invalid x".
    case 'click':if(!('x' in input)&&!('y' in input))throw new Error('Invalid x: click presses at x,y (CSS pixels of the page); to click an element by its ref, selector or text use command ["click","@e12"] or ["find","text","Sign in","click"]');number('x',0,2400);number('y',0,2400);break;
    case 'key':case 'text':if(typeof input.text!=='string'||input.text.length>8000)throw new Error('Invalid text');break;
    case 'scroll':if(!['up','down'].includes(input.direction))throw new Error('Invalid direction');for(const key of ['x','y'])if(key in input)number(key,0,2400);for(const key of ['delta_x','delta_y'])if(key in input)number(key,-2400,2400);break;
    case 'upload':uploadSpec(input);break;
    case 'screenshot':screenshotSpec(input);if(input.url!==undefined)navigationUrl(input.url);break;
    case 'close':break;
    default:throw new Error('Unknown browser action');
  }
  return input;
}
export async function main() {
  if(process.argv[2]==='prepare') {
    // Host warm-up only: no conversation, no session, nothing launched.
    console.log=console.info=console.warn=console.error=()=>{};
    await resolveBrowser();
    process.stdout.write(JSON.stringify({ready:true}));
    return;
  }
  let text='';for await(const chunk of process.stdin){text+=chunk;if(text.length>131072)throw new Error('Envelope too large');}
  const call=JSON.parse(text), input=call.input||{};
  identity(call); // the host context, before any state is read
  const readonly=process.argv[2]==='view';
  if(!['view','control'].includes(process.argv[2])||call.operation!==`browser-use_${process.argv[2]}`||typeof call.soot!=='string'||!call.soot)throw new Error('Invalid browser operation binding');
  if(!readonly)validateInput(input);
  else if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).length)throw new Error('View expects empty input');
  // Every call re-checks the grant, a viewer and a person's input included:
  // a revoked profile stops at the next call.
  const conversation=call.event.subject, link=profileLink(root,conversation);
  const bound=boundProfile(), linked=await linkedProfile(root,conversation);
  const named=chooseProfile(readonly?{}:input, linked, grantedProfiles(), bound), chosen=profileSource(readonly?{}:input, linked, bound);
  const ident=identity(call,root,persistentSoots(),named);
  // A bound conversation is linked on its first call and `close` never unbinds it: the host binds every call.
  if(!readonly&&named&&(bound||input.profile)&&(bound||input.action!=='close')&&linked!==named){await mkdir(join(root,'.browser','named-links'),{recursive:true,mode:0o700});await writeFile(link,named,{mode:0o600});}
  const sessionDir=ident.state;
  // A viewer never takes the control lock: it must connect while an agent is
  // navigating/waiting, and it must never launch or resurrect a dead session.
  if (readonly) {
    let state='unavailable', endpoint;
    try { await access(join(sessionDir,'closed')); state='closed'; } catch {
      try {
        endpoint=(await boundedJSON(join(sessionDir,'stream.json'))).url;
        const u=new URL(endpoint);
        if(u.protocol!=='ws:'||u.hostname!=='127.0.0.1'||!u.port) throw new Error('Invalid stream endpoint');
        await new Promise((resolve,reject)=>{
          const socket=new WebSocket(endpoint);
          const timer=setTimeout(()=>{socket.close();reject(new Error('Stream unavailable'));},1500);
          socket.onopen=()=>{clearTimeout(timer);socket.close();resolve();};
          socket.onerror=()=>{clearTimeout(timer);reject(new Error('Stream unavailable'));};
        });
        state='active';
      } catch {}
    }
    // The ids this Soot may pass as profile, only when the host granted any.
    const profiles=[...grantedProfiles()];
    process.stdout.write(JSON.stringify({session:ident.id,tabs:[],closed:state!=='active',resource:{state},...(state==='active'?{stream_url:endpoint}:{}),...(profiles.length?{profiles}:{})}));
    return;
  }
  // Human input has its own host receipt and must remain usable while a model
  // command is waiting for OAuth. Never infer this flag from model input.
  if(call.interaction===true && ['click','key','text','scroll'].includes(input.action)) {
    try{await access(join(sessionDir,'closed'));throw Object.assign(new Error('Browser is closed'),{closed:true});}catch(e){if(e.closed)throw e;}
    const {url}=await boundedJSON(join(sessionDir,'stream.json'));
    const u=new URL(url);if(u.protocol!=='ws:'||u.hostname!=='127.0.0.1'||!u.port)throw new Error('Invalid stream endpoint');
    const events=[];
    if(input.action==='click') {
      if(!Number.isInteger(input.x)||!Number.isInteger(input.y)||input.x<0||input.x>2400||input.y<0||input.y>2400)throw new Error('Invalid pointer');
      for(const eventType of ['mouseMoved','mousePressed','mouseReleased'])events.push({type:'input_mouse',eventType,x:input.x,y:input.y,button:'left',clickCount:1});
    } else if(input.action==='scroll') {
      if(!['up','down'].includes(input.direction))throw new Error('Invalid direction');
      events.push({type:'input_mouse',eventType:'mouseWheel',x:input.x||0,y:input.y||0,deltaX:input.delta_x??0,deltaY:input.delta_y??(input.direction==='up'?-400:400)});
    } else {
      if(typeof input.text!=='string'||input.text.length>8000)throw new Error('Invalid text');
      if(input.action==='text') events.push(...textEvents(input.text));
      else {
        const parts=input.text.split('+'),key=parts.pop();
        const modifiers=parts.reduce((n,k)=>n|({Alt:1,Control:2,Meta:4,Shift:8}[k]||0),0);
        const codes={Backspace:8,Tab:9,Enter:13,Escape:27,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,Delete:46,Home:36,End:35,PageUp:33,PageDown:34};
        const windowsVirtualKeyCode=codes[key]||(/^[a-z]$/i.test(key)?key.toUpperCase().charCodeAt(0):0);
        const code=/^[a-z]$/i.test(key)?`Key${key.toUpperCase()}`:key;
        for(const eventType of ['keyDown','keyUp'])events.push({type:'input_keyboard',eventType,key,code,windowsVirtualKeyCode,modifiers});
      }
    }
    await sendInput(url,events,input.tab);
    process.stdout.write(JSON.stringify({session:ident.id,result:{accepted:true},resource:{state:'active'}}));return;
  }
  let interactiveRunning=false;
  if(call.interaction===true)try{await access(join(sessionDir,'stream.json'));await access(join(sessionDir,'closed')).then(()=>{},()=>{interactiveRunning=true;});}catch{}
  const unlock=interactiveRunning?async()=>{}:await lock(sessionDir);
  try {
    const closedFile=join(sessionDir,'closed');
    // A close must not start a daemon just to discover that it was already gone.
    let running = true;
    if (input.action==='close') {
      const {stdout:listed} = await agent(['--session',ident.session,'--json','session','list'],{timeout:10000,maxBuffer:131072});
      const listedResult=JSON.parse(listed);
      if(!listedResult.success) throw new Error('Cannot inspect browser sessions');
      running=(listedResult.data?.sessions||[]).some(s=>(typeof s==='string'?s:s.name||s.session)===ident.session);
      if (!running) {
        await writeFile(closedFile,'closed',{mode:0o600});
        if(ident.named&&!bound)await rm(link,{force:true});
        process.stdout.write(JSON.stringify({session:ident.id,result:{closed:true},resource:{state:'closed'}}));
        return;
      }
    }
    // Resolve the pinned adapter dependency lazily: installing a plugin never
    // launches or downloads a browser. No upstream default session is used.
    // Library banners must not corrupt the executable JSON contract.
    console.log=console.info=console.warn=console.error=()=>{};
    // A named profile is launched through its proxy or not at all (contract §6): decided before anything starts.
    const plan=ident.named&&input.action!=='close'?proxyPlan({id:ident.named,chosen,proxies:parseProxies(),launched:await readLaunched(sessionDir)}):{entry:null,relaunch:false};
    const entry=plan.entry; secretEntry=entry;
    // A sign-in profile (named or kept for a Soot) stays on the engine it was
    // made with: stealth, or CloakBrowser when its folder is older than stealth.
    // A conversation's own browser is Chromium unless the call or host asks for
    // stealth; switching closes it and reopens it, sign-ins kept.
    const engineFile=join(sessionDir,'engine');
    const previous=await readFile(engineFile,'utf8').then(knownEngine,()=>null);
    const engine=ident.persistent?previous??await access(ident.profile).then(()=>LEGACY_ENGINE,()=>'stealth'):input.engine??previous??defaultEngine();
    if(ident.persistent&&input.engine==='chromium')throw new Error('A sign-in profile keeps its own engine: leave engine out');
    const switching=input.action!=='close'&&previous!==null&&previous!==engine;
    const profile=ident.persistent||engine===LEGACY_ENGINE?ident.profile:`${ident.profile}.chromium`;
    const launch=await launchSettings(sessionDir,undefined,engine);
    const binary=launch.binary;
    const seed=10000+parseInt(createHash('sha256').update(ident.session).digest('hex').slice(0,8),16)%90000;
    // The proxy reaches the daemon only through this environment, and only this profile's own; every other
    // session's environment has no proxy variable at all (not even the host's SOOT_BROWSER_PROXIES).
    const pageLogPath=join(sessionDir,'page-log.js');
    if(input.action!=='close'&&await readFile(pageLogPath,'utf8').catch(()=>null)!==PAGE_LOG_SCRIPT) await writeFile(pageLogPath,PAGE_LOG_SCRIPT,{mode:0o600});
    const {env}=launchEnv({...process.env, AGENT_BROWSER_SESSION:ident.session, AGENT_BROWSER_EXECUTABLE_PATH:binary, AGENT_BROWSER_INIT_SCRIPTS:pageLogPath,
      ...STREAM_ENV,
      AGENT_BROWSER_PROFILE:profile, AGENT_BROWSER_HEADED:'0', AGENT_BROWSER_IDLE_TIMEOUT_MS:String(idleTimeoutMs())},
      {entry,args:[...launch.args.map(a=>a.startsWith('--fingerprint=')?`--fingerprint=${seed}`:a),...DENSITY_ARGS],argsKey:'AGENT_BROWSER_ARGS'});
    // A page is told as changes once this browser gave a whole snapshot to tell them against. A person's own clicks are theirs to see.
    const taken=join(sessionDir,'snapshot-taken');
    const watching=call.interaction!==true&&input.action==='command'&&await access(taken).then(()=>true,()=>false);
    const act=async(args,last)=>{
      const sent=pageArgs(args,{watch:last&&watching}),result=await run(sent);
      if(args[0]==='snapshot'&&sent!==args) await writeFile(taken,'',{mode:0o600});
      return result;
    };
    const run=async args=> {
      // A Soot edits its own page and opens it again: the browser must not answer from its cache.
      if(localReopen(args)) await clearCache(run0);
      try{return await run0(args);}catch(e){throw mapFailure(e,entry);}
    };
    const run0=async args=> {
      let stdout;
      try { ({stdout}=await agent(['--session',ident.session,'--json',...args],{env,timeout:60000,maxBuffer:2*1024*1024})); }
      catch(error) {
        throw commandFailure(args,error);
      }
      let result;try{result=JSON.parse(stdout);}catch{throw Object.assign(new Error('Invalid agent-browser response'),{uncertain:!readonly&&!repeatable(args)});}
      if(!result.success) throw new Error(result.error||'Browser command failed');
      return compact(result.data);
    };
    const url=()=>navigationUrl(input.url??'about:blank');
    const number=(key,min,max)=>{const n=input[key];if(!Number.isInteger(n)||n<min||n>max)throw new Error(`Invalid ${key}`);return String(n);};
    const value=()=>{if(typeof input.text!=='string'||input.text.length>8000)throw new Error('Invalid text');return input.text;};
    const tab=()=>{if(typeof input.tab!=='string'||!/^t[0-9]+$/.test(input.tab))throw new Error('Invalid tab');return input.tab;};
    // Another process holding the profile (a daemon a moved runtime left
    // behind) would make Chromium die with an unrelated exit code: say so first.
    let relaunched=false;
    if((plan.relaunch||switching)&&input.action!=='close') {
      // The proxy or its login changed: end the profile's browser (the sign-in stays on disk) and start it again.
      if(sessionNames(JSON.parse((await agent(['--session',ident.session,'--json','session','list'],{timeout:10000,maxBuffer:131072})).stdout)).includes(ident.session)){await run(['close']);relaunched=true;}
    }
    if(ident.named&&input.action!=='close'&&(plan.relaunch||!(await readLaunched(sessionDir)))) await writeLaunched(sessionDir,entry);
    if(input.action!=='close') await assertProfileFree({profile,session:ident.session,label:`the browser profile of ${ident.id}`},
      {listSessions:async()=>{const {stdout}=await agent(['--session',ident.session,'--json','session','list'],{timeout:10000,maxBuffer:131072});const r=JSON.parse(stdout);if(!r.success)throw new Error('session list failed');return sessionNames(r);}});
    if(input.action!=='close') await rm(closedFile,{force:true});
    if(input.action!=='close'&&previous!==engine) await writeFile(engineFile,engine,{mode:0o600});
    if(input.action!=='close') {
      // stream status also proves the named persistent daemon is reachable.
      // Avoid a separate global session enumeration for every agent command.
      let stream=await run(['stream','status']);
      if(!stream.enabled) {
        await run(['open','about:blank']);
        let size;
        try {size=await boundedJSON(join(sessionDir,'viewport.json'));} catch {
          let area; try {area=JSON.parse(await readFile(join(root,'soot-plugin.json'),'utf8')).interface?.tool_area;} catch {}
          size={width:1280,height:Math.max(240,Math.min(2400,Math.round(1280*(area?.aspect_height||10)/(area?.aspect_width||16))))};
        }
        // State on disk is not an alternate source of unbounded CLI arguments.
        validateInput({action:'resize',width:size.width,height:size.height});
        await run(['set','viewport',String(size.width),String(size.height),DENSITY]);
        await run(['stream','enable']);
        stream=await run(['stream','status']);
      }
      if(!Number.isInteger(stream.port)||stream.port<1||stream.port>65535) throw new Error('Browser stream is unavailable');
      const descriptor=JSON.stringify({url:`ws://127.0.0.1:${stream.port}/`});
      const path=join(sessionDir,'stream.json');
      if(await readFile(path,'utf8').catch(()=>null)!==descriptor) await writeFile(path,descriptor,{mode:0o600});
    }
    // The page's own record (PAGE_LOG_SCRIPT) when the browser reported nothing.
    const recorded=async()=>{try{return pageLog((await run(['eval',PAGE_LOG_READ])).result);}catch{return null;}};
    // agent-browser writes into the plugin's own session folder; only the checked bytes reach the workspace.
    const capture=async spec=>{
      const shot=join(sessionDir,'screenshot.png');
      await rm(shot,{force:true});
      try { await run(['screenshot',...(spec.full_page?['--full']:[]),shot]); return await saveScreenshot(spec,await readFile(shot)); }
      finally { await rm(shot,{force:true}); }
    };
    let result,shown;
    switch(input.action) {
      case 'command': {
        const list=commandSteps(input);
        if(input.steps!==undefined) {
          // A failed step ends the list; the steps before it stay applied and are reported.
          const done=[];
          for(const [i,args] of list.entries()) {
            try {
              if(args[0]==='screenshot') {const step={path:args[1],full_page:args[2]==='--full'};done.push({step:i+1,command:'screenshot',result:await capture(step)});(shown??=[]).push(step.path);}
              else if(args[0]==='resize') {done.push({step:i+1,command:'resize',result:await run(['set','viewport',args[1],args[2],DENSITY])});await writeFile(join(sessionDir,'viewport.json'),JSON.stringify({width:Number(args[1]),height:Number(args[2])}),{mode:0o600});}
              else done.push({step:i+1,command:args[0],result:await act(args,i===list.length-1)});
            }
            catch(error) {if(!done.length||error.uncertain)throw error;result={steps:done,failed:{step:i+1,command:args[0],error:scrub(error.message,entry)}};break;}
          }
          result??={steps:done};
          break;
        }
        const args=list[0];
        result=await act(args,true);
        if(args.length===1&&args[0]==='errors'&&Array.isArray(result?.errors)&&!result.errors.length){const log=await recorded();if(log)result={...result,errors:log.errors};}
        if(args.length===1&&args[0]==='console'&&Array.isArray(result?.messages)&&!result.messages.length){const log=await recorded();if(log)result={...result,messages:log.messages};}
        break;
      }
      case 'navigate': {
        result=await run(['open',url()]);
        // Opening the Soot's own page answers whether its scripts ran, without another call.
        const log=await recorded();
        if(log?.errors.length) result={...result,page_errors:log.errors};
        break;
      }
      case 'tab_new':result=await run(['tab','new',url()]);break;
      case 'tab_select':result=await run(['tab',tab()]);break;
      case 'tab_close':result=await run(['tab','close',tab()]);break;
      case 'resize': {
        const width=number('width',240,2400),height=number('height',240,2400);
        result=await run(['set','viewport',width,height,DENSITY]);
        await writeFile(join(sessionDir,'viewport.json'),JSON.stringify({width:Number(width),height:Number(height)}),{mode:0o600});break;
      }
      case 'click':await run(['mouse','move',number('x',0,2400),number('y',0,2400)]);await run(['mouse','down']);result=await run(['mouse','up']);break;
      case 'key':result=await run(['press',value()]);break;
      case 'text':result=await run(['keyboard','inserttext',value()]);break;
      case 'scroll':
        if(input.x!==undefined&&input.y!==undefined)await run(['mouse','move',String(input.x),String(input.y)]);
        result=('delta_x' in input||'delta_y' in input)?await run(['mouse','wheel',String(input.delta_y??(input.direction==='up'?-400:400)),String(input.delta_x??0)]):await run(['scroll',input.direction,'400']);break;
      case 'upload': {
        const up=await uploadFile(input);
        result={...(await run(['upload',up.selector,up.file])),uploaded:{path:input.path,bytes:up.bytes}};break;
      }
      case 'screenshot': {
        // url opens the page first: one call to look at a page, not two.
        let opened;
        if(input.url!==undefined) {
          opened=await run(['open',url()]);
          const log=await recorded();
          if(log?.errors.length) opened={...opened,page_errors:log.errors};
        }
        result={...(opened?{opened}:{}),screenshot:await capture(input)};
        // The host attaches the picture to this result (soot/v1 "show").
        shown=[input.path];
        break;
      }
      case 'close':result=running?await run(['close']):{closed:true};await rm(taken,{force:true});await writeFile(closedFile,'closed',{mode:0o600});if(ident.named&&!bound)await rm(link,{force:true});break;
      default:throw new Error('Unknown browser action');
    }
    process.stdout.write(JSON.stringify({session:ident.id,...(ident.named?{profile:ident.named}:{}),...(input.action!=='close'?{engine}:{}),...(relaunched?{relaunched:true}:{}),result,...(shown?{show:shown}:{}),resource:{state:input.action==='close'?'closed':'active'}}));
  } finally {await unlock();}
}
let secretEntry=null;
export function run() { main().catch(e=>{process.stderr.write(scrub(e.message,secretEntry)+'\n');process.exitCode=e.uncertain?2:1;}); }
