const QUOTES=[["Subramanian's design and GD&T coursework was the base of everything. It took me from mechanical projects into the automotive industry, then to leading a team delivering components to an OEM. That team-lead experience is what opened my path to project management at CGI.", "Joel John Varghese", "Operations · Project Management, CGI"], ["I was lucky to have him as a mentor. The BIW, plastics, GD&T and FEA coursework gave me my start: captaining Team Wonders at the NEI IDEA Factory (S06), three years with SAEINDIA at BIT Sindri, and on to Assistant Manager at L&T. I still wish him every Teachers' Day on September 5th.", "Souvik Shantikari", "Assistant Manager, L&T Energy Hydrocarbon"], ["Without the BIW, plastics and GD&T basics I learned from him, with live projects and all, I would never have worked at Ford, PSA and Renault, or be leading BIW closures for a new Mahindra vehicle program today. The books carry the coursework's essence without losing anything.", "Rajesh Deva C", "BIW Closures Design Lead, Mahindra & Mahindra"], ["I always used to say I was weak in thermodynamics. He taught me from the basics, entropy and the laws, all the way to how a frontal crash or the aerodynamics of a car actually behaves. That clarity is what I work with every day.", "Karthi R", "Engineer, Renault"], ["I moved from mechanical engineering into SaaS customer success, and the engineering rigour I built under him transfers to everything, including how I use AI tools today. Good fundamentals travel with you wherever you go.", "Srinivasan Mohan", "Senior Customer Success Manager, Gigamon"]];
const QUIZ=[{"book": "CFD", "q": "How many independent components does the symmetric stress tensor have in 3D?", "options": ["3", "6", "9", "1"], "correct": 1, "exp": "A second-order tensor has 9 components (3×3), but symmetry (τij = τji) leaves only 6 independent."}, {"book": "CFD", "q": "What does the Reynolds number physically represent?", "options": ["Ratio of inertial to viscous forces", "Ratio of pressure to gravity forces", "Ratio of heat to mass transfer", "Ratio of lift to drag"], "correct": 0, "exp": "Re = ρUL/μ compares inertial forces to viscous forces, it's what predicts laminar vs turbulent flow."}, {"book": "FEA", "q": "Refining the mesh near a stress concentration mainly achieves what?", "options": ["Lower accuracy", "Better capture of steep stress gradients", "A stiffer model", "Fewer degrees of freedom"], "correct": 1, "exp": "Where stress gradients are steep, more elements resolve the peak stress far more accurately."}, {"book": "FEA", "q": "What is a degree of freedom (DOF) in FEA?", "options": ["A material property", "An independent displacement or rotation a node can undergo", "A type of element", "A boundary condition"], "correct": 1, "exp": "A DOF is an independent motion, translation or rotation, available at a node; elements connect them."}];

const $=id=>document.getElementById(id), esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const BOOKS=[['biw','Body in White','40 chapters'],['plastics','Automotive Plastics & Glazing','40 chapters'],['design','Cracking the Automotive Design Interview','15 chapters'],['fea','Cracking the FEA & Simulation Interview','13 chapters'],['cfd','The Complete CFD Engineer','21 chapters']];
const IDS=BOOKS.map(b=>b[0]);

/* ---------- the set: what is picked, what it costs ---------- */
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const SET=new Set((store.get('gu_set')||'').split(',').filter(x=>IDS.includes(x)));
$('shelf').innerHTML=BOOKS.map(([id,t,m])=>`<div class="bk" data-id="${id}"><button class="cov" data-add="${id}" aria-pressed="false" aria-label="Add ${esc(t)}"><img src="covers/${id}.jpg" alt="" width="800" height="1200" loading="lazy"></button><h3>${esc(t)}</h3><div class="p"><b data-price="${id}"></b><span>${m}</span></div><a href="reader.html?book=${id}">2 free chapters</a></div>`).join('');
function paint(){
  const P=GU_PRICING, n=SET.size, q=P.quote([...SET]), all=P.quote(IDS);
  document.querySelectorAll('[data-price]').forEach(e=>e.textContent=P.fmt(P.price(e.dataset.price)));
  document.querySelectorAll('[data-add]').forEach(b=>{const on=SET.has(b.dataset.add);b.setAttribute('aria-pressed',on);if(!b.classList.contains('cov'))b.textContent=on?'In my set':'Add to my set';});
  document.querySelectorAll('.bk').forEach(b=>b.classList.toggle('on',SET.has(b.dataset.id)));
  document.querySelectorAll('#steps li').forEach((l,i)=>l.classList.toggle('on',i<n));
  document.querySelectorAll('[data-cur]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cur===P.currency));
  $('count').textContent=n?`${n} of 5 books picked`:'No books picked yet';
  const s=n?q:all; $('tot').textContent=P.fmt(s.total);
  $('was').textContent=n?(s.saved?`${P.fmt(s.sum)} minus ${Math.round(s.discount*100)}%`:'Your total'):`All five, ${P.fmt(s.sum)} minus 30%`;
  $('pay').textContent=n?`Pay ${P.fmt(q.total)}`:'Take all five';
  const p=$('pill'); p.textContent=n?`${n} book${n>1?'s':''}, ${P.fmt(q.total)}`:'Start free'; p.href=n?'#books':'register.html';
  store.set('gu_set',[...SET].join(','));
}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-add]'); if(a){const id=a.dataset.add;SET.has(id)?SET.delete(id):SET.add(id);$('payErr').textContent='';paint();}
  const y=e.target.closest('[data-layer]'); if(y){document.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',b===y));stage&&stage.layer(+y.dataset.layer);}
  const c=e.target.closest('[data-cur]'); if(c){GU_PRICING.setCurrency(c.dataset.cur);paint();}
  const w=e.target.closest('[data-wl]'); if(w){$('wlb').value=w.dataset.wl;$('waitlist').scrollIntoView({behavior:still?'auto':'smooth',block:'center'});$('wle').focus({preventScroll:true});}
});
$('pay').onclick=async()=>{
  if(!SET.size){IDS.forEach(i=>SET.add(i));paint();return;}
  const b=$('pay'),shown=GU_PRICING.quote([...SET]).total;b.disabled=true;b.textContent='Opening Stripe…';$('payErr').textContent='';
  try{
    const h={'Content-Type':'application/json'};
    try{const k=Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k));const t=k&&JSON.parse(localStorage.getItem(k));if(t&&t.access_token&&t.expires_at*1000>Date.now())h.Authorization='Bearer '+t.access_token;}catch(e){}
    const r=await fetch('/api/create-checkout-session',{method:'POST',headers:h,body:JSON.stringify({items:[...SET],currency:GU_PRICING.currency,shown})});
    const d=await r.json().catch(()=>({}));if(!r.ok||!d.url)throw new Error(d.error||'Stripe did not open. Try again in a moment.');location.href=d.url;
  }catch(e){$('payErr').textContent=e.message;b.disabled=false;paint();}
};
addEventListener('pageshow',()=>{$('pay').disabled=false;paint();});
GU_PRICING.ready.then(paint);paint();

/* ---------- quiz ---------- */
let qi=0,pts=0;
const say=(m,t)=>{$('mimg').src=`assets/mechanic-${m}.jpg`;$('msay').textContent=t;};
function ask(){const q=QUIZ[qi];$('qq').textContent=q.q;$('why').innerHTML='';$('score').textContent=`Question ${qi+1} of ${QUIZ.length}, ${pts} points`;
  $('opts').innerHTML=q.options.map((o,i)=>`<button data-o="${i}">${esc(o)}</button>`).join('');}
$('opts').onclick=e=>{const b=e.target.closest('[data-o]');if(!b||b.disabled)return;const q=QUIZ[qi],i=+b.dataset.o,ok=i===q.correct;
  [...$('opts').children].forEach((x,k)=>{x.disabled=true;if(k===q.correct)x.classList.add('ok');else if(k===i)x.classList.add('no');});
  if(ok)pts+=10;say(ok?'happy':'thinking',ok?['Right. Now say why.','Good. That one trips people up.','Exactly right.','You have done this before.'][qi]:'Not that one. Read the reason, it sticks better.');
  $('score').textContent=`Question ${qi+1} of ${QUIZ.length}, ${pts} points`;const lastQ=qi===QUIZ.length-1;
  $('why').innerHTML=`<p>${esc(q.exp)}</p>`+(lastQ?'<a class="btn" href="register.html">Read the chapters behind these</a>':'<button class="btn" id="nq">Next question</button>');
  if(!lastQ)$('nq').onclick=()=>{qi++;say('confident','Next one.');ask();};else say(pts>=30?'happy':'confident',`${pts} out of 40. ${pts>=30?'You are ready for harder ones.':'Chapter one is free. Start there.'}`);};
ask();

/* ---------- pages, quotes, waitlist ---------- */
const SH=[['biw','Body in White','Chapter 26 of Body in White, showing an exploded view of a steel hood'],['plastics','Plastics and glazing','Chapter 20 of Plastics and Glazing, showing the anatomy of an instrument panel'],['design','Design interviews','A thermodynamics topic with an entropy figure'],['fea','FEA interviews','The difference between stress and strain, drawn'],['cfd','CFD','Interview questions and answers in the CFD book'],['quiz','A chapter test','A chapter test with a correct answer explained']];
$('tabs').innerHTML=SH.map((s,i)=>`<button role="tab" aria-selected="${!i}" data-s="${i}">${s[1]}</button>`).join('');$('shot').alt=SH[0][2];
$('tabs').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;[...$('tabs').children].forEach(x=>x.setAttribute('aria-selected',x===b));const s=SH[b.dataset.s];$('shot').src=`snapshots/${s[0]}.jpg`;$('shot').alt=s[2];};
$('who').innerHTML=QUOTES.map((q,i)=>`<button data-q="${i}" aria-pressed="${!i}"><b>${esc(q[1])}</b>${esc(q[2])}</button>`).join('');$('quote').textContent='“'+QUOTES[0][0]+'”';
$('who').onclick=e=>{const b=e.target.closest('[data-q]');if(!b)return;[...$('who').children].forEach(x=>x.setAttribute('aria-pressed',x===b));$('quote').textContent='“'+QUOTES[b.dataset.q][0]+'”';};
$('wlf').onsubmit=async e=>{e.preventDefault();const n=$('wln'),em=$('wle').value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){n.textContent='Enter an email address like name@example.com.';return;}
  if(!$('wlo').checked){n.textContent='Tick the box so we are allowed to email you.';return;}
  $('wlg').disabled=true;n.textContent='Adding you…';
  try{const r=await fetch('/api/coach-b2b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'waitlist',email:em,branch:$('wlb').value,consent:true})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'That did not go through. Try again.');n.textContent='You are on the list. We will email you at launch.';}
  catch(x){n.textContent=x.message;}$('wlg').disabled=false;};

/* ---------- oscilloscope: a CAN frame decoding itself ---------- */
(function(){const c=$('scope'),x=c.getContext('2d');let on=false,W,H,t=0;
  const bits='0101100011010111001011010001110101100101'.split('').map(Number);
  function fit(){const d=Math.min(2,devicePixelRatio||1);W=c.clientWidth;H=c.clientHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0);}
  function draw(){x.clearRect(0,0,W,H);x.strokeStyle='#16304A';x.lineWidth=1;for(let i=0;i<=W;i+=45){x.beginPath();x.moveTo(i+.5,0);x.lineTo(i+.5,H);x.stroke();}for(let j=0;j<=H;j+=45){x.beginPath();x.moveTo(0,j+.5);x.lineTo(W,j+.5);x.stroke();}
    const B=34;[['#FFB21E',H*.32,-1],['#8FD3FF',H*.68,1]].forEach(([col,y,s])=>{x.strokeStyle=col;x.lineWidth=2.5;x.beginPath();for(let i=0;i<=W;i+=1.5){const p=(i+t*60)/B,k=Math.floor(p),f=p-k,a=bits[k%40],b=bits[(k+1)%40];let v=a+(b-a)*(f>.88?(f-.88)/.12:0);if(a!==bits[(k+39)%40])v+=Math.exp(-f*13)*Math.cos(f*52)*.16*(a?1:-1);const yy=y+s*(v*42-10);i?x.lineTo(i,yy):x.moveTo(i,yy);}x.stroke();});}
  fit();draw();addEventListener('resize',()=>{fit();draw();});if(still)return;
  new IntersectionObserver(e=>{const v=e[0].isIntersecting;if(v&&!on){on=true;let l=performance.now();(function f(n){if(!on)return;t+=(n-l)/1000;l=n;draw();requestAnimationFrame(f);})(l);}else if(!v)on=false;}).observe(c);})();
/* ---------- code typing itself ---------- */
(function(){const src=['# torque at the wheel','<i>def</i> wheel_torque(engine_nm, gear, final):','    <i>return</i> engine_nm * gear * final','','print(wheel_torque(250, 3.5, 3.9))','<u>3412.5</u>'];const el=$('code');
  if(still){el.innerHTML=src.join('\n');return;}let run=false;
  new IntersectionObserver(e=>{if(!e[0].isIntersecting||run)return;run=true;const flat=src.join('\n');let i=0;const iv=setInterval(()=>{i++;while(flat[i-1]==='<'){i=flat.indexOf('>',i)+2;}el.innerHTML=flat.slice(0,i);if(i>=flat.length)clearInterval(iv);},34);},{threshold:.4}).observe(el);})();

/* ---------- the stage ---------- */
const story=$('story'),acts=[...document.querySelectorAll('.act')],topbar=$('top');let stage=null;
function where(){const y=scrollY,vh=innerHeight;let p=0;acts.forEach((a,i)=>{const t=a.offsetTop+story.offsetTop,h=a.offsetHeight;if(y>=t-1){const hold=Math.max(0,h-vh)*.92,f=(y-t-hold)/(h-hold);p=i+Math.min(1,Math.max(0,f));}});return Math.min(p,acts.length-1);}
function onScroll(){const p=where(),past=scrollY>story.offsetTop+story.offsetHeight-innerHeight*.12-72;
  acts.forEach((a,i)=>{const d=Math.abs(p-i);a.firstElementChild.style.opacity=stage?Math.max(0,Math.min(1,1.6-d*4)):1;a.firstElementChild.style.visibility=stage&&d>.42?'hidden':'visible';});
  topbar.classList.toggle('dark',!past&&acts[Math.round(p)].classList.contains('light'));topbar.classList.toggle('solid',past);stage&&stage.scroll(p);}
const OUT={biw:v=>v<4?'Assembled':v+'% apart',plastics:v=>v<4?'Assembled':v+'% apart',design:v=>Math.round((v/100*4.2+.1)*1000).toLocaleString('en').replace(',',' ')+' mm from the front',fea:v=>v?v+'% torsion load':'No load',
  cfd:v=>{const k=40+v*1.6,m=k/3.6,F=.5*1.2*.29*2.2*m*m;return `${Math.round(k)} km/h, ${Math.round(F)} N drag`;}};
IDS.forEach(id=>{const r=$('r-'+id),o=$('o-'+id),f=()=>{o.textContent=OUT[id](+r.value);stage&&stage.set(id,r.value/100);};r.addEventListener('input',f);f();});
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
addEventListener('DOMContentLoaded',()=>{
  const labs=[...document.querySelectorAll('.dimlab')].map(e=>[e,e.dataset.d.split(',').map(Number)]);
  /* part names, placed above or below the car and kept from overlapping */
  const CO=GearStage.CALLOUTS.map(c=>{const e=document.createElement('span');e.textContent=c.t;if(!c.skin)e.className='st';$('calls').append(e);return{...c,e,w:0,a:0};}),wideQ=matchMedia('(min-width:821px)');
  const callouts=f=>{const on=f.biw>.95&&wideQ.matches;$('grades').style.opacity=on?1:0;$('calls').style.display=$('leads').style.display=on?'':'none';if(!on)return;
    const W=innerWidth,put=[];let svg='';
    CO.forEach(c=>{const ok=(f.layer===0?!c.only:f.layer===1?c.skin:!c.skin)&&(f.layer===2||f.explode>.3);c.e.style.opacity=ok?1:0;if(!ok)return;c.w=c.w||c.e.offsetWidth;const o=c.off||[0,0,0],l=c.late||[0,0,0],p=f.project(...c.at.map((v,i)=>v+o[i]*f.explode+l[i]*f.spread));put.push({c,x:p[0],y:p[1]});});
    for(const d of[-1,1]){const row=put.filter(q=>q.c.d===d).sort((a,b)=>a.x-b.x);if(!row.length)continue;const edge=d<0?Math.max(96,Math.min(...row.map(q=>q.y))-44):Math.min(innerHeight-150,Math.max(...row.map(q=>q.y))+48);
      let right=W*.43;row.forEach(q=>{q.lx=Math.max(right,q.x-q.c.w/2);right=q.lx+q.c.w+12;});let lim=W-20;[...row].reverse().forEach(q=>{q.lx=Math.min(q.lx,lim-q.c.w);lim=q.lx-12;});
      row.forEach(q=>{q.c.e.style.transform=`translate(${q.lx}px,${edge-14}px)`;const tx=Math.min(q.lx+q.c.w-8,Math.max(q.lx+8,q.x));svg+=`<line x1="${tx}" y1="${edge+(d<0?14:-14)}" x2="${q.x}" y2="${q.y}"/><circle cx="${q.x}" cy="${q.y}" r="3.5"/>`;});}
    $('leads').innerHTML=svg;};
  try{stage=GearStage.mountStage($('car'),{dragTarget:story,onFrame:f=>{callouts(f);labs.forEach(([e,p])=>{e.style.opacity=f.dim>.9?1:0;if(f.dim>.05){const q=f.project(...p);e.style.transform=`translate(${q[0]}px,${q[1]}px) translate(-50%,-50%)`;}});}});}
  catch(e){document.body.classList.add('nogl');console.warn('3D view unavailable',e);}
  if(stage){IDS.forEach(id=>stage.set(id,$('r-'+id).value/100));window.__stage=stage;if(still){stage.jump(0);}else new IntersectionObserver(e=>e[0].isIntersecting?stage.start():stage.stop()).observe($('stick'));}
  onScroll();
});
document.addEventListener('visibilitychange',()=>{if(!stage||still)return;const r=$('stick').getBoundingClientRect();document.hidden||r.bottom<=0?stage.stop():stage.start();});
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
