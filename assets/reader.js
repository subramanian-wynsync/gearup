/* GearUp i-Book reader. Book JSON: chapters[{n,title,topics[],mcqs[]}] — unchanged. Extras come from enrich.js (free chapters) or from the book file itself. */
(function(){
const P=new URLSearchParams(location.search), BOOK=(P.get('book')||'biw').toLowerCase().replace(/[^a-z0-9-]/g,''), $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const NAMES={biw:'Body in White',plastics:'Automotive Plastics & Glazing',design:'Automotive Design Interview',fea:'FEA & Simulation Interview',cfd:'The Complete CFD Engineer'};
const LOCK='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 9h10v8H5zM7 9V6a3 3 0 0 1 6 0v3"/></svg>';
let D=null, gu=null, uid=null, SAMPLE=false, ch=0, ob=null, timer=0, view='ch';
// What the reader has done. r: topics read, a: test answers, k: spoken answers (1 knew, 0 revisit), g: figure challenges solved
let S={r:{},a:{},k:{},g:{},at:0,tp:0};
const E=(window.GU_ENRICH||{})[BOOK]||{};
const num=c=>{ const m=String(c.title||'').match(/^chapter\s+(\d+)/i); return m?+m[1]:/^(preface|how to|introduction|foreword|about|appendix)/i.test(c.title||'')?0:+c.n||0; };
const short=c=>String(c.title||'').replace(/^chapter\s+\d+\s*[—–:-]\s*/i,'');
const mcqs=c=>c.mcqs&&c.mcqs.length?c.mcqs:((E.quiz||{})[num(c)]||[]);
const key=(i,j)=>i+'.'+j;
const free=()=>D.chapters.map((c,i)=>i).filter(i=>!D.chapters[i].locked);
const readIn=i=>D.chapters[i].topics.filter((t,j)=>S.r[key(i,j)]).length;
const testDone=i=>mcqs(D.chapters[i]).every((m,q)=>S.a[key(i,q)]!=null);
const chDone=i=>{ const c=D.chapters[i]; return !c.locked&&c.topics.length>0&&readIn(i)===c.topics.length&&testDone(i); };
const chPct=i=>{ const c=D.chapters[i], n=c.topics.length+mcqs(c).length; return n?Math.round(100*(readIn(i)+mcqs(c).filter((m,q)=>S.a[key(i,q)]!=null).length)/n):0; };
const points=()=>{ let p=0; Object.keys(S.a).forEach(k=>{ const [i,q]=k.split('.').map(Number), c=D.chapters[i], m=c&&!c.locked&&mcqs(c)[q]; if(m&&m.correct===S.a[k]) p+=10; }); return p+5*Object.keys(S.g).length; };
const pct=()=>Math.round(100*free().filter(chDone).length/D.chapters.length);

/* ---------- saving ---------- */
function merge(o){ if(!o)return; for(const k of['r','a','k','g']) S[k]=Object.assign({},o[k]||{},S[k]); if((o.t||0)>(S.t||0)){ S.at=o.at||0; S.tp=o.tp||0; } }
function save(){ S.t=Date.now(); ls.set('gu_s_'+(uid||'x')+'_'+BOOK,JSON.stringify(S)); paint(); clearTimeout(timer); timer=setTimeout(push,1500); }
async function push(){ if(!gu||!uid)return; const F0=free(), f=F0.some(i=>num(D.chapters[i]))?F0.filter(i=>num(D.chapters[i])):F0, c=D.chapters[S.at]||{}, nx=D.chapters.find(x=>x.locked);
  const data={...S,sample:SAMPLE,freeDone:f.filter(chDone).length,freeTotal:f.length,topicsRead:Object.keys(S.r).length,where:String((c.topics&&c.topics[S.tp]||{}).title||c.title||'').slice(0,120),next:nx?String(nx.title).slice(0,120):''};
  const row={user_id:uid,book_id:BOOK,chapter:num(c)||1,pct:pct(),updated_at:new Date().toISOString()};
  try{ const r=await gu.sb.from('progress').upsert({...row,data},{onConflict:'user_id,book_id'}); if(r.error) await gu.sb.from('progress').upsert(row,{onConflict:'user_id,book_id'}); }catch(e){} }
addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'&&timer){ clearTimeout(timer); timer=0; push(); } });

/* ---------- content ---------- */
function blocks(l){ return (l||[]).map(b=>{ let k='p',v=b; if(Array.isArray(b)){k=b[0];v=b[1];}
  if(k==='h') return '<h4>'+esc(v)+'</h4>'; if(k==='f') return '<div class="fm">'+esc(v)+'</div>'; if(k==='ul') return '<ul>'+[].concat(v).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
  if(k==='img') return fig(v,b[2]); if(k==='table') return Array.isArray(v)&&v.length?'<div class="tw" tabindex="0"><table>'+v.map((r,i)=>'<tr>'+(r||[]).map(c=>i?'<td>'+esc(c)+'</td>':'<th scope="col">'+esc(c)+'</th>').join('')+'</tr>').join('')+'</table></div>':'';
  return '<p>'+esc(v)+'</p>'; }).join(''); }
const fig=(src,cap)=>'<figure class="fig"><img src="'+esc(src)+'" alt="'+esc(cap||'Figure from the book')+'" loading="lazy">'+(cap?'<figcaption>'+esc(cap)+'</figcaption>':'')+'</figure>';
const rows=(h,l)=>l&&l.length?'<div class="box"><h3>'+h+'</h3>'+l.map(x=>'<div class="rw">'+(Array.isArray(x)?'<b>'+esc(x[0])+'.</b> '+esc(x[1]||''):esc(x))+'</div>').join('')+'</div>':'';
function say(l,i,j,head){ return l&&l.length?'<div class="say"><h3>'+(head||'Say it out loud')+'</h3><p>Answer as if the panel were in front of you, then compare.</p>'+l.map((x,q)=>card(x,i,j,q)).join('')+'</div>':''; }
function card(x,i,j,q){ const id=i+'.'+j+'.'+q, k=S.k[id]; return '<div class="qa" data-qa="'+id+'"><div class="q">'+esc(x[0])+'</div>'+(k==null?'<div class="act"><button class="sb" data-show>Show the answer</button></div>':'')+'<div class="a"'+(k==null?' hidden':'')+'>'+esc(x[1])+'<div class="act"><button class="sb" data-k="1" aria-pressed="'+(k===1)+'">I had it</button><button class="sb" data-k="0" aria-pressed="'+(k===0)+'">Revisit later</button></div></div></div>'; }
const figsFor=(c,t)=>(t.fig?[].concat(t.fig):[]).concat((E.figs||[]).filter(f=>f[0]===num(c)&&f[1].test(t.title||'')).map(f=>f[2]));
const isQs=t=>/^(\d+\.\d+\s+)?questions a young/i.test(t.title||'');
const answersFor=(c,t)=>isQs(t)?(t.answers||(E.answers||{})[num(c)]):null;
const qaOf=(c,t)=>answersFor(c,t)||t.qa||[];
function topic(c,t,i,j){ let h='<section class="tp" id="t'+j+'" data-j="'+j+'"><h2>'+esc(t.title)+'</h2>'; if(t.subtitle) h+='<p class="st">'+esc(t.subtitle)+'</p>';
  const an=answersFor(c,t);
  if(an){ h+=say(an,i,j,'Your turn'); const x=(t.concept||[]).map(b=>Array.isArray(b)?b[1]:b).filter(v=>/^cross-references/i.test(v)); h+=x.map(v=>'<p>'+esc(v)+'</p>').join(''); return h+'</section>'; }
  const im=t.illus||(t.hero&&D.images&&D.images[t.hero]); const fs=figsFor(c,t), con=t.concept||[];
  h+=blocks(con.slice(0,1)); if(im) h+=fig(im,''); h+=fs.map(n=>'<div data-fig="'+n+'"></div>').join(''); h+=blocks(con.slice(1));
  (t.diagrams||[]).forEach(d=>{ const s=D.diagrams&&D.diagrams[d[0]]; if(s) h+='<figure class="fig">'+s+(d[1]?'<figcaption>'+esc(d[1])+'</figcaption>':'')+'</figure>'; });
  if(t.why&&t.why.length) h+='<div class="box"><h3>Why it matters</h3>'+blocks(t.why)+'</div>'; h+=rows('Where it is used',t.usecases)+rows('You already know this from',t.everyday);
  if(t.tip) h+='<div class="tip"><b>From the design office.</b> '+esc(t.tip)+'</div>';
  return h+say(t.qa,i,j)+'</section>'; }
function test(c,i){ const m=mcqs(c); return m.length?'<section class="test" id="test"><h2>Chapter test</h2><p class="hs">'+m.length+' questions, 10 points each. You see why straight away.</p>'+m.map((x,q)=>mq(x,i,q)).join('')+'</section>':''; }
function mq(x,i,q){ const a=S.a[key(i,q)], on=a!=null, ok=a===x.correct; return '<div class="mq" data-mq="'+q+'"><p class="q">'+(q+1)+'. '+esc(x.q)+'</p>'+x.options.map((o,k)=>'<button class="op'+(on&&k===x.correct?' y':on&&k===a?' n':'')+'" data-o="'+k+'"'+(on?' disabled':'')+'>'+esc(o)+'</button>').join('')+(on?'<div class="fb"><img src="assets/mechanic-'+(ok?'happy':'thinking')+'.jpg" alt=""><p><b>'+(ok?'Right.':'Not this time.')+'</b> '+esc(x.exp||'')+'</p></div>':'')+'</div>'; }
const price=()=>window.GU_PRICING&&GU_PRICING.price(BOOK)?GU_PRICING.fmt(GU_PRICING.price(BOOK)):'';
const buy=()=>'portal.html?buy='+encodeURIComponent(BOOK);
function offer(head,text,from){ const L=D.chapters.filter(c=>c.locked), sh=(from!=null?D.chapters.slice(from).filter(c=>c.locked):L).slice(0,6); return '<section class="end"><h2>'+head+'</h2><p>'+text+'</p><ul>'+sh.map(c=>'<li>'+esc(c.title)+'</li>').join('')+'</ul><p>'+(L.length>6?L.filter(num).length+' more chapters'+(L.some(c=>!num(c))?', plus the appendices':'')+'. ':'')+'One payment, no subscription, yours to keep.</p><div class="gos"><a class="go" href="'+buy()+'">Get the whole book'+(price()?', '+price():'')+'</a><a class="go l" href="portal.html">Try another i-Book free</a></div></section>'; }
function ending(i){ const c=D.chapters[i], F=free(), last=i===F[F.length-1], n=D.chapters[i+1]; let h='';
  if(SAMPLE&&last) h=offer('That was the last free chapter.','You have the start of the story. Next in the book: '+esc((n||{}).title||'')+'. Your points and your place come with you.',i+1);
  h+='<nav class="nx" aria-label="Chapters">'+(i>0?'<button class="go l" data-go="'+(i-1)+'">Back</button>':'<span></span>')+(n&&!(SAMPLE&&last)?'<button class="go" data-go="'+(i+1)+'">Next: '+esc(short(n))+'</button>':'')+'</nav>'; return h; }

function open(i,j,keep){ ch=i; view='ch'; const c=D.chapters[i], m=$('main'); if(ob) ob.disconnect();
  if(c.locked){ m.innerHTML='<header class="hd"><p>'+(num(c)?'Chapter '+num(c)+', in':'In')+' the full book</p><h1>'+esc(short(c))+'</h1></header>'+offer('This chapter opens with the book.','Finish your free chapters first if you like. They stay open for good.',i)+'<nav class="nx"><button class="go l" data-go="'+free().slice(-1)[0]+'">Back to my free chapters</button></nav>'; rail(); scrollTo(0,0); $('.rail').classList.remove('on'); return; }
  const nF=c.topics.reduce((a,t)=>a+figsFor(c,t).length,0), w=c.topics.reduce((a,t)=>a+JSON.stringify([t.concept,t.why,t.qa]).replace(/data:image[^"]+/g,'').split(/\s+/).length,0);
  m.innerHTML='<header class="hd"><p>'+(num(c)?'Chapter '+num(c)+(SAMPLE?', free':''):'Before you start')+'</p><h1>'+esc(short(c))+'</h1><p class="in">About '+Math.max(2,Math.round(w/210))+' minutes'+(nF?', '+nF+' working figure'+(nF>1?'s':'')+' to play with':'')+(mcqs(c).length?', '+mcqs(c).length+' test questions':'')+'.</p></header>'+c.topics.map((t,k)=>topic(c,t,i,k)).join('')+test(c,i)+ending(i);
  $$('[data-fig]',m).forEach(el=>{ const n=el.dataset.fig; GU_FIG.mount(el,n,{done:!!S.g[n],onGoal:x=>{ S.g[x]=1; save(); toast('Challenge solved, +5'); bump(); }}); });
  S.at=i; S.tp=j||0; rail(); $('.rail').classList.remove('on'); $('#menu').setAttribute('aria-expanded','false');
  // a topic counts as read once its end has been on screen
  ob=new IntersectionObserver(es=>es.forEach(e=>{ if(!e.isIntersecting)return; const k=+e.target.dataset.end, was=chDone(i); S.tp=k; if(!S.r[key(i,k)]){ S.r[key(i,k)]=1; save(); if(!was&&chDone(i)) toast('Chapter finished'); } $$('.tl a').forEach(a=>a.classList.toggle('now',+a.dataset.j===k)); }),{rootMargin:'0px 0px -12% 0px'});
  $$('.tp',m).forEach(s=>{ const z=document.createElement('div'); z.dataset.end=s.dataset.j; z.style.height='1px'; s.append(z); ob.observe(z); });
  if(!keep){ const go=j?$('#t'+j):null; go?go.scrollIntoView():scrollTo(0,0); }
  ls.set('gu_s_'+(uid||'x')+'_'+BOOK,JSON.stringify(S)); }

function revisit(){ view='rev'; if(ob) ob.disconnect(); const l=[]; Object.keys(S.k).filter(k=>S.k[k]===0).forEach(k=>{ const [i,j,q]=k.split('.').map(Number), c=D.chapters[i], t=c&&!c.locked&&c.topics[j], x=t&&qaOf(c,t)[q]; if(x) l.push([x,i,j,q,c]); });
  $('main').innerHTML='<header class="hd"><p>Your list</p><h1>Questions to revisit</h1><p class="in">'+(l.length?'Mark one “I had it” and it leaves this list next time.':'Nothing here yet. Choose “Revisit later” under any answer and it will wait for you here.')+'</p></header>'+l.map(a=>card(a[0],a[1],a[2],a[3])).join('')+'<nav class="nx"><button class="go" data-go="'+ch+'">Back to the chapter</button></nav>'; $('.rail').classList.remove('on'); scrollTo(0,0); }

function rail(){ const nrev=Object.values(S.k).filter(v=>v===0).length, F=free(), dn=F.filter(chDone).length;
  $('.rail').innerHTML='<p class="sum">'+(SAMPLE?'<b>'+dn+' of '+F.length+'</b> free parts finished':'<b>'+dn+' of '+D.chapters.length+'</b> parts finished')+'</p>'+D.chapters.map((c,i)=>{ const d=chDone(i); return '<button class="ch'+(d?' done':'')+(c.locked?' lock':'')+'" data-go="'+i+'" aria-current="'+(i===ch)+'" style="--p:'+(c.locked?0:chPct(i))+'"><span class="m">'+(c.locked?LOCK:'<i>'+(d?'✓':num(c)||'')+'</i>')+'</span><span>'+esc(short(c))+(c.locked?'<span class="vh" hidden> locked</span>':'')+'</span></button>'+(i===ch&&!c.locked?'<ul class="tl">'+c.topics.map((t,j)=>'<li><a href="#t'+j+'" data-j="'+j+'" class="'+(S.r[key(i,j)]?'r':'')+'">'+esc(String(t.title).replace(/^\d+\.\d+\s+/,'').replace(/^Questions a Young.*/,'Questions for you'))+'</a></li>').join('')+(mcqs(c).length?'<li><a href="#test" class="'+(testDone(i)?'r':'')+'">Chapter test</a></li>':'')+'</ul>':''); }).join('')+'<button class="rev" data-rev>Questions to revisit ('+nrev+')</button>'; paint(); }
function paint(){ $('#pts').textContent=points(); const F=free(); $('.track').style.transform='scaleX('+(F.reduce((a,i)=>a+chPct(i),0)/F.length/100)+')'; const c=D.chapters[ch]; if(!c||c.locked)return; const b=$('.ch[aria-current=true]'); if(b){ const d=chDone(ch); b.style.setProperty('--p',chPct(ch)); if(d!==b.classList.contains('done')) return rail(); } $$('.tl a[data-j]').forEach(a=>a.classList.toggle('r',!!S.r[key(ch,+a.dataset.j)])); }
function bump(){ const p=$('.pts'); p.classList.remove('up'); void p.offsetWidth; p.classList.add('up'); }
let tt; function toast(s){ const t=$('#toast'); t.textContent=s; t.classList.add('on'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('on'),2600); }
function theme(v){ document.documentElement.dataset.theme=v; ls.set('gu_theme',v); $('#theme').setAttribute('aria-label',v==='dark'?'Switch to light pages':'Switch to dark pages'); GU_FIG.recolour(); }
function size(v){ document.documentElement.style.setProperty('--fs',v+'px'); ls.set('gu_fs',v); }

document.addEventListener('click',e=>{ const b=e.target.closest('button,a,img'); if(!b)return;
  if(b.dataset.go!=null&&b.dataset.go!=='') return open(+b.dataset.go);
  if(b.hasAttribute('data-rev')) return revisit();
  if(b.id==='menu'){ const on=$('.rail').classList.toggle('on'); b.setAttribute('aria-expanded',on); return; }
  if(b.id==='theme') return theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
  if(b.id==='aa'){ const o=[17,18,20,22], c=+(ls.get('gu_fs')||18); size(o[(o.indexOf(c)+1)%4]); return toast('Text size '+(ls.get('gu_fs')||'')); }
  if(b.closest('.tl')) $('.rail').classList.remove('on');
  const q=b.closest('.qa'); if(q){ if(b.hasAttribute('data-show')){ b.parentElement.remove(); $('.a',q).hidden=false; $('[data-k]',q).focus({preventScroll:true}); return; } if(b.dataset.k){ S.k[q.dataset.qa]=+b.dataset.k; $$('[data-k]',q).forEach(x=>x.setAttribute('aria-pressed',x===b)); save(); const r=$('.rev'); if(r) r.textContent='Questions to revisit ('+Object.values(S.k).filter(v=>v===0).length+')'; } return; }
  const m=b.closest('.mq'); if(m&&b.dataset.o!=null){ const n=+m.dataset.mq, x=mcqs(D.chapters[ch])[n], was=chDone(ch); S.a[key(ch,n)]=+b.dataset.o; m.outerHTML=mq(x,ch,n); if(+b.dataset.o===x.correct) bump(); save(); if(testDone(ch)){ $$('.tl a:not([data-j])').forEach(a=>a.classList.add('r')); if(!was&&chDone(ch)) toast('Chapter finished'); } return; }
  if(b.tagName==='IMG'&&b.closest('.fig')){ const z=$('#zoom'); z.innerHTML='<img src="'+b.src+'" alt="'+esc(b.alt)+'">'; z.showModal(); }
  else if(b.closest('#zoom')) $('#zoom').close(); });

/* ---------- loading ---------- */
const CACHE_V=1, BOOK_V={design:2,fea:2,plastics:2,biw:2}, ver=BOOK_V[BOOK]||CACHE_V; // raise a book's number when its file is replaced
const idb=()=>new Promise((y,n)=>{ try{ const q=indexedDB.open('gearup-books',1); q.onupgradeneeded=()=>q.result.createObjectStore('books'); q.onsuccess=()=>y(q.result); q.onerror=()=>n(q.error); }catch(e){n(e)} });
async function cached(){ try{ const d=await idb(); return await new Promise(y=>{ const q=d.transaction('books').objectStore('books').get('b:'+BOOK); q.onsuccess=()=>y(q.result&&q.result._v===ver?q.result.data:null); q.onerror=()=>y(null); }); }catch(e){ return null; } }
async function keep(x){ try{ const d=await idb(); d.transaction('books','readwrite').objectStore('books').put({_v:ver,at:Date.now(),data:x},'b:'+BOOK); }catch(e){} }
async function load(sample){ const r=await fetch('/api/book-data?book='+encodeURIComponent(BOOK)+(sample?'&sample=1':''),{headers:{Authorization:'Bearer '+await gu.token()}}), m=await r.json(); if(!m.url) throw new Error(m.error||'no data'); return (await fetch(m.url)).json(); }
async function boot(){ theme(ls.get('gu_theme')||'light'); size(+(ls.get('gu_fs')||18)); let old=null;
  if(window.GU_PREVIEW){ D=GU_PREVIEW.books[BOOK]||Object.values(GU_PREVIEW.books)[0]; SAMPLE=true; }
  else { gu=GearUpAuth(GEARUP_CONFIG.SUPABASE_URL,GEARUP_CONFIG.SUPABASE_ANON_KEY); let u=null; try{u=await gu.getUser()}catch(e){} if(!u){ location.href='register.html?next='+encodeURIComponent('reader.html?book='+BOOK); return; } uid=u.id; try{await gu.claimSession()}catch(e){}
    let own=[]; try{own=await gu.ownedBooks()}catch(e){} SAMPLE=!own.includes(BOOK); $('#gate').textContent=SAMPLE?'Opening your free chapters…':'Opening your book…';
    try{ D=SAMPLE?null:P.get('fresh')==='1'?null:await cached(); if(!D){ D=await load(SAMPLE); if(!SAMPLE) keep(D); } }catch(e){ $('#gate').innerHTML='<p>The book did not load. Check your connection, then try again.</p><p style="margin-top:16px"><a class="go" href="'+esc(location.href)+'">Try again</a> <a class="go l" href="portal.html">My i-Books</a></p>'; return; }
    try{ old=(await gu.getProgress()).find(p=>p.book_id===BOOK); }catch(e){} }
  D.chapters.forEach(c=>{ c.topics=c.topics||[]; });
  try{ S=Object.assign(S,JSON.parse(ls.get('gu_s_'+(uid||'x')+'_'+BOOK)||'{}')); }catch(e){}
  if(old&&old.data&&old.data.r) merge(old.data); else if(old&&old.pct&&!Object.keys(S.r).length){ for(let i=0;i<Math.round(old.pct/100*D.chapters.length);i++) D.chapters[i].topics.forEach((t,j)=>S.r[key(i,j)]=1); }
  $('.bt').textContent=(D.title||NAMES[BOOK]||'').replace(/ — .*/,''); document.title=(NAMES[BOOK]||D.title)+' | GearUp'; $('#gate').hidden=true; $('#app').hidden=false;
  let i=Math.min(S.at||0,D.chapters.length-1); if(D.chapters[i].locked) i=0; const fresh=!Object.keys(S.r).length; if(fresh){ const f=D.chapters.findIndex(c=>num(c)===1&&!c.locked); i=f>0?f:0; } if(P.get('ch')){ const f=D.chapters.findIndex(c=>num(c)===+P.get('ch')); if(f>=0)i=f; }
  open(i,fresh||P.get('ch')?0:S.tp); }
document.addEventListener('DOMContentLoaded',boot);
if('serviceWorker' in navigator&&!window.GU_PREVIEW) addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
})();
