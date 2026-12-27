// What a page says to the model. Every result rides all later turns of the
// conversation, so each one carries a fact once: the snapshot's tree already
// names every ref, and after an action only what changed is worth reading.

// Commands that can change the page. The last one of a call answers with the
// change it made, which saves the snapshot the model would ask for next.
export const WATCHED=new Set(['click','dblclick','fill','type','press','hover','select','check','uncheck','back','forward','reload','wait','find']);
// A changed page longer than this is announced, not sent: the model may want
// its text, one part of it or nothing, and asks for that.
export const PAGE_CHARS=8000;
const NETWORK_ITEMS=5;
const PARTIAL=new Set(['-s','--selector','-d','--depth','--delta']);

/**
 * The flags the adapter adds. A whole snapshot becomes the baseline later
 * changes are told against; a partial one leaves the baseline alone.
 */
export function pageArgs(args,{watch=false}={}) {
  if(args[0]==='snapshot') return args.some(a=>PARTIAL.has(a))?args:[...args,'--delta','--full'];
  return watch&&WATCHED.has(args[0])?[...args,'--observe']:args;
}

/** `read` answers for the open tab only: with a URL, agent-browser fetches it outside the browser, past the profile's proxy and sign-in. */
export function checkRead(args) {
  const usage='read gives the text of the open tab: ["read"], ["read","--outline"] or ["read","--filter","<words>"]; open the page first';
  for(let i=1;i<args.length;i++) {
    if(args[i]==='--outline') continue;
    if(args[i]==='--filter'&&args[i+1]&&!args[i+1].startsWith('-')) {i++;continue;}
    throw new Error(usage);
  }
}

function tree(s) {
  if(s.kind==='full') return {snapshot:s.tree};
  if(s.kind==='unchanged') return {unchanged:true};
  if(s.kind!=='delta'||!Array.isArray(s.hunks)) return {snapshot:s};
  return {changed:s.hunks.map(h=>[`@@ line ${h.startLine}`,...(h.removed??[]).map(l=>'-'+l),...(h.added??[]).map(l=>'+'+l)].join('\n')).join('\n')};
}

function page({origin,snapshot,network={}}) {
  const {failed=[],pageErrors=[],pending=[]}=network;
  const seen=snapshot&&typeof snapshot==='object'?tree(snapshot):{};
  const [[key,value]=[]]=Object.entries(seen);
  const long=typeof value==='string'&&value.length>PAGE_CHARS;
  return {url:origin,...(long?{note:`${key==='changed'?'The page changed':'The page now has another content'} (${value.length} characters, not shown): use snapshot -i or read`}:seen),
    ...(failed.length?{failed_requests:failed.slice(0,NETWORK_ITEMS).map(f=>`${f.method} ${f.status||f.error||'failed'} ${String(f.url).slice(0,200)}`)}:{}),
    ...(pageErrors.length?{page_errors:pageErrors.slice(0,NETWORK_ITEMS).map(e=>String(e?.text??e).slice(0,500))}:{}),
    ...(pending.length?{still_loading:pending.length}:{})};
}

/** A result without what the model never acts on: the daemon's launch bookkeeping, the ref table the tree repeats, empty network lists. */
export function compact(data) {
  if(!data||typeof data!=='object'||Array.isArray(data)) return data;
  const {lifecycle,...rest}=data;
  if('snapshot' in rest) {
    const {refs,removedRefs,snapshot,...kept}=rest;
    return {...kept,...(snapshot&&typeof snapshot==='object'?tree(snapshot):{snapshot})};
  }
  if('observation' in rest) {
    const {observation,...kept}=rest;
    return {...kept,page:page(observation??{})};
  }
  // Each console line comes with its arguments as DevTools objects; the text already says them.
  if(Array.isArray(rest.messages)) return {...rest,messages:rest.messages.map(({args:_,...message})=>message)};
  if(typeof rest.content==='string'&&'contentType' in rest) return {url:rest.finalUrl??rest.url,content:rest.content,...(rest.truncated?{truncated:true}:{})};
  return rest;
}
