import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compact,pageArgs,checkRead,PAGE_CHARS} from './page.mjs';
import {command,repeatable} from './browser.mjs';

test('a snapshot tells each ref once',()=>{
 const tree='- button "Go" [ref=e1]';
 assert.deepEqual(compact({origin:'http://a/',refs:{e1:{name:'Go',role:'button'}},removedRefs:[],snapshot:tree,lifecycle:{}}),{origin:'http://a/',snapshot:tree});
 assert.deepEqual(compact({origin:'http://a/',lifecycle:{},snapshot:{kind:'full',revision:1,refs:{e1:{}},tree}}),{origin:'http://a/',snapshot:tree});
});

test('a change is a short diff, and no change says so',()=>{
 const hunks=[{startLine:4,deleteCount:1,removed:['- textbox "Name" [ref=e3]'],added:['- textbox "Name" [ref=e3]: Lan']},{startLine:9,added:['- button "Send" [ref=e8]']}];
 assert.deepEqual(compact({origin:'http://a/',snapshot:{kind:'delta',revision:3,baseRevision:2,changes:[],hunks,treeChange:{lines:[]}}}),
  {origin:'http://a/',changed:'@@ line 4\n-- textbox "Name" [ref=e3]\n+- textbox "Name" [ref=e3]: Lan\n@@ line 9\n+- button "Send" [ref=e8]'});
 assert.deepEqual(compact({origin:'http://a/',snapshot:{kind:'unchanged',revision:4}}),{origin:'http://a/',unchanged:true});
 // A shape a later agent-browser adds is passed on, never dropped in silence.
 assert.deepEqual(compact({snapshot:{kind:'other',x:1}}),{snapshot:{kind:'other',x:1}});
});

test('an action answers with the page it left, its failures and what still loads',()=>{
 const quiet={failed:[],pageErrors:[],pending:[],requests:0,settled:true,waitedMs:0};
 assert.deepEqual(compact({clicked:'@e2',lifecycle:{},observation:{origin:'http://a/',network:quiet,snapshot:{kind:'unchanged',revision:2}}}),{clicked:'@e2',page:{url:'http://a/',unchanged:true}});
 const failed=Array.from({length:9},(_,i)=>({method:'GET',status:500,url:'/api/'+i}));
 const {page}=compact({clicked:'@e2',observation:{origin:'http://a/',network:{failed,pageErrors:['Error: boom'],pending:[{url:'/slow'}]},snapshot:{kind:'full',tree:'- button "Go" [ref=e1]'}}});
 assert.equal(page.snapshot,'- button "Go" [ref=e1]');assert.equal(page.failed_requests.length,5);assert.equal(page.failed_requests[0],'GET 500 /api/0');
 assert.deepEqual(page.page_errors,['Error: boom']);assert.equal(page.still_loading,1);
 // A big new page is announced with its size, so a click never costs more than a snapshot the model chose.
 const big=compact({clicked:'@e2',observation:{origin:'http://a/b',network:quiet,snapshot:{kind:'full',tree:'x'.repeat(PAGE_CHARS+1)}}}).page;
 assert.equal(big.snapshot,undefined);assert.match(big.note,/8001 characters.*snapshot -i or read/);
});

test('other results lose only the launch bookkeeping',()=>{
 assert.deepEqual(compact({clicked:'@e6',lifecycle:{launched:false}}),{clicked:'@e6'});
 assert.deepEqual(compact({enabled:true,port:9}),{enabled:true,port:9});
 assert.equal(compact('text'),'text');assert.equal(compact(null),null);
 assert.deepEqual(compact({url:'http://a',finalUrl:'http://a/',content:'Hi',contentType:'text/html',source:'active-tab-html',truncated:false,lifecycle:{}}),{url:'http://a/',content:'Hi'});
});

test('a whole snapshot sets the baseline; only a watched last command reports the page',()=>{
 assert.deepEqual(pageArgs(['snapshot','-i']),['snapshot','-i','--delta','--full']);
 for(const args of [['snapshot','-i','--delta'],['snapshot','-i','-s','form'],['snapshot','-d','2']]) assert.deepEqual(pageArgs(args,{watch:true}),args);
 assert.deepEqual(pageArgs(['click','@e2'],{watch:true}),['click','@e2','--observe']);
 assert.deepEqual(pageArgs(['click','@e2']),['click','@e2']);
 for(const args of [['eval','1'],['get','url'],['open','http://a/'],['read']]) assert.deepEqual(pageArgs(args,{watch:true}),args);
});

test('read is for the open tab, never a fetch outside the browser',()=>{
 for(const args of [['read'],['read','--outline'],['read','--filter','opening hours'],['snapshot','-i','-u'],['snapshot','-i','--delta']]) assert.deepEqual(command({action:'command',args}),args);
 for(const args of [['read','http://127.0.0.1:1/'],['read','example.com'],['read','--filter'],['read','--filter','x','http://a/'],['read','--llms','full'],['read','--filter','--outline']]) assert.throws(()=>command({action:'command',args}));
 assert.throws(()=>checkRead(['read','http://a/']),/open the page first/);
 // The adapter's own flags are not the model's to pass.
 for(const flag of ['--observe','--full']) assert.throws(()=>command({action:'command',args:['snapshot',flag]}),/Unsupported browser flag/);
 assert.equal(repeatable(['read']),true);
});
test('a console line is its text, not its DevTools objects',()=>{
  assert.deepEqual(compact({messages:[{type:'warning',text:'slow Object',args:[{type:'object',objectId:'1.2.3'}]}]}),{messages:[{type:'warning',text:'slow Object'}]});
});
