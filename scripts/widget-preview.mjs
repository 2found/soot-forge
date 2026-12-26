// Deterministic browser fixture for the real widget. No runtime, credentials or model.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const port=Number(process.env.PORT || 1439);
const assets=resolve('plugins/live-chat/widget');
const files=new Set(['frame.html','frame.js','frame-copy.js','frame-prose.js','frame-cards.js','frame-islands.js','widget.css','theme.css','agent.css','agent-behavior.js','widget-composer.js']);
const host=`<!doctype html><html lang="vi"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Soot widget review</title>
<link rel="stylesheet" href="/public/widget/theme.css"><style>body{margin:0;background:var(--color-bg);color:var(--color-text);font:14px var(--font-sans)}iframe{display:block;width:min(100%,420px);height:calc(100dvh - 48px);margin:auto;border:0}nav{min-height:48px;display:flex;justify-content:center;align-items:center;gap:8px}button{font:inherit;padding:6px 8px;color:var(--color-text);background:var(--color-surface);border:1px solid var(--color-border);border-radius:var(--radius-sm)}</style>
<nav><button id="fail">Fail next send</button><button id="nores">Fail next reply</button><button id="slow">Slow reply</button><button id="history">Add history</button><button id="theme">Toggle theme</button></nav>
<iframe title="Soot support" id="widget"></iframe><script>
const frame=document.getElementById('widget'),nonce='local-agent-ui-review';
let messages=[],shown=0,pending=null,held=null,fail=false,noReply=false,slow=false,progress=null,state='',dark=false;
// Question cards and pointers (live-chat-attention v1): ?state=<prototype id>, ?lang=en|vi, ?theme=dark.
const q=new URLSearchParams(location.search),lang=q.get('lang')==='en'?'en':'vi';dark=q.get('theme')==='dark';
let question=null,waiting=null,pointers=[],refusing=false;
const at='2026-10-31T03:04:00Z',plan=[{label:'Cá nhân',description:'1 người, 199.000 đ/tháng'},{label:'Nhóm',description:'tối đa 5 người'},{label:'Doanh nghiệp',description:'SSO, hoá đơn VAT'}];
const say=(from,text,extra={})=>messages.push({id:messages.length+1,from,text,created_at:at,...extra});
const me=text=>say('visitor',text),bot=text=>say('agent',text);
const ask=resolution=>{question={item:'r_ask',prompt:'Bạn muốn chuyển sang gói nào?',options:plan,multi:false,...(resolution?{resolution}:{})};say('agent','Bạn muốn chuyển sang gói nào?',{question});if(resolution)question=null;};
const ptr=cls=>pointers.push({item:'p'+pointers.length,class:cls,reply:false,after_message:messages.length});
const states={
 'widget-open':()=>{me('Mình muốn đổi gói');ask();waiting={on:'asker',reason:'question'};state='waiting_input';},
 'widget-answered':()=>{me('Mình muốn đổi gói');ask({outcome:'answered',labels:['Nhóm'],at});me('Nhóm');bot('Đã chuyển sang gói Nhóm từ kỳ thanh toán tới. Bạn muốn thêm thành viên luôn không?');state='completed';},
 'widget-typed':()=>{me('Mình muốn đổi gói');ask({outcome:'answered',at});me('gói nào rẻ nhất mà có hoá đơn?');state='running';},
 'widget-closed':()=>{me('Mình muốn đổi gói');ask({outcome:'closed',at});state='stopped';},
 'widget-refused':()=>{states['widget-open']();refusing=true;},
 'widget-pointer-approval':()=>{me('Hoàn tiền tháng này cho mình được không?');ptr('approval');waiting={on:'team',reason:'approval'};state='waiting_human';},
 'widget-pointer-team':()=>{me('Tài khoản mình bị khoá sau khi đổi email');ptr('team');say('member','Chào bạn, mình đã mở khoá tài khoản, bạn đăng nhập lại thử nhé.',{name:'Long'});state='completed';},
 'widget-not-ready':()=>{me('Cho mình hỏi về API');ptr('not_ready');me('alo?');waiting={on:'team',reason:'not_ready'};state='queued';},
 'widget-unavailable':()=>{me('Cho mình hỏi thêm');ptr('unavailable');state='failed';},
};
states[q.get('state')]?.();
window.fixture={sent:[],draft:'',ready:false};
const config=()=>({name:'Soot',greeting:'Bạn muốn cùng Soot giải quyết việc gì hôm nay?',quick_replies:['Lên kế hoạch cho dự án','Kiểm tra khả năng tiếp cận'],theme:dark?'dark':'light'});
function post(type,extra={}){frame.contentWindow.postMessage({soot_chat:1,type,nonce,...extra},location.origin)}
// One read, as the browser client hands it over: only what is new.
function read(extra={}){post('chat',{chat:{restarted:false,messages:messages.slice(shown),withdrawn:[],state,owner:'agent',progress:progress||undefined,question:question||undefined,waiting:waiting||undefined,pointers,accepted:[],pending:pending||undefined,...extra}});shown=messages.length;}
const reply=text=>{state='completed';bot(text);read();};
function take(m){window.fixture.sent.push(m);me(m.text);post('done',{what:m.type});
if(slow){slow=false;state='running';const since=new Date().toISOString();
// The phases a real run reports: queued, thinking, two lookups, then the reply being written.
[['queued',0],['thinking',0],['working',1],['thinking',1],['working',2],['writing',2]].forEach(([phase,steps],i)=>setTimeout(()=>{progress={phase,steps,since};read();},1500*i));
setTimeout(()=>{progress=null;reply('Gói **Pro** là 150.000₫/tháng, gồm 3 luồng dịch song song.');},9800);}
else if(noReply){noReply=false;state='failed';read();}
else{read();reply('Đã nhận yêu cầu. Mình sẽ giữ các bước rõ ràng và báo lại nếu cần bạn quyết định.');}}
addEventListener('message',e=>{if(e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.soot_chat!==1)return;const m=e.data;
if(m.type==='ready'){post('init',{language:lang,config:config()});post('open');post('layout',{mobile:innerWidth<700});window.fixture.ready=true;read();}
if(m.type==='draft')window.fixture.draft=m.text;
if(m.type==='answer'){window.fixture.answers=(window.fixture.answers||[]).concat([{item:m.item,choices:m.choices}]);const card=messages.find(x=>x.question?.item===m.item);
// The fixture runtime applies the answer, or (state widget-refused) another tab's answer won first.
const labels=refusing?[plan[(m.choices[0]+1)%plan.length].label]:m.choices.map(i=>plan[i].label);card.question={...card.question,resolution:{outcome:'answered',labels,at}};question=null;waiting=null;
setTimeout(()=>{post(...(refusing?['refused',{what:'answer',item:m.item,code:'already_resolved',pending:false}]:['done',{what:'answer',item:m.item}]));if(!refusing){me(labels.join(', '));state='running';}refusing=false;read({messages:[card,...messages.slice(shown)]});},300);}
if(m.type==='send'){if(fail){fail=false;pending=held={id:'x',text:m.text};post('refused',{what:'send',code:'unavailable',pending:true});read();}else take(m);}
if(m.type==='retry'&&held){pending=null;take({...held,type:'retry'});held=null;}
if(m.type==='reset'){messages=[];shown=0;pointers=[];pending=question=waiting=progress=null;state='';post('done',{what:'reset'});}
});
document.getElementById('fail').onclick=()=>{fail=true};
// The next message is answered like a real run: its phases show while it works.
document.getElementById('slow').onclick=()=>{slow=true};
// The run behind the next message ends without a reply: the conversation reads failed.
document.getElementById('nores').onclick=()=>{noReply=true};
document.getElementById('history').onclick=()=>{for(let i=0;i<12;i++)bot('Bước '+(i+1)+': Kiểm tra các trạng thái kết nối, lựa chọn và khôi phục bản nháp. Nội dung dài giúp xác nhận rằng người đọc có thể xem lại lịch sử mà không bị kéo xuống cuối.');read();};
document.getElementById('theme').onclick=()=>{dark=!dark;post('init',{language:lang,config:config()});};
frame.src='/public/widget/frame.html?parent='+encodeURIComponent(location.origin);
</script></html>`;
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(host);return;}
 const name=url.pathname.replace('/public/widget/','');
 if(!files.has(name)){res.writeHead(404);res.end();return;}
 try{const data=await readFile(resolve(assets,name));res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(data);}catch{res.writeHead(404);res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log('Widget fixture: http://127.0.0.1:'+port));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
