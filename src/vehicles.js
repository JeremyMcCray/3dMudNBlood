// Vehicles: baked vertex-coloured hulls and turrets, scrolling track belts, spinning wheels and real crew figures.
// Model space: +z forward, +x is the vehicle's left, ground at y=0. World units.
import * as THREE from 'three';
import { Builder, G } from './geo.js';
import { makeCrew, charSoldier, disposeSoldier } from './soldier.js';

const VMAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const WRECK = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x57504a });
const RUBBER = 0x1c1c1d, TRACK = 0x161617, STEEL = 0x3a3d40, STEEL_D = 0x232528, WHITE = 0xe2decd, CANVAS = 0x8a8259, WOOD = 0x6e4c2a, BLACK = 0x151515, BRASS = 0xb38f3d, LEATHER = 0x4a3220, MUD = 0x4a3b28, RUST = 0x5a3d2a;
const OD = 0x4c5630, OD_D = 0x3d4526, OD_L = 0x5b663a;
const PG = 0x525a5e, PG_D = 0x40474a, PG_L = 0x666e72;
const DG = 0x8d7f54, DG_D = 0x6f6442, DG_L = 0x9d8f62, CG = 0x4f5a36, CB = 0x67452e;
const HPI = Math.PI / 2;

// ---------- shared bits
const STAR = (() => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + HPI, r = i % 2 ? 0.2 : 0.5; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; })();
const starTop = (b, size, x, y, z) => b.geo(G.extrude('star', STAR), WHITE, [x, y, z], [HPI, 0, 0], [size, size, 0.016]);
const starSide = (b, size, x, y, z) => b.geo(G.extrude('star', STAR), WHITE, [x, y, z], [0, HPI, 0], [size, size, 0.016]);
function kreuz(b, s, x, y, z, ry) {
  b.push(x, y, z, 0, ry, 0);
  b.box(WHITE, [s, s * 0.42, 0.016], [0, 0, 0]); b.box(WHITE, [s * 0.42, s, 0.016], [0, 0, 0]);
  b.box(BLACK, [s * 0.92, s * 0.2, 0.026], [0, 0, 0]); b.box(BLACK, [s * 0.2, s * 0.92, 0.026], [0, 0, 0]);
  b.pop();
}
function jerrycan(b, c, x, y, z, ry = 0) { b.push(x, y, z, 0, ry, 0); b.box(c, [0.42, 0.56, 0.18], [0, 0, 0]); b.box(c, [0.14, 0.07, 0.1], [0.1, 0.31, 0]); b.box(BLACK, [0.2, 0.05, 0.04], [-0.06, 0.32, 0]); b.pop(); }
function tarp(b, c, w, d, x, y, z) { b.cylx(c, d, w, [x, y, z], 7, 1, { grad: [0.85, 1.05] }); for (const s of [-0.3, 0.3]) b.cylx(LEATHER, d * 1.04, 0.05, [x + s * w, y, z], 7); }
function crate(b, x, y, z, w = 0.6, h = 0.36, l = 0.44) { b.box(WOOD, [w, h, l], [x, y, z], null, { grad: [0.85, 1.05] }); b.box(0x4d341c, [w + 0.02, 0.04, l + 0.02], [x, y + h * 0.28, z]); b.box(0x4d341c, [w + 0.02, 0.04, l + 0.02], [x, y - h * 0.28, z]); }

let _trackTex = null;
const TRACK_REP = 1.1;   // world length of one texture repeat (four links)
function trackTexture() {
  if (!_trackTex) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#19191a'; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = '#3a3a3d'; x.fillRect(i * 16 + 2, 1, 11, 62);
      x.fillStyle = '#515156'; x.fillRect(i * 16 + 2, 1, 11, 7); x.fillRect(i * 16 + 2, 56, 11, 7); x.fillRect(i * 16 + 2, 1, 2, 62);
      x.fillStyle = '#242426'; x.fillRect(i * 16 + 5, 24, 6, 16);
    }
    _trackTex = new THREE.CanvasTexture(c); _trackTex.colorSpace = THREE.SRGBColorSpace; _trackTex.wrapS = _trackTex.wrapT = THREE.RepeatWrapping;
  }
  return _trackTex;
}
// textured band around a closed side profile [[z,y]...], centred on x=0
function beltGeo(prof, w) {
  const n = prof.length; let cz = 0, cy = 0; for (const p of prof) { cz += p[0]; cy += p[1]; } cz /= n; cy /= n;
  const pos = [], nor = [], uv = []; let u = 0;
  for (let i = 0; i < n; i++) {
    const a = prof[i], b = prof[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dz, dy);
    let nz = dy / len, ny = -dz / len;
    const flip = ((a[0] + b[0]) / 2 - cz) * nz + ((a[1] + b[1]) / 2 - cy) * ny < 0;
    if (flip) { nz = -nz; ny = -ny; }
    const u0 = u / TRACK_REP, u1 = (u + len) / TRACK_REP; u += len;
    const P = [[-w / 2, a[1], a[0], u0, 0], [w / 2, a[1], a[0], u0, 1], [w / 2, b[1], b[0], u1, 1], [-w / 2, b[1], b[0], u1, 0]];
    for (const k of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(P[k][0], P[k][1], P[k][2]); nor.push(0, ny, nz); uv.push(P[k][3], P[k][4]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const shrink = (prof, d) => { let cz = 0, cy = 0; for (const p of prof) { cz += p[0]; cy += p[1]; } cz /= prof.length; cy /= prof.length; return prof.map(([z, y]) => { const l = Math.hypot(z - cz, y - cy); return [z - (z - cz) / l * d, y - (y - cy) / l * d]; }); };
const shadeHex = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

// track solid, road wheels, sprocket, idler and return rollers for both sides
function running(h, key, prof, TX, TW, col, o) {
  const dark = shadeHex(col, 0.7);
  for (const sx of [-1, 1]) {
    const x = sx * TX;
    h.geo(G.extrude('trk' + key, shrink(prof, 0.04)), TRACK, [x, 0, 0], [0, -HPI, 0], [1, 1, TW * 0.92]);
    const disc = (z, y, d, w, hubK = 0.7) => { h.cylx(RUBBER, d, w, [x, y, z], 12); h.cylx(col, d * hubK, w + 0.04, [x, y, z], 10); h.cylx(dark, d * 0.26, w + 0.09, [x, y, z], 6); };
    for (const z of o.wheels) disc(z, o.wy, o.wd, TW + 0.06);
    if (o.inner) for (const z of o.inner) disc(z, o.wy, o.wd, TW - 0.2);
    const [sz, sy, sd] = o.sprocket; h.cylx(dark, sd, TW + 0.04, [x, sy, sz], 10, 1, { flat: true }); h.cylx(col, sd * 0.6, TW + 0.1, [x, sy, sz], 8); h.cylx(dark, sd * 0.24, TW + 0.16, [x, sy, sz], 6);
    const [iz, iy, id] = o.idler; h.cylx(dark, id, TW + 0.02, [x, iy, iz], 12); h.cylx(col, id * 0.62, TW + 0.08, [x, iy, iz], 8); h.cylx(dark, id * 0.2, TW + 0.12, [x, iy, iz], 6);
    if (o.rollers) for (const z of o.rollers) { h.cylx(RUBBER, o.rd || 0.22, TW * 0.7, [x, o.ry, z], 8); h.cylx(col, (o.rd || 0.22) * 0.6, TW * 0.7 + 0.05, [x, o.ry, z], 6); }
    if (o.bogies) for (const z of o.bogies) { h.box(col, [0.1, 0.44, 0.52], [x + sx * (TW / 2 + 0.03), o.wy + 0.28, z], null, { taper: [1, 0.5] }); h.box(dark, [0.09, 0.09, 0.8], [x + sx * (TW / 2 + 0.01), o.ry - 0.06, z + 0.12], [0.12, 0, 0]); }
  }
  return { prof, TX, TW };
}
function wheelGeo(key, d, w, hub, spoked) {
  return keep('wheel:' + key, () => {
    const b = new Builder(5);
    if (spoked) {
      b.add(G.torus(0.16, 6, 16), RUBBER, [0, 0, 0], [0, HPI, 0], [d, d, w * 3]);
      b.cylx(STEEL, d * 0.8, w * 0.3, [0, 0, 0], 12); b.cylx(STEEL_D, d * 0.22, w * 1.4, [0, 0, 0], 6);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; b.box(0x8a8a8a, [w * 0.5, d * 0.78, 0.02], [0, 0, 0], [a, 0, 0]); }
    } else {
      b.cylx(RUBBER, d, w, [0, 0, 0], 14); b.cylx(hub, d * 0.6, w * 1.05, [0, 0, 0], 10); b.cylx(shadeHex(hub, 0.7), d * 0.22, w * 1.14, [0, 0, 0], 6);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.box(shadeHex(hub, 0.6), [w * 1.09, d * 0.07, d * 0.07], [0, Math.cos(a) * d * 0.2, Math.sin(a) * d * 0.2]); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.box(0x111112, [w * 1.02, d * 0.06, d * 0.11], [0, Math.cos(a) * d * 0.49, Math.sin(a) * d * 0.49], [a, 0, 0]); }   // tread blocks
    }
    b.mud(MUD, d, 0.0); b.tint(0, MUD, 0.16);
    return b.build(false);
  });
}
const kept = new Map();
function keep(key, make) { let g = kept.get(key); if (!g) { g = make(); kept.set(key, g); } return g; }
function stripes(b, cols, n, place) { for (let i = 0; i < n; i++) place(cols[i % cols.length], i, b.rnd(), b.rnd(), b.rnd()); }
function mgun(b, col, len = 1.0, y = 0, z = 0) { b.box(col, [0.1, 0.13, 0.5], [0, y, z]); b.cylz(STEEL_D, 0.07, z + 0.2, z + len, 0, y + 0.01, 6); b.cylz(STEEL, 0.04, z + len, z + len + 0.12, 0, y + 0.01, 5); }

const GUNNER = { hy: -0.1, tl: -0.3, kl: 0.5, tr: 0.18, kr: 0.34, sx: 0.22, nx: -0.14, wr: 0, wl: 0, rx: -0.09, ry: 0.2, rz: 0.42, lx: 0.09, ly: 0.2, lz: 0.42, ey: -0.6, ez: -0.3 };
const DRIVER = { rx: -0.13, ry: 0.16, rz: 0.4, lx: 0.13, ly: 0.16, lz: 0.4 };

// ---------- M4 Sherman
function sherman() {
  const h = new Builder(21), TX = 1.28, TW = 0.5, W = 3.06;
  const prof = [[-2.3, 0.02], [2.3, 0.02], [2.98, 0.5], [3.08, 0.9], [2.82, 1.22], [-2.8, 1.12], [-3.1, 0.78], [-2.92, 0.38]];
  const run = running(h, 'sherman', prof, TX, TW, OD, { wheels: [-2.15, -1.25, -0.45, 0.45, 1.25, 2.15], wd: 0.66, wy: 0.36, sprocket: [2.72, 0.86, 0.76], idler: [-2.74, 0.75, 0.7], rollers: [-1.28, 0.42, 2.12], ry: 1.02, bogies: [-1.7, 0, 1.7] });
  h.box(OD_D, [2.0, 0.85, 5.6], [0, 0.9, -0.1], null, { grad: [0.6, 1] });
  h.cylx(OD, 1.04, 2.02, [0, 0.9, 2.6], 10, 1, { grad: [0.75, 1.05] }); for (const x of [-0.36, 0.36]) h.box(OD_D, [0.07, 1.08, 0.62], [x, 0.9, 2.7]);
  h.loft(OD, [[-3.12, 1.6, W, 0.6], [-2.4, 1.68, W, 0.76], [1.75, 1.68, W, 0.76], [2.92, 1.25, W - 0.06, 0.2]], { jit: 0.025 });
  for (const sx of [-1, 1]) {
    h.box(OD_D, [TW + 0.12, 0.04, 0.8], [sx * TX, 1.27, 2.72], [0.4, 0, 0]);                                   // front fender
    h.box(OD_D, [TW + 0.1, 0.04, 0.5], [sx * TX, 1.2, -3.0], [-0.3, 0, 0]);
    h.box(OD_L, [0.72, 0.17, 0.74], [sx * 0.78, 2.12, 1.25]); h.box(OD_D, [0.6, 0.05, 0.5], [sx * 0.78, 2.22, 1.2]);   // driver hoods + hatches
    h.box(STEEL_D, [0.2, 0.07, 0.1], [sx * 0.78, 2.26, 1.5]);
    h.cylz(0xd8d4bc, 0.16, 2.22, 2.3, sx * 1.12, 1.74, 8); h.box(OD_D, [0.26, 0.03, 0.26], [sx * 1.12, 1.9, 2.22], [0.5, 0, 0]);   // headlights
    starSide(h, 0.62, sx * (W / 2 + 0.008), 1.7, -0.5);
    h.box(OD_D, [0.05, 0.14, 0.2], [sx * 0.6, 0.62, 3.12]);                                                     // tow shackles
  }
  h.sph(OD_D, [0.36, 0.36, 0.3], [-0.78, 1.82, 1.93]); h.cylz(STEEL_D, 0.06, 1.95, 2.45, -0.78, 1.8, 6);      // bow MG
  for (let i = 0; i < 6; i++) h.box(i % 2 ? TRACK : 0x232325, [0.26, 0.06, 0.38], [(i - 2.5) * 0.28, 1.72, 2.26], [0.5, 0, 0]);   // spare links on the glacis
  // engine deck
  h.box(0x2a3020, [1.5, 0.03, 0.9], [0, 2.07, -2.2]); for (let i = 0; i < 5; i++) h.box(OD_D, [1.5, 0.04, 0.05], [0, 2.085, -2.56 + i * 0.18]);
  h.box(OD_L, [1.2, 0.05, 0.8], [0, 2.08, -1.2]); h.cyl(OD_D, 0.16, 0.06, [1.1, 2.08, -1.6], null, 8); h.cyl(OD_D, 0.16, 0.06, [-1.1, 2.08, -1.6], null, 8);
  h.box(OD_D, [W - 0.2, 0.52, 0.1], [0, 1.4, -3.16]); h.box(OD_D, [1.0, 0.3, 0.14], [0, 1.2, -3.2]);
  h.box(OD_D, [2.6, 0.05, 0.5], [0, 1.72, -3.4]); h.box(OD_D, [0.05, 0.3, 0.5], [1.3, 1.85, -3.4]); h.box(OD_D, [0.05, 0.3, 0.5], [-1.3, 1.85, -3.4]);   // rear rack
  tarp(h, CANVAS, 2.3, 0.36, 0, 1.94, -3.38); jerrycan(h, OD_D, 0.85, 2.36, -2.85, 0.1); jerrycan(h, OD_D, 0.36, 2.36, -2.88, -0.06); crate(h, -0.75, 2.26, -2.85);
  h.box(WOOD, [0.05, 0.05, 1.3], [1.42, 2.1, -0.4]); h.box(STEEL_D, [0.18, 0.04, 0.3], [1.42, 2.1, 0.3]); h.box(WOOD, [0.05, 0.05, 0.9], [-1.42, 2.1, -0.2]); h.box(STEEL_D, [0.2, 0.05, 0.14], [-1.42, 2.1, 0.3]);   // pioneer tools
  starTop(h, 1.25, 0, 2.105, -1.2);
  h.mud(MUD, 1.25, 0.55);

  const t = new Builder(22);
  t.cyl(OD, [2.02, 2.34], 0.8, [0, 0.4, -0.05], null, 12, 0.86, { grad: [0.86, 1.04] });
  t.dome(OD, [1.74, 0.36, 2.01], [0, 0.8, -0.05], null, { grad: [1.0, 1.1] }, 12, 3);
  t.cyl(OD, [1.34, 0.9], 0.56, [0, 0.46, -1.22], null, 8, 0.9); t.box(OD_L, [0.9, 0.04, 0.6], [0, 0.76, -1.2]);                  // bustle
  t.box(OD_D, [1.3, 0.64, 0.3], [0, 0.42, 1.06]); t.cylx(OD_D, 0.64, 0.92, [0, 0.42, 1.12], 8); t.cylz(STEEL_D, 0.07, 1.2, 1.55, 0.34, 0.46, 6);   // mantlet + coax
  t.cyl(OD_D, 0.82, 0.16, [-0.42, 0.98, -0.25], null, 10); t.box(OD_L, [0.34, 0.05, 0.66], [-0.6, 1.08, -0.25]); t.box(OD_L, [0.34, 0.05, 0.66], [-0.24, 1.08, -0.25]);
  t.box(OD_L, [0.5, 0.05, 0.6], [0.48, 0.99, -0.1]);                                                                            // loader hatch
  t.cyl(STEEL_D, 0.06, 0.34, [-0.42, 1.22, -0.72], null, 5); t.push(-0.42, 1.44, -0.72, 0, 0.12, 0); mgun(t, STEEL_D, 1.05, 0, -0.2); t.box(OD_D, [0.16, 0.18, 0.26], [0.17, -0.04, 0.0]); t.pop();   // .50 cal
  t.cyl(BLACK, 0.03, 2.2, [0.62, 1.85, -1.3], [-0.08, 0, 0], 4); t.cyl(OD_D, 0.1, 0.12, [0.62, 0.8, -1.22], null, 6);
  for (const sx of [-1, 1]) t.box(OD_D, [0.05, 0.1, 0.16], [sx * 0.8, 0.86, 0.5]);
  for (let i = 0; i < 4; i++) { const a = -(1.15 + i * 0.27); t.box(i % 2 ? TRACK : 0x232325, [0.07, 0.34, 0.27], [Math.sin(a) * 1.03, 0.42, Math.cos(a) * 1.19 - 0.05], [0, a - HPI, 0]); }
  t.box(STEEL_D, [0.22, 0.14, 0.16], [0.3, 0.98, 0.55]);
  const g = new Builder(23);
  g.cylz(OD_D, 0.3, 0, 0.5, 0, 0, 8, 0.75); g.cylz(OD_D, 0.2, 0.4, 2.3, 0, 0, 8, 0.86); g.cylz(OD, 0.21, 2.24, 2.34, 0, 0, 8); g.cylz(BLACK, 0.12, 2.335, 2.345, 0, 0, 8);
  return { hull: h.build(), turret: t.build(), tpos: [0, 2.06, 0.3], gun: g.build(), gpos: [0, 0.42, 1.2], belts: run, muzzle: 3.9, muzzleY: 2.5, rock: 1 };
}

// ---------- Panzer IV Ausf. H
function panzer4() {
  const h = new Builder(31), TX = 1.36, TW = 0.44, W = 3.2;
  const prof = [[-2.5, 0.02], [2.4, 0.02], [3.1, 0.55], [3.18, 0.92], [2.9, 1.2], [-2.95, 1.1], [-3.22, 0.8], [-3.05, 0.42]];
  const ws = []; for (let i = 0; i < 8; i++) ws.push(-2.3 + i * 0.645);
  const run = running(h, 'pz4', prof, TX, TW, PG, { wheels: ws, wd: 0.52, wy: 0.29, sprocket: [2.86, 0.86, 0.74], idler: [-2.92, 0.78, 0.64], rollers: [-1.9, -0.65, 0.6, 1.85], ry: 1.02, rd: 0.24 });
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) h.box(PG_D, [0.08, 0.1, 1.0], [sx * (TX + TW / 2 + 0.04), 0.52, -1.98 + i * 1.29]);   // leaf-spring bogies
  h.box(PG_D, [2.22, 0.82, 6.2], [0, 0.9, -0.1], null, { grad: [0.6, 1] });
  h.loft(PG, [[1.75, 1.18, 2.24, 0.72], [2.6, 1.12, 2.24, 0.5], [3.14, 0.92, 2.24, 0.26]]);                                    // stepped bow
  h.box(PG_D, [W + 0.08, 0.05, 6.3], [0, 1.3, -0.05]);                                                                          // fenders
  for (const sx of [-1, 1]) { h.box(PG_D, [TW + 0.14, 0.04, 0.5], [sx * TX, 1.22, 3.24], [0.5, 0, 0]); h.box(PG_D, [TW + 0.14, 0.04, 0.4], [sx * TX, 1.2, -3.32], [-0.5, 0, 0]); }
  h.box(PG, [W - 0.12, 0.64, 3.9], [0, 1.64, -0.15], null, { grad: [0.9, 1.04] });                                              // superstructure
  h.box(PG, [2.6, 0.46, 1.5], [0, 1.55, -2.6]); for (const sx of [-1, 1]) { h.box(0x25292b, [0.7, 0.03, 0.9], [sx * 0.75, 1.79, -2.6]); for (let i = 0; i < 4; i++) h.box(PG_D, [0.7, 0.04, 0.05], [sx * 0.75, 1.8, -2.92 + i * 0.22]); }
  h.cylx(RUST, 0.34, 1.6, [0, 1.12, -3.3], 8); h.cylx(RUST, 0.2, 0.6, [-0.9, 0.9, -3.28], 6); h.box(PG_D, [2.3, 0.6, 0.08], [0, 1.2, -3.2]);
  h.box(PG_D, [0.52, 0.18, 0.07], [0.66, 1.74, 1.83]); h.box(BLACK, [0.3, 0.05, 0.02], [0.66, 1.74, 1.87]);                    // driver visor
  h.sph(PG_D, [0.34, 0.34, 0.26], [-0.66, 1.68, 1.82]); h.cylz(STEEL_D, 0.06, 1.85, 2.3, -0.66, 1.67, 6);
  for (const sx of [-1, 1]) { h.box(PG_L, [0.56, 0.04, 0.5], [sx * 0.66, 1.975, 1.4]); h.cylz(0xcfcbb4, 0.14, 2.75, 2.82, sx * 1.2, 1.44, 8); }
  for (let i = 0; i < 7; i++) h.box(i % 2 ? TRACK : 0x232325, [0.27, 0.06, 0.36], [(i - 3) * 0.29, 1.42, 2.72], [0.12, 0, 0]);  // spare track on the bow
  // Schürzen
  for (const sx of [-1, 1]) {
    h.box(PG_D, [0.05, 0.05, 5.2], [sx * 1.78, 1.98, -0.2]);
    for (let i = 0; i < 5; i++) {
      if (sx > 0 && i === 3) continue;                                                                                           // one plate lost somewhere in France
      const z = -2.3 + i * 1.03;
      h.box(i % 2 ? PG : PG_L, [0.035, 1.02, 0.98], [sx * 1.81, 1.46, z], [0, 0, sx * (0.02 + (i % 3) * 0.012)], { grad: [0.85, 1.04] });
      if (i === 2) kreuz(h, 0.56, sx * 1.835, 1.5, z, sx * HPI);
    }
    for (let i = 0; i < 6; i++) h.box(PG_D, [0.12, 0.04, 0.04], [sx * 1.72, 1.98, -2.7 + i * 1.02]);
  }
  h.box(WOOD, [0.06, 0.06, 1.2], [1.3, 1.36, 2.1]); h.box(STEEL_D, [0.3, 0.26, 0.5], [-1.3, 1.44, -1.9]); crate(h, 1.25, 1.5, -2.3, 0.5, 0.3, 0.6);
  h.cyl(BLACK, 0.03, 1.9, [-1.45, 2.6, -1.0], [0.1, 0, 0], 4);
  h.mud(MUD, 1.25, 0.5);

  const t = new Builder(32);
  t.loft(PG, [[-1.18, 0.38, 1.46, 0.7], [-0.5, 0.4, 1.92, 0.78], [0.5, 0.4, 1.84, 0.78], [1.12, 0.38, 1.3, 0.66]], { jit: 0.03 });
  t.box(PG_D, [0.94, 0.58, 0.22], [0, 0.38, 1.2]); t.cylz(PG_D, 0.36, 1.2, 1.8, 0, 0.38, 8); t.cylz(STEEL_D, 0.06, 1.2, 1.6, -0.34, 0.42, 5);
  t.cyl(PG_D, 0.76, 0.3, [0, 0.92, -0.62], null, 10); t.cyl(PG_L, 0.62, 0.05, [0, 1.09, -0.62], null, 10); t.box(PG_L, [0.5, 0.3, 0.05], [0, 1.2, -0.94], [-0.3, 0, 0]);   // cupola with open hatch
  t.box(PG_D, [1.24, 0.5, 0.46], [0, 0.42, -1.4]); t.box(PG_L, [1.26, 0.04, 0.48], [0, 0.68, -1.4]);
  for (const sx of [-1, 1]) { t.box(PG_L, [0.5, 0.04, 0.5], [sx * 0.52, 0.8, 0.3]); t.box(PG_D, [0.05, 0.3, 0.4], [sx * 0.94, 0.42, 0.1]); }
  // turret skirts: a standoff ring open at the front
  const ringO = G.lathe('pz4sk', [[1.5, 0.08], [1.5, 0.9]], 10, 0.8, Math.PI * 2 - 1.6), ringI = G.lathe('pz4ski', [[1.47, 0.9], [1.47, 0.08]], 10, 0.8, Math.PI * 2 - 1.6);
  t.geo(ringO, PG_L, [0, 0, -0.25], null, [1, 1, 1.16], { pal: [PG, PG_L, PG], cell: 6 }); t.geo(ringI, PG_D, [0, 0, -0.25], null, [1, 1, 1.16]);
  for (const sx of [-1, 1]) for (const z of [0.3, -1.0]) t.box(PG_D, [0.45, 0.05, 0.05], [sx * 1.25, 0.82, z]);
  for (const sx of [-1, 1]) kreuz(t, 0.42, sx * 1.52, 0.5, -0.5, sx * HPI);
  const g = new Builder(33);
  g.cylz(PG_D, 0.2, 0, 3.0, 0, 0, 8, 0.8); g.cylz(PG_D, 0.34, 2.94, 3.1, 0, 0, 8); g.cylz(PG_D, 0.3, 3.18, 3.34, 0, 0, 8); g.cylz(PG_D, 0.14, 3.1, 3.18, 0, 0, 6); g.cylz(BLACK, 0.1, 3.335, 3.345, 0, 0, 6);
  return { hull: h.build(), turret: t.build(), tpos: [0, 1.96, 0.2], gun: g.build(), gpos: [0, 0.38, 1.8], belts: run, muzzle: 5.3, muzzleY: 2.36, rock: 1 };
}

// ---------- Tiger I
function tiger() {
  const h = new Builder(41), TX = 1.62, TW = 0.8, W = 4.12;
  const prof = [[-2.75, 0.02], [2.7, 0.02], [3.5, 0.62], [3.58, 1.05], [3.25, 1.36], [-3.3, 1.28], [-3.62, 0.95], [-3.45, 0.5]];
  const run = running(h, 'tiger', prof, TX, TW, DG, { wheels: [-2.2, -0.75, 0.7, 2.15], inner: [-2.92, -1.47, -0.02, 1.43, 2.86], wd: 0.98, wy: 0.52, sprocket: [3.22, 1.0, 0.94], idler: [-3.3, 0.9, 0.74] });
  h.box(DG_D, [2.44, 0.96, 7.0], [0, 1.0, 0], null, { grad: [0.55, 1] });
  h.box(DG, [W, 0.62, 6.1], [0, 1.77, -0.35], null, { grad: [0.88, 1.04] });                                                    // upper hull
  h.loft(DG, [[2.7, 1.2, 2.44, 0.56], [3.5, 1.18, 2.44, 0.5], [3.78, 1.02, 2.44, 0.22]]);                                      // glacis shelf + nose
  h.box(DG_D, [W - 0.5, 0.05, 0.9], [0, 1.49, 3.14], [0.1, 0, 0]);
  for (const sx of [-1, 1]) {
    h.box(DG_D, [TW + 0.1, 0.05, 0.9], [sx * TX, 1.4, 3.3], [0.42, 0, 0]); h.box(DG_D, [TW + 0.1, 0.05, 0.6], [sx * TX, 1.36, -3.62], [-0.4, 0, 0]);
    h.box(DG_D, [0.06, 0.06, 5.9], [sx * (W / 2 + 0.01), 1.47, -0.3]);
    h.cyl(RUST, 0.3, 0.8, [sx * 0.52, 1.92, -3.58], null, 8); h.cyl(DG_D, 0.4, 0.5, [sx * 0.52, 2.1, -3.58], null, 8, 1, { open: true }); h.cyl(DG_D, 0.42, 0.04, [sx * 0.52, 2.36, -3.58], null, 8);   // exhaust stacks
    h.cyl(DG_D, 0.4, 0.56, [sx * 1.6, 1.86, -3.62], null, 8); h.cyl(DG_L, 0.42, 0.05, [sx * 1.6, 2.15, -3.62], null, 8); h.box(STEEL_D, [0.08, 0.08, 0.9], [sx * 1.35, 2.14, -3.2]);                     // Feifel filters
    h.box(0x2a2c26, [1.0, 0.03, 1.3], [sx * 1.4, 2.085, -2.5]); for (let i = 0; i < 5; i++) h.box(DG_D, [1.0, 0.04, 0.05], [sx * 1.4, 2.1, -3.0 + i * 0.25]);
    h.box(STEEL_D, [0.05, 0.05, 3.8], [sx * 1.9, 2.1, -0.2]);                                                                    // tow cable
    h.cylz(0xcfcbb4, 0.16, 2.72, 2.8, sx * 1.35, 2.14, 8);
    kreuz(h, 0.6, sx * (W / 2 + 0.012), 1.78, -0.6, sx * HPI);
  }
  h.box(DG_L, [1.2, 0.04, 1.3], [0, 2.085, -2.5]); h.box(DG_D, [W - 0.1, 0.9, 0.1], [0, 1.6, -3.42]);
  h.box(DG_D, [0.6, 0.2, 0.08], [0.9, 1.84, 2.72]); h.box(BLACK, [0.36, 0.06, 0.02], [0.9, 1.84, 2.765]);                      // driver visor
  h.sph(DG_D, [0.4, 0.4, 0.3], [-0.9, 1.78, 2.7]); h.cylz(STEEL_D, 0.07, 2.74, 3.25, -0.9, 1.77, 6);
  for (const sx of [-1, 1]) h.box(DG_L, [0.6, 0.05, 0.6], [sx * 0.95, 2.1, 2.1]);
  for (let i = 0; i < 8; i++) h.box(i % 2 ? TRACK : 0x232325, [0.28, 0.4, 0.07], [(i - 3.5) * 0.3, 1.02, 3.74], [-0.5, 0, 0]);
  h.box(WOOD, [0.06, 0.06, 1.4], [-1.2, 2.1, 0.9]); h.box(STEEL_D, [0.24, 0.05, 0.3], [-1.2, 2.1, 1.7]); h.box(STEEL_D, [0.05, 0.05, 1.8], [1.2, 2.1, 1.0]);
  // sprayed camouflage bands
  stripes(h, [CG, CB, CG], 14, (c, i, r1, r2, r3) => { const sx = i % 2 ? 1 : -1; h.box(c, [0.02, 0.6, 0.35 + r2 * 0.5], [sx * (W / 2 + 0.006), 1.77, -3.0 + (i >> 1) * 0.86 + r3 * 0.25], [sx * (r1 - 0.5) * 0.5, 0, 0]); });
  stripes(h, [CG, CB], 9, (c, i, r1, r2, r3) => h.box(c, [0.4 + r1 * 0.5, 0.012, 0.6 + r2 * 0.6], [(r3 - 0.5) * 2.6, 2.088, -1.6 + i * 0.5], [0, r1 * 3, 0]));
  h.mud(MUD, 1.4, 0.5);

  const t = new Builder(42);
  t.cyl(DG, [2.5, 2.8], 0.86, [0, 0.43, -0.12], null, 12, 1, { grad: [0.86, 1.04] });
  t.box(DG, [2.02, 0.86, 0.6], [0, 0.43, 1.0]); t.box(DG_D, [2.16, 0.94, 0.22], [0, 0.45, 1.38]); t.cylz(DG_D, 0.5, 1.4, 2.12, 0, 0.45, 10, 0.86);
  t.cylz(STEEL_D, 0.07, 1.4, 1.6, -0.56, 0.5, 5); t.box(BLACK, [0.16, 0.05, 0.02], [0.6, 0.62, 1.495]);
  t.cyl(DG_L, [2.44, 2.74], 0.04, [0, 0.875, -0.12], null, 12);
  t.cyl(DG_D, 0.88, 0.36, [0.62, 1.06, -0.5], null, 10); t.cyl(DG_L, 0.72, 0.05, [0.62, 1.26, -0.5], null, 10); for (let i = 0; i < 5; i++) { const a = i * 1.256; t.box(BLACK, [0.16, 0.06, 0.03], [0.62 + Math.sin(a) * 0.44, 1.12, -0.5 + Math.cos(a) * 0.44], [0, a, 0]); }
  t.box(DG_L, [0.6, 0.05, 0.56], [-0.6, 0.92, -0.2]); t.cyl(DG_D, 0.3, 0.1, [0, 0.93, 0.5], null, 8);
  t.box(DG_D, [1.44, 0.6, 0.58], [0, 0.44, -1.76]); t.box(DG_L, [1.46, 0.04, 0.6], [0, 0.76, -1.76]);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) t.cyl(DG_D, 0.11, 0.3, [sx * (1.0 + i * 0.06), 0.72, 0.82 - i * 0.14], [0.7, 0, sx * -0.3], 6);       // smoke dischargers
    for (let i = 0; i < 4; i++) { const a = sx * (1.9 + i * 0.3); t.box(i % 2 ? TRACK : 0x232325, [0.07, 0.4, 0.36], [Math.sin(a) * 1.3, 0.44, Math.cos(a) * 1.44 - 0.12], [0, a - HPI, 0]); }
  }
  stripes(t, [CG, CB], 8, (c, i, r1, r2) => { const a = 1.0 + i * 0.56; t.box(c, [0.03, 0.84, 0.36 + r1 * 0.3], [Math.sin(a) * 1.25, 0.43, Math.cos(a) * 1.4 - 0.12], [(r2 - 0.5) * 0.2, a - HPI, 0], { order: 'YXZ' }); });
  const g = new Builder(43);
  g.cylz(DG_D, 0.32, 0, 1.5, 0, 0, 8, 0.9); g.cylz(DG_D, 0.25, 1.5, 4.0, 0, 0, 8, 0.86); g.cylz(DG_D, 0.46, 3.92, 4.16, 0, 0, 8); g.cylz(DG_D, 0.2, 4.16, 4.26, 0, 0, 6); g.cylz(DG_D, 0.4, 4.26, 4.44, 0, 0, 8); g.cylz(BLACK, 0.14, 4.435, 4.445, 0, 0, 6);
  g.box(CG, [0.34, 0.012, 0.6], [0, 0.0, 2.2], [0, 0, 0.5]); g.cylz(CG, 0.26, 2.6, 3.1, 0, 0, 8); g.cylz(CB, 0.3, 0.6, 1.1, 0, 0, 8);
  return { hull: h.build(), turret: t.build(), tpos: [0, 2.1, 0.15], gun: g.build(), gpos: [0, 0.45, 2.12], belts: run, muzzle: 6.7, muzzleY: 2.56, rock: 0.7 };
}

// ---------- Willys jeep
function jeep() {
  const h = new Builder(51), c = OD, cd = OD_D;
  h.box(cd, [1.5, 0.16, 4.1], [0, 0.6, 0.05]);                                                                 // frame
  h.tub(c, cd, 0x2e3320, 0, -0.62, 0.66, 1.98, 2.9, 1.24, 1.98, 2.9, 0.06, 0.72);
  h.box(c, [2.0, 0.26, 1.3], [0, 0.8, 0.05]);                                                                   // door sills cut-down look
  h.loft(c, [[0.78, 1.1, 1.56, 0.52], [2.0, 1.06, 1.34, 0.46]], { jit: 0.02 });                                 // hood
  h.box(c, [1.98, 0.5, 0.1], [0, 1.1, 0.8]); h.box(cd, [1.4, 0.05, 0.3], [0, 1.4, 0.72], [-0.5, 0, 0]);         // cowl + folded screen frame
  h.box(c, [1.36, 0.52, 0.08], [0, 1.04, 2.04]); for (let i = 0; i < 7; i++) h.box(0x12140d, [0.07, 0.36, 0.03], [(i - 3) * 0.13, 1.06, 2.085]);
  for (const sx of [-1, 1]) {
    h.cylz(0xd8d4bc, 0.19, 2.06, 2.1, sx * 0.53, 1.12, 8);
    h.box(c, [0.5, 0.05, 1.2], [sx * 0.83, 1.06, 1.4]); h.box(c, [0.5, 0.05, 0.4], [sx * 0.83, 0.98, 2.14], [0.5, 0, 0]);   // flat fenders
    h.box(cd, [0.6, 0.15, 0.62], [sx * 0.46, 0.92, -0.1]); h.box(cd, [0.6, 0.52, 0.1], [sx * 0.46, 1.2, -0.42], [-0.1, 0, 0]);   // seats
    h.box(WHITE, [0.3, 0.14, 0.02], [sx * 0.86, 0.74, 2.41]);
  }
  h.box(cd, [1.6, 0.15, 0.5], [0, 0.94, -1.4]); h.box(cd, [1.6, 0.42, 0.1], [0, 1.18, -1.68]);
  h.box(cd, [2.14, 0.14, 0.1], [0, 0.74, 2.36]); h.box(STEEL_D, [0.05, 1.5, 0.05], [0, 1.5, 2.36]); h.box(STEEL_D, [0.05, 0.05, 0.3], [0, 2.22, 2.5], [0.6, 0, 0]);   // bumper + wire cutter
  h.cyl(BLACK, 0.035, 0.55, [0.45, 1.32, 0.52], [1.0, 0, 0], 5); h.add(G.torus(0.12, 5, 12), BLACK, [0.45, 1.46, 0.3], [-0.55, 0, 0], [0.44, 0.44, 0.44]);   // steering
  h.cylz(RUBBER, 0.9, -2.3, -2.06, -0.4, 1.12, 12); h.cylz(c, 0.5, -2.32, -2.3, -0.4, 1.12, 8); jerrycan(h, cd, 0.56, 1.06, -2.2);
  h.box(WOOD, [0.04, 0.05, 1.0], [1.01, 0.86, 0.1]); h.box(STEEL_D, [0.03, 0.2, 0.26], [1.01, 0.86, 0.66]); h.box(WOOD, [0.04, 0.05, 0.7], [1.01, 0.76, 0.0]); h.box(STEEL_D, [0.03, 0.14, 0.2], [1.01, 0.76, 0.42]);
  h.cyl(STEEL_D, 0.09, 1.1, [0, 1.22, -0.72], null, 6); h.cyl(BLACK, 0.025, 2.0, [-0.9, 2.2, -1.9], [-0.12, 0, 0], 4);
  tarp(h, CANVAS, 1.3, 0.26, 0, 1.1, -1.35); crate(h, 0.5, 0.9, -1.0, 0.46, 0.3, 0.36);
  starTop(h, 0.86, 0, 1.345, 1.4); for (const sx of [-1, 1]) starSide(h, 0.4, sx * 0.995, 0.98, -1.3);
  h.mud(MUD, 1.0, 0.5);
  const t = new Builder(52); mgun(t, STEEL_D, 0.95, 0.06, -0.1); t.box(cd, [0.16, 0.18, 0.28], [0.17, 0.0, 0.05]); t.box(STEEL_D, [0.1, 0.12, 0.1], [0, -0.06, 0]);
  return {
    hull: h.build(), turret: t.build(), tpos: [0, 1.82, -0.72], muzzle: 0.6, muzzleY: 1.9, rock: 1.6,
    wheels: [[0.86, 1.36, 1], [-0.86, 1.36, 1], [0.86, -1.36, 0], [-0.86, -1.36, 0]].map(([x, z, st]) => ({ geo: wheelGeo('jeep', 0.98, 0.34, c), x, y: 0.49, z, r: 0.49, steer: st })),
    crew: [{ side: 'us', kind: 'rifleman', pose: 'seat', extra: DRIVER, pos: [0.46, 0.35, -0.02], s: 0.9 }, { side: 'us', kind: 'gunner', pose: 'stand', extra: GUNNER, at: 'turret', pos: [0, -1.1, -0.62], s: 0.9 }],
  };
}

// ---------- Kübelwagen
function kubel() {
  const h = new Builder(61), c = PG, cd = PG_D;
  h.box(cd, [1.5, 0.16, 4.2], [0, 0.6, 0]);
  h.tub(c, cd, 0x25292b, 0, -0.5, 0.66, 1.9, 3.3, 1.3, 2.0, 3.3, 0.06, 0.74);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) h.box(PG_L, [0.03, 0.05, 3.1], [sx * (0.975 + i * 0.012), 0.86 + i * 0.15, -0.5]);   // pressed ribs
  h.loft(c, [[1.1, 1.0, 1.9, 0.62], [1.9, 0.92, 1.62, 0.5], [2.3, 0.8, 1.3, 0.3]], { jit: 0.02 });             // sloped nose
  h.push(0, 1.36, 1.62, -1.25, 0, 0); h.cylz(RUBBER, 0.84, -0.12, 0.12, 0, 0, 12); h.cylz(c, 0.48, -0.14, 0.14, 0, 0, 8); h.pop();   // spare wheel on the nose
  h.box(cd, [1.92, 0.5, 0.06], [0, 1.52, 1.08], [-0.2, 0, 0]); h.box(0x8fa6b2, [1.7, 0.36, 0.03], [0, 1.54, 1.1], [-0.2, 0, 0]);   // windscreen
  for (const sx of [-1, 1]) {
    h.box(c, [0.42, 0.06, 1.0], [sx * 0.86, 1.02, 1.5], [0.25, 0, 0]); h.box(c, [0.42, 0.06, 0.9], [sx * 0.86, 1.0, -1.5], [-0.15, 0, 0]);
    h.dome(c, [0.22, 0.22, 0.26], [sx * 0.8, 1.12, 1.82], [HPI, 0, 0]); h.cylz(0xd8d4bc, 0.18, 1.94, 1.96, sx * 0.8, 1.12, 8);
    h.box(cd, [0.62, 0.15, 0.6], [sx * 0.45, 0.94, 0.25]); h.box(cd, [0.62, 0.5, 0.1], [sx * 0.45, 1.22, -0.06], [-0.1, 0, 0]);
    h.box(cd, [0.03, 0.5, 0.03], [sx * 1.0, 1.0, -0.2]); kreuz(h, 0.36, sx * 1.012, 1.0, 0.4, sx * HPI);
  }
  h.box(cd, [1.62, 0.15, 0.5], [0, 0.96, -1.0]); h.box(cd, [1.62, 0.44, 0.1], [0, 1.2, -1.28]);
  tarp(h, 0x6f6a55, 1.9, 0.34, 0, 1.42, -2.02); h.box(0x6f6a55, [1.9, 0.2, 0.4], [0, 1.3, -1.86]);             // folded canvas top
  h.cyl(BLACK, 0.035, 0.5, [0.45, 1.3, 0.72], [1.0, 0, 0], 5); h.add(G.torus(0.12, 5, 12), BLACK, [0.45, 1.44, 0.52], [-0.55, 0, 0], [0.42, 0.42, 0.42]);
  h.box(WHITE, [0.5, 0.12, 0.02], [0, 0.74, 2.42]); h.box(cd, [1.8, 0.1, 0.08], [0, 0.66, 2.38]); jerrycan(h, cd, -0.6, 1.0, -2.12);
  h.cyl(STEEL_D, 0.08, 0.9, [0, 1.3, -0.45], null, 6);
  h.mud(MUD, 1.0, 0.5);
  const t = new Builder(62); mgun(t, STEEL_D, 0.95, 0.05, -0.15); t.cylx(PG_D, 0.2, 0.1, [0.1, 0.0, 0.05], 8); t.box(WOOD, [0.06, 0.12, 0.3], [0, 0.02, -0.5]);
  return {
    hull: h.build(), turret: t.build(), tpos: [0, 1.8, -0.45], muzzle: 0.9, muzzleY: 1.88, rock: 1.5,
    wheels: [[0.86, 1.4, 1], [-0.86, 1.4, 1], [0.86, -1.42, 0], [-0.86, -1.42, 0]].map(([x, z, st]) => ({ geo: wheelGeo('kubel', 0.94, 0.3, c), x, y: 0.47, z, r: 0.47, steer: st })),
    crew: [{ side: 'de', kind: 'wehr', pose: 'seat', extra: DRIVER, pos: [0.45, 0.37, 0.32], s: 0.9 }, { side: 'de', kind: 'wehr', pose: 'seat', extra: { rx: -0.1, ry: 0.36, rz: 0.36, lx: 0.1, ly: 0.36, lz: 0.36, sx: 0.1 }, at: 'turret', pos: [0, -1.42, -0.62], s: 0.9 }],
  };
}

// ---------- Sd.Kfz. 251 halftrack
function halftrack() {
  const h = new Builder(71), c = PG, cd = PG_D, TX = 1.02, TW = 0.42;
  const prof = [[-2.75, 0.02], [0.1, 0.02], [0.78, 0.42], [0.82, 0.74], [0.56, 0.96], [-2.9, 0.9], [-3.14, 0.6], [-3.02, 0.26]];
  const run = running(h, 'ht', prof, TX, TW, PG, { wheels: [-2.5, -1.3, -0.1], inner: [-1.9, -0.7], wd: 0.74, wy: 0.39, sprocket: [0.5, 0.64, 0.66], idler: [-2.82, 0.58, 0.6] });
  h.box(cd, [1.62, 0.5, 6.0], [0, 0.82, -0.2], null, { grad: [0.6, 1] });
  // fighting compartment: flares out to the fender line, then leans in to the rim
  h.fru(c, [1.84, 0.5, 4.0], [1.36, 1], [0, 1.3, -1.25], null, { grad: [0.85, 1] });
  h.tub(c, cd, 0x23272a, 0, -1.25, 1.55, 2.5, 4.0, 2.2, 2.0, 3.84, 0.07, 1.58);
  h.box(cd, [0.9, 0.9, 0.05], [0, 1.6, -3.2]);                                                                  // rear doors
  // engine hood: narrows to an angular prow
  h.loft(c, [[0.72, 1.48, 2.3, 0.86], [1.3, 1.42, 1.9, 0.76], [2.7, 1.3, 1.4, 0.56], [3.25, 1.18, 0.7, 0.4]], { jit: 0.025 });
  h.box(cd, [1.84, 0.05, 0.56], [0, 2.0, 0.74], [0.5, 0, 0]);                                                   // driver's roof plate
  h.box(cd, [1.9, 0.34, 0.05], [0, 1.9, 0.72], [-0.25, 0, 0]); for (const sx of [-1, 1]) h.box(BLACK, [0.4, 0.06, 0.02], [sx * 0.45, 1.92, 0.76], [-0.25, 0, 0]);
  for (const sx of [-1, 1]) {
    h.loft(cd, [[0.8, 1.0, 0.56, 0.06, sx * 1.02], [1.9, 1.16, 0.56, 0.06, sx * 1.02], [2.8, 0.9, 0.5, 0.06, sx * 1.02]]);   // front mudguards
    h.box(cd, [0.5, 0.36, 3.2], [sx * 1.08, 1.12, -1.4]); for (let i = 0; i < 3; i++) h.box(c, [0.03, 0.28, 0.9], [sx * 1.335, 1.12, -2.45 + i * 1.05]);   // side lockers
    h.cylz(0xcfcbb4, 0.16, 2.9, 2.96, sx * 0.9, 1.3, 8); kreuz(h, 0.5, sx * 1.19, 1.86, -1.3, sx * HPI);
    h.box(cd, [0.03, 0.5, 0.03], [sx * 1.2, 1.5, 2.6]); h.sph(WHITE, [0.07, 0.07, 0.07], [sx * 1.2, 1.76, 2.6]);  // width markers
    for (const z of [-2.4, -1.0]) h.box(0x3a3226, [0.1, 0.1, 1.2], [sx * 0.78, 1.68, z]);                         // benches
  }
  for (let i = 0; i < 4; i++) h.box(0x1a1c1d, [0.9, 0.05, 0.03], [0, 1.52 - i * 0.07, 2.2 + i * 0.26], [0.2, 0, 0]);
  h.box(WOOD, [0.06, 0.06, 1.3], [0.9, 1.72, 1.6], [0, -0.14, 0]); h.box(STEEL_D, [0.22, 0.05, 0.3], [0.8, 1.72, 2.3]);
  jerrycan(h, cd, 1.24, 1.56, -2.4, HPI); jerrycan(h, cd, 1.24, 1.56, -1.9, HPI); tarp(h, 0x6f6a55, 1.7, 0.3, 0, 2.3, -3.02);
  h.cyl(STEEL_D, 0.07, 0.7, [0, 2.4, -3.0], null, 5); h.push(0, 2.8, -3.0, -0.5, 0.4, 0); mgun(h, STEEL_D, 0.9, 0, -0.3); h.pop();   // rear AA mount
  h.cyl(BLACK, 0.03, 1.8, [-0.95, 3.0, -0.6], [0.06, 0, 0], 4);
  h.mud(MUD, 1.1, 0.5);
  const t = new Builder(72);
  t.box(cd, [0.9, 0.52, 0.05], [0, 0.26, 0.26], [-0.25, 0, 0]); t.box(cd, [0.24, 0.5, 0.05], [0.52, 0.26, 0.16], [-0.25, 0.6, 0]); t.box(cd, [0.24, 0.5, 0.05], [-0.52, 0.26, 0.16], [-0.25, -0.6, 0]);
  mgun(t, STEEL_D, 0.95, 0.3, 0.0); t.box(WOOD, [0.06, 0.12, 0.3], [0, 0.26, -0.36]);
  return {
    hull: h.build(), turret: t.build(), tpos: [0, 2.2, 0.56], belts: run, muzzle: 1.6, muzzleY: 2.55, rock: 1,
    wheels: [[1.02, 2.1, 1], [-1.02, 2.1, 1]].map(([x, z, st]) => ({ geo: wheelGeo('ht', 1.02, 0.3, c), x, y: 0.51, z, r: 0.51, steer: st })),
    crew: [{ side: 'de', kind: 'wehr', pose: 'stand', extra: GUNNER, at: 'turret', pos: [0, -1.96, -0.66], s: 0.9 }],
    riders: [[0.56, -2.5, -HPI], [-0.56, -2.2, HPI], [0.56, -1.3, -HPI], [-0.56, -1.0, HPI]].map(([x, z, ry]) => ({ side: 'de', kind: 'pzgren', pose: 'seat', extra: { wr: 1, wl: 1, gx: -0.1, gy: 0.75, gz: 0.2, gp: -1.35 }, weapon: 'k98', pos: [x, 1.1, z], ry, s: 0.88 })),
  };
}

// ---------- Zündapp KS 750 with sidecar
function bike() {
  const h = new Builder(81), c = PG, cd = PG_D, bx = 0.5, sx = -0.55;
  h.push(bx, 0, 0);
  h.loft(cd, [[-0.9, 0.62, 0.12, 0.12], [0.75, 0.66, 0.12, 0.12]]); h.box(STEEL, [0.36, 0.4, 0.5], [0, 0.56, 0.05]);                      // frame + engine
  for (const s of [-1, 1]) { h.cylx(STEEL_D, 0.24, 0.3, [s * 0.3, 0.52, 0.05], 8); for (let i = 0; i < 3; i++) h.cylx(0x55585c, 0.28, 0.03, [s * (0.22 + i * 0.09), 0.52, 0.05], 8); }   // boxer cylinders
  h.sph(c, [0.36, 0.3, 0.7], [0, 1.0, 0.28], null, { grad: [0.85, 1.08] }); h.box(LEATHER, [0.34, 0.1, 0.5], [0, 0.98, -0.35]); h.box(LEATHER, [0.34, 0.1, 0.4], [0, 1.02, -0.85]);   // tank, saddles
  h.box(STEEL_D, [0.06, 0.7, 0.06], [0.1, 0.8, 0.98], [-0.42, 0, 0]); h.box(STEEL_D, [0.06, 0.7, 0.06], [-0.1, 0.8, 0.98], [-0.42, 0, 0]);  // fork
  h.cylx(STEEL_D, 0.05, 0.9, [0, 1.2, 0.78], 5); h.cylx(BLACK, 0.07, 0.14, [0.42, 1.2, 0.78], 5); h.cylx(BLACK, 0.07, 0.14, [-0.42, 1.2, 0.78], 5);
  h.dome(cd, [0.26, 0.26, 0.26], [0, 1.02, 1.02], [HPI, 0, 0]); h.cylz(0xd8d4bc, 0.2, 1.14, 1.16, 0, 1.02, 8);
  for (const z of [0.98, -0.98]) { h.box(c, [0.22, 0.04, 0.6], [0, 1.02, z]); h.box(c, [0.22, 0.04, 0.4], [0, 0.9, z - 0.44], [-0.75, 0, 0]); h.box(c, [0.22, 0.04, 0.4], [0, 0.9, z + 0.44], [0.75, 0, 0]); }   // mudguards
  h.cylz(RUST, 0.09, -1.3, 0.2, 0.2, 0.36, 6); h.box(LEATHER, [0.14, 0.3, 0.4], [0.24, 0.78, -0.95]); h.box(LEATHER, [0.14, 0.3, 0.4], [-0.24, 0.78, -0.95]);
  h.box(WHITE, [0.2, 0.1, 0.02], [0, 0.9, -1.5]);
  h.pop();
  // sidecar
  h.loft(c, [[-1.0, 0.62, 0.72, 0.5], [0.3, 0.6, 0.78, 0.54], [0.95, 0.66, 0.6, 0.4], [1.3, 0.72, 0.26, 0.24, sx]].map((s) => (s.length < 5 ? [...s, sx] : s)), { jit: 0.03 });
  h.box(0x23272a, [0.56, 0.03, 0.9], [sx, 0.885, -0.3]); h.box(LEATHER, [0.5, 0.36, 0.1], [sx, 1.0, -0.8], [-0.2, 0, 0]);
  h.box(cd, [0.3, 0.05, 0.9], [sx - 0.56, 0.86, -0.2]); h.box(cd, [0.3, 0.05, 0.3], [sx - 0.56, 0.78, 0.36], [0.6, 0, 0]);
  h.cylz(RUBBER, 0.74, -1.3, -1.12, sx, 0.8, 12); h.cylz(cd, 0.4, -1.32, -1.3, sx, 0.8, 8);                                              // spare
  h.box(cd, [1.0, 0.06, 0.06], [0, 0.42, -0.4]); h.box(cd, [1.0, 0.06, 0.06], [0, 0.5, 0.5]);                                              // sidecar frame
  kreuz(h, 0.3, sx - 0.4, 0.62, 0.2, -HPI);
  h.mud(MUD, 0.9, 0.5);
  const t = new Builder(82); mgun(t, STEEL_D, 0.9, 0.08, -0.2); t.cyl(STEEL_D, 0.06, 0.24, [0, -0.1, 0], null, 5); t.cylx(PG_D, 0.2, 0.1, [0.1, 0.02, 0.0], 8);
  const wg = wheelGeo('bike', 1.04, 0.16, cd, true);
  return {
    hull: h.build(), turret: t.build(), tpos: [sx, 1.08, 0.72], muzzle: 1.0, muzzleY: 1.2, rock: 2,
    wheels: [{ geo: wg, x: bx, y: 0.52, z: 0.98, r: 0.52, steer: 1 }, { geo: wg, x: bx, y: 0.52, z: -0.98, r: 0.52 }, { geo: wheelGeo('bikeS', 0.9, 0.16, cd, true), x: sx - 0.56, y: 0.45, z: -0.2, r: 0.45 }],
    crew: [{ side: 'de', kind: 'wehr', pose: 'seat', extra: { hy: -0.4, sx: 0.3, nx: -0.25, tlz: 0.3, trz: -0.3, rx: -0.3, ry: 0.12, rz: 0.48, lx: 0.3, ly: 0.12, lz: 0.48 }, pos: [bx, 0.28, -0.36], s: 0.92 },
      { side: 'de', kind: 'wehr', pose: 'seat', extra: { tl: -1.5, tr: -1.5, kl: 0.4, kr: 0.4, tlz: 0.05, trz: -0.05, sx: 0.12, rx: -0.1, ry: 0.2, rz: 0.4, lx: 0.1, ly: 0.2, lz: 0.4 }, pos: [sx, 0.26, -0.42], s: 0.92 }],
  };
}

// ---------- 57mm M1 anti-tank gun
function atgun() {
  const h = new Builder(91), c = OD, cd = OD_D;
  h.cylx(cd, 0.16, 2.1, [0, 0.62, 0], 6);
  h.box(cd, [0.5, 0.36, 0.7], [0, 0.86, 0.05]); h.box(cd, [0.3, 0.3, 1.5], [0, 1.02, 0.5]);                                              // cradle
  // shield: main plate with swept wings and a scalloped top
  h.box(c, [1.5, 1.12, 0.05], [0, 1.2, 0.34], [-0.16, 0, 0], { grad: [0.85, 1.05] });
  for (const sx of [-1, 1]) { h.box(c, [0.62, 1.04, 0.05], [sx * 1.02, 1.16, 0.2], [-0.16, -sx * 0.42, 0]); h.box(c, [0.4, 0.24, 0.05], [sx * 0.5, 1.84, 0.24], [-0.16, 0, 0]); h.box(cd, [0.5, 0.4, 0.05], [sx * 0.9, 0.5, 0.3], [0.2, -sx * 0.42, 0]); }
  h.box(BLACK, [0.2, 0.1, 0.02], [0.42, 1.5, 0.4]);
  h.cylz(cd, 0.24, 0.3, 1.3, 0, 1.1, 8, 0.85); h.cylz(cd, 0.16, 1.3, 3.5, 0, 1.1, 8, 0.8); h.cylz(c, 0.17, 3.44, 3.52, 0, 1.1, 8); h.cylz(BLACK, 0.09, 3.515, 3.525, 0, 1.1, 6);
  h.box(STEEL_D, [0.36, 0.34, 0.5], [0, 1.1, -0.2]); h.box(STEEL, [0.12, 0.12, 0.12], [0.26, 1.2, -0.3]); h.cyl(STEEL_D, 0.05, 0.3, [0.34, 1.3, 0.1], [0, 0, 0.4], 5);   // breech, sight
  for (const sx of [-1, 1]) {
    h.push(sx * 0.2, 0.5, -0.1, 0, sx * -0.36, 0); h.loft(cd, [[-3.0, -0.3, 0.16, 0.18], [-0.1, 0.1, 0.18, 0.2]]); h.box(STEEL_D, [0.4, 0.36, 0.06], [0, -0.4, -3.02], [0.3, 0, 0]); h.box(cd, [0.05, 0.1, 0.3], [0, -0.2, -2.9]); h.pop();   // split trails + spades
  }
  crate(h, -1.5, 0.2, -1.2, 0.5, 0.36, 0.9); for (let i = 0; i < 3; i++) { h.cylz(BRASS, 0.11, -1.5, -0.95, -0.95 + i * 0.13, 0.07, 6); h.cylz(STEEL_D, 0.1, -0.95, -0.72, -0.95 + i * 0.13, 0.07, 6, 0.3); }
  h.mud(MUD, 0.8, 0.4);
  return {
    hull: h.build(), turret: null, tpos: [0, 0, 0], muzzle: 3.6, muzzleY: 1.1, fixed: true, rock: 2.2,
    wheels: [{ geo: wheelGeo('at', 1.22, 0.28, c), x: 1.12, y: 0.61, z: 0, r: 0.61 }, { geo: wheelGeo('at', 1.22, 0.28, c), x: -1.12, y: 0.61, z: 0, r: 0.61 }],
    crew: [{ side: 'us', kind: 'rifleman', pose: 'kneelIdle', extra: { sx: 0.25, nx: -0.1, rx: -0.2, ry: 0.3, rz: 0.4, lx: 0.1, ly: 0.36, lz: 0.42 }, pos: [0.62, 0, -0.9], ry: -0.15 },
      { side: 'us', kind: 'mortar', pose: 'kneelIdle', extra: { sx: 0.2, rx: -0.12, ry: 0.12, rz: 0.44, lx: 0.14, ly: 0.12, lz: 0.44 }, pos: [-0.66, 0, -1.25], ry: 0.3 }],
  };
}

const BUILD = { sherman, panzer: panzer4, tiger, jeep, kubel, halftrack, bike, atgun };
const prints = new Map();

export function makeVehicle(model) {
  let p = prints.get(model);
  if (!p) { p = BUILD[model](); prints.set(model, p); if (p.belts) p.beltGeo = beltGeo(p.belts.prof, p.belts.TW); }
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mk = (geo, parent) => { const m = new THREE.Mesh(geo, VMAT); m.castShadow = true; parent.add(m); return m; };
  const meshes = [mk(p.hull, body)];
  const turret = new THREE.Group(); turret.position.set(p.tpos[0], p.tpos[1], p.tpos[2]); body.add(turret);
  if (p.turret) meshes.push(mk(p.turret, turret));
  let gun = null;
  if (p.gun) { gun = mk(p.gun, turret); gun.position.set(p.gpos[0], p.gpos[1], p.gpos[2]); meshes.push(gun); }
  const wheels = [];
  if (p.wheels) for (const w of p.wheels) {
    const m = mk(w.geo, w.steer ? new THREE.Group() : root); meshes.push(m);
    if (w.steer) { const piv = m.parent; piv.position.set(w.x, w.y, w.z); root.add(piv); wheels.push({ m, r: w.r, piv }); }
    else { m.position.set(w.x, w.y, w.z); wheels.push({ m, r: w.r }); }
  }
  const belts = [];
  if (p.belts) for (const sx of [1, -1]) {
    const tex = trackTexture().clone(); tex.needsUpdate = true;
    const m = new THREE.Mesh(p.beltGeo, new THREE.MeshLambertMaterial({ map: tex })); m.position.x = sx * p.belts.TX; m.castShadow = true; root.add(m);
    belts.push({ m, tex, sx });
  }
  const crew = [], riders = [];
  const seat = (c, list) => {
    const f = makeCrew(c.side, c.kind, c.pose, c.extra, c.weapon || null);
    f.root.position.set(c.pos[0], c.pos[1], c.pos[2]); f.root.rotation.y = c.ry || 0; f.root.scale.setScalar(c.s || 1);
    (c.at === 'turret' ? turret : body).add(f.root); list.push(f);
  };
  if (p.crew) for (const c of p.crew) seat(c, crew);
  if (p.riders) for (const c of p.riders) seat(c, riders);
  return { root, body, turret, gun, gunZ: p.gun ? p.gpos[2] : 0, meshes, wheels, belts, crew, riders, muzzle: p.muzzle, muzzleY: p.muzzleY, fixed: !!p.fixed, rock: p.rock || 1, halfW: p.belts ? p.belts.TX : 0.9,
    kind: 'veh', recoil: 0, pitch: 0, pitchV: 0, roll: 0, lx: null, lz: 0, lf: 0, speed: 0, steer: 0 };
}

// u: sim unit; dt already scaled by game speed
export function animVehicle(v, u, dt, time) {
  if (v.lx === null) { v.lx = u.x; v.lz = u.z; v.lf = u.face; }
  const fx = Math.sin(u.face), fz = Math.cos(u.face);
  const fwd = (u.x - v.lx) * fx + (u.z - v.lz) * fz;
  let df = u.face - v.lf; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI;
  v.lx = u.x; v.lz = u.z; v.lf = u.face;
  if (dt > 0) {
    const sp = fwd / dt, acc = (sp - v.speed) / dt; v.speed = sp;
    // suspension: a damped spring driven by acceleration and by firing
    v.pitchV += (-acc * 0.004 * v.rock - v.pitch * 60 - v.pitchV * 9) * dt; v.pitch += v.pitchV * dt;
    v.pitch = Math.max(-0.12, Math.min(0.12, v.pitch));
    v.steer += (Math.max(-0.5, Math.min(0.5, (df / dt) * 0.35)) - v.steer) * Math.min(1, dt * 8);
  }
  const idle = u.alive !== false ? Math.sin(time * 31 + v.lf * 7) * 0.004 * v.rock : 0;
  v.body.rotation.x = v.pitch; v.body.position.y = idle + Math.abs(v.pitch) * 0.3;
  v.body.rotation.z = -v.steer * 0.05 * v.rock * Math.min(1, Math.abs(v.speed) / 3);
  for (const w of v.wheels) { w.m.rotation.x += fwd / w.r; if (w.piv) w.piv.rotation.y = v.steer; }
  for (const b of v.belts) b.tex.offset.x += (fwd - b.sx * df * v.halfW) / TRACK_REP;
  if (v.recoil > 0) v.recoil = Math.max(0, v.recoil - dt * 2.6);
  if (v.gun) v.gun.position.z = v.gunZ - v.recoil * v.recoil * 0.45;
  if (v.riders.length) { const n = Math.max(0, Math.min(v.riders.length, u.cargo || 0)); for (let i = 0; i < v.riders.length; i++) v.riders[i].root.visible = i < n; }
}
// called when the main gun or an MG fires
export function kickVehicle(v, big) { if (big) { v.recoil = 1; v.pitchV -= 0.5 * v.rock; } }

export function disposeVehicle(v) {
  for (const b of v.belts) { b.tex.dispose(); b.m.material.dispose(); }
  for (const c of v.crew.concat(v.riders)) disposeSoldier(c);
}

export function wreckVehicle(v) {
  for (const m of v.meshes) m.material = WRECK;
  for (const b of v.belts) b.m.material.color.setHex(0x55504a);
  for (const c of v.crew.concat(v.riders)) charSoldier(c);
  v.turret.rotation.y += (Math.random() - 0.5) * 1.5; v.turret.rotation.z = (Math.random() - 0.5) * 0.16;
  if (v.gun) v.gun.rotation.x = 0.1 + Math.random() * 0.12;
  v.body.rotation.z = (Math.random() - 0.5) * 0.08; v.body.rotation.x = (Math.random() - 0.5) * 0.05;
}
