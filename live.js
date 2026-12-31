/* live.js（12/31。PC の n06_official.py が書き出す。手で直さない）
   判定・購入・結果・オッズを、サイトの作り直し（1〜2分）を待たずに、GitHub から直接取りに行く。
   ・置き場は main ではなく now という枝。n06 が、PC で変わった数秒後に上げる。中身はサイトの live/ と同じもの
   ・トークン（この端末のブラウザの中だけに残る）があれば、発走の前後は5秒おき。無ければ1時間に60回までなので、判定の前後だけ
   ・取れないときは、今までどおりサイトのファイルを読む */
(()=>{'use strict';
if(window.__lv)return;window.__lv=1;
const HOST=/^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname),REPO=location.pathname.split('/')[1];if(!HOST||!REPO)return;
const kind=typeof refreshBuys==='function'?'nar':typeof refreshLive==='function'?'jra':typeof loadMaru==='function'?'list':'';if(!kind)return;
const p2=n=>String(n).padStart(2,'0'),m0=/(\d{4})(\d{2})(\d{2})_[a-z0-9]+\.html/.exec(location.pathname);
const DAY=kind==='list'?D.date:m0?m0.slice(1,4).join('-'):'',today=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
if(!DAY||DAY!==today())return;                       /* 今日のページだけ */
const API='https://api.github.com/repos/'+HOST[1]+'/'+REPO+'/contents/',real=window.fetch.bind(window),MEM={};
let tok='';try{tok=localStorage.getItem('ghTok')||''}catch(e){}
let bad=false,etag='',okAt=0,lastAt=0,stop=0,rem=null,reset=0,T='',note='',busy=false,ODT='',ODL='',fails=0,first=true;
const live=()=>!!tok&&!bad,J=o=>new Response(JSON.stringify(o),{status:200,headers:{'content-type':'application/json'}}),cr=o=>(o&&(o.created||o.date))||'';
const hm=t=>{const d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())};
const mins=post=>{const a=String(post).split(':').map(Number),n=new Date();return a[0]*60+a[1]-(n.getHours()*60+n.getMinutes()+n.getSeconds()/60)};
const cur=()=>{try{return D.races[CUR]}catch(e){return null}};

/* ページが live/○○.json を読むとき、ここで取れた新しいものを渡す（ページの側は直さなくてよい） */
window.fetch=async function(u,o){let k='';try{const m=/(?:^|\/)live\/([a-z0-9_]+\.json)(?:\?|$)/.exec(typeof u==='string'?u:(u&&u.url)||'');k=m?m[1]:''}catch(e){}
 const x=k&&MEM[k];if(!x)return real(u,o);
 if(Date.now()-okAt<60000&&(k!=='odds_nar.json'||ODT===ODL))return J(x);
 try{const r=await real(u,o);if(!r.ok)return J(x);const j=await r.json();return J(cr(j)>cr(x)?j:x)}catch(e){return J(x)}};

async function api(path,et){const h={Accept:'application/vnd.github.raw+json'};if(live()){h.Authorization='Bearer '+tok;if(et)h['If-None-Match']=et}
 const r=await real(API+path+'?ref=now'+(live()?'':'&t='+Date.now()),{headers:h,cache:'no-store'});
 const a=r.headers.get('x-ratelimit-remaining'),b=r.headers.get('x-ratelimit-reset');if(a!=null)rem=+a;if(b!=null)reset=+b*1000;return r}

/* 次に見に行くまでの秒 */
function near(){if(kind!=='list'){const r=cur();return r?[mins(r.post)]:[]}
 return D.rows.filter(x=>{if(live())return true;const m=maru[key(x.ven,x.R)];return !!(m&&m.bets.length)}).map(x=>mins(x.post))}
function want(){const a=near(),hot=(lo,hi)=>a.some(m=>m>lo&&m<hi);
 if(live())return hot(-4,17)?5:15;
 const fin=hot(1.4,3.2);if(rem!==null&&rem<=5&&reset>Date.now()&&!(fin&&rem>0))return 1e6;
 return fin||hot(4.5,6.5)?15:hot(14,15)?30:300}

async function poll(){if(busy)return;busy=true;lastAt=Date.now();
 try{const r=await api('now.json',etag);fails=0;
  if(r.status===304){okAt=Date.now();note=''}
  else if(r.ok){const e=r.headers.get('etag')||'',j=await r.json();okAt=Date.now();note='';if(first||j.t!==T){await apply(j);first=false}etag=e}
  else if(r.status===401){bad=true;etag='';lastAt=0;note=''}
  else if(r.status===404){stop=Date.now()+60000;note='PC からまだ届いていない'}
  else if(r.status===403||r.status===429){stop=rem===0&&reset>Date.now()?reset+2000:Date.now()+300000;note='GitHub に聞ける回数を使い切った（'+hm(stop)+' に戻る）'}
  else{stop=Date.now()+30000;note='GitHub の応答が '+r.status}}
 catch(e){fails++;stop=Date.now()+Math.min(60,5*fails)*1000;note='GitHub に届かない'}
 finally{busy=false;bar()}}

const rs=(k,v,R)=>((MEM[k]||{}).races||[]).filter(r=>r.venue===v&&(R==null||+r.race_no===R));
function sig(v,R){if(kind==='jra')return JSON.stringify(['buy_jra.json','bought_jra.json','results_jra.json'].map(k=>rs(k,v,R)));
 const w=((MEM['rk_odds_nar.json']||{}).wide||[]).filter(r=>r.venue===v&&(R==null||+r.race_no===R));
 return JSON.stringify(['buy_nar.json','rk_odds_nar.json','bought_nar.json','results_nar.json'].map(k=>rs(k,v,R)).concat([w]))}
function base(v){if(kind==='jra')return JSON.stringify([rs('odds.json',v),((MEM['weight.json']||{}).venues||{})[v],rs('star_jra.json',v)]);
 return JSON.stringify(((MEM['weight_nar.json']||{}).venues||{})[v]||0)}
/* 開いている行と、見ている位置を保って描き直す（見込みの順が変わっても、馬番で合わせる） */
const dk=d=>{const s=d.querySelector('summary'),n=s&&s.querySelector('.no');return d.className.split(' ')[0]+':'+(n?n.textContent:s&&s.firstChild?s.firstChild.textContent:'')};
async function keep(fn){const y=window.scrollY,c=CUR,op={};document.querySelectorAll('#main details').forEach(d=>{op[dk(d)]=d.open});await fn();if(CUR!==c)return;
 document.querySelectorAll('#main details').forEach(d=>{const k=dk(d);if(k in op)d.open=op[k]});window.scrollTo(0,y)}
const flash=e=>{if(e){e.classList.remove('lvf');void e.offsetWidth;e.classList.add('lvf')}};

async function apply(j){if(j.date!==DAY)return;T=j.t||'';const F=j.files||{};
 if(kind==='list'){for(const k in F)MEM[k]=F[k];const h={};document.querySelectorAll('#flow .fr').forEach(e=>{h[e.getAttribute('href')]=e.textContent});
  await Promise.all([loadMaru(),loadRes(),loadBought(),loadRk()]);draw();
  if(!first)document.querySelectorAll('#flow .fr').forEach(e=>{if(h[e.getAttribute('href')]!==e.textContent)flash(e)});return}
 const v=VEN,r=cur(),a=sig(v),a1=r?sig(v,r.R):'',b=base(v);for(const k in F)MEM[k]=F[k];
 let full=base(v)!==b;
 const o=kind==='nar'?(j.odds||{})[v]:null;
 if(o){ODL=o[1];if(ODT!==ODL){const s=/PC (\d\d:\d\d)/.exec(document.getElementById('live-msg').textContent||'');
   if(s&&s[1]===ODL.slice(11,16)&&!MEM['odds_nar.json'])ODT=ODL;                    /* もう同じオッズが出ている */
   else if(live()||near().some(x=>x>0&&x<16)){const q=await api(o[0],'');if(q.ok){MEM['odds_nar.json']=await q.json();ODT=ODL;full=true}}}}
 const ch=sig(v)!==a;
 if(kind==='jra'){if(full||ch)await keep(refreshLive)}
 else if(full)await keep(refreshLive);
 else if(ch){BUY_SIG='';await refreshBuys()}
 if(!first&&r&&r===cur()&&sig(v,r.R)!==a1)flash(document.querySelector('#main .card'))}

/* 画面の上の1行：自動更新のようすと、次の判定までの時間 */
const st=document.createElement('style');st.textContent=`#lvb{display:flex;align-items:center;gap:6px;font-size:12px;line-height:1.4;color:var(--mut,var(--sub));font-variant-numeric:tabular-nums}
.wrap>#lvb{margin-top:-8px}main>#lvb{margin:2px 0 8px}
#lvb .dot{width:8px;height:8px;border-radius:50%;background:#b0b0b0;flex:0 0 auto}#lvb.on .dot{background:#1f9d55}#lvb.ng .dot{background:#d9822b}
#lvb .tx{flex:1 1 auto;min-width:0}#lvb b{color:var(--fg);font-weight:700}#lvb .nw{white-space:nowrap}
#lvb button{flex:0 0 auto;font:600 12px/1.2 inherit;font-family:inherit;color:inherit;background:none;border:0;padding:6px 0 6px 6px;text-decoration:underline;text-underline-offset:2px;cursor:pointer}
#lvs{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.6;color:var(--fg)}main>#lvs{margin-bottom:10px}
#lvs p{margin:0 0 6px}#lvs ol{margin:0 0 8px;padding-left:1.4em}#lvs a{color:inherit;font-weight:700}
#lvs .f{display:flex;gap:6px}#lvs input{flex:1 1 auto;min-width:0;font-size:16px;padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg)}
#lvs .f button{flex:0 0 auto;font:700 13px inherit;font-family:inherit;padding:7px 12px;border-radius:8px;border:1px solid var(--fg);background:var(--fg);color:var(--bg);cursor:pointer}
#lvs .r{margin:8px 0 0;color:var(--mut,var(--sub))}#lvs .d{background:none;border:0;padding:6px 0 0;color:var(--mut,var(--sub));font:inherit;text-decoration:underline;cursor:pointer}
@media (prefers-reduced-motion:no-preference){.lvf{animation:lvf 1.8s ease-out 1}}@keyframes lvf{0%{box-shadow:0 0 0 3px #1f9d55}60%{box-shadow:0 0 0 3px #1f9d5566}100%{box-shadow:0 0 0 3px transparent}}`;document.head.append(st);
const el=document.createElement('div');el.id='lvb';el.innerHTML='<span class="dot"></span><span class="tx"></span><button type="button">設定</button>';
const box=document.createElement('div');box.id='lvs';box.hidden=true;
const at=kind==='list'?document.querySelector('main h1'):document.querySelector('.live');if(!at)return;at.after(el,box);
const STG=[[15,'予告'],[6,'予定'],[3,'最終判定'],[0,'発走']];
function next(){if(kind==='jra')return '';const L=kind==='list'?D.rows.filter(x=>!x.jra):cur()?[cur()]:[];let best=null;
 for(const x of L){const m=mins(x.post);for(const [s,l] of STG){const d=m-s;if(d>0){if(!best||d<best.d)best={d,t:(x.ven?x.ven+x.R+'R ':'')+l};break}}}
 if(kind==='nar'&&cur()){const r=cur(),m=mins(r.post),b=buyOf(r)[0];
  if(m<=6&&m>5&&!(b&&(b.final_w||b.final)))return '　<span class="nw"><b>予定を判定中…</b></span>';
  if(m<=3&&m>1.9&&!rkOf(r)&&!wrOf(r))return '　<span class="nw"><b>最終判定中…</b></span>'}
 if(!best||best.d>90)return '';const s=Math.ceil(best.d*60);return `　<span class="nw">次は${best.t}　<b>あと ${Math.floor(s/60)}:${p2(s%60)}</b></span>`}
function bar(){const w=want(),ok=okAt&&!note;el.className=note?'ng':ok?'on':'';
 el.querySelector('.tx').innerHTML=(note?note+'。1〜2分遅れの更新に切り替え中':!okAt?'自動更新につないでいます…':'<span class="nw">'+(live()?'自動更新 '+w+'秒おき':'自動更新は判定の前後だけ')+'</span>'+(T?'　<span class="nw">最終更新 '+T.slice(11)+'</span>':''))+next()}
function panel(msg){box.innerHTML=`<p><b>自動更新をいつも5秒おきにする</b>（この端末だけ）</p>
<ol><li><a href="https://github.com/settings/tokens/new?description=keiba-sheet" target="_blank" rel="noopener">GitHub のトークンを作るページ</a>を開く</li><li>期限（Expiration）は「No expiration」にし、下のチェックは<b>1つも入れず</b>に「Generate token」</li><li>出てきた ghp_ で始まる文字を写して、ここに貼る</li></ol>
<div class="f"><input type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ghp_…" aria-label="GitHub のトークン"><button type="button">保存</button></div>
<p class="r">${msg||(tok?(bad?'今のトークンは使えません（期限切れか、貼り間違い）。作り直して貼ってください。':'設定済みです。'):'チェックを入れないトークンは、公開されている情報を読むことしかできません。このブラウザの中だけに残ります。')}</p>${tok?'<button type="button" class="d">この端末のトークンを消す</button>':''}`;
 const i=box.querySelector('input'),r=box.querySelector('.r');
 box.querySelector('.f button').onclick=async()=>{const v=i.value.trim();if(!/^(gh[a-z]_|github_pat_)[A-Za-z0-9_]{20,}$/.test(v)){r.textContent='トークンの形ではありません。ghp_ か github_pat_ で始まる文字を、そのまま貼ってください。';return}
  r.textContent='確かめています…';const o=tok,ob=bad;tok=v;bad=false;
  try{const q=await api('now.json','');if(q.status===401){tok=o;bad=ob;r.textContent='GitHub がこのトークンを受け付けませんでした。写し漏れがないか確かめてください。';return}
   try{localStorage.setItem('ghTok',v)}catch(e){}etag='';stop=0;lastAt=0;note='';panel('使えます。発走の前後は5秒おきに更新します。')}
  catch(e){tok=o;bad=ob;r.textContent='GitHub に届きませんでした。電波のよい所でもう一度押してください。'}};
 const d=box.querySelector('.d');if(d)d.onclick=()=>{try{localStorage.removeItem('ghTok')}catch(e){}tok='';bad=false;etag='';panel('消しました。')}}
el.querySelector('button').onclick=()=>{if(box.hidden)panel();box.hidden=!box.hidden};

function tick(){if(document.hidden)return;const n=Date.now();if(!busy&&n>=stop&&n-lastAt>=want()*1000)poll();else bar()}
setInterval(tick,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(live()||Date.now()-lastAt>30000)lastAt=0;tick()}});tick();
})();
