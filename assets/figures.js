/* GearUp working figures. Each one teaches a single idea from a chapter: change something, watch what the part does.
   FIG.name = { title, notice, goal:{text,test}, h, controls, draw(g,s,t,w,h,C) → readout }.
   Numbers are computed from the formula named in the figure, or marked representative. */
(function(){
const PI=Math.PI, cl=(v,a,b)=>Math.min(b,Math.max(a,v)), lerp=(a,b,k)=>a+(b-a)*k, ease=k=>k<0?0:k>1?1:k*k*(3-2*k);
const F={};

/* ---------- drawing helpers ---------- */
function path(g,p,close){ g.beginPath(); p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); if(close)g.closePath(); }
function line(g,p,c,w,dash,off){ g.strokeStyle=c; g.lineWidth=w||2; g.setLineDash(dash||[]); g.lineDashOffset=off||0; g.lineJoin=g.lineCap='round'; path(g,p); g.stroke(); g.setLineDash([]); }
function fill(g,p,c){ g.fillStyle=c; path(g,p,true); g.fill(); }
function txt(g,s,x,y,c,o){ o=o||{}; g.font=(o.w||500)+' '+(o.s||14)+'px Geist,system-ui,sans-serif'; g.textAlign=o.a||'left'; g.textBaseline=o.b||'middle'; g.fillStyle=c; g.fillText(s,x,y); }
function dot(g,x,y,r,c){ g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
function arrow(g,x1,y1,x2,y2,c,w){ const a=Math.atan2(y2-y1,x2-x1), n=(w||2)*3.2, L=Math.hypot(x2-x1,y2-y1); if(L<2)return;
  line(g,[[x1,y1],[x2-Math.cos(a)*n*.7,y2-Math.sin(a)*n*.7]],c,w||2);
  fill(g,[[x2,y2],[x2-n*Math.cos(a-.45),y2-n*Math.sin(a-.45)],[x2-n*Math.cos(a+.45),y2-n*Math.sin(a+.45)]],c); }
function flow(g,p,c,w,t){ line(g,p,C0(c,.28),w+5); line(g,p,c,w,[9,9],-t*46); }
function C0(hex,a){ const n=parseInt(hex.slice(1),16); return `rgba(${n>>16},${n>>8&255},${n&255},${a})`; }
function along(p,k){ let L=[0]; for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])); const d=k*L[L.length-1]; for(let i=1;i<p.length;i++) if(d<=L[i]){ const u=(d-L[i-1])/(L[i]-L[i-1]||1); return [lerp(p[i-1][0],p[i][0],u),lerp(p[i-1][1],p[i][1],u)]; } return p[p.length-1]; }
function wheel(g,x,y,r,C,a){ dot(g,x,y,r,C.ink); dot(g,x,y,r*.62,C.panel); for(let i=0;i<5;i++){ const b=(a||0)+i*PI*2/5; line(g,[[x,y],[x+Math.cos(b)*r*.55,y+Math.sin(b)*r*.55]],C.ink,r*.13); } dot(g,x,y,r*.16,C.ink); }
/* a car side view drawn from one set of points in a 0..1000 × 0..320 box */
const BODY={
 carriage:[[90,250],[90,190],[330,190],[330,190],[345,120],[350,60],[800,55],[815,60],[820,130],[822,190],[822,250]],
 box:[[60,250],[60,150],[80,132],[340,125],[352,122],[380,48],[790,46],[822,54],[832,130],[835,190],[835,250]],
 lambda:[[50,250],[50,165],[80,142],[370,130],[385,128],[415,95],[760,95],[800,110],[850,140],[880,180],[880,250]],
 sedan:[[40,250],[42,175],[90,148],[330,128],[345,122],[455,45],[660,44],[790,118],[930,132],[955,170],[955,250]],
 hatch:[[60,250],[62,180],[100,150],[320,128],[335,120],[440,42],[750,42],[840,75],[885,150],[892,185],[892,250]],
 suv:[[50,250],[52,150],[90,118],[320,105],[335,98],[430,18],[800,16],[880,40],[915,120],[920,170],[920,250]],
 mpv:[[60,250],[62,170],[110,128],[290,95],[310,85],[420,14],[830,12],[905,30],[930,120],[934,170],[934,250]],
 open:[[40,250],[42,178],[90,152],[350,134],[362,130],[452,66],[470,134],[790,132],[930,136],[955,172],[955,250]],
 pickup:[[40,250],[42,160],[90,130],[310,115],[325,108],[420,30],[575,30],[612,128],[945,130],[955,165],[955,250]]};
function body(name,x,y,w,to,k){ const a=BODY[name], b=BODY[to||name], s=w/1000; k=k||0; return a.map((p,i)=>[x+s*lerp(p[0],b[i][0],k),y+s*lerp(p[1],b[i][1],k)]); }
function wheels(g,x,y,w,C,a){ const s=w/1000; [225,770].forEach(q=>wheel(g,x+q*s,y+252*s,58*s,C,a)); }

/* ---------- Body in White ---------- */
F.loadpath={ title:'Where does the load go?', h:360, wide:1,
  notice:'On a frame, every load finds the two rails, however far it has to travel. In a monocoque the same load spreads into floor, sill, pillars and roof at once, so no single member has to be heavy.',
  goal:{text:'Move the load to the middle of the cabin in both architectures and compare the sag.',test:(s,m)=>{ m.a=m.a||{}; if(Math.abs(s.x-50)<8)m.a[s.arch]=1; return m.a.frame&&m.a.mono; }},
  controls:[{id:'arch',opts:[['frame','Body on frame'],['mono','Monocoque']]},{id:'x',label:'Where the load sits',min:15,max:85,step:1,val:30,fmt:v=>v<40?'towards the front':v>60?'towards the rear':'mid cabin'}],
  draw(g,s,t,w,h,C){ const W=Math.min(w-30,760), k=W/1000, x0=(w-W)/2, y0=h*.13, fr=s.arch==='frame', X=q=>x0+q*k, Y=q=>y0+q*k;
    const lx=lerp(300,780,(s.x-15)/70), mid=1-Math.abs((lx-497)/280), sag=(fr?17:4)*(.45+.55*cl(mid,0,1)); s._sag=s._sag==null?sag:lerp(s._sag,sag,.12); const D=q=>s._sag*Math.sin(PI*cl((q-225)/545,0,1));
    const P=body(fr?'box':'hatch',x0,y0,W);
    fill(g,P,C0(C.steel,fr?.10:.2)); line(g,P.concat([P[0]]),fr?C.dim:C.ink,fr?1.5:3,fr?[5,6]:[]);
    const seat=[X(lx),Y(212)+D(lx)*k];
    if(fr){ const rail=[]; for(let q=90;q<=880;q+=20)rail.push([X(q),Y(276+D(q))]); line(g,rail,C.ink,15*k+3); line(g,rail,C.steel,9*k+1);
      const mounts=[210,360,520,680,820]; mounts.forEach(q=>line(g,[[X(q),Y(250)],[X(q),Y(270+D(q))]],C.ink,6*k+2));
      const m=mounts.reduce((a,b)=>Math.abs(b-lx)<Math.abs(a-lx)?b:a);
      const seg=(a,b)=>{ const o=[]; for(let i=0;i<=12;i++){const q=lerp(a,b,i/12); o.push([X(q),Y(276+D(q))]);} return o; };
      flow(g,[seat,[X(m),Y(250)],...seg(m,225)],C.sunInk,4,t); flow(g,[seat,[X(m),Y(250)],...seg(m,770)],C.sunInk,4,t);
    } else { const fl=q=>[X(q),Y(244+D(q))];
      const a=[seat,fl(lx),fl(lerp(lx,225,.5)),fl(225)], b=[seat,fl(lx),fl(lerp(lx,770,.5)),fl(770)];
      const roof=[[X(560),Y(244)],[X(548),Y(45)],[X(442),Y(45)],[X(335),Y(124)],[X(225),Y(170)],[X(225),Y(236)]], roof2=[[X(560),Y(244)],[X(548),Y(45)],[X(752),Y(45)],[X(845),Y(95)],[X(800),Y(190)],[X(770),Y(236)]];
      [a,b].forEach(p=>flow(g,p,C.sunInk,4,t)); [roof,roof2].forEach(p=>flow(g,p,C.iceInk,3,t*.8)); }
    fill(g,[[seat[0]-17,seat[1]-34],[seat[0]+17,seat[1]-34],[seat[0]+17,seat[1]-6],[seat[0]-17,seat[1]-6]],C.sun); txt(g,'load',seat[0],seat[1]-20,'#0B1B2B',{a:'center',s:12,w:650});
    [225,770].forEach(q=>{ wheel(g,X(q),Y(262),56*k,C); arrow(g,X(q),h-8,X(q),Y(262)+62*k,C.dim,2); });
    return fr?`<b>All of it</b> passes through two rails. The body is a passenger.`:`<b>Shared:</b> floor and sill first, then pillars and roof. The body is the structure.`; } };

F.closedbox={ title:'Open channel or closed box: twist them both', h:340, hs:430,
  notice:'Same steel, same gauge, same outline. The only difference is one slit. Closing the section is the whole reason a sill, a pillar and a roof rail are boxes.',
  goal:{text:'Find a gauge where the open channel is at least 10,000 times softer than the box.',test:s=>7500/(s.t*s.t)>=10000},
  controls:[{id:'T',label:'Twisting moment',min:1,max:20,step:1,val:8,fmt:v=>v+' N·m'},{id:'t',label:'Steel gauge',min:.7,max:3,step:.1,val:1.5,fmt:v=>(+v).toFixed(1)+' mm'}],
  draw(g,s,t,w,h,C){ const G=8e4, Jo=400*Math.pow(s.t,3)/3, Jc=1e6*s.t, T=s.T*1e3, sw=.5+.5*Math.sin(t*1.5-PI/2), ao=T*1000/(G*Jo), ac=T*1000/(G*Jc);
    const beam=(cx,cy,size,ang,open,c)=>{ const N=16, L=Math.min(w*.3,250), pr=(u,a,z)=>[cx-L/2+z*L+u[0]*.32*size-0, cy+u[1]*size+u[0]*.18*size-z*26];
      const sec=open?[[-.06,-.5],[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5],[.06,-.5]]:[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]];
      const at=i=>{ const z=i/N,a=ang*z; return sec.map(q=>pr([q[0]*Math.cos(a)-q[1]*Math.sin(a),q[0]*Math.sin(a)+q[1]*Math.cos(a)],a,z)); };
      let p=at(0); for(let i=1;i<=N;i++){ const q=at(i); for(let j=0;j<q.length-1;j++) fill(g,[p[j],p[j+1],q[j+1],q[j]],C0(C.steel,.12+.05*j)); for(let j=0;j<q.length;j++) line(g,[p[j],q[j]],C0(C.ink,.55),1); if(i%4===0)line(g,q,C0(C.ink,.4),1); p=q; }
      line(g,at(0),C.ink,3); line(g,at(N),c,4); };
    const st=w<560, cx1=st?w/2:w*.27, cx2=st?w/2:w*.75, cy1=st?h*.22:h*.44, cy2=st?h*.72:h*.44, sz=st?92:118;
    beam(cx1,cy1,sz,cl(ao,0,1.25)*sw,true,C.warn); beam(cx2,cy2,sz,ac*sw,false,C.sunInk);
    const dg=a=>{const d=a*180/PI; return d>=1?d.toFixed(0)+'°':d>=.01?d.toFixed(2)+'°':d.toFixed(4)+'°';};
    const L=(x,y,a,b,c)=>{ txt(g,a,x,y,C.ink,{a:'center',w:650,s:16}); txt(g,b,x,y+21,c,{a:'center',s:15}); };
    L(cx1,cy1+sz*.78+(st?0:22),'Open channel','twists '+(ao>1.25?'past '+dg(1.25):dg(ao)),C.warn); L(cx2,cy2+sz*.78+(st?0:22),'Closed box','twists '+dg(ac),C.sunInk);
    return `The box is <b>${Math.round(7500/(s.t*s.t)).toLocaleString('en')} times</b> stiffer in torsion. <small>Thin-wall theory, 100 × 100 mm section, 1 m long, steel. J open = ⅓ · 400 · t³, J closed = 4A²t ÷ 400.</small>`; } };

F.bodytime={ title:'A century of bodies in seven moves', h:350, wide:1,
  notice:'Process changes come first, structures follow. Presses made the monocoque possible; vacuum die casting did the same for mega-castings.',
  goal:{text:'Walk through all seven, from the carriage to the casting.',test:(s,m)=>{ m.v=m.v||{}; m.v[s.i]=1; return Object.keys(m.v).length>=7; }},
  controls:[{id:'i',label:'Move',min:0,max:6,step:1,val:0,fmt:v=>['before 1912','1912','1922','1934','1959','1994','2020s'][v]}],
  draw(g,s,t,w,h,C){ const E=[['carriage','Coachbuilt','Wood skeleton, hand-beaten panels. One body at a time.'],['box','Budd and Dodge','Pressed steel, spot-welded. Still a guest on a frame.'],['lambda','Lancia Lambda','The shell itself carries load. The idea is proven.'],['sedan','Citroën Traction Avant','A structural steel body in mass production.'],['sedan','Barényi’s crash zones','A stiff cell between ends that fold on purpose.'],['sedan','Audi A8 spaceframe','Aluminium castings at the nodes, extrusions between.'],['suv','Mega-castings','One vacuum die casting replaces a whole welded assembly.']];
    s._p=s._p==null?s.i:s._p+(s.i-s._p)*.09; const a=Math.floor(s._p), b=Math.min(6,a+1), k=ease(s._p-a), W=Math.min(w-20,660), x=(w-W)/2, y=h*.2+8, q=W/1000, n=+s.i;
    const P=body(E[a][0],x,y,W,E[b][0],k); fill(g,P,C0(C.steel,.16)); line(g,P.concat([P[0]]),C.ink,3); const X=v=>x+v*q,Y=v=>y+v*q, near=v=>cl(1-Math.abs(s._p-v)*1.6,0,1);
    const al=(v,f)=>{ const o=near(v); if(o>.02){ g.save(); g.globalAlpha=o; f(); g.restore(); } };
    al(0,()=>{ for(let v=130;v<820;v+=76) line(g,[[X(v),Y(v<340?192:66)],[X(v),Y(248)]],C.sunInk,3); line(g,[[X(60),Y(262)],[X(850),Y(262)]],C.ink,5); });
    al(1,()=>{ line(g,[[X(60),Y(264)],[X(860),Y(264)]],C.ink,7); for(let i=0;i<26;i++){ const u=along(P,(i+.5)/26); dot(g,u[0],u[1],(Math.floor(t*9)%26===i?6:3),C.sunInk); } });
    al(2,()=>flow(g,[[X(225),Y(238)],[X(400),Y(238)],[X(770),Y(238)]],C.sunInk,4,t));
    al(3,()=>{ flow(g,[[X(225),Y(238)],[X(770),Y(238)]],C.sunInk,4,t); flow(g,[[X(225),Y(170)],[X(345),Y(126)],[X(455),Y(50)],[X(660),Y(50)],[X(790),Y(122)],[X(770),Y(230)]],C.iceInk,3,t); });
    al(4,()=>{ const z=6*Math.max(0,Math.sin(t*2)); [[42+z,330],[800,952-z]].forEach(r=>fill(g,[[X(r[0]),Y(150)],[X(r[1]),Y(132)],[X(r[1]),Y(246)],[X(r[0]),Y(246)]],C0(C.warn,.45))); line(g,[[X(338),Y(244)],[X(345),Y(124)],[X(455),Y(48)],[X(660),Y(48)],[X(792),Y(122)],[X(795),Y(244)],[X(338),Y(244)]],C.sunInk,6); });
    al(5,()=>{ const N=[[100,238],[345,240],[345,126],[455,48],[660,48],[790,122],[790,240],[930,236]]; line(g,N.map(p=>[X(p[0]),Y(p[1])]),C.iceInk,4); line(g,[[X(345),Y(240)],[X(790),Y(240)]],C.iceInk,4); N.forEach(p=>dot(g,X(p[0]),Y(p[1]),8,C.sunInk)); });
    al(6,()=>{ fill(g,[[X(700),Y(246)],[X(690),Y(180)],[X(760),Y(130)],[X(900),Y(140)],[X(916),Y(246)]],C.sun); line(g,[[X(330),Y(244)],[X(700),Y(244)]],C.iceInk,9); });
    wheels(g,x,y,W,C,-s._p*3); txt(g,E[n][1],w/2,22,C.ink,{a:'center',w:700,s:w<480?18:22});
    const ty=h-20; line(g,[[w*.08,ty],[w*.92,ty]],C.line,3); for(let i=0;i<7;i++) dot(g,lerp(w*.08,w*.92,i/6),ty,i===n?9:5,i<=n?C.sun:C.line);
    return E[n][2]; } };

F.crumple={ title:'Fold the front, save the cell', h:320, wide:1,
  notice:'Speed is fixed by the accident. Crush length is chosen by the designer. Double the length and the average deceleration halves.',
  goal:{text:'At 56 km/h, bring the average below 20 g.',test:s=>+s.v===56&&Math.pow(s.v/3.6,2)/(2*s.d/1000*9.81)<20},
  controls:[{id:'v',label:'Impact speed',min:32,max:64,step:4,val:56,fmt:v=>v+' km/h'},{id:'d',label:'Crush length',min:200,max:800,step:20,val:360,fmt:v=>v+' mm'}],
  draw(g,s,t,w,h,C){ const v=s.v/3.6, a=v*v/(2*s.d/1000), gs=a/9.81, W=Math.min(w*.72,520), q=W/1000, wall=w*.12, cyc=t%4.2, app=1.1, cr=.9, px=s.d*.208*q;
    let off,c=0; if(cyc<app) off=(1-cyc/app)*w*.45; else { off=0; const u=cl((cyc-app)/cr,0,1); c=1-Math.pow(1-u,2); }
    const crush=c*px, x=wall+10+off-crush, y=h*.2, bad=gs>30;
    g.fillStyle=C.line; g.fillRect(0,h*.86,w,3); g.fillStyle=C.ink; g.fillRect(wall-24,h*.12,24,h*.74); for(let i=0;i<8;i++) line(g,[[wall-24,h*.14+i*h*.09],[wall-2,h*.14+i*h*.09+16]],C.dim,2);
    const P=body('sedan',x,y,W).map(p=>{ const u=(p[0]-x)/(330*q); return p[0]<x+330*q?[x+crush+(330*q-crush)*u,p[1]+(c>0?Math.sin(u*22)*c*5*(1-u):0)]:p; });
    fill(g,P,C0(C.steel,.18)); line(g,P.concat([P[0]]),C.ink,3);
    const zig=[]; const zx=x+crush+6, ze=x+330*q; for(let i=0;i<=18;i++) zig.push([lerp(zx,ze,i/18),y+205*q+(i%2?1:-1)*(3+c*13)*(.4+.6*Math.min(1,q*2))]); line(g,zig,bad?C.warn:C.sunInk,2+6*q);
    const cell=[[338,244],[345,124],[455,48],[660,48],[792,122],[795,244]].map(p=>[x+p[0]*q,y+p[1]*q]); line(g,cell.concat([cell[0]]),bad&&c>.9?C.warn:C.ink,6);
    const hx=x+(520+(c>0&&c<1?-28:0))*q, hy=y+110*q; dot(g,hx,hy,22*q,C.iceInk); line(g,[[hx,hy+22*q],[hx+12*q,hy+95*q]],C.iceInk,18*q);
    wheel(g,x+Math.max(crush+62*q,225*q),y+252*q,56*q,C,-off/30); wheel(g,x+770*q,y+252*q,56*q,C,-off/30);
    const bx=w-26, bh=h*.62, by=h*.14; g.fillStyle=C.line; g.fillRect(bx-8,by,16,bh); const f=cl(gs/60,0,1)*(cyc<app?0:c<1?1:1); g.fillStyle=bad?C.warn:C.sun; g.fillRect(bx-8,by+bh*(1-f),16,bh*f); line(g,[[bx-13,by+bh*(1-20/60)],[bx+13,by+bh*(1-20/60)]],C.ink,2); txt(g,'20 g',bx-16,by+bh*(1-20/60),C.ink,{a:'right',s:13,w:600});
    return `Average deceleration <b>${gs.toFixed(0)} g</b>. <small>a = v² ÷ 2d, a constant-force idealisation. Real pulses have peaks well above their average.</small>`; } };

F.rings={ title:'Count the closed rings', h:350, wide:1,
  notice:'Every opening you cut deletes a ring, and its duty has to be bought back somewhere else: aperture frame, gussets, or much heavier sills.',
  goal:{text:'Look at all four styles and spot which one keeps every ring.',test:(s,m)=>{ m.v=m.v||{}; m.v[s.b]=1; return Object.keys(m.v).length>=4; }},
  controls:[{id:'b',opts:[['sedan','Sedan'],['hatch','Hatchback'],['open','Convertible'],['pickup','Pickup']]}],
  draw(g,s,t,w,h,C){ const W=Math.min(w-70,640), q=W/1000, dx=62*q+8, dy=-(34*q+6), x=(w-W)/2-dx/2, y=h*.22; const X=v=>x+v*q,Y=v=>y+v*q;
    const P=body(s.b,x,y,W), B=P.map(p=>[p[0]+dx,p[1]+dy]); line(g,B,C0(C.dim,.5),1.5); fill(g,P,C0(C.steel,.12)); line(g,P.concat([P[0]]),C.ink,2.5);
    const R={ sedan:[['cowl',345,122,1],['A pillar',440,56,1],['B pillar',565,46,1],['rear shelf',780,118,1]], hatch:[['cowl',335,122,1],['A pillar',430,50,1],['B pillar',560,43,1],['tailgate',850,80,0]],
      open:[['cowl',362,130,1],['A pillar',440,74,0],['B pillar',565,134,0],['rear shelf',780,134,1]], pickup:[['cowl',325,110,1],['A pillar',412,38,1],['cab back',585,60,1],['load bed',930,132,0]] }[s.b];
    R.forEach((r,i)=>{ const [n,rx,ry,ok]=r, yb=246, pu=.5+.5*Math.sin(t*2.4-i*.9); const bl=[X(rx),Y(yb)],tl=[X(rx),Y(ry)],tr=[X(rx)+dx,Y(ry)+dy],br=[X(rx)+dx,Y(yb)+dy];
      if(ok){ fill(g,[bl,tl,tr,br],C0(C.sun,.16+.14*pu)); line(g,[bl,tl,tr,br,bl],C.sunInk,5); }
      else { line(g,[tl,bl,br,tr],C.warn,5); line(g,[tl,tr],C.warn,2.5,[5,7],-t*20); }
      txt(g,n,X(rx)+dx/2,Y(ry)+dy-12-(i%2&&w<560?16:0),ok?C.ink:C.warn,{a:'center',s:w<480?12:14,w:600}); });
    if(s.b==='open') line(g,[[X(330),Y(244)],[X(790),Y(244)]],C.sunInk,16*q+4);
    wheels(g,x,y,W,C,0);
    return {sedan:'<b>Four closed.</b> The parcel shelf and seat-back panel close the rear ring that a tailgate would delete.',hatch:'<b>Three closed, one cut.</b> The tailgate opening removes the rear ring. Its frame, corners and gussets have to earn that stiffness back.',open:'<b>Roof gone, two rings open.</b> The duty moves into the sills, which is why a convertible is heavier than the coupé it came from.',pickup:'<b>Cab closed, bed open.</b> The bed gives up the ring idea completely, so a ladder frame carries it.'}[s.b]; } };

F.gap={ title:'What a gap class looks like', h:300, wide:1,
  notice:'The nominal gap is the promise. The wobble is the capability. An entry car that holds its class is better engineered than a premium car that misses.',
  goal:{text:'Compare the entry car with the premium one.',test:(s,m)=>{ m.v=m.v||{}; m.v[s.g]=1; return m.v[0]&&m.v[3]; }},
  controls:[{id:'g',opts:[[0,'Entry A/B'],[1,'Volume B/C'],[2,'C-SUV'],[3,'D / premium']]}],
  draw(g,s,t,w,h,C){ const G=[[4.75,.75,1.5,'4.5–5.0','up to the high 20s N','boom fixed, thud accepted'],[4.25,.5,1.2,'4.0–4.5','low to mid 20s N','tuned to sound solid'],[3.75,.5,1,'3.5–4.0','about 20 N, damped','mastic and baffles budgeted'],[3.25,.35,.8,'3.0–3.5','under 20 N, soft-close option','an engineered target sound']][+s.g];
    s._g=s._g==null?G[0]:lerp(s._g,G[0],.1); s._t=s._t==null?G[1]:lerp(s._t,G[1],.1); const S=Math.min(26,w/26), n=Math.sin(t*1.7)*.6+Math.sin(t*2.9+1)*.4, gp=(s._g+n*s._t)*S, fl=Math.sin(t*1.1+2)*G[2]*S*.32, cx=w/2, y=h*.5, th=.9*S*1.0;
    const pan=(d,xx,yy)=>{ const e=xx, o=d*w; path(g,[[e+o,yy],[e+d*16,yy]]); g.quadraticCurveTo(e,yy,e,yy+16); g.lineTo(e,yy+58); g.lineTo(e+d*46,yy+58); g.strokeStyle=C.ink; g.lineWidth=th+4; g.lineJoin='round'; g.setLineDash([]); g.stroke(); g.strokeStyle=C.steel; g.lineWidth=th; g.stroke(); };
    pan(-1,cx-gp/2-th/2,y); pan(1,cx+gp/2+th/2,y+fl);
    const mn=(s._g-s._t)*S/2,mx=(s._g+s._t)*S/2; [-1,1].forEach(d=>{ g.fillStyle=C0(C.sun,.35); g.fillRect(Math.min(cx+d*mn,cx+d*mx),y-52,Math.abs(mx-mn),34); });
    line(g,[[cx-gp/2,y-62],[cx-gp/2,y-14]],C.sunInk,2); line(g,[[cx+gp/2,y-62],[cx+gp/2,y-14]],C.sunInk,2); txt(g,(s._g+n*s._t).toFixed(1)+' mm',cx,y-80,C.ink,{a:'center',w:700,s:24}); txt(g,'fender',w*.14,y+44,C.dim,{s:14}); txt(g,'door',w*.86,y+44,C.dim,{s:14,a:'right'});
    return `Class <b>${G[3]} mm, ±${G[1]}</b>. Door closing: ${G[4]}. Sound: ${G[5]}. <small>Bands from the segment table in this chapter, representative.</small>`; } };

/* ---------- Plastics ---------- */
F.conquest={ title:'Plastic takes the car, decade by decade', h:350, wide:1,
  notice:'Each step needs three things at once: a resin, a process that makes it affordable, and a trigger. When all three meet, the part never goes back to metal.',
  goal:{text:'Slide from the first knob to today.',test:(s,m)=>{ m.v=m.v||{}; m.v[s.i]=1; return Object.keys(m.v).length>=6; }},
  controls:[{id:'i',label:'Era',min:0,max:6,step:1,val:0,fmt:v=>['1910s','1950s','early 1970s','1970s to 80s','1980s','1990s','today'][v]}],
  draw(g,s,t,w,h,C){ const E=[['Bakelite','Switches, distributor caps, knobs. Trigger: nothing else insulated and took the heat.'],['ABS and PVC','Bezels, armrests, soft skins. Trigger: injection moulding made parts in seconds.'],['PP/EPDM and TPO','Bumpers that take a knock and spring back. Trigger: low-speed impact rules.'],['Polypropylene','Door trims, pillars, consoles. Trigger: cost.'],['Hard-coated polycarbonate','The headlamp lens, freed from flat glass. Trigger: a coating that stops scratches and yellowing.'],['TPO skins and foam','The soft top of the dashboard. Trigger: customers judging by touch.'],['Closures and glazing','Tailgates and fixed glass. The crash skeleton still holds.']];
    const n=+s.i, W=Math.min(w-20,700), q=W/1000, x=(w-W)/2, y=h*.17, X=v=>x+v*q,Y=v=>y+v*q; const P=body('hatch',x,y,W); fill(g,P,C0(C.steel,.12)); line(g,P.concat([P[0]]),C.ink,2.5);
    line(g,[[X(345),Y(122)],[X(560),Y(118)],[X(845),Y(112)]],C.line,2); line(g,[[X(560),Y(44)],[X(566),Y(244)]],C.line,2);
    const Z=[ [[150,165],[255,150],[255,200],[150,205]], [[392,138],[436,134],[436,160],[392,164]], [[46,178],[100,168],[104,250],[52,250]], [[450,150],[552,146],[556,236],[456,238]], [[66,172],[140,146],[156,160],[80,186]], [[350,124],[430,118],[448,136],[362,146]], [[845,82],[888,152],[890,206],[862,206],[822,92]] ], Z2={2:[[868,206],[896,206],[896,250],[862,250]],3:[[576,144],[742,138],[742,232],[582,236]],6:[[590,54],[742,54],[820,100],[590,104]]};
    Z.forEach((z,i)=>{ if(i>n)return; const now=i===n, pu=.5+.5*Math.sin(t*4), c=now?C.sun:C.steel; [z,Z2[i]].filter(Boolean).forEach(p=>{ const u=p.map(a=>[X(a[0]),Y(a[1])]); fill(g,u,C0(c,now?.55+.4*pu:.55)); line(g,u.concat([u[0]]),now?C.sunInk:C.dim,now?3:1.2); }); });
    wheels(g,x,y,W,C,0); txt(g,E[n][0],w/2,20,C.ink,{a:'center',w:700,s:w<480?17:22});
    const ty=h-16; for(let i=0;i<7;i++){ g.fillStyle=i<=n?C.sun:C.line; g.fillRect(lerp(w*.08,w*.92,i/7)+3,ty,w*.84/7-6,7); }
    return E[n][1]; } };

F.layers={ title:'Area times layers', h:340,
  notice:'Body style spreads the same surface over more of the car. Segment stacks more onto every square metre. The budget is the product.',
  goal:{text:'Find an entry MPV that needs less material build-up than a premium hatchback.',test:(s,m)=>{ m.v=m.v||{}; m.v[s.a+'-'+s.l]=1; return m.v['16-1']&&m.v['9-3']; }},
  controls:[{id:'a',opts:[[9,'Hatchback'],[12,'SUV'],[16,'MPV']]},{id:'l',opts:[[1,'Entry'],[2,'Volume'],[3,'Premium']]}],
  draw(g,s,t,w,h,C){ const A=+s.a, L=+s.l, cols=A===16?4:A===12?4:3, rows=A/cols, u=Math.min(46,w/(cols+rows)/1.15), cx=w/2-(cols-rows)*u*.43, cy=h*.3+(L-1)*18; s._l=s._l==null?L:lerp(s._l,L,.1);
    const iso=(i,j,z)=>[cx+(i-j)*u*.87,cy+(i+j)*u*.5-z], names=['carrier','foam','skin'], cc=[C.steel,C.ice,C.sun];
    for(let l=0;l<3;l++){ const k=cl(s._l-l,0,1); if(k<.03)continue; const z0=l*34, th=l===1?16:9;
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){ if(l===1&&L===2&&(i+j)%3)continue; if(l===2)continue; tile(i,j,z0,th,cc[l],k); }
      if(l===2) for(let i=0;i<cols;i++)for(let j=0;j<rows;j++) tile(i,j,z0,th,cc[2],k); }
    function tile(i,j,z,th,c,k){ const d=(1-k)*60+Math.sin(t*1.6+i*.5+j*.4)*1.5, e=.06; z+=d; const a=iso(i+e,j+e,z+th),b=iso(i+1-e,j+e,z+th),cc_=iso(i+1-e,j+1-e,z+th),dd=iso(i+e,j+1-e,z+th); g.save(); g.globalAlpha=k; fill(g,[dd,cc_,[cc_[0],cc_[1]+th],[dd[0],dd[1]+th]],C.ink); fill(g,[cc_,b,[b[0],b[1]+th],[cc_[0],cc_[1]+th]],C.dim); fill(g,[a,b,cc_,dd],c); g.restore(); }
    const list=L===1?['one grained moulding']:L===2?['carrier','soft patches where hands rest']:['carrier','foam','skin']; list.forEach((n,i)=>txt(g,n,16,24+i*22,C.ink,{s:14,w:600}));
    const v=L===2?A*1.33:A*L; return `Area <b>${A}</b> × build-up <b>${L===2?'1.3':L}</b> = <b>${Math.round(v)}</b> units of surface to make. <small>Relative tiles to show the rule, not measured areas.</small>`; } };

/* ---------- Design interview ---------- */
F.engine={ title:'Squeeze harder, get more back', h:360,
  notice:'Compression ratio sets how far the gas expands afterwards, and expansion is where the work comes from. Petrol runs out of road first, because the mixture knocks.',
  goal:{text:'Get the ideal cycle above 65%. Then ask yourself why no petrol car does it.',test:s=>eff(s)>.65},
  controls:[{id:'m',opts:[['otto','Petrol (Otto)'],['diesel','Diesel']]},{id:'r',label:'Compression ratio',min:6,max:22,step:.5,val:10,fmt:v=>(+v).toFixed(1)+' : 1'}],
  draw(g,s,t,w,h,C){ const r=+s.r, D=s.m==='diesel', gm=1.4, rc=2, ph=(t*.55)%4, st=Math.floor(ph), k=ph-st;
    const vol=th=>(1+ (r-1)*(1-Math.cos(th))/2); // clearance volume = 1
    const p2=Math.pow(r,gm), p3=D?p2:p2*2.6, vb=D?rc:1, p4=v=>p3*Math.pow(vb/v,gm);
    let v,p,lab; if(st===0){ v=vol(PI*(1-0)+PI*0) ; v=1+(r-1)*(1-k); v=vol(PI); v=1+(r-1)*(1+Math.cos(PI*k))/2; p=Math.pow(r/v,gm); lab='compression'; }
    else if(st===1){ if(D){ v=lerp(1,rc,k); p=p3; } else { v=1; p=lerp(p2,p3,k); } lab='heat in'; }
    else if(st===2){ v=vb+(r-vb)*(1-Math.cos(PI*k))/2; p=p4(v); lab='expansion, the work'; } else { v=r; p=lerp(p4(r),1,k); lab='heat out'; }
    const cw=Math.min(w*.26,140), cx=w*.06, top=h*.12, sh=h*.5, py=top+16+sh*(v/r)*.86;
    const hot=cl(p/p3,0,1); g.fillStyle=st===1||st===2?C0(C.warn,.25+.6*hot):C0(C.ice,.2+.5*hot); g.fillRect(cx,top,cw,py-top);
    if(st===1){ if(D) for(let i=-2;i<3;i++) line(g,[[cx+cw/2,top],[cx+cw/2+i*cw*.16,top+(py-top)*.8]],C.warn,3); else dot(g,cx+cw/2,top+6,7+5*Math.sin(t*30),C.sun); }
    line(g,[[cx,top+sh+40],[cx,top],[cx+cw,top],[cx+cw,top+sh+40]],C.ink,6); g.fillStyle=C.steel; g.fillRect(cx+3,py,cw-6,30); g.strokeStyle=C.ink; g.lineWidth=2.5; g.strokeRect(cx+3,py,cw-6,30);
    const ky=h-34, kr=22, ka=(v-1)/(r-1); line(g,[[cx+cw/2,py+18],[cx+cw/2+kr*Math.sin(PI*ka)*(st===2?1:-1),ky-kr*Math.cos(PI*ka)]],C.ink,8); dot(g,cx+cw/2,ky,kr+4,C.dim); dot(g,cx+cw/2,ky,6,C.panel);
    const gx=w*.06+cw+54, gw=w-gx-16, gy=h*.1, gh=h*.72, PX=q=>gx+gw*(q-1)/(22-1), PM=Math.max(p3*1.12,55), PY=q=>gy+gh*(1-Math.pow(q/PM,.6)); line(g,[[gx,gy],[gx,gy+gh],[gx+gw,gy+gh]],C.dim,1.5); txt(g,'pressure',gx+6,gy-10,C.dim,{s:13}); txt(g,'volume',gx+gw,gy+gh+16,C.dim,{s:13,a:'right'});
    const lp=[]; for(let i=0;i<=30;i++){const q=lerp(r,1,i/30); lp.push([PX(q),PY(Math.pow(r/q,gm))]);} lp.push([PX(vb),PY(p3)]); for(let i=0;i<=30;i++){const q=lerp(vb,r,i/30); lp.push([PX(q),PY(p4(q))]);} fill(g,lp,C0(C.sun,.22)); line(g,lp.concat([lp[0]]),C.ink,2.5); dot(g,PX(v),PY(p),8,C.sunInk); txt(g,lab,gx+gw,gy+8,C.ink,{a:'right',w:650,s:15});
    return `Ideal efficiency <b>${(eff(s)*100).toFixed(0)}%</b>. ${!D&&r>13?'A pump-fuel petrol engine would knock here.':D&&r<14?'Too low for a diesel to self-ignite reliably.':'A realistic ratio. Real engines lose a large share of this to heat and friction.'} <small>Air-standard cycle, γ = 1.4${D?', cut-off ratio 2':''}.</small>`; } };
function eff(s){ const r=+s.r; return s.m==='diesel'?1-Math.pow(r,-.4)*(Math.pow(2,1.4)-1)/1.4:1-Math.pow(r,-.4); }

const MAT={ steel:{n:'Mild steel',E:210,y:250,u:400,eu:.2,ef:.28,sf:300}, al:{n:'Aluminium 6061-T6',E:69,y:275,u:310,eu:.09,ef:.13,sf:250}, iron:{n:'Grey cast iron',E:110,y:200,u:200,eu:.006,ef:.006,sf:200} };
F.tensile={ title:'Pull it until it breaks', h:380,
  notice:'Follow the dot. Straight line: it springs back. Past yield: it stays stretched. Past the peak: a neck forms and the load it can carry falls.',
  goal:{text:'Break all three specimens.',test:(s,m)=>{ m.v=m.v||{}; if(s.e>=100)m.v[s.m]=1; return Object.keys(m.v).length>=3; }},
  controls:[{id:'m',opts:[['steel','Mild steel'],['al','Aluminium'],['iron','Cast iron']]},{id:'e',label:'Pull',min:0,max:100,step:1,val:8,fmt:v=>v>=100?'broken':v+'%'}],
  draw(g,s,t,w,h,C){ const M=MAT[s.m], ey=M.y/M.E/1000, EL=.14, br=s.m==='iron'; const cv=u=>{ if(br) return [u*M.ef,M.u*(1-Math.pow(1-u,1.35))]; if(u<=EL) return [ey*u/EL,M.y*u/EL]; const e=lerp(ey,M.ef,(u-EL)/(1-EL)); if(e<=M.eu){ const k=(e-ey)/(M.eu-ey); return [e,M.y+(M.u-M.y)*Math.sin(k*PI/2)]; } const k=(e-M.eu)/(M.ef-M.eu); return [e,lerp(M.u,M.sf,k*k)]; };
    const u=s.e/100, [e,sg]=cv(u), brk=u>=1, st=w<560, bx=st?w*.5:w*.17, L=st?70:h*.4, sy=st?56:h*.18;
    if(!st){ const ext=Math.min(e*260,60), neck=!br&&e>M.eu?(e-M.eu)/(M.ef-M.eu):0, gap=brk?16:0, W=26, H=L+ext; spec(bx,sy,W,H,neck,gap); }
    else { const ext=Math.min(e*300,60), neck=!br&&e>M.eu?(e-M.eu)/(M.ef-M.eu):0; g.save(); g.translate(w/2-(120+ext)/2-20,52); g.rotate(-PI/2); spec(0,0,20,120+ext,neck,brk?14:0); g.restore(); }
    function spec(x,y,W,H,nk,gp){ const thin=1-Math.min(e,.3)*.35; const half=(yy,dir,len)=>{ g.beginPath(); g.moveTo(x-W,yy); g.lineTo(x+W,yy); g.lineTo(x+W,yy+dir*22); g.quadraticCurveTo(x+W*.5*thin,yy+dir*26,x+W*.5*thin,yy+dir*40); const m=yy+dir*len, nw=W*.5*thin*(1-nk*.55); g.lineTo(x+W*.5*thin,m-dir*16); g.quadraticCurveTo(x+W*.5*thin,m-dir*4,x+nw,m); if(gp&&br){ g.lineTo(x-nw,m); } else if(gp){ g.lineTo(x,m+dir*5); g.lineTo(x-nw,m); } else g.lineTo(x-nw,m); g.quadraticCurveTo(x-W*.5*thin,m-dir*4,x-W*.5*thin,m-dir*16); g.lineTo(x-W*.5*thin,yy+dir*40); g.quadraticCurveTo(x-W*.5*thin,yy+dir*26,x-W,yy+dir*22); g.closePath(); g.fillStyle=C.steel; g.fill(); g.strokeStyle=C.ink; g.lineWidth=2.2; g.stroke(); };
      half(y,1,H/2); half(y+H+gp,-1,H/2); if(!gp){ const nw=W*.5*thin*(1-nk*.55); g.fillStyle=C.steel; g.fillRect(x-nw+1.2,y+H/2-3,2*nw-2.4,6); } arrow(g,x,y-6,x,y-34,C.sunInk,4); arrow(g,x,y+H+gp+6,x,y+H+gp+34,C.sunInk,4); }
    const gx=st?44:w*.36, gw=w-gx-18, gy=st?118:26, gh=h-gy-34, PX=q=>gx+gw*q, PY=q=>gy+gh*(1-q/450), full=[], now=[]; for(let i=0;i<=80;i++){ const p=[PX(br?i/80*.12:i/80),PY(cv(i/80)[1])]; full.push(p); if(i/80<=u) now.push(p); } now.push([PX(br?u*.12:u),PY(sg)]);
    line(g,[[gx,gy],[gx,gy+gh],[gx+gw,gy+gh]],C.dim,1.5); txt(g,'stress',gx+6,gy+2,C.dim,{s:13}); txt(g,'strain',gx+gw,gy+gh+16,C.dim,{s:13,a:'right'}); line(g,full,C.line,3); line(g,now,C.sunInk,5);
    if(!br){ dot(g,PX(EL),PY(M.y),4,C.ink); txt(g,'yield '+M.y,PX(EL)+10,PY(M.y)+16,C.ink,{s:13,w:600}); const pu=EL+(M.eu-ey)/(M.ef-ey)*(1-EL); dot(g,PX(pu),PY(M.u),4,C.ink); txt(g,'UTS '+M.u,PX(pu),PY(M.u)-15,C.ink,{s:13,w:600,a:'center'}); } else txt(g,'no yield, no warning',PX(.16),PY(150),C.warn,{s:14,w:600});
    dot(g,PX(br?u*.12:u),PY(sg),8,brk?C.warn:C.sun);
    return `${M.n}: <b>${brk?'fractured':sg.toFixed(0)+' MPa'}</b> at <b>${(e*100).toFixed(e<.01?2:1)}%</b> strain. ${brk?(br?'It snapped almost without stretching.':'You saw the neck coming. That warning is ductility.'):br?'':u<=EL?'Still elastic: let go and it returns.':e<=M.eu?'Plastic: it will stay longer.':'Necking.'} <small>Representative values. The elastic part is drawn much wider than true scale${br?'':', or you could not see it'}.</small>`; } };

F.heat={ title:'Same steel, four cooling curves', h:350,
  notice:'Heating is nearly the same each time. How fast it cools, and whether you heat it again, decides the grain and the hardness.',
  goal:{text:'Play all four and find the one that is hard but brittle.',test:(s,m)=>{ m.v=m.v||{}; m.v[s.k]=1; return Object.keys(m.v).length>=4; }},
  controls:[{id:'k',opts:[['ann','Annealing'],['nor','Normalising'],['har','Hardening'],['tem','Tempering']]}],
  draw(g,s,t,w,h,C){ const K={ ann:[[0,20],[.2,860],[.36,860],[1,60]], nor:[[0,20],[.2,880],[.36,880],[.5,420],[.66,180],[.9,40],[1,25]], har:[[0,20],[.2,860],[.36,860],[.395,60],[.42,25],[1,25]], tem:[[0,20],[.16,860],[.3,860],[.335,60],[.36,25],[.46,25],[.58,500],[.76,500],[1,40]] }[s.k];
    if(s._k!==s.k){ s._k=s.k; s._t0=t; } const u=Math.min(1,((t-s._t0)/6)%1.25); let T=K[0][1]; for(let i=1;i<K.length;i++) if(u<=K[i][0]){ T=lerp(K[i-1][1],K[i][1],(u-K[i-1][0])/(K[i][0]-K[i-1][0])); break; } else T=K[i][1];
    const st=w<560, bs=st?88:Math.min(h*.5,170), bx=st?w-bs-14:w-bs-24, by=st?14:h*.2, gx=46, gw=(st?w:bx-24)-gx-14, gy=st?122:22, gh=h-gy-34, PX=q=>gx+gw*q, PY=q=>gy+gh*(1-q/950);
    line(g,[[gx,gy],[gx,gy+gh],[gx+gw,gy+gh]],C.dim,1.5); txt(g,'°C',gx-10,gy+4,C.dim,{s:13,a:'right'}); txt(g,'time',gx+gw,gy+gh+16,C.dim,{s:13,a:'right'}); line(g,[[gx,PY(727)],[gx+gw,PY(727)]],C.iceInk,1.5,[6,6]); txt(g,'727 °C: austenite forms above',gx+gw,PY(727)-11,C.iceInk,{s:st?11:12,a:'right'});
    line(g,K.map(p=>[PX(p[0]),PY(p[1])]),C.line,3); const now=K.filter(p=>p[0]<=u).map(p=>[PX(p[0]),PY(p[1])]); now.push([PX(u),PY(T)]); line(g,now,C.sunInk,5); dot(g,PX(u),PY(T),8,C.sun);
    const glow=cl((T-450)/450,0,1), n={ann:4,nor:7,har:9,tem:9}[s.k], end=u>.42||(s.k==='ann'&&u>.7); g.save(); g.beginPath(); g.rect(bx,by,bs,bs); g.clip(); g.fillStyle=C.steel; g.fillRect(bx,by,bs,bs); const c=bs/n;
    if((s.k==='har'||s.k==='tem')&&end){ for(let i=0;i<70;i++){ const a=(i*2.399)%PI, X=bx+((i*73)%100)/100*bs, Y=by+((i*41)%100)/100*bs, l=10+(i%5)*5; line(g,[[X-l*Math.cos(a),Y-l*Math.sin(a)],[X+l*Math.cos(a),Y+l*Math.sin(a)]],C0(C.ink,s.k==='tem'&&u>.6?.35:.8),s.k==='tem'&&u>.6?3:1.6); } }
    else for(let i=-1;i<=n;i++)for(let j=-1;j<=n;j++){ const f=(a,b)=>[bx+c*(a+.32*Math.sin(a*12.9+b*7.1)),by+c*(b+.32*Math.cos(a*5.3+b*9.7))]; line(g,[f(i,j),f(i+1,j),f(i+1,j+1)],C.ink,1.6); }
    g.fillStyle=`rgba(255,${Math.round(90+80*glow)},40,${.72*glow})`; g.fillRect(bx,by,bs,bs); g.restore(); g.strokeStyle=C.ink; g.lineWidth=2.5; g.strokeRect(bx,by,bs,bs); txt(g,Math.round(T/10)*10+' °C',st?bx-14:bx+bs/2,st?by+bs/2:by+bs+22,C.ink,{a:st?'right':'center',w:700,s:19});
    return {ann:'<b>Annealed:</b> cooled in the furnace. Coarse, soft, easy to machine and form.',nor:'<b>Normalised:</b> cooled in still air. Finer, more even grain, a little stronger.',har:'<b>Hardened:</b> quenched. Needle-like martensite, very hard and brittle. Not finished yet.',tem:'<b>Quenched, then tempered:</b> some hardness traded for toughness. This is how a shaft leaves the shop.'}[s.k]+' <small>Representative curves for a medium-carbon steel.</small>'; } };

/* ---------- FEA ---------- */
F.bar={ title:'Force, area, stress, stretch', h:320, wide:1,
  notice:'Stress does not care about force alone. Halve the area and you double the stress with the same load on the hook.',
  goal:{text:'Carry 50 kN in steel without passing 250 MPa.',test:s=>+s.f===50&&s.m==='steel'&&s.f*1000/s.a<=250},
  controls:[{id:'m',opts:[['steel','Steel'],['al','Aluminium']]},{id:'f',label:'Force',min:5,max:100,step:5,val:30,fmt:v=>v+' kN'},{id:'a',label:'Cross-section',min:50,max:500,step:10,val:170,fmt:v=>v+' mm²'}],
  draw(g,s,t,w,h,C){ const E=s.m==='steel'?210000:69000, y=250, sg=s.f*1000/s.a, e=sg/E, over=sg>y, bw=Math.sqrt(s.a)*2.9, L=Math.min(w*.5,420), ext=Math.min(e*9000,70)*(1+.04*Math.sin(t*3)), x=w*.12, cy=h*.42;
    g.fillStyle=C.ink; g.fillRect(x-18,cy-70,18,140); for(let i=0;i<8;i++) line(g,[[x-32,cy-60+i*17],[x-18,cy-70+i*17]],C.dim,2);
    const heat=cl(sg/400,0,1), c=over?C.warn:C.steel; g.fillStyle=c; g.fillRect(x,cy-bw/2,L+ext,bw); g.strokeStyle=C.ink; g.lineWidth=2.5; g.strokeRect(x,cy-bw/2,L+ext,bw);
    const n=12; for(let i=1;i<n;i++) line(g,[[x+(L+ext)*i/n,cy-bw/2],[x+(L+ext)*i/n,cy+bw/2]],C0(C.ink,.35),1);
    line(g,[[x+L,cy-bw/2-26],[x+L,cy+bw/2+26]],C.dim,1.5,[5,5]); arrow(g,x+L+ext+4,cy,x+L+ext+30+s.f*.9,cy,C.sunInk,6); txt(g,s.f+' kN',x+L+ext+16,cy-24,C.ink,{w:700,s:17});
    const by=h-46, bw2=w*.76; g.fillStyle=C.line; g.fillRect(x,by,bw2,10); g.fillStyle=over?C.warn:C.sun; g.fillRect(x,by,bw2*cl(sg/500,0,1),10); line(g,[[x+bw2*.5,by-7],[x+bw2*.5,by+17]],C.ink,2.5); txt(g,'yield, 250 MPa',x+bw2*.5,by+30,C.ink,{a:'center',s:13,w:600});
    return `σ = F ÷ A = <b>${sg.toFixed(0)} MPa</b>. ${over?'Past yield: this elastic answer no longer holds.':`Strain ${(e*100).toFixed(3)}%, so a 1 m bar grows <b>${(e*1000).toFixed(2)} mm</b>.`} <small>Stretch drawn far larger than life. E = ${E/1000} GPa.</small>`; } };

F.mohr={ title:'One point, three numbers, one verdict', h:380, hs:270,
  notice:'Turn the element far enough and the shear disappears: those are the principal stresses, where the circle meets the axis. Von Mises boils all of it down to one number you can compare with yield.',
  goal:{text:'Make the point yield without moving any slider past 150.',test:s=>Math.max(Math.abs(s.x),Math.abs(s.y),Math.abs(s.q))<=150&&vm(s)>250},
  controls:[{id:'x',label:'σx',min:-300,max:300,step:10,val:140,fmt:v=>v+' MPa'},{id:'y',label:'σy',min:-300,max:300,step:10,val:40,fmt:v=>v+' MPa'},{id:'q',label:'τxy',min:-200,max:200,step:10,val:60,fmt:v=>v+' MPa'}],
  draw(g,s,t,w,h,C){ const X=+s.x,Y=+s.y,Q=+s.q,c=(X+Y)/2,R=Math.hypot((X-Y)/2,Q),V=vm(s),bad=V>250,a=.5*Math.atan2(2*Q,X-Y), st=w<560, ex=st?w*.24:w*.2, ey=h*.46, z=st?30:44;
    const box=(cx,cy,r,ang,f)=>{ g.save(); g.translate(cx,cy); g.rotate(-ang); g.fillStyle=bad?C0(C.warn,.35):C0(C.steel,.35); g.fillRect(-r,-r,2*r,2*r); g.strokeStyle=C.ink; g.lineWidth=2.5; g.strokeRect(-r,-r,2*r,2*r); f(r); g.restore(); };
    const nrm=(r,v,ax)=>{ if(Math.abs(v)<5)return; const l=10+Math.abs(v)/300*(st?26:46), s1=r+6; for(const d of[1,-1]){ const p=ax?[0,d*s1,0,d*(s1+l)]:[d*s1,0,d*(s1+l),0]; v>0?arrow(g,p[0],p[1],p[2],p[3],C.sunInk,3.5):arrow(g,p[2],p[3],p[0],p[1],C.iceInk,3.5); } };
    const sw=(1-Math.cos(t*.7))/2, an=a*ease(cl(sw*1.6-.3,0,1)), xx=c+R*Math.cos(2*(a-an)), yy=c-R*Math.cos(2*(a-an)), qq=R*Math.sin(2*(a-an));
    box(ex,ey,z,an,r=>{ nrm(r,xx,0); nrm(r,yy,1); if(Math.abs(qq)>6){ const l=Math.min(r*.8,8+Math.abs(qq)/200*r), d=Math.sign(qq); arrow(g,r+4,l*d,r+4,-l*d,C.ink,2.5); arrow(g,-r-4,-l*d,-r-4,l*d,C.ink,2.5); arrow(g,-l*d,-r-4,l*d,-r-4,C.ink,2.5); arrow(g,l*d,r+4,-l*d,r+4,C.ink,2.5); } });
    txt(g,Math.abs(qq)<=6?'shear gone':'turning…',ex,Math.min(h-14,ey+z*2.6),C.ink,{a:'center',s:14,w:600});
    const gx=st?w*.46:w*.42, gw=w-gx-14, k=gw/2/Math.max(330,Math.abs(c)+R+20), ox=gx+gw/2, oy=h*.46; line(g,[[gx,oy],[gx+gw,oy]],C.dim,1.5); line(g,[[ox,oy-gw/2],[ox,oy+gw/2]],C.dim,1.5); g.beginPath(); g.arc(ox+c*k,oy,R*k,0,7); g.fillStyle=C0(C.sun,.2); g.fill(); g.strokeStyle=C.sunInk; g.lineWidth=3.5; g.stroke();
    line(g,[[ox+xx*k,oy-qq*k],[ox+yy*k,oy+qq*k]],C.ink,2); dot(g,ox+xx*k,oy-qq*k,6,C.ink); dot(g,ox+yy*k,oy+qq*k,6,C.ink); dot(g,ox+(c+R)*k,oy,5,C.sunInk); dot(g,ox+(c-R)*k,oy,5,C.sunInk); txt(g,'σ₁ '+(c+R).toFixed(0),Math.min(ox+(c+R)*k+9,gx+gw-44),oy+17,C.ink,{s:13,w:650}); if(R>25)txt(g,'σ₂ '+(c-R).toFixed(0),Math.max(ox+(c-R)*k-9,gx+44),oy+17,C.ink,{a:'right',s:13,w:650}); txt(g,'σ',gx+gw,oy-12,C.dim,{a:'right'}); txt(g,'τ',ox+8,oy-gw/2+4,C.dim);
    return `Von Mises <b>${V.toFixed(0)} MPa</b> against a 250 MPa yield: <b>${bad?'it yields':'it holds, factor '+(V>1?(250/V).toFixed(1):'–')}</b>. <small>Plane stress: √(σx² − σxσy + σy² + 3τ²).</small>`; } };
function vm(s){ const X=+s.x,Y=+s.y,Q=+s.q; return Math.sqrt(X*X-X*Y+Y*Y+3*Q*Q); }

/* ---------- CFD ---------- */
F.operators={ title:'Drop a paddle wheel into the field', h:380,
  notice:'Divergence asks: is fluid being made here? Curl asks: would a tiny paddle wheel spin? A straight shear flow can spin it, and a curved flow can leave it still.',
  goal:{text:'Turn shear on, then make the wheel stand still.',test:s=>Math.abs(s.k)>=.4&&Math.abs(2*s.o-s.k)<.05},
  controls:[{id:'a',label:'Source',min:-1,max:1,step:.1,val:0,fmt:v=>(+v).toFixed(1)},{id:'o',label:'Rotation',min:-1,max:1,step:.1,val:.4,fmt:v=>(+v).toFixed(1)},{id:'k',label:'Shear',min:-2,max:2,step:.2,val:0,fmt:v=>(+v).toFixed(1)}],
  draw(g,s,t,w,h,C){ const a=+s.a,o=+s.o,k=+s.k, cx=w/2, cy=h/2, S=h/3.1; const V=(x,y)=>[a*x-o*y+k*y, a*y+o*x], div=2*a, cu=2*o-k; // y up
    for(let i=-6;i<=6;i++)for(let j=-3;j<=3;j++){ const x=i*.42,y=j*.42; if(Math.abs(x*S)>w/2-12)continue; const v=V(x,y), m=Math.hypot(v[0],v[1]); if(m<.02)continue; const l=.3*Math.min(1,.35+m*.5); arrow(g,cx+(x-v[0]/m*l/2)*S,cy-(y-v[1]/m*l/2)*S,cx+(x+v[0]/m*l/2)*S,cy-(y+v[1]/m*l/2)*S,C0(C.ink,cl(.18+m*.3,0,.6)),1.8); }
    if(!s._p){ s._p=[]; for(let i=0;i<70;i++) s._p.push([Math.random()*5-2.5,Math.random()*3-1.5,Math.random()*3]); s._w=0; s._l=t; } const dt=cl(t-s._l,0,.05); s._l=t; s._w+=cu/2*dt*2;
    s._p.forEach(p=>{ const v=V(p[0],p[1]); p[0]+=v[0]*dt*.9; p[1]+=v[1]*dt*.9; p[2]-=dt; if(p[2]<0||Math.abs(p[0])>w/2/S||Math.abs(p[1])>1.55){ p[0]=(Math.random()*2-1)*w/2/S; p[1]=Math.random()*3-1.5; p[2]=1.5+Math.random()*2; } dot(g,cx+p[0]*S,cy-p[1]*S,3,C.iceInk); });
    const q=1+div*.3*(1-Math.cos(t*2))/2, r=S*.42*q; g.strokeStyle=C.sunInk; g.lineWidth=3; g.setLineDash([7,6]); g.beginPath(); g.arc(cx,cy,r,0,7); g.stroke(); g.setLineDash([]);
    g.save(); g.translate(cx,cy); g.rotate(-s._w); for(let i=0;i<4;i++){ g.rotate(PI/2); g.fillStyle=i?C.steel:C.sun; g.strokeStyle=C.ink; g.lineWidth=2; g.beginPath(); g.rect(4,-7,S*.3,14); g.fill(); g.stroke(); } g.restore(); dot(g,cx,cy,8,C.ink);
    const sg=v=>(v>0?'+':'')+(Math.abs(v)<.05?0:v).toFixed(1); return `Divergence <b>${sg(div)}</b> (${Math.abs(div)<.05?'as much leaves as enters':div>0?'the ring grows':'the ring shrinks'}), curl <b>${sg(cu)}</b> (${Math.abs(cu)<.05?'the wheel is still':cu>0?'the wheel turns anticlockwise':'the wheel turns clockwise'}). <small>V = (ax − ωy + ky, ay + ωx).</small>`; } };

F.nozzle={ title:'Steady flow, accelerating particle', h:320, wide:1,
  notice:'Watch one point on the wall: the speed there never changes. Now follow the yellow particle: it speeds up. That is the convective term, with nothing unsteady about it.',
  goal:{text:'Make the particle leave four times faster than it came in.',test:s=>+s.c===4},
  controls:[{id:'c',label:'Contraction',min:1,max:5,step:.5,val:2.5,fmt:v=>v+' : 1'}],
  draw(g,s,t,w,h,C){ const c=+s.c, H=h*.26, cy=h*.34, x1=.32,x2=.68, A=u=>lerp(1,1/c,ease((u-x1)/(x2-x1))), up=[],dn=[]; for(let i=0;i<=60;i++){ const u=i/60; up.push([u*w,cy-H*A(u)]); dn.push([u*w,cy+H*A(u)]); }
    fill(g,up.concat(dn.slice().reverse()),C0(C.ice,.22)); line(g,up,C.ink,5); line(g,dn,C.ink,5);
    if(!s._p||s._c!==c){ s._c=c; let T=[0]; for(let i=1;i<=400;i++) T.push(T[i-1]+A((i-.5)/400)/400); s._T=T; s._p=1; } const T=s._T, tot=T[400], at=q=>{ let a=0,b=400; while(b-a>1){ const m=a+b>>1; T[m]<q?a=m:b=m; } return (a+(q-T[a])/((T[b]-T[a])||1))/400; };
    for(let l=-3;l<=3;l++) for(let i=0;i<13;i++){ const u=at((((i/13)+t*.13/tot*1+ (l&1)*.03)%1+1)%1*tot); dot(g,u*w,cy+l/3.6*H*A(u),3,C.iceInk); }
    const uu=at((t*.13/tot%1)*tot), v=1/A(uu), px=uu*w; dot(g,px,cy,10,C.sun); g.strokeStyle=C.ink; g.lineWidth=2.5; g.beginPath(); g.arc(px,cy,10,0,7); g.stroke(); arrow(g,px+12,cy,Math.min(w-4,px+16+v*20),cy,C.sunInk,4);
    const gy=h-22, gh=h*.2; line(g,[[0,gy],[w,gy]],C.dim,1.2); const vp=[]; for(let i=0;i<=80;i++) vp.push([i/80*w,gy-gh*(1/A(i/80))/5]); line(g,vp,C.sunInk,3); dot(g,px,gy-gh*v/5,6,C.ink); txt(g,'speed along the channel',8,gy-gh-2,C.dim,{s:13});
    return `Particle speed now <b>${v.toFixed(1)}</b> × inlet. ∂V/∂t = 0 everywhere, yet DV/Dt is ${uu>x1&&uu<x2&&c>1?'<b>positive right here</b>':'zero at this spot'}. <small>One-dimensional incompressible continuity: speed × area is constant.</small>`; } };

F.reynolds={ title:'Reynolds’ dye experiment', h:290, wide:1,
  notice:'Same pipe, same water. Only the speed changes, yet at some point the calm dye line breaks up and mixes across the whole pipe.',
  goal:{text:'Find the speed where the dye first starts to waver.',test:(s,m)=>{ if(s.r<=2300)m.a=1; if(s.r>=2350&&s.r<=3000)m.b=1; return m.a&&m.b; }},
  controls:[{id:'r',label:'Reynolds number',min:600,max:8000,step:50,val:1200,fmt:v=>(+v).toLocaleString('en')}],
  draw(g,s,t,w,h,C){ const R=+s.r, k=cl((R-2250)/2600,0,1), cy=h*.48, H=h*.34, sp=60+R*.035; g.fillStyle=C0(C.ice,.2); g.fillRect(0,cy-H,w,2*H); line(g,[[0,cy-H],[w,cy-H]],C.ink,5); line(g,[[0,cy+H],[w,cy+H]],C.ink,5);
    s._x=(s._x||0)+sp*cl(t-(s._l||t),0,.05); s._l=t; const X=s._x, n=(x,q)=>Math.sin((x-X)*.021+q*1.7)+.7*Math.sin((x-X*.86)*.047+q*3.1)+.5*Math.sin((x-X*1.13)*.093+q*5.3)+.3*Math.sin((x-X*.95)*.19+q*8.1);
    const grow=x=>k*ease((x/w-(.34-.28*k))/.5); const N=1+Math.round(k*7); for(let j=0;j<N;j++){ const p=[]; for(let x=0;x<=w;x+=5){ const a=grow(x); p.push([x,cy+cl(a*H*(.34*n(x,j)+ (N>1?(j/(N-1)-.5)*1.1:0)),-H+6,H-6)]); } line(g,p,C0(C.sunInk,j?.32:1),j?2:4); }
    const pv=[]; for(let i=-20;i<=20;i++){ const u=i/20; pv.push([w*.03+34*lerp(1-u*u,Math.pow(1-Math.abs(u),1/7)*.82,k),cy+u*H*.97]); } line(g,pv,C.ink,2); txt(g,'velocity profile',w*.03,cy+H+18,C.dim,{s:13});
    return R<2300?`<b>Laminar.</b> Layers slide past each other and the dye stays a thread.`:R<4000?`<b>Transitional.</b> Bursts come and go. The hardest regime to predict with a standard turbulence model.`:`<b>Turbulent.</b> Mixing fills the pipe and the velocity profile turns blunt.` ; } };

/* ---------- mounting ---------- */
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function colours(){ const c=getComputedStyle(document.documentElement), v=n=>c.getPropertyValue(n).trim(); return {ink:v('--ink'),dim:v('--dim'),line:v('--line'),panel:v('--panel'),steel:v('--steel'),sun:'#FFB21E',sunInk:v('--sun-ink'),ice:'#8FD3FF',iceInk:v('--ice-ink'),warn:v('--warn')}; }
const live=new Set(); let raf=0;
function tick(ms){ raf=0; live.forEach(f=>f.vis&&f.render(ms/1000)); if([...live].some(f=>f.vis)&&!reduce()) raf=requestAnimationFrame(tick); }
function kick(){ if(!raf) raf=requestAnimationFrame(tick); }
const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>{ es.forEach(e=>{ if(e.target._fig) e.target._fig.vis=e.isIntersecting; }); kick(); },{rootMargin:'80px'}):null;
function mount(host,name,opt){ const d=F[name]; if(!d) return; opt=opt||{}; const s={}, mem={}; let id=0;
  const ctl=d.controls.map(c=>{ if(c.opts){ s[c.id]=c.opts[0][0]; return `<div class="seg" role="group" aria-label="Choose">${c.opts.map((o,i)=>`<button type="button" data-c="${c.id}" data-v="${o[0]}" aria-pressed="${!i}">${o[1]}</button>`).join('')}</div>`; }
    s[c.id]=c.val; const i='fg-'+name+'-'+c.id+'-'+(id++); return `<div class="rng"><label for="${i}">${c.label}</label><output>${c.fmt(c.val)}</output><input id="${i}" type="range" data-c="${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.val}"></div>`; }).join('');
  host.className='wfig'; host.innerHTML=`<div class="wf-t">${d.title}</div><canvas role="img" aria-label="${d.title}. ${d.notice.replace(/"/g,'')}"></canvas><p class="wf-r" aria-live="off"></p><div class="wf-c">${ctl}</div>${d.goal?`<p class="wf-g${opt.done?' ok':''}"><span class="tick" aria-hidden="true"></span><span>${d.goal.text}</span></p>`:''}<p class="wf-n">${d.notice}</p>`;
  const cv=host.querySelector('canvas'), g=cv.getContext('2d'), out=host.querySelector('.wf-r'); let C=colours(), w=0,h=0, last='', hit=!!opt.done, touched=false;
  function size(){ w=cv.clientWidth||host.clientWidth||600; h=w<560?(d.hs||(d.wide?Math.min(d.h,w*.56+70):d.h*.94)):d.h; const r=Math.min(2,devicePixelRatio||1); cv.width=w*r; cv.height=h*r; cv.style.height=h+'px'; g.setTransform(r,0,0,r,0,0); }
  const f={ vis:!io, s, render(t){ if(!host.isConnected){ live.delete(f); io&&io.unobserve(host); return; } if(!w) size(); g.clearRect(0,0,w,h); g.save(); let r=''; try{ r=d.draw(g,s,reduce()?1.2:t,w,h,C); }finally{ g.restore(); } if(r!==last){ out.innerHTML=r; last=r; }
      if(touched&&!hit&&d.goal&&d.goal.test(s,mem)){ hit=true; host.querySelector('.wf-g').classList.add('ok'); opt.onGoal&&opt.onGoal(name); } }, recolour(){ C=colours(); f.render(performance.now()/1000); } };
  const settle=()=>{ if(reduce()){ for(let i=0;i<40;i++) f.render(1.2); } else kick(); };
  host.addEventListener('input',e=>{ const c=e.target.dataset.c; if(!c)return; if(!touched&&d.goal) d.goal.test(s,mem); touched=true; s[c]=+e.target.value; const k=d.controls.find(q=>q.id===c); e.target.previousElementSibling.textContent=k.fmt(s[c]); settle(); });
  host.addEventListener('click',e=>{ const b=e.target.closest('button[data-c]'); if(!b)return; if(!touched&&d.goal) d.goal.test(s,mem); touched=true; s[b.dataset.c]=b.dataset.v; b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b)); settle(); });
  host._fig=f; live.add(f); io&&io.observe(host); new ResizeObserver(()=>{ if(cv.clientWidth!==w){ size(); f.render(performance.now()/1000); } }).observe(cv); if(!io) kick(); if(reduce()) requestAnimationFrame(settle); return f; }
window.GU_FIG={ mount, all:F, recolour:()=>live.forEach(f=>f.recolour()) };
})();
