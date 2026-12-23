// Body-in-white structure: the pressed members under the skin panels, built from the same surface as the car.
// Grades follow common practice: soft steel panels, high-strength rails, press-hardened safety cage.
import * as THREE from 'three';
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildBIW({ surf, NEXP, WHEELS, R }) {
  const root = new THREE.Group(), mk = (c, m = .72, r = .4) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side: THREE.DoubleSide, transparent: true });
  const mats = { mild: mk('#b9c4cd'), high: mk('#6fa9cf', .6), hot: mk('#ffa51a', .45, .42), dark: new THREE.MeshBasicMaterial({ color: '#0a1520', transparent: true, side: THREE.DoubleSide }) };
  const groups = [];
  const group = (off) => { const g = new THREE.Group(); g.userData.off = V(...off); root.add(g); groups.push(g); return g; };
  const add = (g, geo, mat) => { const m = new THREE.Mesh(geo, mats[mat]); g.add(m); return m; };

  // hat section swept along a path: a chamfered box with two weld flanges
  function sweep(g, pts, out, w, d, mat, { flange = .018, cap = true } = {}) {
    const n = pts.length, W = i => Array.isArray(w) ? w[Math.min(i, w.length - 1)] : w, rings = [], fl = [];
    for (let i = 0; i < n; i++) {
      const T = pts[Math.min(i + 1, n - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
      const N = (out.isVector3 ? out : out[i]).clone(); N.addScaledVector(T, -N.dot(T)).normalize(); const B = T.clone().cross(N), h = W(i) / 2, c = Math.min(h, d) * .32;
      const at = (b, m) => pts[i].clone().addScaledVector(B, b).addScaledVector(N, m);
      rings.push([at(-h, 0), at(-h + c * .5, d - c), at(-h + c * 1.5, d), at(h - c * 1.5, d), at(h - c * .5, d - c), at(h, 0)]);
      fl.push([at(-h - flange, .001), at(-h, .001), at(h, .001), at(h + flange, .001)]);
    }
    const p = [], tri = (a, b, c) => p.push(...a.toArray(), ...b.toArray(), ...c.toArray()), quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
    for (let i = 0; i < n - 1; i++) { for (let k = 0; k < 6; k++) { const q = (k + 1) % 6; quad(rings[i][k], rings[i + 1][k], rings[i + 1][q], rings[i][q]); } if (flange) { quad(fl[i][0], fl[i + 1][0], fl[i + 1][1], fl[i][1]); quad(fl[i][2], fl[i + 1][2], fl[i + 1][3], fl[i][3]); } }
    if (cap) for (const r of [rings[0], rings[n - 1]]) for (let k = 1; k < 5; k++) tri(r[0], r[k], r[k + 1]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.computeVertexNormals(); return add(g, geo, mat);
  }
  // pressed panel from a function (u,v) → point; return null to leave an opening
  function panel(g, f, nu, nv, mat) {
    const p = [], ok = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i / nu, j / nv); ok.push(!!q); p.push(...(q ? q.toArray() : [0, 0, 0])); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (ok[a] && ok[b] && ok[a + 1] && ok[b + 1]) idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return add(g, geo, mat);
  }
  const circle = new THREE.CircleGeometry(1, 28), zAxis = V(0, 0, 1);
  function hole(g, p, n, rx, ry = rx, spin = 0) { const N = n.clone().normalize(), rim = add(g, circle, 'mild'), h = add(g, circle, 'dark'); for (const [m, k, e] of [[rim, 1.28, .0025], [h, 1, .0045]]) { m.position.copy(p).addScaledVector(N, e); m.quaternion.setFromUnitVectors(zAxis, N); m.rotateZ(spin); m.scale.set(rx * k, ry * k, 1); } }

  const t = [0, 0, 0], S = (x, u, s, inset) => { // point just inside the skin, with its outward direction
    surf(x, u, t); const a = V(...t); surf(x + .01, u, t); const dx = V(...t).sub(a); surf(x, Math.min(2, u + .01), t); const du = V(...t).sub(a); let n = dx.cross(du).normalize(); if (n.z < 0 || (u > 1.7 && n.y < 0)) n.negate();
    if (u > 1.98) n = V(n.x, Math.abs(n.y), 0).normalize(); a.addScaledVector(n, -inset); a.z *= s; n.z *= s; return [a, n]; };
  const uAt = (x, zn) => 1 + Math.acos(Math.pow(zn, NEXP(x) / 2)) * 2 / Math.PI;
  const line = (list, inset) => { const p = [], n = []; for (const [x, u, s] of list) { const [a, b] = S(x, u, s, inset); p.push(a); n.push(b); } return [p, n]; };
  const span = (a, b, k) => Array.from({ length: k + 1 }, (_, i) => mix(a, b, i / k));

  const floor = group([0, -.12, 0]), front = group([-.42, 0, 0]), rear = group([.42, 0, 0]), top = group([0, .26, 0]), sideG = { 1: group([0, .02, .3]), '-1': group([0, .02, -.3]) };

  /* ---- body side: the safety cage ---- */
  for (const s of [1, -1]) {
    const g = sideG[s]; let P, N;
    [P, N] = line(span(-.98, 1.02, 14).map(x => [x, .13, s]), .125); sweep(g, P, N, .15, .1, 'hot');                      // sill
    [P, N] = line(span(.06, 1.0, 9).map(u => [-.86, u, s]), .115); sweep(g, P, N, .17, .09, 'hot');                      // hinge pillar
    [P, N] = line(span(-.93, 1.86, 40).map(x => [x, uAt(x, .825), s]), .075); sweep(g, P, N, .085, .052, 'hot');         // A-pillar upper, roof rail, D-pillar
    { const us = [...span(.1, 1, 8), ...span(1.06, uAt(.31, .825), 7)]; [P, N] = line(us.map(u => [mix(.33, .29, u / 1.6), u, s]), .105); sweep(g, P, N, us.map(u => mix(.27, .1, smooth(.05, .95, u))), .072, 'hot'); // B-pillar
      for (const k of [3, 5, 7]) hole(g, P[k].clone().addScaledVector(N[k], .073), N[k], .026, .038); }
    { const us = [...span(.62, 1, 4), ...span(1.06, uAt(1.32, .825), 7)]; [P, N] = line(us.map(u => [mix(1.2, 1.38, (u - .6) / .9), u, s]), .1); sweep(g, P, N, .14, .065, 'high'); }                       // C-pillar
    [P, N] = line(span(-.8, 1.82, 26).map(x => [x, .955, s]), .1); sweep(g, P, N, .07, .05, 'high');                      // belt-line member
    [P, N] = line(span(.72, 1.0, 4).map(u => [1.8, u, s]), .1); sweep(g, P, N, .12, .06, 'high');                         // lamp pillar
    for (const x of [-.62, -.3, .02, .62, .86]) { const [a, n] = S(x, .13, s, .024); hole(g, a, n, .036, .02); }
    for (const y of [.3, .56, .82]) { const [a, n] = S(-.86, y, s, .024); hole(g, a, n, .03); }
    // quarter inner and rear wheelhouse
    const cx = WHEELS[1], rr = R + .085;
    panel(g, (a, b) => { const th = Math.PI * mix(.03, .97, a), z = mix(.5, .8, b); return V(cx - Math.cos(th) * rr, R + Math.sin(th) * rr + .012 * Math.sin(b * Math.PI), z * s); }, 36, 10, 'mild');
    panel(g, (a, b) => { const th = Math.PI * mix(.03, .97, a), q = rr * mix(.35, 1, b); return V(cx - Math.cos(th) * q, R + Math.sin(th) * q, (.5 - .03 * Math.sin(b * Math.PI)) * s); }, 36, 8, 'mild');
    panel(g, (a, b) => { const x = mix(1.02, 1.88, a), d = rr * rr - (x - cx) ** 2, y0 = Math.max(.52, d > 0 ? R + Math.sqrt(d) : .52), y = mix(y0, .93, b); if (Math.abs(x - 1.6) < .1 && Math.abs(y - .84) < .045) return null; return V(x, y, (.79 - .012 * smooth(.25, .1, Math.abs(b - .5)) - smooth(1.55, 1.9, x) * .07) * s); }, 44, 16, 'mild');
  }

  /* ---- roof: headers and bows ---- */
  for (const [x, w, m] of [[-.05, .09, 'high'], [.32, .07, 'hot'], [.7, .055, 'mild'], [1.14, .09, 'high']]) {
    const e = uAt(x, .8), us = span(e, 2, 9), L = [...us.map(u => [x, u, 1]), ...us.slice(0, -1).reverse().map(u => [x, u, -1])]; const [P, N] = line(L, .055); sweep(top, P, N, w, .03, m, { flange: .014 });
  }

  /* ---- front end ---- */
  for (const s of [1, -1]) {
    const rail = [[-1.86, .44, .43], [-1.6, .44, .43], [-1.3, .44, .42], [-1.05, .43, .41], [-.9, .36, .40], [-.74, .27, .40], [-.45, .235, .40]].map(a => V(a[0], a[1], (a[2] + .055) * s));
    sweep(front, rail, V(0, 0, -s), .13, .09, 'high');
    for (const x of [-1.72, -1.5, -1.22]) hole(front, V(x, .44, .485 * s), V(0, 0, s), .03, .02);
    // crash box with crush beads
    for (let i = 0; i < 4; i++) { const x = -1.9 - i * .033; sweep(front, [V(x, .44, .48 * s), V(x - .024, .44, .48 * s)], V(0, 0, -s), i % 2 ? .105 : .122, .08, 'mild', { flange: 0 }); }
    const sg = [[-.92, .845, .735], [-1.2, .80, .73], [-1.5, .765, .71], [-1.72, .72, .66], [-1.86, .66, .58]].map(a => V(a[0], a[1], a[2] * s)); sweep(front, sg, V(0, 1, .2 * s), .075, .055, 'high'); // upper rail
    // shock tower
    const tw = new THREE.LatheGeometry([[.175, .5], [.158, .56], [.145, .72], [.138, .765], [.115, .785], [.05, .79], [.036, .78]].map(a => new THREE.Vector2(a[0], a[1])), 40), m = add(front, tw, 'mild'); m.position.set(-1.33, 0, .575 * s); m.rotation.x = -.05 * s;
    for (let i = 0; i < 3; i++) { const q = i * 2.094 + .5; hole(front, V(-1.33 + Math.cos(q) * .082, .786, (.575 + Math.sin(q) * .082) * s + .039 * s), V(0, 1, 0), .011); }
    // apron between rail and upper rail
    panel(front, (a, b) => { const x = mix(-1.8, -.98, a), d = (R + .085) ** 2 - (x - WHEELS[0]) ** 2, y0 = Math.max(.49, d > 0 ? R + Math.sqrt(d) : 0), y1 = mix(.70, .84, smooth(-1.8, -1, x)); return V(x, mix(Math.min(y0, y1 - .02), y1, b), mix(.47, .70, Math.pow(b, .7)) * s + .008 * Math.sin(a * 40) * s * Math.sin(b * Math.PI)); }, 40, 10, 'mild');
    sweep(front, [V(-1.86, .68, .52 * s), V(-1.87, .34, .50 * s)], V(-1, 0, 0), .07, .035, 'mild');
  }
  const arc = (x0, dx, y, z, k = 16) => span(-1, 1, k).map(q => V(x0 + dx * q * q, y, z * q));
  sweep(front, arc(-2.0, .13, .44, .64), V(-1, 0, 0), .11, .045, 'hot'); for (const q of [-.22, 0, .22]) hole(front, V(-2.046, .44, q), V(-1, 0, 0), .026, .014);
  sweep(front, arc(-1.9, .07, .69, .56), V(0, 1, 0), .09, .035, 'mild'); sweep(front, arc(-1.88, .02, .33, .5), V(-1, 0, 0), .06, .035, 'mild');
  // dash panel with toe board, tunnel opening and pressed beads
  panel(front, (a, b) => { const z = mix(-.73, .73, a), y = mix(.25, .9, b); if (Math.abs(z) < .125 && y < .41) return null; if (Math.hypot((z - .36), (y - .68)) < .045 || Math.hypot((z + .3), (y - .7)) < .035) return null;
    return V(-1.0 + .24 * smooth(.48, .25, y) + .012 * smooth(.3, .7, Math.sin(y * 52)) * smooth(.7, .6, Math.abs(z)) * smooth(.16, .22, Math.abs(z)) - .02 * smooth(.2, .16, Math.hypot(z - .36, y - .66)), y, z); }, 90, 60, 'mild');
  { const us = span(1.04, 2, 10), f = s => us.map(u => { const [a] = S(-.95, u, s, 0); return [-1.0 + .22 * a.z * a.z, u, s]; }); const [P] = line([...f(1), ...f(-1).slice(0, -1).reverse()], .07); sweep(front, P, V(-.35, 1, 0), .12, .05, 'high'); } // cowl

  /* ---- floor ---- */
  const bead = (v, f) => smooth(.25, .75, .5 + .5 * Math.sin(v * f));
  panel(floor, (a, b) => { const x = mix(-.78, 1.02, a), z = mix(-.76, .76, b), az = Math.abs(z), tun = smooth(.155, .105, az) * mix(.185, .13, a), k = smooth(.2, .25, az) * smooth(.7, .64, az) * smooth(0, .06, a % .36) * smooth(.36, .3, a % .36);
    return V(x, .235 + tun + .014 * bead(az, 62) * k - .006 * bead(x, 40) * smooth(.09, .06, az), z); }, 110, 150, 'mild');
  for (const s of [1, -1]) {
    for (const x of [-.3, .22]) { sweep(floor, [V(x, .245, .165 * s), V(x, .245, .4 * s), V(x, .245, .74 * s)], V(0, 1, 0), .11, .065, 'hot'); hole(floor, V(x, .311, .3 * s), V(0, 1, 0), .02); hole(floor, V(x, .311, .6 * s), V(0, 1, 0), .02); }
    sweep(floor, [V(-.45, .23, .4 * s), V(1.0, .23, .42 * s)], V(0, -1, 0), .1, .055, 'high');
  }
  /* ---- rear end ---- */
  sweep(rear, span(-.62, .62, 8).map(z => V(1.06, .33, z)), V(-.5, 1, 0), .14, .07, 'high');
  panel(rear, (a, b) => { const x = mix(1.0, 1.96, a), z = mix(-.5, .5, b), r = Math.hypot(x - 1.62, z), y = mix(.24, .47, smooth(1.0, 1.16, x)); const w = smooth(.27, .225, r);
    return V(x, y - .17 * w + .012 * bead(z, 50) * (1 - smooth(.33, .29, r)) * smooth(1.16, 1.2, x) + .014 * w * smooth(.06, .04, r), z); }, 90, 90, 'mild');
  for (const s of [1, -1]) { sweep(rear, [[.9, .235, .44], [1.05, .3, .45], [1.2, .41, .46], [1.5, .43, .46], [1.92, .43, .46]].map(a => V(a[0], a[1], a[2] * s)), V(0, -1, 0), .1, .085, 'high'); for (let i = 0; i < 3; i++) { const x = 1.93 + i * .03; sweep(rear, [V(x, .43, .46 * s), V(x + .022, .43, .46 * s)], V(0, -1, 0), i % 2 ? .1 : .115, .08, 'mild', { flange: 0 }); } }
  sweep(rear, arc(2.05, -.1, .4, .6), V(1, 0, 0), .1, .04, 'hot');
  panel(rear, (a, b) => { const z = mix(-.68, .68, a), y = mix(.46, .74, b); if (Math.abs(z) < .5 && Math.abs(z) > .28 && y > .58 && y < .68) return null; return V(1.97 - .12 * (z / .68) ** 2 + .014 * smooth(.3, .7, Math.sin(y * 44)), y, z); }, 60, 28, 'mild');

  return {
    root,
    update(explode, opacity, darkOpacity = opacity) {
      const k = smooth(.55, 1.1, explode); for (const g of groups) g.position.copy(g.userData.off).multiplyScalar(k);
      for (const n of ['mild', 'high', 'hot', 'dark']) { mats[n].opacity = n === 'dark' ? darkOpacity : opacity; mats[n].depthWrite = opacity > .5; } root.visible = opacity > .02;
    },
  };
}
