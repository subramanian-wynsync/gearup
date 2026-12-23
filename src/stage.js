// GearUp homepage stage: one procedural car, five ways of looking at it.
// Every panel is the same lofted surface; the fragment shader decides which part of it each mesh keeps.
// Built with esbuild → assets/stage.js (see SETUP.md).
import * as THREE from 'three';
import { buildBIW } from './biw.js';

const L = 2.2;                         // half length (m)
const WHEELS = [-1.36, 1.34], R = 0.335;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Monotone cubic through control points (no overshoot, so the roofline stays clean).
function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
const TOP = curve([[-2.2, .66], [-2.08, .76], [-1.8, .85], [-1.35, .93], [-.98, 1.0], [-.7, 1.13], [-.38, 1.29], [-.05, 1.395], [.3, 1.43], [.75, 1.415], [1.2, 1.35], [1.55, 1.24], [1.82, 1.1], [2.02, .98], [2.2, .9]]);
const BELT = curve([[-2.2, .6], [-2.05, .69], [-1.8, .76], [-1.3, .83], [-.8, .885], [0, .925], [.9, .965], [1.5, .985], [1.9, .95], [2.2, .84]]);
const BOT = curve([[-2.2, .3], [-1.9, .23], [-1.2, .21], [1.2, .22], [1.9, .3], [2.2, .42]]);
const NEXP = curve([[-2.2, 2.3], [-1.05, 2.5], [-.5, 3.3], [.9, 3.4], [1.6, 2.9], [2.2, 2.4]]);
function halfW(x) {
  const c = x < 0 ? 1.25 : 1.35, n = x < 0 ? 2.5 : 2.9, a = Math.abs(x);
  const base = .905 + .012 * smooth(-.5, 1.3, x);
  if (a <= c) return base;
  return base * Math.pow(Math.max(0, 1 - Math.pow((a - c) / (L - c), n)), 1 / n);
}
const BULGE = curve([[0, .915], [.22, .965], [.5, 1], [.78, .985], [.93, .965], [1, .935]]);

// u: 0…1 body side (sill → shoulder), 1…2 upper (shoulder → centreline)
function surf(x, u, out) {
  const w = halfW(x), yb = BOT(x), ys = BELT(x), yt = TOP(x), h = Math.max(.02, yt - ys);
  let y, z;
  if (u <= 1) {
    y = mix(yb, ys, u); z = w * BULGE(u);
    for (const wx of WHEELS) { const d = Math.hypot(x - wx, y - R); z += .03 * Math.exp(-Math.pow((d - R - .05) / .11, 2)) * smooth(.2, .7, w); }
  } else {
    const a = (u - 1) * Math.PI / 2, e = 2 / NEXP(x);
    const s = Math.pow(Math.sin(a), e), c = Math.pow(Math.max(0, Math.cos(a)), e);
    y = ys + h * s; z = w * .935 * c;
    z *= 1 - .30 * smooth(.12, .5, h) * s * clamp(h / .5, 0, 1);
  }
  // rake the nose and tail a little
  const lean = x < 0 ? smooth(-1.6, -2.2, x) * (y - .5) * .28 : -smooth(1.5, 2.2, x) * Math.max(0, y - .55) * .22;
  out[0] = x + lean; out[1] = y; out[2] = z; return out;
}

const NX = 230, NU = 74;
function buildSurface() {
  const pos = [], uv = [], v = [0, 0, 0];
  const xs = [];
  for (let i = 0; i <= NX; i++) { const t = i / NX * 2 - 1; xs.push(L * (Math.sin(t * Math.PI / 2) * .55 + t * .45)); }
  for (const side of [1, -1]) for (let i = 0; i <= NX; i++) for (let j = 0; j <= NU; j++) {
    const u = 2 * j / NU; surf(xs[i], u, v); pos.push(v[0], v[1], v[2] * side); uv.push(xs[i], u);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('pu', new THREE.Float32BufferAttribute(uv, 2));
  const idx = [], S = (NX + 1) * (NU + 1);
  for (let s = 0; s < 2; s++) for (let i = 0; i < NX; i++) for (let j = 0; j < NU; j++) {
    const a = s * S + i * (NU + 1) + j, b = a + NU + 1;
    if (s === 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  g.setIndex(idx); g.computeVertexNormals();
  // weld the shading across the centreline
  const n = g.attributes.normal;
  for (let i = 0; i <= NX; i++) { const a = i * (NU + 1) + NU, b = a + S; const nx = n.getX(a) + n.getX(b), ny = n.getY(a) + n.getY(b), l = Math.hypot(nx, ny) || 1; n.setXYZ(a, nx / l, ny / l, 0); n.setXYZ(b, nx / l, ny / l, 0); }
  return { g, idx, xs };
}

// Part list. id drives the mask in the shader; box = loose [x0,x1,u0,u1] used to keep each index small.
// kind: 0 sheet metal, 1 plastic, 2 glass, 3 lamp, 4 inner structure
const PARTS = [
  { id: 1, name: 'hood', kind: 0, box: [-2.2, -.7, 1, 2], off: [-.2, .78, 0] },
  { id: 2, name: 'fender', kind: 0, box: [-2.2, -.5, 0, 1.6], off: [-.18, .1, .8] },
  { id: 3, name: 'front door', kind: 0, box: [-1.1, .5, 0, 2], off: [-.05, 0, 1.12] },
  { id: 4, name: 'rear door', kind: 0, box: [.2, 1.5, 0, 2], off: [.1, 0, 1.12] },
  { id: 5, name: 'body side outer', kind: 0, box: [-1.1, 2.2, 0, 2], off: [.3, .1, .8] },
  { id: 6, name: 'roof', kind: 0, box: [-.4, 1.4, 1, 2], off: [.05, .74, 0] },
  { id: 7, name: 'tailgate', kind: 0, box: [1.3, 2.2, .4, 2], off: [.95, .3, 0] },
  { id: 8, name: 'front bumper', kind: 1, box: [-2.2, -1.4, 0, 2], off: [-.62, -.02, 0] },
  { id: 9, name: 'rear bumper', kind: 1, box: [1.4, 2.2, 0, 1.2], off: [.66, -.05, 0] },
  { id: 10, name: 'cladding', kind: 1, box: [-2, 2, 0, 1], off: [0, -.02, .42] },
  { id: 11, name: 'windscreen', kind: 2, box: [-1.2, .1, 1, 2], off: [-.42, .5, 0] },
  { id: 12, name: 'side glass', kind: 2, box: [-1, 1.7, 1, 2], off: [0, .12, .6] },
  { id: 13, name: 'rear glass', kind: 2, box: [.9, 2, 1, 2], off: [.5, .52, 0] },
  { id: 14, name: 'lamps', kind: 3, box: [-2.2, 2.2, .5, 2], off: [0, 0, 0] },
  { id: 21, name: 'hood inner', kind: 4, box: [-2.2, -.7, 1, 2], off: [-.12, .42, 0], inset: .03 },
  { id: 22, name: 'front door inner', kind: 4, box: [-1.1, .5, 0, 2], off: [-.03, 0, .62], inset: .055 },
  { id: 23, name: 'rear door inner', kind: 4, box: [.2, 1.5, 0, 2], off: [.06, 0, .62], inset: .055 },
  { id: 24, name: 'tailgate inner', kind: 4, box: [1.3, 2.2, .4, 2], off: [.55, .18, 0], inset: .04 },
];

const MASK = /* glsl */`
uniform float uPart;
float arch(vec3 p){ return min(distance(p.xy,vec2(${WHEELS[0].toFixed(2)},${R})),distance(p.xy,vec2(${WHEELS[1].toFixed(2)},${R}))); }
// zn: lateral position relative to the upper body half width, 0 centre … 1 shoulder
int partAt(vec3 p, vec2 pu, float zn){
  float x=pu.x,u=pu.y; float az=abs(p.z);
  float da=arch(p);
  bool side=u<1.0;
  float hh=u-1.0;
  // lamps first
  float hl=(x+2.13)*.16;
  if(x<-1.66 && p.y>.655+hl && p.y<.712+hl && az>.40) return 14;
  if(x>1.93 && p.y>.80 && p.y<.862) return 14;
  if(x>1.62 && x<=1.93 && p.y>.80+.0 && p.y<.862 && side) return 14;
  // plastics
  if(side && da<${(R + .115).toFixed(3)} && da>0.0 && p.y<${(R + .40).toFixed(2)}) return 10;
  if(x<-1.80+.10*smoothstep(.3,.7,p.y) && p.y<.70+(x+2.2)*.1) return 8;
  if(x<-2.02) return 8;
  if(x>1.74-.06*smoothstep(.3,.6,p.y) && p.y<.64) return 9;
  if(side && p.y<.315) return 10;
  // glass
  float cowl=-1.0+.26*az*az;
  if(u>1.0 && x>cowl && x<-.10+.10*az*az && zn<.80) return 11;
  if(u>1.0 && x>1.20-.08*az*az && x<1.80 && zn<.74) return 13;
  float hgt=(p.y);
  if(u>1.035 && u<1.60 && x>-.84 && x<1.42 && zn>.845) return 12;
  // metal
  if(u>1.0 && x<=cowl && zn<.88 && x>-2.02) return 1;
  if(u>1.0 && zn<=.845 && x>-.97 && x<1.75 && !(zn<=.80 && x>-.12 && x<1.22)) return 5; // body side outer: A-pillar, roof rail, quarter
  if(x<-.70) return 2;
  if(u>1.0 && zn<=.845 && x>-.12 && x<1.22) return 6;
  if(x>1.70 && p.y>.64 && zn<.86) return 7;
  if(u>1.0 && zn<=.845 && x>1.75) return 7;
  if(x<.30) return 3;
  if(x<1.02+.24*smoothstep(.55,.95,p.y)) return 4;
  return 5;
}
// Closure inners: the pressed panel behind each skin. Returns distance to the nearest opening (negative = hole).
float rbox(vec2 p, vec2 c, vec2 h, float r){ vec2 q=abs(p-c)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float innerAt(int id, vec3 p, vec2 pu, float zn){
  float x=pu.x, d=1.; vec2 q=p.xy; float az=abs(p.z);
  if(id==21){ if(partAt(p,pu,zn)!=1) return -1.;
    float cx=x+1.44; // bonnet webs: a ring of openings round a centre cone field
    for(int i=0;i<3;i++){ float zc=float(i)*.235; d=min(d,(length(vec2((x+1.72-.05*float(i))/1.0,(az-zc)/.9))-.078)); d=min(d,(length(vec2((x+1.20-.045*float(i))/1.15,(az-zc)/.9))-.080)); }
    for(int i=0;i<3;i++){ float zc=.118+float(i)*.235; d=min(d,length(vec2((x+1.46-.05*float(i)),(az-zc)/.95))-.072); }
    return d; }
  if(id==22){ if(partAt(p,pu,zn)!=3) return -1.; if(pu.y>1.) return 1.;
    d=min(rbox(q,vec2(-.12,.60),vec2(.27,.095),.07),length(q-vec2(-.50,.47))-.082); d=min(d,rbox(q,vec2(-.52,.70),vec2(.075,.05),.04)); d=min(d,rbox(q,vec2(-.10,.415),vec2(.22,.028),.028)); d=min(d,length(q-vec2(.22,.42))-.024); return d; }
  if(id==23){ if(partAt(p,pu,zn)!=4) return -1.; if(pu.y>1.) return 1.;
    d=min(rbox(q,vec2(.66,.64),vec2(.22,.085),.065),length(q-vec2(.45,.46))-.066); d=min(d,rbox(q,vec2(.70,.44),vec2(.11,.028),.028)); d=min(d,rbox(q,vec2(1.03,.80),vec2(.06,.035),.03)); return d; }
  if(id==24){ if(partAt(p,pu,zn)!=7) return -1.; d=min(rbox(vec2(az,p.y),vec2(.22,.76),vec2(.13,.05),.04),rbox(vec2(az,p.y),vec2(.52,.80),vec2(.09,.05),.04)); return d; }
  return -1.; }`;

// Stress field used for the FEA look: hot at the pillar joints, sills and strut area.
const STRESS = /* glsl */`
float hot(vec3 p, vec3 c, float r){ vec3 d=vec3(p.xy,abs(p.z))-c; return exp(-dot(d,d)/(r*r)); }
float stress(vec3 p){
  float s=.10+.10*smoothstep(1.9,.2,abs(p.x));
  s+=.95*hot(p,vec3(-.82,.92,.80),.24)+.80*hot(p,vec3(.31,1.34,.58),.22)+.70*hot(p,vec3(.31,.30,.88),.26);
  s+=.90*hot(p,vec3(1.34,1.00,.82),.28)+.55*hot(p,vec3(-1.36,.80,.86),.26)+.5*hot(p,vec3(-.05,1.38,.52),.2)+.6*hot(p,vec3(1.62,1.18,.50),.22);
  s+=.45*hot(p,vec3(1.34,.75,.93),.22);
  return s; }
vec3 ramp(float t){ t=clamp(t,0.,1.);
  vec3 a=vec3(.055,.235,.42),b=vec3(.13,.62,.74),c=vec3(.56,.83,.42),d=vec3(1.,.74,.12),e=vec3(.90,.22,.10);
  if(t<.25) return mix(a,b,t/.25); if(t<.5) return mix(b,c,(t-.25)/.25); if(t<.75) return mix(c,d,(t-.5)/.25); return mix(d,e,(t-.75)/.25); }`;

const U_SHOW = [{ value: 1 }, { value: 1 }];   // skins, structure
const U = {                       // shared by every body mesh
  uTime: { value: 0 }, uExplode: { value: 0 }, uMetal: { value: 0 }, uPlastic: { value: 0 }, uDraw: { value: 0 },
  uFea: { value: 0 }, uFlow: { value: 0 }, uTwist: { value: 0 }, uCut: { value: 3 }, uPaper: { value: new THREE.Color('#EDEFF0') }, uInk: { value: new THREE.Color('#0B1B2B') },
};

function bodyMaterial(p) {
  const glass = p.kind === 2;
  const m = new THREE.MeshPhysicalMaterial({
    color: glass ? '#0a1016' : p.kind === 1 ? '#15191d' : p.kind === 3 ? '#ffffff' : p.kind === 4 ? '#b9c4cd' : '#FFB21E',
    metalness: p.kind === 0 ? .25 : p.kind === 4 ? .85 : 0, roughness: glass ? .06 : p.kind === 1 ? .62 : p.kind === 4 ? .42 : .34,
    clearcoat: p.kind === 0 || glass ? 1 : 0, clearcoatRoughness: .06, side: THREE.DoubleSide, envMapIntensity: .95,
    transparent: true,
  });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uPart: { value: p.id }, uOff: { value: new THREE.Vector3(...p.off) }, uKind: { value: p.kind }, uInset: { value: p.inset || 0 }, uShow: U_SHOW[p.kind === 4 ? 1 : 0] });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 pu; varying vec2 vPu; varying vec3 vP;
        uniform vec3 uOff; uniform float uExplode,uTwist,uKind,uPlastic,uMetal,uInset;`)
      .replace('#include <begin_vertex>', `
        vec3 transformed=position; vPu=pu; vP=position;
        if(uKind>3.5) transformed-=normal*uInset;
        float an=uTwist*position.x*.13; float cs=cos(an),sn=sin(an);
        vec3 q=transformed-vec3(0.,.62,0.); transformed=vec3(q.x,cs*q.y-sn*q.z,sn*q.y+cs*q.z)+vec3(0.,.62,0.);
        vec3 off=uOff; off.z*=sign(position.z);
        transformed+=off*uExplode;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPu; varying vec3 vP;
        uniform float uShow,uKind,uTime,uMetal,uPlastic,uDraw,uFea,uFlow,uTwist,uCut; uniform vec3 uPaper,uInk;
        ${MASK} ${STRESS}
        float ln(float v,float w){ float d=fwidth(v); return 1.-smoothstep(d*w,d*(w+1.),abs(fract(v-.5)-.5)); }`)
      .replace('#include <color_fragment>', `
        float a_=(vPu.y-1.)*1.5707963; float zn=vPu.y<1.?1.:pow(max(cos(a_),0.0001),2./mix(2.5,3.35,smoothstep(-1.05,-.4,vPu.x)));
        if(arch(vP)<${(R + .045).toFixed(3)} && vPu.y<1.) discard;
        int me=int(uPart+.5);
        float inn=1.; if(me>20){ inn=innerAt(me,vP,vPu,zn); if(inn<0.) discard; }
        else {
          if(partAt(vP,vPu,zn)!=me) discard;
        }
        // shut lines: sample the neighbours a couple of millimetres away
        float edge=0.;
        if(me<20){ vec2 e=vec2(.0055,0.); 
          vec3 px=dFdx(vP),py=dFdy(vP); vec2 ux=dFdx(vPu),uy=dFdy(vPu);
          float sc=clamp(.0065/max(length(px)+length(py),1e-5),.6,3.);
          float zx=dFdx(zn),zy=dFdy(zn);
          if(partAt(vP+px*sc,vPu+ux*sc,zn+zx*sc)!=me||partAt(vP-px*sc,vPu-ux*sc,zn-zx*sc)!=me||partAt(vP+py*sc,vPu+uy*sc,zn+zy*sc)!=me||partAt(vP-py*sc,vPu-uy*sc,zn-zy*sc)!=me) edge=1.;
        }
        vec3 col=diffuseColor.rgb; float al=1.;
        bool lamp=uKind>2.5&&uKind<3.5;
        if(lamp&&vP.x>0.) col=vec3(.75,.03,.02);
        if(me==8){ // grille mouth
          if(vP.y<.50&&vP.y>.33&&abs(vP.z)<.56){ col=vec3(.012); if(ln(vP.y*46.,1.)>.5) col=vec3(.09); } else if(vP.y>.50) col=mix(col,vec3(1.,.445,.012),1.); }
        if(me==9&&vP.y>.46) col=vec3(1.,.445,.012);
        if(me==12&&vPu.x>.24&&vPu.x<.34) col=vec3(.02);
        // Body in White: bare galvanised steel
        vec3 steel=vec3(.86,.90,.94);
        if(uKind<.5) col=mix(col,steel,uMetal);
        if(uKind>.5&&uKind<3.5) al*=1.-uMetal;
        // Plastics and glazing: metal steps back, polymer steps forward
        if(uKind<.5||uKind>3.5) al*=1.-uPlastic*.93;
        if(uKind>.5&&uKind<1.5) col=mix(col,vec3(1.,.445,.012),uPlastic);
        if(uKind>1.5&&uKind<2.5) col=mix(col,vec3(.27,.65,1.),uPlastic*.85);
        if(uKind>3.5){ al*=clamp(uMetal+uPlastic,0.,1.); col*=mix(1.55,1.,smoothstep(.004,.011,inn))*mix(.62,1.,smoothstep(.011,.026,inn)); }
        al*=mix(1.,uShow,uMetal);
        // wind tunnel: clay model
        if(!lamp) col=mix(col,uKind<1.5?vec3(.80,.83,.85):vec3(.30,.36,.41),uFlow);
        edge*=1.-uDraw;
        col*=1.-edge*.86*(1.-uFea);
        float gridL=max(ln(vPu.x*17.,.7),ln(vPu.y*15.,.7));
        float st=0.;
        if(uFea>.001){ st=stress(vP)*(.14+.95*abs(uTwist)); st=floor(st*11.)/11.; col=mix(col,ramp(st)*(1.-.45*gridL),uFea); }
        if(uDraw>.001){
          float sec=ln(vPu.x*5.,.6)*.28; float wl=ln(vP.y*10.,.6)*.20;
          col=mix(col,uPaper,uDraw);
        }
        diffuseColor.rgb=col; diffuseColor.a*=al; if(diffuseColor.a<.01) discard;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.30,uMetal*step(uKind,.5)); roughnessFactor=mix(roughnessFactor,.75,max(uFea,uFlow));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,.92,uMetal*step(uKind,.5)); metalnessFactor*=1.-max(uFea,uFlow);`)
      .replace('#include <opaque_fragment>', `
        float drl=vP.x<0.?smoothstep(.0,.012,vP.y-(.695+(vPu.x+2.13)*.16)):1.; if(lamp) outgoingLight=mix(outgoingLight,vec3(.02),.8*step(vP.x,0.)*(1.-uDraw)*(1.-uFea)); if(lamp) outgoingLight+= (vP.x<0.?vec3(1.,.97,.9)*(.10+1.5*drl):vec3(1.1,.04,.02))*(1.-uFea)*(1.-uDraw)*(1.-uFlow*.8);
        if(uKind<.5||uKind>3.5) outgoingLight+=diffuseColor.rgb*.13*uMetal;
        if(uFea>.001) outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.62+.55*clamp(normal.y*.5+.6,0.,1.)),uFea*.95);
        if(uDraw>.001){
          float e2=0.; vec3 px=dFdx(vP),py=dFdy(vP); vec2 ux=dFdx(vPu),uy=dFdy(vPu); float zx=dFdx(zn),zy=dFdy(zn);
          if(me<20&&(partAt(vP+px*1.1,vPu+ux*1.1,zn+zx*1.1)!=me||partAt(vP-px*1.1,vPu-ux*1.1,zn-zx*1.1)!=me||partAt(vP+py*1.1,vPu+uy*1.1,zn+zy*1.1)!=me||partAt(vP-py*1.1,vPu-uy*1.1,zn-zy*1.1)!=me)) e2=1.;
          float sil=smoothstep(.30,.10,abs(dot(normalize(normal),normalize(vViewPosition))));
          float sec=ln(vPu.x*5.,.5)*.26+ln(vPu.y*7.,.5)*.12+ln(vP.z*4.,.5)*.0;
          float cut=1.-smoothstep(.010,.018,abs(vPu.x-uCut));
          vec3 pc=mix(uPaper,uInk,clamp(max(e2*.95,max(sil*.9,sec)),0.,1.));
          if(uKind>1.5&&uKind<2.5) pc=mix(pc,vec3(.33,.60,.78),.22);
          pc=mix(pc,uPaper*1.0,smoothstep(.02,.0,vPu.x-uCut)*0.);
          float past=step(vPu.x,uCut); // ahead of the section plane only the outline is kept
          pc=mix(pc,mix(uPaper,uInk,max(e2*.45,sil*.4)),past*.85);
          pc=mix(pc,vec3(.93,.36,.0),cut);
          outgoingLight=mix(outgoingLight,pc,uDraw); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gu-body';
  return m;
}

function envTexture(renderer) {
  // a light tent: long softboxes over a dark room, which is what makes body panels read
  const s = new THREE.Scene(); s.background = new THREE.Color('#141d26');
  const box = (w, h, x, y, z, i, c = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(9, 1.5, 0, 6, 0, 7); box(10, 1.1, 0, 3.2, 6, 3.6); box(10, 1.1, 0, 3.2, -6, 3); box(2, 4, -8, 2, 0, 2.4, '#ffe3b0'); box(2, 4, 8, 2, 1, 2.2, '#bfe4ff');
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#0d151d' })); fl.rotation.x = -Math.PI / 2; fl.position.y = -2; s.add(fl);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .02).texture; g.dispose(); return t;
}

function wheel() {
  const g = new THREE.Group(), pts = [];
  for (const [r, y] of [[.215, -.105], [.29, -.115], [.322, -.105], [.335, -.075], [.335, .075], [.322, .105], [.29, .115], [.215, .105]]) pts.push(new THREE.Vector2(r, y));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), new THREE.MeshStandardMaterial({ color: '#0d0f11', roughness: .85 })); g.add(tyre);
  const rimM = new THREE.MeshStandardMaterial({ color: '#aeb7bf', metalness: .9, roughness: .28 });
  const lip = new THREE.Mesh(new THREE.LatheGeometry([[.205, .112], [.222, .108], [.222, -.09], [.2, -.09]].map(a => new THREE.Vector2(a[0], a[1])), 64), rimM); lip.material.side = THREE.DoubleSide; g.add(lip);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .02, 40), new THREE.MeshStandardMaterial({ color: '#59626b', metalness: .8, roughness: .45 })); disc.position.y = .02; g.add(disc);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(.21, .21, .01, 40), new THREE.MeshStandardMaterial({ color: '#07090b', roughness: 1 })); back.position.y = -.03; g.add(back);
  const sh = new THREE.Shape(); sh.moveTo(-.021, .03); sh.lineTo(-.034, .212); sh.lineTo(.004, .212); sh.lineTo(.021, .03); sh.closePath();
  const sg = new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: true, bevelSize: .004, bevelThickness: .005, bevelSegments: 2 });
  for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(sg, rimM); m.rotation.set(-Math.PI / 2, 0, i * Math.PI / 5, 'XYZ'); m.position.y = .075; g.add(m); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.04, .046, .04, 24), rimM); hub.position.y = .085; g.add(hub);
  g.traverse(o => { if (o.material) { o.material.transparent = true; } });
  return g;
}

function beams() {   // side-intrusion beams travel with the door inners
  const g = [], m = new THREE.MeshStandardMaterial({ color: '#ffa51a', metalness: .45, roughness: .42, transparent: true });
  for (const s of [1, -1]) for (const [a, b] of [[[-.66, .66], [.24, .45]], [[.38, .66], [.98, .5]]]) { const A = new THREE.Vector3(a[0], a[1], .885 * s), B = new THREE.Vector3(b[0], b[1], .89 * s), l = A.distanceTo(B), o = new THREE.Mesh(new THREE.CylinderGeometry(.019, .019, l, 16), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); o.userData = { p: o.position.clone(), s }; g.push(o); }
  return { list: g, m };
}

// SEI emblem: cut-metal letters on midnight enamel inside a chrome oval. The E is three free bars, the middle one saffron.
const SEI = (() => {
  const sh = pts => pts.map(([x, y]) => [x + y * .2, y]), at = (pts, dx) => pts.map(([x, y]) => [x + dx, y]);
  const S = [[1, 1], [.13, 1], [0, .87], [0, .51], [.13, .38], [.75, .38], [.75, .24], [0, .24], [.0, 0], [.87, 0], [1, .13], [1, .49], [.87, .62], [.25, .62], [.25, .76], [1, .76]];
  const bar = (y, w) => [[0, y], [w, y], [w, y + .24], [0, y + .24]];
  const list = [[sh(S), 0], ...[0, .38, .76].map((y, i) => [sh(at(bar(y, i === 1 ? .86 : 1), 1.24)), i === 1 ? 1 : 0]), [sh(at([[0, 0], [.27, 0], [.27, 1], [0, 1]], 2.48)), 0]];
  return { list, w: 2.95 };
})();
function emblem(size) {   // size = width in metres, facing +z
  const g = new THREE.Group(), a = size / 2, b = a * .52, mats = [];
  const mat = o => { const m = new THREE.MeshPhysicalMaterial({ transparent: true, ...o }); mats.push(m); return m; };
  const chrome = mat({ color: '#f3f6f8', metalness: 1, roughness: .13, envMapIntensity: 1.5 }), letter = mat({ color: '#ffffff', metalness: .35, roughness: .28, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .32, clearcoat: 1 }), enamel = mat({ color: '#0a1c30', side: THREE.DoubleSide, metalness: .2, roughness: .25, clearcoat: 1, clearcoatRoughness: .05 }), sun = mat({ color: '#FFB21E', metalness: .2, roughness: .3, emissive: new THREE.Color('#FFB21E'), emissiveIntensity: .35, clearcoat: 1 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), enamel); dome.rotation.x = Math.PI / 2; dome.scale.set(a * .97, a * .09, b * .97); g.add(dome);
  const back = new THREE.Mesh(new THREE.CircleGeometry(1, 48), enamel); back.scale.set(a, b, 1); g.add(back);
  const ringPts = Array.from({ length: 96 }, (_, i) => { const t = i / 96 * Math.PI * 2; return new THREE.Vector3(Math.cos(t) * a, Math.sin(t) * b, a * .035); });
  const ring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPts, true), 160, a * .065, 14, true), chrome); g.add(ring);
  const k = a * 1.42 / SEI.w;
  for (const [pts, c] of SEI.list) { const sp = new THREE.Shape(pts.map(q => new THREE.Vector2((q[0] - SEI.w / 2) * k, (q[1] - .5) * k))); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sp, { depth: a * .05, bevelEnabled: true, bevelSize: k * .025, bevelThickness: a * .025, bevelSegments: 3 }), c ? sun : letter); m.position.z = a * .075; g.add(m); }
  g.traverse(o => { if (o.isMesh) o.renderOrder = 6; }); g.userData.mats = mats; return g;
}
function capTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.beginPath(); x.arc(128, 128, 127, 0, 7); x.fillStyle = '#0a1c30'; x.fill(); const k = 176 / SEI.w;
  for (const [pts, s] of SEI.list) { x.beginPath(); pts.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](128 + (q[0] - SEI.w / 2) * k, 128 - (q[1] - .5) * k)); x.fillStyle = s ? '#FFB21E' : '#f3f6f8'; x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Streamlines over an obstacle: each line keeps its order, squeezed by the body and spilling into the wake.
function flowLines(count) {
  const N = 90, pos = [], t = [], sp = [], sd = [], idx = []; let k = 0;
  const env = x => x < -L ? .62 * Math.exp(-Math.pow((x + L) / .55, 2)) : x > L ? mix(.95, .35, smooth(L, 5.5, x)) : Math.max(.62, TOP(x) + .02);
  const wid = x => x < -L ? .75 * Math.exp(-Math.pow((x + L) / .5, 2)) : x > L ? mix(.84, .3, smooth(L, 5.5, x)) : Math.max(.72, halfW(x) + .035);
  const rows = [];
  for (let i = 0; i < count; i++) {
    const over = i % 5 < 3;
    rows.push(over ? { over, z: (Math.random() * 2 - 1) * .8, h: Math.pow(Math.random(), 1.7) * .95 + .012 } : { over, s: i % 2 ? 1 : -1, y: .3 + Math.random() * .62, h: Math.pow(Math.random(), 1.7) * .7 + .015 });
  }
  for (const r of rows) {
    const seed = Math.random(); let px, py, pz;
    for (let j = 0; j <= N; j++) {
      const x = mix(-4.6, 5.2, j / N); let y, z, s;
      const wake = smooth(1.95, 3.6, x);
      if (r.over) {
        const lat = Math.max(0, 1 - Math.pow(Math.abs(r.z) / .98, 4)), T = env(x) * mix(.82, 1, lat);
        y = r.h + T * Math.exp(-r.h * .55); z = r.z * (1 - .16 * smooth(-1, .4, x) * (1 - wake));
        s = clamp(.32 + (T - .85) * 1.0, 0, 1); y += wake * .06 * Math.sin(x * 5 + seed * 30) * (1 - r.h);
      } else {
        const W = wid(x); z = r.s * (r.h + W * Math.exp(-r.h * .5)); y = r.y; s = clamp(.18 + (W - .55) * .8, 0, 1);
        z += wake * .07 * Math.sin(x * 6 + seed * 40);
      }
      if (x < -1.9 && x > -2.9) s *= mix(.15, 1, clamp(Math.abs(x + 2.4) / .5 + r.h * .8, 0, 1));
      s *= 1 - wake * .75;
      pos.push(x, y, z); t.push(j / N); sp.push(s); sd.push(seed);
      if (j) idx.push(k - 1, k); k++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('t', new THREE.Float32BufferAttribute(t, 1));
  g.setAttribute('sp', new THREE.Float32BufferAttribute(sp, 1)); g.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uV: { value: .5 }, uFade: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: 'attribute float t,sp,sd; varying float vT,vS,vD; void main(){ vT=t; vS=sp; vD=sd; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float vT,vS,vD; uniform float uT,uA,uV; uniform vec4 uFade; ${STRESS}
      void main(){ float p=fract(vT*1.6-uT*(.75+.5*vD)+vD*7.); float dash=smoothstep(.0,.62,p)*smoothstep(1.,.93,p);
      float s=clamp(vS*(.55+.75*uV),0.,1.); vec3 c=mix(vec3(.02,.33,.52),ramp(s*1.05),.85); float a=(.10+.9*dash)*uA*smoothstep(0.,.06,vT)*smoothstep(1.,.8,vT);
      a*=uFade.z>.5?smoothstep(uFade.x,uFade.y,gl_FragCoord.x):smoothstep(uFade.x,uFade.y,gl_FragCoord.y);
      gl_FragColor=vec4(c,a); }` });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 5; return l;
}

function weldSpots() {
  const v = [0, 0, 0], p = [];
  const put = (x, u) => { surf(x, u, v); if (Math.min(...WHEELS.map(w => Math.hypot(v[0] - w, v[1] - R))) < R + .08) return; p.push(v[0], v[1], v[2], v[0], v[1], -v[2]); };
  for (let x = -.92; x < 1.7; x += .055) { put(x, 1.0); put(x, .1); if (x > -.7 && x < 1.5) put(x, 1.62); }
  for (let u = .1; u < 1.6; u += .055) { put(.31, u); if (u < 1) { put(-.86, u); } put(1.27, u); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('sd', new THREE.Float32BufferAttribute(Array.from({ length: p.length / 3 }, () => Math.random()), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uS: { value: 1 } },
    vertexShader: 'attribute float sd; uniform float uT,uA,uS; varying float vF; void main(){ float f=fract(uT*.32+sd*9.); vF=pow(1.-f,7.); vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=(3.+30.*vF)*uS*(4./-q.z)*step(.01,uA); }',
    fragmentShader: 'varying float vF; uniform float uA; void main(){ float d=length(gl_PointCoord-.5)*2.; float c=smoothstep(1.,0.,d); gl_FragColor=vec4(mix(vec3(1.,.62,.12),vec3(1.,.97,.88),vF),(c*c*(.35+vF))*uA); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}

function dims() {
  // dimension lines for the drawing view (metres → labelled in mm by the page)
  const p = []; const l = (a, b) => p.push(...a, ...b); const z = .98;
  const [f, r] = WHEELS, y = -.16;
  l([f, y, z], [r, y, z]); l([f, .3, z], [f, y - .05, z]); l([r, .3, z], [r, y - .05, z]);
  l([-2.2, y - .2, z], [2.2, y - .2, z]); l([-2.2, .4, z], [-2.2, y - .25, z]); l([2.2, .6, z], [2.2, y - .25, z]);
  l([2.45, 0, z], [2.45, 1.43, z]); l([.3, 1.43, z], [2.5, 1.43, z]); l([1.7, 0, z], [2.5, 0, z]);
  for (const [x, yy, s] of [[f, y, 1], [r, y, -1], [-2.2, y - .2, 1], [2.2, y - .2, -1]]) { l([x, yy, z], [x + .07 * s, yy + .022, z]); l([x, yy, z], [x + .07 * s, yy - .022, z]); }
  for (const [yy, s] of [[0, 1], [1.43, -1]]) { l([2.45, yy, z], [2.472, yy + .07 * s, z]); l([2.45, yy, z], [2.428, yy + .07 * s, z]); }
  for (const x of [f, r]) { l([x - .46, R, z], [x + .46, R, z]); l([x, R - .46, z], [x, R + .46, z]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#0B1B2B', transparent: true, opacity: 0 }));
}

// ---------------------------------------------------------------------------
// The looks. Order matches the page: hero, then the five books.
const LOOKS = {
  hero:     { bg: '#0B1B2B', cam: [-5.75, 1.5, 3.9], at: [0, .62, 0], fov: 34, u: {} },
  biw:      { bg: '#0B1B2B', cam: [-4.7, 3.0, 5.6], at: [0, .74, 0], fov: 38, u: { uMetal: 1, uExplode: .62 }, weld: 1 },
  plastics: { bg: '#16344B', cam: [-5.2, 1.9, 4.3], at: [0, .66, 0], fov: 38, u: { uPlastic: 1, uExplode: .4 } },
  design:   { bg: '#EDEFF0', cam: [.2, .6, 11.6], at: [.2, .52, 0], fov: 30, u: { uDraw: 1, uCut: .3 }, dim: 1 },
  fea:      { bg: '#0B1B2B', cam: [4.3, 2.4, 6.1], at: [0, .62, 0], fov: 33, u: { uFea: 1, uTwist: .6 } },
  cfd:      { bg: '#DCEBF4', cam: [-3.9, 1.75, 5.6], at: [.15, .66, 0], fov: 36, u: { uFlow: 1 }, flow: 1 },
};
export const ORDER = ['hero', 'biw', 'plastics', 'design', 'fea', 'cfd'];
const KEYS = ['uExplode', 'uMetal', 'uPlastic', 'uDraw', 'uFea', 'uFlow', 'uTwist', 'uCut'];

export function mountStage(canvas, opts = {}) {
  const small = matchMedia('(max-width: 820px)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 60);
  scene.environment = envTexture(renderer);
  const key = new THREE.DirectionalLight('#fff4e0', 1.3); key.position.set(-3, 6, 4); scene.add(key);
  const car = new THREE.Group(); scene.add(car);

  const { g, idx } = buildSurface(), pu = g.attributes.pu;
  const mats = [];
  for (const p of PARTS) {
    const [x0, x1, u0, u1] = p.box, keep = [];
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i], x = pu.getX(a), u = pu.getY(a); if (x >= x0 - .06 && x <= x1 + .06 && u >= u0 - .06 && u <= u1 + .06) keep.push(idx[i], idx[i + 1], idx[i + 2]); }
    const pg = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'pu']) pg.setAttribute(n, g.attributes[n]); pg.setIndex(keep);
    const m = new THREE.Mesh(pg, bodyMaterial(p)); m.frustumCulled = false; m.renderOrder = p.kind === 4 ? 0 : p.kind === 2 ? 3 : 1; m.userData = p; car.add(m); mats.push(m);
  }
  const wheels = [];
  for (const x of WHEELS) for (const s of [1, -1]) { const w = wheel(), h = new THREE.Group(); h.add(w); h.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2; h.position.set(x, R, .79 * s); h.userData = { s, w }; car.add(h); wheels.push(h); }
  const biw = buildBIW({ surf, NEXP, WHEELS, R }); car.add(biw.root);
  const bm = beams(); bm.list.forEach(o => car.add(o));
  // SEI emblem on nose and tail, and on the wheel centres
  const badge = (size, p, ry, rx, off) => { const g = new THREE.Group(), e = emblem(size); g.add(e); g.rotation.set(0, ry, 0); e.rotation.x = rx; g.position.set(...p); g.userData = { p: new THREE.Vector3(...p), off: new THREE.Vector3(...off), e }; car.add(g); return g; };
  const nose = badge(.21, [-2.190, .592, 0], -Math.PI / 2, -.27, [-.62, -.02, 0]), tail = badge(.16, [2.172, .735, 0], Math.PI / 2, -.21, [.95, .3, 0]), badges = [nose, tail];
  const dockQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.27, 0, 0)));
  nose.rotation.set(0, 0, 0); nose.children[0].rotation.set(0, 0, 0); nose.quaternion.copy(dockQ);
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .67), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; uniform float t; void main(){ float d=length(u*vec2(1.,1.25)); float r=smoothstep(.10,.0,abs(d-t*.85-.12))*(1.-t); float g=exp(-d*d*16.)*pow(1.-t,3.); float s=exp(-abs(u.y)*42.)*exp(-abs(u.x)*3.2)*pow(1.-t,2.); gl_FragColor=vec4(vec3(1.,.93,.78)*(r*.55+g*.8+s),1.); }' })); flash.position.z = .05; flash.renderOrder = 8; flash.visible = false; nose.add(flash);
  let fly = still ? 9 : 0, left = false; const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const FLY_FROM = 1.5, FLY_FOR = 2.1;   // seconds: starts once the panels have closed
  const capM = new THREE.MeshStandardMaterial({ map: capTexture(), transparent: true, roughness: .4 });
  for (const h of wheels) { const c = new THREE.Mesh(new THREE.CircleGeometry(.043, 32), capM); c.rotation.x = -Math.PI / 2; c.position.y = .1062; h.userData.w.add(c); }
  const under = new THREE.Mesh(new THREE.BoxGeometry(3.7, .34, 1.36), new THREE.MeshBasicMaterial({ color: '#05080b', transparent: true })); under.position.set(0, .42, 0); car.add(under);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, .3, 1.3), under.material); cabin.position.set(.35, .74, 0); car.add(cabin);
  const flow = flowLines(small ? 190 : 380); scene.add(flow);
  const weld = weldSpots(); car.add(weld);
  const dim = dims(); scene.add(dim);

  // contact shadow
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 128; const c2 = sc.getContext('2d'); const gr = c2.createRadialGradient(128, 64, 8, 128, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.55, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c2.setTransform(2, 0, 0, 1, -128, 0); c2.fillStyle = gr; c2.fillRect(0, 0, 256, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .002; scene.add(shadow);

  const look = ORDER.map(k => { const l = LOOKS[k], u = {}; KEYS.forEach(n => u[n] = l.u[n] ?? (n === 'uCut' ? -3 : 0)); return { ...l, bgc: new THREE.Color(l.bg), camv: new THREE.Vector3(...l.cam), atv: new THREE.Vector3(...l.at), u, weld: l.weld || 0, dim: l.dim || 0, flow: l.flow || 0 }; });
  let layer = 0; const show = [1, 1];
  const user = { biw: null, plastics: null, design: null, fea: null, cfd: .5 };  // slider positions 0…1
  let pos = 0, target = 0, yaw = 0, pitch = 0, tyaw = 0, tpitch = 0, W = 0, H = 0, running = false, last = 0, time = 0, spin = 0, intro = still ? 1 : 0;
  const bg = new THREE.Color(), cv = new THREE.Vector3(), av = new THREE.Vector3(), tmp = new THREE.Vector3(), cur = {}; scene.background = bg;
  KEYS.forEach(k => cur[k] = null);

  function val(i, k) {
    const n = ORDER[i], s = user[n];
    if (s != null) { if (n === 'biw' && k === 'uExplode') return s * 1.1; if (n === 'plastics' && k === 'uExplode') return s; if (n === 'design' && k === 'uCut') return mix(-2.1, 2.1, s); if (n === 'fea' && k === 'uTwist') return s; }
    return look[i].u[k];
  }
  function size() {
    const r = canvas.parentElement.getBoundingClientRect(); if (r.width === W && r.height === H) return; W = r.width; H = r.height;
    renderer.setSize(W, H, false); cam.aspect = W / H;
  }
  function draw(dt) {
    size(); time += dt;
    const k = 1 - Math.exp(-dt * 7); pos = still ? Math.round(target) : pos + (target - pos) * k; yaw += (tyaw - yaw) * k; pitch += (tpitch - pitch) * k; if (!drag) { tyaw *= Math.exp(-dt * .6); tpitch *= Math.exp(-dt * .8); }
    intro = Math.min(1, intro + dt / 2.2); const ie = 1 - Math.pow(1 - intro, 4);
    const a = clamp(Math.floor(pos), 0, look.length - 1), b = Math.min(a + 1, look.length - 1), f = smooth(.12, .88, pos - a), A = look[a], B = look[b];
    for (const n of KEYS) { const v = mix(val(a, n), val(b, n), f); cur[n] = cur[n] == null || still ? v : cur[n] + (v - cur[n]) * Math.min(1, k * 1.6); U[n].value = cur[n]; }
    // the car assembles itself on arrival
    U.uExplode.value += (1 - ie) * .9;
    bg.copy(A.bgc).lerp(B.bgc, f); const wl = mix(A.weld, B.weld, f), dm = mix(A.dim, B.dim, f), fl = mix(A.flow, B.flow, f);
    // framing: leave room for the copy (left/right on wide screens, below on phones)
    const wide = W > 820, fov = mix(A.fov, B.fov, f); cam.fov = wide ? fov * clamp(1.55 / cam.aspect, 1, 1.5) : fov * clamp(1.0 / cam.aspect, 1, 2.35)*.96;
    const sideA = a === 0 ? 1 : 1, sx = wide ? .225 : 0;
    cam.setViewOffset(W, H, -W * sx * (a === 0 ? 1 : 1), wide ? H * .0 : H * .215, W, H);
    cv.copy(A.camv).lerp(B.camv, f); av.copy(A.atv).lerp(B.atv, f);
    // interpolate around the car rather than through it
    const ra = mix(A.camv.length(), B.camv.length(), f); tmp.copy(cv).sub(av); tmp.setLength(Math.max(.1, ra * mix(1.12, 1, ie)));
    const sph = new THREE.Spherical().setFromVector3(tmp); sph.theta += yaw + (still ? 0 : Math.sin(time * .22) * .07 * (1 - dm)); sph.phi = clamp(sph.phi + pitch, .35, 1.53); tmp.setFromSpherical(sph); cam.position.copy(av).add(tmp); cam.lookAt(av); cam.updateProjectionMatrix();

    U.uTime.value = time; const solid = 1 - Math.max(cur.uDraw, cur.uPlastic * .0);
    const v = user.cfd ?? .5; spin += dt * (fl > .01 ? (2 + v * 4.5) * fl : 1.2 * (1 - fl)) /* slow enough that ten spokes never strobe backwards */;
    for (const h of wheels) { h.userData.w.rotation.y = spin * h.userData.s; const o = U.uExplode.value * .75; h.position.z = (.79 + o) * h.userData.s; h.visible = !(cur.uDraw > .6 && h.userData.s < 0) && cur.uMetal < .98; h.userData.w.children.forEach(m => { m.material.opacity = (1 - cur.uPlastic * .88 - cur.uDraw * .86) * (1 - cur.uMetal); }); }
const ex = U.uExplode.value, showS = layer === 1 ? 0 : 1, showK = layer === 2 ? 0 : 1; show[0] += (showK - show[0]) * Math.min(1, dt * 9); show[1] += (showS - show[1]) * Math.min(1, dt * 9); U_SHOW[0].value = show[0]; U_SHOW[1].value = show[1];
    const so = Math.max(cur.uMetal * mix(1, show[1], cur.uMetal), cur.uPlastic * .16); biw.update(ex * cur.uMetal, so * (cur.uMetal > .5 || ex > .1 ? 1 : 0));
    bm.m.opacity = so; for (const o of bm.list) { o.visible = so > .05; o.position.copy(o.userData.p); o.position.z += ex * .62 * o.userData.s; }
const bo = (1 - cur.uMetal) * (1 - cur.uFea) * (1 - cur.uDraw);
    for (const g of badges) { g.position.copy(g.userData.off).multiplyScalar(ex).add(g.userData.p); g.visible = bo > .02; for (const m of g.userData.e.userData.mats) { m.opacity = bo; m.transparent = bo < .99; } }
    // the emblem flies in from beside the camera, turns twice and locks onto the nose; it does so again on a return to the top
    if (pos > 1.2) left = true; else if (left && target < .05 && pos < .06) { left = false; if (!still) fly = FLY_FROM - .3; }
    if (pos < .5 || fly > FLY_FROM) fly += dt; const ft = clamp((fly - FLY_FROM) / FLY_FOR, 0, 1);
    if (fly < FLY_FROM) nose.visible = false; nose.scale.setScalar(1); nose.quaternion.copy(dockQ);
    if (ft > 0 && ft < 1) { const e = ft < .5 ? 2 * ft * ft : 1 - Math.pow(-2 * ft + 2, 2) / 2; p0.copy(cam.position).lerp(av, .42); p0.y += .22; p1.set(-3.0, .95, 1.25);
      nose.position.set((1 - e) ** 2 * p0.x + 2 * e * (1 - e) * p1.x + e * e * nose.position.x, (1 - e) ** 2 * p0.y + 2 * e * (1 - e) * p1.y + e * e * nose.position.y, (1 - e) ** 2 * p0.z + 2 * e * (1 - e) * p1.z + e * e * nose.position.z);
      qa.copy(cam.quaternion).slerp(dockQ, smooth(.35, .95, e)); qb.setFromAxisAngle(Y, (1 - Math.pow(e, .8)) * Math.PI * 4); nose.quaternion.copy(qa).multiply(qb); nose.scale.setScalar(mix(4.1, 1, smooth(.25, 1, e)) * smooth(0, .12, ft)); }
    const hit = (fly - FLY_FROM - FLY_FOR) / .75; flash.visible = hit > 0 && hit < 1; flash.material.uniforms.t.value = clamp(hit, 0, 1);
    if (hit > 0 && hit < .5) nose.scale.setScalar(1 + .10 * Math.exp(-hit * 14) * Math.cos(hit * 38)); // it seats with a small knock
    const um = under.material; um.opacity = clamp(1 - U.uExplode.value * 5, 0, 1) * (1 - cur.uDraw) * (1 - cur.uPlastic) * (1 - smooth(.3, .6, cur.uMetal)); under.visible = cabin.visible = um.opacity > .02;
    for (const m of mats) { const kd = m.userData.kind; m.visible = !(kd === 4 && cur.uMetal + cur.uPlastic < .02) && !(kd > 0 && kd < 4 && cur.uMetal > .985); m.material.depthWrite = !((kd === 0 || kd === 4) && cur.uPlastic > .5); if (kd === 2) { m.material.opacity = mix(1, .62, Math.max(clamp(U.uExplode.value * 2, 0, 1), 0)); } }
    flow.material.uniforms.uT.value += dt * (.18 + v * .95); flow.material.uniforms.uA.value = fl; flow.material.uniforms.uV.value = v; flow.visible = fl > .01;
    { const pr = renderer.getPixelRatio(); wide ? flow.material.uniforms.uFade.value.set(W * .40 * pr, W * .50 * pr, 1, 0) : flow.material.uniforms.uFade.value.set(H * .50 * pr, H * .58 * pr, 0, 0); }
    weld.material.uniforms.uT.value = time; weld.material.uniforms.uA.value = wl * (layer === 1 ? 0 : 1) * clamp(1.5 - U.uExplode.value, 0.25, 1); weld.material.uniforms.uS.value = renderer.getPixelRatio() * H / 900; weld.visible = wl > .02 && layer !== 1;
    dim.material.opacity = dm * dm * .8; dim.visible = dm > .02; shadow.material.opacity = (.9 - .55 * clamp(U.uExplode.value, 0, 1)) * (1 - dm) * (1 - .45 * fl);
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = mix(1.02, 1.0, fl);
    renderer.render(scene, cam);
    opts.onFrame && opts.onFrame({ dim: dm, biw: cur.uMetal, explode: U.uExplode.value, layer, spread: smooth(.55, 1.1, U.uExplode.value), project: (x, y, z) => { tmp.set(x, y, z).project(cam); return [(tmp.x * .5 + .5) * W, (-tmp.y * .5 + .5) * H]; } });
  }
  function loop(t) { if (!running) return; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; draw(dt); requestAnimationFrame(loop); }

  // drag to turn; vertical page scroll stays with the page on touch
  let drag = null; const el = opts.dragTarget || canvas; el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { if (e.target.closest('a,button,input,label,.no-drag')) return; drag = [e.clientX, e.clientY, tyaw, tpitch]; el.setPointerCapture && e.pointerType === 'mouse' && el.setPointerCapture(e.pointerId); el.classList.add('dragging'); });
  el.addEventListener('pointermove', e => { if (!drag) return; tyaw = drag[2] - (e.clientX - drag[0]) * .007; tpitch = clamp(drag[3] - (e.clientY - drag[1]) * .004, -.6, .3); });
  const end = () => { drag = null; el.classList.remove('dragging'); }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, end));

  return {
    scroll(v) { target = clamp(v, 0, ORDER.length - 1); if (!running) draw(.016); },
    layer(n) { layer = n; if (!running) { show[0] = n === 2 ? 0 : 1; show[1] = n === 1 ? 0 : 1; draw(.016); } },
    set(name, v) { user[name] = v; if (!running) draw(.016); },
    start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(loop); },
    stop() { running = false; },
    jump(v) { target = pos = v; intro = 1; fly = 9; for (let i = 0; i < 40; i++) time += .05; KEYS.forEach(n => cur[n] = null); draw(.05); },
    emblem(t) { fly = FLY_FROM + t * FLY_FOR; draw(0); },
    background: () => '#' + bg.getHexString(),
  };
}
// Callouts for the body-in-white view. at = point on the part, off = how it travels, late = moves with the structure groups.
export const CALLOUTS = [
  { t: 'Hood outer', skin: 1, at: [-1.35, .95, .1], off: [-.2, .78, 0], d: -1 }, { t: 'Roof outer', skin: 1, at: [.4, 1.43, 0], off: [.05, .74, 0], d: -1 },
  { t: 'Fender', skin: 1, at: [-1.62, .72, .86], off: [-.18, .1, .8], d: 1 }, { t: 'Door outer', skin: 1, at: [-.15, .4, .91], off: [-.05, 0, 1.12], d: 1 }, { t: 'Body side outer', skin: 1, at: [1.72, .72, .85], off: [.3, .1, .8], d: 1 },
  { t: 'Hood inner', at: [-1.5, .87, -.35], off: [-.12, .42, 0], d: -1 }, { t: 'Bumper beam', at: [-2.03, .44, .1], late: [-.42, 0, 0], d: 1 }, { t: 'Shock tower', at: [-1.33, .79, -.575], late: [-.42, 0, 0], d: -1, only: 1 },
  { t: 'Front rail', at: [-1.45, .42, .47], late: [-.42, 0, 0], d: 1, only: 1 }, { t: 'B-pillar', at: [.31, 1.12, .7], late: [0, .02, .3], d: -1, only: 1 }, { t: 'Roof bow', at: [.7, 1.38, 0], late: [0, .26, 0], d: -1, only: 1 },
  { t: 'Door inner', at: [.02, .36, .86], off: [-.03, 0, .62], d: 1, only: 1 }, { t: 'Sill', at: [-.52, .31, .87], late: [0, .02, .3], d: 1, only: 1 },
];
window.GearStage = { CALLOUTS, mountStage, ORDER };
