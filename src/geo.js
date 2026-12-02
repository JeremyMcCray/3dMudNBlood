// Geometry toolkit: bakes many coloured primitives into one vertex-coloured (optionally skinned) mesh,
// so a whole soldier or tank hull is a single draw call.
import * as THREE from 'three';

const _c = new THREE.Color(), _c2 = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3();
const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const cache = new Map();
const plain = (g) => (g.index ? g.toNonIndexed() : g);
const faceted = (g) => { const n = plain(g); n.computeVertexNormals(); return n; };
function prim(key, make) { let g = cache.get(key); if (!g) { g = make(); cache.set(key, g); } return g; }

// Unit box whose top face is scaled by (tx,tz) and shifted by (ox,oz): tapered limbs, wedges, sloped armour.
function frustum(tx, tz, ox, oz) {
  const b = [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]];
  const t = b.map(([x, , z]) => [x * tx + ox, 0.5, z * tz + oz]);
  const P = [];
  const quad = (a, b2, c, d) => P.push(...a, ...b2, ...c, ...a, ...c, ...d);
  quad(b[0], b[1], b[2], b[3]); quad(t[0], t[3], t[2], t[1]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(b[i], t[i], t[j], b[j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  return g;
}

export const G = {
  box: () => prim('box', () => plain(new THREE.BoxGeometry(1, 1, 1))),
  // segmented box: more faces for per-face camouflage
  boxN: (a, b, c) => prim(`box${a},${b},${c}`, () => plain(new THREE.BoxGeometry(1, 1, 1, a, b, c))),
  cyl: (n = 8, top = 1, flat = false, open = false, hs = 1) => prim(`cyl${n}:${top}:${flat}:${open}:${hs}`, () => (flat ? faceted : plain)(new THREE.CylinderGeometry(0.5 * top, 0.5, 1, n, hs, open))),
  sph: (w = 10, h = 7) => prim(`sph${w}:${h}`, () => plain(new THREE.SphereGeometry(0.5, w, h))),
  dome: (w = 10, h = 4) => prim(`dome${w}:${h}`, () => plain(new THREE.SphereGeometry(0.5, w, h, 0, Math.PI * 2, 0, Math.PI / 2))),
  cone: (n = 8) => prim(`cone${n}`, () => plain(new THREE.ConeGeometry(0.5, 1, n))),
  fru: (tx = 1, tz = 1, ox = 0, oz = 0) => prim(`fru${tx}:${tz}:${ox}:${oz}`, () => frustum(tx, tz, ox, oz)),
  lathe: (key, pts, seg = 12, phi0 = 0, phiL = Math.PI * 2) => prim(`lathe:${key}`, () => plain(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi0, phiL))),
  torus: (tube = 0.2, rs = 6, ts = 14) => prim(`tor${tube}:${rs}:${ts}`, () => plain(new THREE.TorusGeometry(0.5, tube * 0.5, rs, ts))),
  // polygon [[x,y]...] extruded along z from -0.5 to 0.5 (flat shaded)
  extrude: (key, pts) => prim(`ext:${key}`, () => {
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -0.5);
    return faceted(g);
  }),
};

export class Builder {
  constructor(seed = 7) {
    this.pos = []; this.nor = []; this.col = []; this.skin = [];
    this.M = new THREE.Matrix4(); this.bi = 0; this.seed = seed;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  // subsequent parts are placed relative to M and weighted to bone i
  bone(i, M) { this.bi = i; if (M) this.M.copy(M); else this.M.identity(); return this; }
  frame(M) { if (M) this.M.copy(M); else this.M.identity(); return this; }

  // o: { grad:[bottom,top] brightness over local y, jit: per-face brightness jitter, pal:[hex..] per-face palette, cell: verts per face group }
  add(geo, color, pos, rot, scale, o) {
    _e.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0, (o && o.order) || 'XYZ'); _q.setFromEuler(_e);
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q, _s.set(scale[0], scale[1], scale[2])).premultiply(this.M);
    this.raw(geo, color, _m, o);
    return this;
  }
  raw(geo, color, M, o) {
    _nm.getNormalMatrix(M);
    const P = geo.attributes.position, N = geo.attributes.normal;
    const g0 = o && o.grad ? o.grad[0] : 1, g1 = o && o.grad ? o.grad[1] : 1, jit = (o && o.jit) || 0, pal = o && o.pal, cell = (o && o.cell) || 6;
    const tp = o && o.taper;
    let lo = 0, span = 1;
    if ((o && o.grad) || tp) { if (!geo.boundingBox) geo.computeBoundingBox(); lo = geo.boundingBox.min.y; span = (geo.boundingBox.max.y - lo) || 1; }
    _c.setHex(color);
    let k = 1;
    for (let i = 0; i < P.count; i++) {
      if (i % cell === 0) {
        if (pal) _c.setHex(pal[o.seq ? Math.floor(i / cell) % pal.length : Math.floor(this.rnd() * pal.length)]);
        if (jit) k = 1 + (this.rnd() - 0.5) * 2 * jit;
      }
      _v.fromBufferAttribute(P, i);
      const ty = (_v.y - lo) / span;
      const g = g0 + (g1 - g0) * ty;
      if (tp) { _v.x *= 1 + (tp[0] - 1) * ty; _v.z *= 1 + ((tp[1] === undefined ? tp[0] : tp[1]) - 1) * ty; if (tp[2]) _v.z += tp[2] * ty; }
      _v.applyMatrix4(M); this.pos.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); this.nor.push(_n.x, _n.y, _n.z);
      const f = k * g; this.col.push(_c.r * f, _c.g * f, _c.b * f);
      this.skin.push(this.bi);
    }
  }
  box(c, s, p, r, o) { return this.add(G.box(), c, p, r, s, o); }
  // camo-friendly box split into faces
  boxN(c, seg, s, p, r, o) { return this.add(G.boxN(seg[0], seg[1], seg[2]), c, p, r, s, o); }
  // tapered box: s = base size, t = [topScaleX, topScaleZ, topShiftX, topShiftZ]
  fru(c, s, t, p, r, o) { return this.add(G.fru(t[0], t[1] === undefined ? t[0] : t[1], t[2] || 0, t[3] || 0), c, p, r, s, o); }
  // cylinder along local y: d = diameter (bottom), top = top/bottom ratio
  cyl(c, d, h, p, r, n = 8, top = 1, o) { return this.add(G.cyl(n, top, o && o.flat, o && o.open, (o && o.hs) || 1), c, p, r, Array.isArray(d) ? [d[0], h, d[1]] : [d, h, d], o); }
  // cylinder along z from z0 to z1
  cylz(c, d, z0, z1, x, y, n = 8, top = 1, o) { return this.add(G.cyl(n, top, o && o.flat), c, [x, y, (z0 + z1) / 2], [Math.PI / 2, 0, 0], [d, z1 - z0, d], o); }
  // cylinder along x (wheels, axles), centred at p
  cylx(c, d, w, p, n = 12, top = 1, o) { return this.add(G.cyl(n, top, o && o.flat), c, p, [0, 0, Math.PI / 2], [d, w, d], o); }
  sph(c, s, p, r, o, w = 10, h = 7) { return this.add(G.sph(w, h), c, p, r, s, o); }
  dome(c, s, p, r, o, w = 10, h = 4) { return this.add(G.dome(w, h), c, p, r, s, o); }
  cone(c, s, p, r, o, n = 8) { return this.add(G.cone(n), c, p, r, s, o); }
  geo(g, c, p, r, s, o) { return this.add(g, c, p, r || null, s || [1, 1, 1], o); }

  // Rectangular sections lofted along z. sec: [z, y, w, h] or [z, y, w, h, x]. Flat shaded, capped.
  loft(c, sec, o) {
    const M = this.M, jit = (o && o.jit) || 0, pal = o && o.pal;
    _nm.getNormalMatrix(M); _c.setHex(c);
    const ring = (s) => { const [z, y, w, h, x = 0] = s; return [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]]; };
    const quad = (p0, p1, p2, p3, shade = 1) => {
      _a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); _b.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
      _n.crossVectors(_a, _b);
      if (_n.lengthSq() < 1e-12) { _b.set(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]); _a.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]); _n.crossVectors(_a, _b); }
      _n.applyMatrix3(_nm).normalize();
      if (pal) _c.setHex(pal[Math.floor(this.rnd() * pal.length)]);
      const k = shade * (jit ? 1 + (this.rnd() - 0.5) * 2 * jit : 1);
      for (const p of [p0, p1, p2, p0, p2, p3]) {
        _v.set(p[0], p[1], p[2]).applyMatrix4(M); this.pos.push(_v.x, _v.y, _v.z); this.nor.push(_n.x, _n.y, _n.z);
        this.col.push(_c.r * k, _c.g * k, _c.b * k); this.skin.push(this.bi);
      }
    };
    const R = sec.map(ring);
    quad(R[0][0], R[0][3], R[0][2], R[0][1]);
    const L = R[R.length - 1]; quad(L[0], L[1], L[2], L[3]);
    for (let i = 0; i < R.length - 1; i++) {
      const A = R[i], B = R[i + 1];
      for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quad(A[k], A[j], B[j], B[k], k === 0 ? 0.82 : 1); }
    }
    return this;
  }

  // recolour downward-facing surfaces (aircraft bellies)
  under(hex, from = 0, down = 0.5) {
    _c2.setHex(hex);
    for (let i = from; i < this.count; i++) if (this.nor[i * 3 + 1] < -down) { this.col[i * 3] = _c2.r; this.col[i * 3 + 1] = _c2.g; this.col[i * 3 + 2] = _c2.b; }
    return this;
  }
  // nested placement: everything until pop() is positioned relative to this transform
  push(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { (this.stack || (this.stack = [])).push(this.M.clone()); this.M.multiply(xf(x, y, z, rx, ry, rz, s)); return this; }
  pop() { this.M.copy(this.stack.pop()); return this; }
  // weathering: blend vertices below yMax towards a mud colour, stronger near the ground
  mud(hex, yMax, amt, from = 0) {
    _c2.setHex(hex);
    for (let i = from; i < this.count; i++) {
      const y = this.pos[i * 3 + 1]; if (y >= yMax) continue;
      const k = Math.min(1, (1 - Math.max(0, y) / yMax) * amt * (0.55 + 0.45 * this.rnd()));
      this.col[i * 3] += (_c2.r - this.col[i * 3]) * k; this.col[i * 3 + 1] += (_c2.g - this.col[i * 3 + 1]) * k; this.col[i * 3 + 2] += (_c2.b - this.col[i * 3 + 2]) * k;
    }
    return this;
  }
  // open-topped box with wall thickness (vehicle tubs): outer walls y0..y1, inner walls down to yf
  tub(col, inCol, floorCol, cx, cz, y0, w0, l0, y1, w1, l1, t, yf) {
    const r = (y, w, l) => [[cx - w / 2, y, cz - l / 2], [cx + w / 2, y, cz - l / 2], [cx + w / 2, y, cz + l / 2], [cx - w / 2, y, cz + l / 2]];
    const f = (yf - y0) / (y1 - y0), wf = w0 + (w1 - w0) * f, lf = l0 + (l1 - l0) * f;
    const A = r(y0, w0, l0), B = r(y1, w1, l1), Bi = r(y1, w1 - 2 * t, l1 - 2 * t), Fi = r(yf, wf - 2 * t, lf - 2 * t);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; this.quad(col, A[k], B[k], B[j], A[j]); this.quad(inCol, Fi[k], Fi[j], Bi[j], Bi[k]); this.quad(col, B[k], Bi[k], Bi[j], B[j]); }
    this.quad(floorCol, Fi[0], Fi[3], Fi[2], Fi[1]);
    return this;
  }
  // free-standing flat quad (counter-clockwise seen from outside); two=true also emits the back face
  quad(c, p0, p1, p2, p3, two = false, k = 1) {
    _nm.getNormalMatrix(this.M); _c.setHex(c);
    _a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); _b.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
    _n.crossVectors(_a, _b).applyMatrix3(_nm).normalize();
    for (const p of [p0, p1, p2, p0, p2, p3]) { _v.set(p[0], p[1], p[2]).applyMatrix4(this.M); this.pos.push(_v.x, _v.y, _v.z); this.nor.push(_n.x, _n.y, _n.z); this.col.push(_c.r * k, _c.g * k, _c.b * k); this.skin.push(this.bi); }
    if (two) this.quad(c, p0, p3, p2, p1, false, k);
    return this;
  }
  // multiply everything added since index `from` (vertex count) by a brightness factor
  get count() { return this.pos.length / 3; }
  tint(from, hex, amt) {
    _c2.setHex(hex);
    for (let i = from * 3; i < this.col.length; i += 3) {
      this.col[i] += (_c2.r - this.col[i]) * amt; this.col[i + 1] += (_c2.g - this.col[i + 1]) * amt; this.col[i + 2] += (_c2.b - this.col[i + 2]) * amt;
    }
    return this;
  }

  build(skinned) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (skinned) {
      const n = this.skin.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = this.skin[i]; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    }
    g.computeBoundingSphere();
    return g;
  }
}

// rotation matrix helper for placing sub-assemblies
export function xf(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
}
