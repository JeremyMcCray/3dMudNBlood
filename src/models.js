// Low-poly procedural models: soldiers, vehicles, structures, scenery.
import * as THREE from 'three';
import { Builder, G } from './geo.js';

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
export const SPH = new THREE.SphereGeometry(0.5, 10, 7);
const DOME = new THREE.SphereGeometry(0.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const CONE = new THREE.ConeGeometry(0.5, 1, 8);

const mats = new Map();
export function mat(color, opts) {
  const key = color + (opts ? JSON.stringify(opts) : '');
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial(Object.assign({ color }, opts)); mats.set(key, m); }
  return m;
}
function part(geo, color, sx, sy, sz, x, y, z, parent, shadow = true) {
  const m = new THREE.Mesh(geo, typeof color === 'number' ? mat(color) : color);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = false;
  if (parent) parent.add(m);
  return m;
}
const box = (c, sx, sy, sz, x, y, z, p, sh) => part(BOX, c, sx, sy, sz, x, y, z, p, sh);
const cyl = (c, d, h, x, y, z, p, sh) => part(CYL, c, d, h, d, x, y, z, p, sh);

// ---------- structures
export function makeStruct(kind, s) {
  const g = new THREE.Group();
  const TAN = 0xa89464, TAN2 = 0x97834f, LOG = 0x5a4228, LOG2 = 0x4d3820, DIRT = 0x4f3f28;
  if (kind === 'sandbag') {
    for (let row = 0; row < 3; row++) {
      const n = row === 2 ? 4 : 5;
      for (let i = 0; i < n; i++) {
        const b = part(SPH, (i + row) % 2 ? TAN : TAN2, 0.82, 0.36, 0.5, (i - (n - 1) / 2) * 0.76 + (row % 2 ? 0.2 : 0), 0.16 + row * 0.28, (row === 1 ? 0.08 : 0), g);
        b.receiveShadow = true;
      }
    }
  } else if (kind === 'wire') {
    for (let i = -3; i <= 3; i += 2) { const p = box(LOG, 0.1, 1.1, 0.1, i * 1.05, 0.5, 0, g); p.rotation.z = (i % 4) * 0.05; box(LOG, 0.1, 0.9, 0.1, i * 1.05, 0.4, 0.5, g, false).rotation.x = -0.6; box(LOG, 0.1, 0.9, 0.1, i * 1.05, 0.4, -0.5, g, false).rotation.x = 0.6; }
    const pts = [];
    for (let k = 0; k < 3; k++) {
      const zz = (k - 1) * 0.55, r = 0.38;
      for (let i = 0; i < 90; i++) {
        const a0 = i * 0.7, a1 = (i + 1) * 0.7, x0 = -3.3 + i * (6.6 / 90), x1 = -3.3 + (i + 1) * (6.6 / 90);
        pts.push(x0, 0.5 + Math.sin(a0) * r, zz + Math.cos(a0) * r, x1, 0.5 + Math.sin(a1) * r, zz + Math.cos(a1) * r);
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8d8f93 })));
  } else if (kind === 'mines') {
    for (const m of s.mines) { const d = cyl(0x30362a, 0.55, 0.1, m.x - s.x, 0.05, m.z - s.z, g, false); d.userData.mine = m; cyl(0x1c1f1a, 0.16, 0.14, m.x - s.x, 0.06, m.z - s.z, g, false); }
  } else if (kind === 'trench') {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(s.hw * 2, s.hd * 2), new THREE.MeshBasicMaterial({ color: 0x17120c }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.03; g.add(floor);
    const berm = (x, z, w, d) => { const b = part(SPH, DIRT, w, 0.7, d, x, 0.05, z, g); b.receiveShadow = true; };
    for (let i = -3; i <= 3; i++) { berm(i * 1.0, -s.hd - 0.3, 1.3, 0.9); berm(i * 1.0 + 0.3, s.hd + 0.25, 1.2, 0.6); }
    berm(-s.hw - 0.2, 0, 0.7, 2.2); berm(s.hw + 0.2, 0, 0.7, 2.2);
    for (let i = -3; i <= 3; i += 2) box(LOG, 0.9, 0.5, 0.1, i * 1.0, 0.1, -s.hd + 0.06, g, false);
  } else if (kind === 'bunker') {
    // tall enough to swallow the (oversized) soldier models; firing slit faces the enemy (-z)
    const w = s.hw * 2, d = s.hd * 2;
    for (let i = 0; i < 6; i++) {
      const y = 0.25 + i * 0.5;
      const l1 = cyl(i % 2 ? LOG : LOG2, 0.52, w + 0.3, 0, y, d / 2, g); l1.rotation.z = Math.PI / 2;
      if (i !== 3 && i !== 4) { const l2 = cyl(i % 2 ? LOG2 : LOG, 0.52, w + 0.3, 0, y, -d / 2, g); l2.rotation.z = Math.PI / 2; }
      const l3 = cyl(i % 2 ? LOG2 : LOG, 0.52, d + 0.3, -w / 2, y + 0.2, 0, g); l3.rotation.x = Math.PI / 2;
      const l4 = cyl(i % 2 ? LOG : LOG2, 0.52, d + 0.3, w / 2, y + 0.2, 0, g); l4.rotation.x = Math.PI / 2;
    }
    box(0x0d0b08, w - 0.2, 1.0, 0.1, 0, 2.0, -d / 2 + 0.25, g, false);
    for (let i = 0; i < 7; i++) { const l = cyl(i % 2 ? LOG : LOG2, 0.46, d + 0.9, -w / 2 + 0.35 + i * (w - 0.7) / 6, 3.25, 0, g); l.rotation.x = Math.PI / 2; }
    const top = part(SPH, DIRT, w + 0.5, 1.0, d + 0.6, 0, 3.4, 0, g); top.receiveShadow = true;
    for (let i = -2; i <= 2; i++) part(SPH, i % 2 ? TAN : TAN2, 0.9, 0.4, 0.56, i * 0.9, 0.2, -d / 2 - 0.55, g);
  } else if (kind === 'camnet') {
    const geo = new THREE.PlaneGeometry(s.hw * 2 + 1, s.hd * 2 + 1, 10, 10);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); const e = Math.max(Math.abs(x) / (s.hw + 0.5), Math.abs(y) / (s.hd + 0.5)); pos.setZ(i, -e * e * 0.9 + Math.sin(x * 1.3) * Math.cos(y * 1.1) * 0.15); }
    geo.computeVertexNormals();
    const tex = netTexture();
    const net = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
    net.rotation.x = -Math.PI / 2; net.position.y = 3.6; net.castShadow = true; g.add(net);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(LOG, 0.12, 2.9, 0.12, sx * s.hw, 1.4, sz * s.hd, g);
    box(LOG, 0.14, 3.8, 0.14, 0, 1.85, 0, g);
  } else if (kind === 'antenna') {
    cyl(0x707478, 0.08, 6.5, 0, 3.25, 0, g); box(0x3b4226, 0.7, 0.6, 0.5, 0.3, 0.3, 0.2, g);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; const l = box(0x9a9a9a, 0.02, 6.2, 0.02, Math.sin(a) * 1.2, 2.7, Math.cos(a) * 1.2, g, false); l.rotation.z = -Math.sin(a) * 0.42; l.rotation.x = Math.cos(a) * 0.42; }
    box(0x707478, 0.9, 0.04, 0.04, 0, 6.0, 0, g, false); box(0x707478, 0.6, 0.04, 0.04, 0, 5.5, 0, g, false);
  } else if (kind === 'radar') {
    box(0x3b4226, 1.6, 0.9, 1.6, 0, 0.45, 0, g); cyl(0x707478, 0.16, 1.6, 0, 1.7, 0, g);
    const dish = new THREE.Group(); dish.position.y = 2.6; g.add(dish); g.userData.dish = dish;
    const d = part(DOME, mat(0x8a8f8a, { side: THREE.DoubleSide }), 2.2, 0.8, 2.2, 0, 0, 0.3, dish); d.rotation.x = -Math.PI / 2 + 0.2;
    box(0x555555, 0.05, 0.05, 0.9, 0, 0.1, 0.5, dish, false);
  }
  return g;
}
let _net = null;
function netTexture() {
  if (_net) return _net;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 256);
  const cols = ['#4a5a2c', '#5c6a34', '#3c4a26', '#6b6a3a', '#4f4a2c'];
  for (let i = 0; i < 520; i++) { x.fillStyle = cols[i % cols.length]; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 12, 4 + Math.random() * 7, Math.random() * 3, 0, 6.3); x.fill(); }
  x.strokeStyle = 'rgba(40,44,24,0.9)'; x.lineWidth = 1.5;
  for (let i = 0; i <= 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
  _net = new THREE.CanvasTexture(c); _net.colorSpace = THREE.SRGBColorSpace;
  return _net;
}

export function makeCrate() {
  const g = new THREE.Group();
  box(0x7a5f38, 1.3, 0.9, 1.0, 0, 0.45, 0, g); box(0x5d4728, 1.34, 0.1, 1.04, 0, 0.45, 0, g, false); box(0xe8e4d0, 0.4, 0.4, 0.02, 0, 0.5, 0.51, g, false);
  const chute = new THREE.Group(); g.add(chute); g.userData.chute = chute;
  part(DOME, mat(0xb8442e, { side: THREE.DoubleSide }), 4.4, 2.6, 4.4, 0, 5.0, 0, chute);
  for (const [x, z] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const l = box(0xcfcab0, 0.03, 3.6, 0.03, x * 0.95, 3.0, z * 0.95, chute, false); l.rotation.z = -x * 0.34; l.rotation.x = z * 0.34; }
  return g;
}

// ---------- aircraft (nose towards +x in the returned group)
const PLANE_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const PROP_MAT = new THREE.MeshBasicMaterial({ color: 0x2a2a24, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
const PROP_GEO = new THREE.CircleGeometry(1, 20);
const planes = new Map();
const HP = Math.PI / 2, P_WHITE = 0xe6e2d2, P_BLACK = 0x18181a, P_GLASS = 0x9db6c2;
const STAR5 = (() => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + HP, r = i % 2 ? 0.2 : 0.5; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; })();
// one wing panel lofted outwards from (side*x0, y, z): chord shrinks, tip rises by dihedral and sweeps back
function wing(b, col, side, x0, y, z, span, root, tip, thick, dihedral, sweep = 0) {
  b.push(side * x0, y, z, 0, side * HP, 0);
  b.loft(col, [[0, 0, root, thick, 0], [span * 0.55, dihedral * 0.55, root + (tip - root) * 0.55, thick * 0.8, side * sweep * 0.55], [span, dihedral, tip, thick * 0.42, side * sweep]]);
  b.pop();
}
// D-Day invasion stripes across a wing
function wingStripes(b, side, x0, y, z, chord, thick, dihedral, span) {
  for (let i = 0; i < 5; i++) { const x = x0 + (i + 0.5) * 0.46; b.box(i % 2 ? P_BLACK : P_WHITE, [0.46, thick + 0.05, chord + 0.04 - i * 0.05], [side * x, y + dihedral * (x / span), z]); }
}
function roundel(b, x, y, z, s) {
  b.cyl(0x26365f, s, 0.03, [x, y, z], null, 12);
  b.geo(G.extrude('pstar', STAR5), P_WHITE, [x, y + 0.02, z], [HP, 0, 0], [s * 0.92, s * 0.92, 0.02]);
  b.box(P_WHITE, [s * 1.9, 0.03, s * 0.3], [x, y - 0.002, z]);
}
function balken(b, s, x, y, z, flat, tilt = 0) {
  b.push(x, y, z, 0, 0, tilt); b.push(0, 0, 0, flat ? HP : 0, flat ? 0 : HP, 0);
  b.box(P_WHITE, [s, s * 0.42, 0.03], [0, 0, 0]); b.box(P_WHITE, [s * 0.42, s, 0.03], [0, 0, 0]); b.box(P_BLACK, [s * 0.92, s * 0.2, 0.05], [0, 0, 0]); b.box(P_BLACK, [s * 0.2, s * 0.92, 0.05], [0, 0, 0]);
  b.pop(); b.pop();
}

function buildPlane(kind) {
  const b = new Builder(101), props = [];
  if (kind === 'fighter') {                    // P-47 Thunderbolt
    const c = 0x59603f, c2 = 0x4a5134;
    b.cylz(c, 1.72, 3.3, 4.9, 0, 0, 10, 0.93); b.cylz(0xc9a227, 1.6, 4.86, 4.98, 0, 0, 10); b.cylz(P_BLACK, 1.3, 4.975, 4.99, 0, 0, 10);
    b.cylz(c, 1.56, 0.2, 3.3, 0, 0, 10, 1.1); b.cylz(c, 0.5, -4.7, 0.2, 0, 0.12, 10, 3.1);
    b.cone(0x8a8a86, [0.5, 0.7, 0.5], [0, 0, 5.3], [HP, 0, 0], null, 8);
    b.sph(P_GLASS, [0.82, 0.74, 1.8], [0, 0.72, 0.5]); b.box(c2, [0.84, 0.06, 0.08], [0, 0.98, 1.0]); b.box(c2, [0.1, 0.5, 2.6], [0, 0.72, -1.3], null, { taper: [1, 0.2, -0.6] });
    for (const s of [1, -1]) {
      wing(b, c, s, 0.5, -0.36, 1.2, 6.0, 2.8, 1.25, 0.24, 0.5, 0.35); wingStripes(b, s, 1.5, -0.36, 1.2, 2.5, 0.24, 0.5, 6.0);
      wing(b, c, s, 0.2, 0.22, -4.0, 2.3, 1.4, 0.75, 0.12, 0.08, 0.2);
      for (let i = 0; i < 4; i++) b.cylz(P_BLACK, 0.07, 2.4, 2.9, s * (2.5 + i * 0.22), -0.24 + (2.5 + i * 0.22) / 6 * 0.5, 4);
      b.sph(0x3d4329, [0.4, 0.4, 1.4], [s * 2.6, -0.62, 1.0]);
    }
    b.box(c, [0.14, 1.8, 1.6], [0, 1.1, -4.2], null, { taper: [0.6, 0.5, -0.45] });
    for (let i = 0; i < 5; i++) b.cylz(i % 2 ? P_BLACK : P_WHITE, 1.2 - i * 0.1, -1.0 - i * 0.42, -0.58 - i * 0.42, 0, 0.1, 10, 0.92);
    roundel(b, 4.4, 0.16, 1.05, 1.3);
    b.under(0x9aa1a6);
    props.push([0, 0, 5.05, 1.9]);
  } else if (kind === 'stuka') {               // Ju 87
    const c = 0x414c3b, c2 = 0x2f3a2d, sky = 0x93b3c2;
    b.cylz(c, 1.0, 2.3, 4.7, 0, 0, 8, 0.8); b.box(c2, [0.6, 0.5, 1.4], [0, -0.55, 3.4]); b.cone(0xd8d4bc, [0.56, 0.7, 0.56], [0, 0.02, 5.05], [HP, 0, 0], null, 8);
    b.cylz(c, 1.3, -0.6, 2.3, 0, 0, 8, 0.8); b.cylz(c, 0.44, -5.4, -0.6, 0, 0.16, 8, 2.95);
    b.box(P_GLASS, [0.8, 0.62, 2.9], [0, 0.82, 0.3], null, { taper: [0.8, 0.9] }); for (let i = 0; i < 4; i++) b.box(c2, [0.84, 0.66, 0.07], [0, 0.82, -0.9 + i * 0.8]);
    for (const s of [1, -1]) {
      wing(b, c, s, 0.4, -0.38, 1.0, 1.6, 2.9, 2.7, 0.26, -0.6, 0.0); wing(b, c, s, 2.0, -0.98, 1.0, 5.0, 2.7, 1.5, 0.24, 1.2, 0.3);
      b.sph(c, [0.56, 1.3, 1.5], [s * 2.0, -1.55, 1.3], [0.2, 0, 0]); b.cylx(P_BLACK, 0.8, 0.26, [s * 2.0, -2.2, 1.5], 10);
      wing(b, c, s, 0.15, 0.7, -4.6, 2.3, 1.5, 1.1, 0.12, 0, 0.1); b.box(c2, [0.06, 0.06, 0.9], [s * 1.1, 0.42, -4.5], [0.5, 0, s * -0.3]);
      balken(b, 1.3, s * 5.0, -0.14, 0.95, true, s * 0.235); balken(b, 0.8, s * 0.56, 0.15, -2.4, false);
      b.box(c2, [1.6, 0.012, 1.2], [s * 3.4, -0.52, 1.0], [0, s * 0.5, s * 0.24]); b.box(c2, [1.3, 0.012, 0.9], [s * 5.8, 0.06, 0.8], [0, s * -0.4, s * 0.24]);
    }
    b.box(c, [0.14, 1.9, 1.6], [0, 1.2, -4.8], null, { taper: [0.7, 0.7, -0.3] }); b.box(0xb3261d, [0.16, 0.5, 1.2], [0, 1.0, -4.9]); b.box(P_WHITE, [0.17, 0.3, 0.3], [0, 1.0, -4.9]);
    b.sph(c2, [0.56, 0.56, 1.9], [0, -1.0, 1.2]); for (let i = 0; i < 4; i++) b.box(c2, [0.5, 0.02, 0.4], [0, -1.0, 0.3], [0, 0, i * HP / 2]);
    b.under(sky);
    props.push([0, 0.02, 4.85, 1.7]);
  } else {                                     // twin-engined bomber / C-47 transport
    const tr = kind === 'transport', c = 0x555c3c, c2 = 0x474e32, R = tr ? 2.3 : 1.9, L = tr ? 15 : 13.5;
    b.cylz(c, R, 1.0, L * 0.34, 0, 0, 10, 0.92); b.cylz(c, R * 0.42, -L * 0.5, 1.0, 0, tr ? 0.3 : 0.2, 10, 2.4);
    if (tr) {
      b.sph(c, [R * 0.92, R * 0.92, 3.0], [0, 0, L * 0.34 + 0.4]); b.box(P_GLASS, [1.5, 0.5, 0.9], [0, 0.75, L * 0.34 + 0.4], [0.5, 0, 0]);
      for (let i = 0; i < 6; i++) for (const s of [1, -1]) b.box(P_GLASS, [0.04, 0.34, 0.42], [s * R * 0.49, 0.3, 3.4 - i * 1.25]);
      b.box(P_BLACK, [0.05, 1.3, 0.9], [R * 0.47, -0.05, -3.4]);
    } else {
      b.sph(P_GLASS, [R * 0.9, R * 0.9, 2.6], [0, 0, L * 0.34 + 0.2]); b.cylz(c2, R * 0.92, L * 0.34 - 0.6, L * 0.34 + 0.3, 0, 0, 10); b.box(P_GLASS, [1.2, 0.4, 1.4], [0, 0.74, 3.5], [0.14, 0, 0], { taper: [0.8, 0.8] });
      b.dome(P_GLASS, [1.0, 0.8, 1.0], [0, 0.82, -1.6]); b.cylz(P_BLACK, 0.08, -1.6, -0.7, 0.12, 1.05, 4); b.cylz(P_BLACK, 0.08, -1.6, -0.7, -0.12, 1.05, 4);
    }
    const wy = tr ? -0.7 : 0.35, wz = tr ? 1.2 : 1.5, span = tr ? 10.6 : 9.6;
    for (const s of [1, -1]) {
      wing(b, c, s, 0.5, wy, wz, span, tr ? 4.0 : 3.3, 1.5, 0.34, tr ? 1.3 : 0.5, tr ? 1.0 : 0.3);
      wingStripes(b, s, tr ? 5.2 : 4.8, wy, wz - (tr ? 0.5 : 0.15), tr ? 2.9 : 2.5, 0.34, tr ? 1.3 : 0.5, span);
      const ny = wy + (tr ? 0.1 : -0.25);
      b.cylz(c2, 1.25, wz - 1.6, wz + 2.3, s * 3.3, ny, 8, 0.95); b.cylz(0x2a2a28, 1.18, wz + 2.28, wz + 2.4, s * 3.3, ny, 8); b.cone(0x8a8a86, [0.4, 0.5, 0.4], [s * 3.3, ny, wz + 2.65], [HP, 0, 0], null, 6);
      props.push([s * 3.3, ny, wz + 2.5, 1.75]);
      wing(b, c, s, 0.2, tr ? 0.6 : 0.5, -L * 0.45, tr ? 4.0 : 3.4, 2.1, 1.1, 0.16, tr ? 0 : 0.35, 0.3);
      if (!tr) b.box(c, [0.14, 2.3, 1.7], [s * 3.5, 1.1, -L * 0.45 - 0.1], null, { taper: [0.7, 0.75] });
    }
    if (tr) b.box(c, [0.16, 2.9, 2.6], [0, 1.9, -L * 0.45], null, { taper: [0.6, 0.45, -0.7] });
    for (let i = 0; i < 5; i++) b.cylz(i % 2 ? P_BLACK : P_WHITE, R * (0.78 - i * 0.045), -3.6 - i * 0.5, -3.08 - i * 0.5, 0, tr ? 0.22 : 0.15, 10, 0.95);
    roundel(b, tr ? 8.6 : 8.0, wy + (tr ? 1.3 : 0.5) * 0.8 + 0.2, wz - (tr ? 0.7 : 0.2), 1.5);
    b.under(0x8f969a);
  }
  return { geo: b.build(false), props };
}

export function makePlane(side, kind) {
  let p = planes.get(kind);
  if (!p) { p = buildPlane(kind); planes.set(kind, p); }
  const g = new THREE.Group(), inner = new THREE.Group(); inner.rotation.y = HP; g.add(inner);
  inner.add(new THREE.Mesh(p.geo, PLANE_MAT));
  for (const [x, y, z, r] of p.props) { const d = new THREE.Mesh(PROP_GEO, PROP_MAT); d.position.set(x, y, z); d.scale.setScalar(r); d.userData.noShadow = true; inner.add(d); }
  void side;
  return g;
}

export { CONE, DOME };
