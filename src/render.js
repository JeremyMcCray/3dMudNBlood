// Three.js view of the simulation.
import * as THREE from 'three';
import { HALF_W, HALF_L } from './data.js';
import { makeStruct, makeCrate, makePlane, mat, BOX, CYL, SPH, CONE } from './models.js';
import { makeVehicle, animVehicle, kickVehicle, wreckVehicle, disposeVehicle } from './vehicles.js';
import { makeSoldier, animSoldier, killSoldier, regearSoldier, soldierMuzzle, soldierTop, disposeSoldier } from './soldier.js';

const free = (v) => (v.kind === 'inf' ? disposeSoldier(v) : disposeVehicle(v));
import { Particles, Tracers, glowTexture } from './fx.js';

const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const SKY = 0xa7b0a6;

function groundTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const px = (m) => (m + 52) * S / 104;
  x.fillStyle = '#5a6638'; x.fillRect(0, 0, S, S);
  const blob = (cx, cy, r, col, a) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, r, r * (0.5 + Math.random() * 0.6), Math.random() * 3.14, 0, 6.3); x.fill(); };
  const grass = ['#53602f', '#647140', '#4c592c', '#6d7743', '#5e6a36'];
  for (let i = 0; i < 2600; i++) blob(Math.random() * S, Math.random() * S, 8 + Math.random() * 38, grass[i % grass.length], 0.12 + Math.random() * 0.2);
  const mud = ['#5b4b31', '#4e402a', '#67563a', '#55482f'];
  for (let i = 0; i < 620; i++) {
    const mx = (Math.random() + Math.random() - 1) * 26, mz = (Math.random() * 2 - 1) * 38;
    blob(px(mx), px(mz), 10 + Math.random() * 40, mud[i % mud.length], 0.12 + Math.random() * 0.25);
  }
  // rutted supply road behind the line
  x.globalAlpha = 0.85; x.fillStyle = '#5a4a31'; x.fillRect(0, px(37.2), S, px(41.4) - px(37.2));
  for (let i = 0; i < 400; i++) blob(Math.random() * S, px(37 + Math.random() * 4.6), 6 + Math.random() * 18, mud[i % mud.length], 0.35);
  x.globalAlpha = 0.5; x.strokeStyle = '#3f3423'; x.lineWidth = 3;
  for (const z of [38.3, 40.2]) { x.beginPath(); for (let i = 0; i <= S; i += 16) x.lineTo(i, px(z) + Math.sin(i * 0.02) * 3 + Math.random() * 2); x.stroke(); }
  x.globalAlpha = 0.28; x.strokeStyle = '#e8e4c8'; x.lineWidth = 2; x.setLineDash([10, 14]);
  x.strokeRect(px(-26), px(-36), px(26) - px(-26), px(36) - px(-36)); x.setLineDash([]);
  x.globalAlpha = 1;
  const im = x.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.7; }
  x.putImageData(im, 0, 0);
  // fade edges into the surrounding ground colour
  const edge = (g) => { g.addColorStop(0, 'rgba(90,102,56,1)'); g.addColorStop(1, 'rgba(90,102,56,0)'); return g; };
  const E = 70;
  x.fillStyle = edge(x.createLinearGradient(0, 0, E, 0)); x.fillRect(0, 0, E, S);
  x.fillStyle = edge(x.createLinearGradient(S, 0, S - E, 0)); x.fillRect(S - E, 0, E, S);
  x.fillStyle = edge(x.createLinearGradient(0, 0, 0, E)); x.fillRect(0, 0, S, E);
  x.fillStyle = edge(x.createLinearGradient(0, S, 0, S - E)); x.fillRect(0, S - E, S, E);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(SKY); this.scene.fog = new THREE.Fog(SKY, 190, 460);
    this.camera = new THREE.PerspectiveCamera(36, 1, 1, 600);
    this.cam = { tx: 0, tz: 1, dist: 122, yaw: 0, pitch: 1.03 };
    this.scene.add(new THREE.HemisphereLight(0xdfe6ee, 0x55492f, 0.95));
    const sun = this.sun = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sun.position.set(-45, 70, 38); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62; sc.near = 10; sc.far = 220;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);

    // ground
    const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshLambertMaterial({ color: 0x5a6638 }));
    far.rotation.x = -Math.PI / 2; far.position.y = -0.02; this.scene.add(far);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(104, 104), new THREE.MeshLambertMaterial({ map: groundTexture() }));
    g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g);
    this.ground = g;

    this.world = new THREE.Group(); this.dyn = new THREE.Group(); this.scene.add(this.world, this.dyn);
    this.particles = new Particles(this.scene);
    this.tracers = new Tracers(this.scene);
    this.units = new Map(); this.structs = new Map(); this.props = new Map(); this.shells = new Map(); this.crates = new Map(); this.wrecks = new Map();
    this.corpses = []; this.decals = []; this.planes = []; this.markers = []; this.flashes = []; this.callMarks = new Map();
    this.shake = 0; this.frame = 0; this.time = 0; this.animTime = 0; this.animScale = 1;
    this._st = { moved: 0, moving: false, run: false, pinned: false, working: false, air: false, burning: false, aim: false, calling: false, deployed: false };
    this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2(); this.v3 = new THREE.Vector3();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // shared bits
    this.ringGeo = new THREE.RingGeometry(0.8, 1.0, 28); this.ringGeo.rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 20); this.discGeo.rotateX(-Math.PI / 2);
    this.selMat = new THREE.MeshBasicMaterial({ color: 0x9fe870, transparent: true, opacity: 0.9, depthWrite: false });
    this.barBg = new THREE.SpriteMaterial({ color: 0x14160f, depthTest: false, transparent: true, opacity: 0.8 });
    this.barPin = new THREE.SpriteMaterial({ color: 0xd9a520, depthTest: false });
    this.barRout = new THREE.SpriteMaterial({ color: 0xd43a2a, depthTest: false });
    this.barMats = [0xd43a2a, 0xe0a030, 0x8fd65a].map((c) => new THREE.SpriteMaterial({ color: c, depthTest: false }));
    this.barEnemy = new THREE.SpriteMaterial({ color: 0xc8c8c8, depthTest: false });

    // interaction helpers (ghost, range ring, focus ring)
    const circle = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.2832; circle.push(Math.cos(a), 0, Math.sin(a)); }
    const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.Float32BufferAttribute(circle, 3));
    this.rangeRing = new THREE.Line(cgeo, new THREE.LineBasicMaterial({ color: 0xcfe6a0, transparent: true, opacity: 0.35, depthWrite: false })); this.rangeRing.position.y = 0.08; this.rangeRing.visible = false; this.scene.add(this.rangeRing);
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x9fe870, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    this.ghostDisc = new THREE.Mesh(this.discGeo, this.ghostMat); this.ghostDisc.position.y = 0.09; this.ghostDisc.visible = false; this.scene.add(this.ghostDisc);
    const rect = new THREE.PlaneGeometry(1, 1); rect.rotateX(-Math.PI / 2);
    this.ghostRect = new THREE.Mesh(rect, this.ghostMat); this.ghostRect.position.y = 0.09; this.ghostRect.visible = false; this.scene.add(this.ghostRect);
    this.focusRing = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.9, depthWrite: false })); this.focusRing.visible = false; this.scene.add(this.focusRing);
    this.hoverRing = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false })); this.hoverRing.visible = false; this.scene.add(this.hoverRing);
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.particles.mat.uniforms.scale.value = (h * this.renderer.getPixelRatio()) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }

  // Build per-game scenery; clears everything dynamic.
  reset(sim) {
    const purge = (grp) => { while (grp.children.length) grp.remove(grp.children[0]); };
    for (const [, v] of this.units) free(v);
    for (const c of this.corpses) free(c.v);
    for (const [, w] of this.wrecks) free(w.v);
    purge(this.world); purge(this.dyn);
    for (const m of [this.units, this.structs, this.props, this.shells, this.crates, this.wrecks, this.callMarks]) m.clear();
    this.corpses = []; this.decals = []; this.planes = []; this.markers = []; this.flashes = [];
    this.particles.clear(); this.tracers.clear(); this.shake = 0;
    this.cam = { tx: 0, tz: 1, dist: 122, yaw: 0, pitch: 1.03 };

    // trees: sim trees + backdrop forest, instanced
    const trees = [];
    for (const p of sim.props) if (p.kind === 'tree') trees.push([p.x, p.z, 0.85 + p.seed * 0.5]);
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 330; i++) trees.push([rnd(-80, 80), rnd(-78, -HALF_L - 3.5), rnd(0.9, 1.7)]);
    for (let i = 0; i < 260; i++) { const s = Math.random() < 0.5 ? -1 : 1; const z = rnd(-HALF_L - 4, 44); trees.push([s * rnd(HALF_W + 3.5 + Math.max(0, z - 10) * 0.5, 85), z, rnd(0.9, 1.6)]); }
    const trunkM = new THREE.InstancedMesh(CYL, mat(0x4a3622), trees.length);
    const leafGeo = CONE; const leafMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const leaf = [0, 1, 2].map(() => new THREE.InstancedMesh(leafGeo, leafMat, trees.length));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    trees.forEach(([x, z, s], i) => {
      m4.compose(new THREE.Vector3(x, 1.2 * s, z), q, new THREE.Vector3(0.42 * s, 2.4 * s, 0.42 * s)); trunkM.setMatrixAt(i, m4);
      const hue = 0.25 + Math.random() * 0.09, l = 0.12 + Math.random() * 0.07;
      leaf.forEach((lm, k) => {
        m4.compose(new THREE.Vector3(x, (2.6 + k * 1.5) * s, z), q, new THREE.Vector3((2.7 - k * 0.65) * s, 2.8 * s, (2.7 - k * 0.65) * s));
        lm.setMatrixAt(i, m4); col.setHSL(hue, 0.5, l + k * 0.02); lm.setColorAt(i, col);
      });
    });
    for (const m of [trunkM, ...leaf]) { m.castShadow = true; m.frustumCulled = false; this.world.add(m); }
    // rocks
    for (const p of sim.props) {
      if (p.kind !== 'rock') continue;
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r * 1.15, 0), mat(0x7b7a72, { flatShading: true }));
      rk.position.set(p.x, p.r * 0.35, p.z); rk.rotation.set(p.seed * 6, p.seed * 11, p.seed * 3); rk.scale.y = 0.75; rk.castShadow = rk.receiveShadow = true;
      this.world.add(rk);
    }
    // fence along your line
    const fp = [];
    for (let x = -HALF_W; x <= HALF_W; x += 4) {
      const post = new THREE.Mesh(BOX, mat(0x5a4228)); post.scale.set(0.16, 1.3, 0.16); post.position.set(x, 0.65, HALF_L + 0.6); post.rotation.z = (Math.random() - 0.5) * 0.15; post.castShadow = true; this.world.add(post);
      if (x < HALF_W) for (const y of [0.55, 1.05]) fp.push(x, y, HALF_L + 0.6, x + 4, y, HALF_L + 0.6);
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    this.world.add(new THREE.LineSegments(fg, new THREE.LineBasicMaterial({ color: 0x3c3a36 })));
  }

  // ---------- camera & picking
  updateCamera(dt) {
    const c = this.cam;
    c.tx = Math.max(-HALF_W - 6, Math.min(HALF_W + 6, c.tx)); c.tz = Math.max(-HALF_L - 6, Math.min(HALF_L + 8, c.tz));
    c.dist = Math.max(13, Math.min(165, c.dist)); c.pitch = Math.max(0.45, Math.min(1.5, c.pitch));
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    let sx = 0, sy = 0;
    if (this.shake > 0.01) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; this.shake *= Math.pow(0.02, dt); }
    this.camera.position.set(c.tx + Math.sin(c.yaw) * cp * c.dist + sx, sp * c.dist + sy, c.tz + Math.cos(c.yaw) * cp * c.dist);
    this.camera.lookAt(c.tx + sx, 0, c.tz);
  }
  groundAt(px, py) {
    this.v2.set((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1);
    this.ray.setFromCamera(this.v2, this.camera);
    const hit = this.ray.ray.intersectPlane(this.plane, this.v3);
    return hit ? { x: hit.x, z: hit.z } : null;
  }
  project(x, y, z) {
    this.v3.set(x, y, z).project(this.camera);
    return { x: (this.v3.x + 1) / 2 * this.w, y: (1 - this.v3.y) / 2 * this.h, behind: this.v3.z > 1 };
  }
  pickUnit(px, py, sim, filter) {
    let best = null, bd = 1e9;
    for (const u of sim.units) {
      if (!u.alive || (filter && !filter(u))) continue;
      if (u.side === 'de' && u.def.camo && !u.revealed) continue;
      const hgt = u.type === 'veh' ? 2.2 : 2.6;
      const a = this.project(u.x, u.air, u.z), b = this.project(u.x, u.air + hgt, u.z);
      const size = Math.abs(a.y - b.y);
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const d = Math.hypot(px - cx, py - cy);
      const lim = Math.max(13, size * (u.type === 'veh' ? 1.3 : 0.75));
      if (d < lim && d < bd) { bd = d; best = u; }
    }
    return best;
  }
  unitsInBox(x0, y0, x1, y1, sim) {
    const out = [];
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
    for (const u of sim.units) {
      if (!u.alive || u.side !== 'us') continue;
      const p = this.project(u.x, 1.3, u.z);
      if (p.x >= ax && p.x <= bx && p.y >= ay && p.y <= by) out.push(u);
    }
    return out;
  }

  // ---------- unit views
  addUnit(u) {
    const v = u.type === 'veh' ? makeVehicle(u.def.model) : makeSoldier(u);
    v.lx = u.x; v.lz = u.z; v.recoil = 0;
    v.root.position.set(u.x, 0, u.z); v.root.rotation.y = u.face;
    v.barY = u.type === 'veh' ? (u.r > 2.1 ? 4.9 : 4.3) : 3.9;
    if (u.side === 'us' || u.type === 'veh') {
      v.bg = new THREE.Sprite(this.barBg); v.fg = new THREE.Sprite(u.side === 'us' ? this.barMats[2] : this.barEnemy);
      v.bg.renderOrder = 10; v.fg.renderOrder = 11;
      this.dyn.add(v.bg, v.fg);
    }
    if (u.side === 'us') {
      v.ring = new THREE.Mesh(this.ringGeo, this.selMat); v.ring.position.y = 0.07; v.ring.visible = false;
      v.ring.scale.setScalar(u.type === 'veh' ? u.r * 1.25 : 0.95);
      v.root.add(v.ring);
    }
    this.dyn.add(v.root);
    this.units.set(u.id, v);
    return v;
  }
  dropUnit(id) {
    const v = this.units.get(id); if (!v) return null;
    this.units.delete(id);
    if (v.bg) { this.dyn.remove(v.bg, v.fg); }
    if (v.ring) v.root.remove(v.ring);
    return v;
  }
  muzzleOf(u, v, tx, tz) {
    const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz) || 1;
    if (u.type === 'veh') {
      const m = v.muzzle; return [u.x + (dx / d) * m, v.muzzleY, u.z + (dz / d) * m];
    }
    if (!v.first) return soldierMuzzle(v, [0, 0, 0]);
    return [u.x + (dx / d) * 1.5, 2.2, u.z + (dz / d) * 1.5];
  }

  syncUnits(sim, dt, sel) {
    const t = this.animTime, adt = dt * this.animScale;
    for (const u of sim.units) {
      let v = this.units.get(u.id); if (!v) v = this.addUnit(u);
      v.seen = this.frame;
      const hidden = u.side === 'de' && u.def.camo && !u.revealed;
      v.root.visible = !hidden;
      const sink = u.type === 'inf' && u.inTrench ? -0.6 : 0;
      v.root.position.set(u.x, u.air + sink, u.z);
      v.root.rotation.y += wrap(u.face - v.root.rotation.y) * Math.min(1, dt * 12);
      if (u.type === 'inf') {
        if (v.weapon !== u.weapon) regearSoldier(v, u);
        const st = this._st, air = u.air > 0, burning = u.burning > 0;
        st.moved = Math.hypot(u.x - v.lx, u.z - v.lz); v.lx = u.x; v.lz = u.z;
        st.air = air; st.burning = burning; st.pinned = u.pinned && !burning && !u.routing; st.working = !!u.working;
        st.moving = u.moving && !u.working && !air;
        st.run = burning || u.routing || u.def.speed >= 3.8;
        if (v.aimT > 0) v.aimT -= adt;
        st.aim = v.aimT > 0 || !!(u.w && u.target && u.target.alive);
        st.calling = !!u.def.signaler && sim.calls.some((c) => c.by === u);
        st.deployed = !!u.w && (!!u.w.setup || u.w.range >= 150) && u.w.type === 'bullet';
        v.root.rotation.z = air ? Math.sin(t * 2 + v.seed * 6) * 0.1 : 0;
        animSoldier(v, st, adt, t);
        v.barY = soldierTop(v) + 0.75;
        if (burning && Math.random() < adt * 40) { this.particles.fire(u.x, 1.6, u.z, 2, 0.9); if (Math.random() < 0.3) this.particles.smoke(u.x, 2.6, u.z, 1, 0.9, 0.12); }
      } else {
        animVehicle(v, u, adt, t);
        v.turret.rotation.y += wrap((v.fixed ? 0 : u.aim - u.face) - v.turret.rotation.y) * Math.min(1, adt * 5);
        const vs = Math.abs(v.speed);
        if (vs > 0.3 && Math.random() < adt * (2 + vs * 2.2)) { const side = (Math.random() < 0.5 ? -1 : 1) * v.halfW, back = u.r * 1.15; this.particles.dust(u.x - Math.sin(u.face) * back + Math.cos(u.face) * side, u.z - Math.cos(u.face) * back - Math.sin(u.face) * side, 1, 0.7 + u.r * 0.35); }
        if (u.moving && u.def.armor >= 1 && Math.random() < adt * 5) this.particles.smoke(u.x - Math.sin(u.face) * (u.r + 1.1), 1.5, u.z - Math.cos(u.face) * (u.r + 1.1), 1, 0.8, 0.3, 0.9, 1.2);
        if (u.hp < u.maxHp * 0.4 && Math.random() < adt * 5) this.particles.smoke(u.x, 2, u.z, 1, 1.2, 0.1, 2.2);
      }
      if (v.bg) {
        const show = !hidden && (u.side === 'us' || u.hp < u.maxHp);
        v.bg.visible = v.fg.visible = show;
        if (show) {
          const f = Math.max(0.02, Math.min(1, u.hp / u.maxHp));
          const bs = Math.max(0.4, Math.min(1, this.cam.dist / 95)), W = (u.type === 'veh' ? 3 : 1.7) * bs, y = u.air + v.barY - (1 - bs) * 0.5;
          v.bg.position.set(u.x, y, u.z); v.fg.position.set(u.x, y, u.z);
          v.bg.scale.set(W + 0.16 * bs, 0.34 * bs, 1); v.fg.scale.set(W * f, 0.2 * bs, 1); v.fg.center.set(0.5 / f, 0.5);
          if (u.side === 'us') {
            v.fg.material = this.barMats[f > 0.6 ? 2 : f > 0.3 ? 1 : 0];
            v.bg.material = u.routing ? this.barRout : u.pinned ? this.barPin : this.barBg;
          }
        }
      }
      if (v.ring) v.ring.visible = sel.has(u.id);
    }
    for (const [id, v] of this.units) if (v.seen !== this.frame) { this.dropUnit(id); this.dyn.remove(v.root); free(v); }
  }

  syncWorld(sim, dt) {
    // structures
    for (const s of sim.structs) {
      let g = this.structs.get(s.id);
      if (!g) {
        g = makeStruct(s.kind, s); g.position.set(s.x, 0, s.z);
        const o = new THREE.Mesh(new THREE.PlaneGeometry(s.hw * 2, s.hd * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.22, depthWrite: false }));
        o.position.y = 0.06; g.add(o); g.userData.site = o;
        this.dyn.add(g); this.structs.set(s.id, g);
      }
      g.userData.seen = this.frame;
      const k = s.built ? 1 : 0.1 + 0.9 * s.progress;
      g.scale.y = k;
      g.userData.site.visible = !s.built;
      if (g.userData.dish && s.built) g.userData.dish.rotation.y += dt * 1.4;
      if (s.kind === 'mines') for (const c of g.children) if (c.userData.mine) c.visible = c.userData.mine.live;
    }
    for (const [id, g] of this.structs) if (g.userData.seen !== this.frame) { this.dyn.remove(g); this.structs.delete(id); }
    // craters (dynamic props)
    if (this.frame % 20 === 0) {
      const live = new Set();
      for (const p of sim.props) {
        if (p.kind !== 'crater') continue;
        live.add(p.id);
        if (this.props.has(p.id)) continue;
        const g = new THREE.Group(); g.position.set(p.x, 0, p.z);
        const d = new THREE.Mesh(this.discGeo, new THREE.MeshLambertMaterial({ color: 0x2a2118 })); d.scale.setScalar(p.r * 0.95); d.position.y = 0.035; d.receiveShadow = true; g.add(d);
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + p.seed * 6; const l = new THREE.Mesh(SPH, mat(0x4a3b26)); l.scale.set(1.1 + (i % 3) * 0.2, 0.42, 0.8); l.position.set(Math.cos(a) * p.r, 0.02, Math.sin(a) * p.r); l.rotation.y = -a + 1.57; l.receiveShadow = true; g.add(l); }
        this.dyn.add(g); this.props.set(p.id, g);
      }
      for (const [id, g] of this.props) if (!live.has(id)) { this.dyn.remove(g); this.props.delete(id); }
    }
    // shells
    for (const s of sim.shells) {
      let m = this.shells.get(s.id);
      if (!m) {
        m = new THREE.Mesh(SPH, mat(s.kind === 'grenade' ? 0x2f3a22 : 0x26262a));
        const sz = s.kind === 'arty' ? 0.6 : s.kind === 'grenade' ? 0.28 : 0.36; m.scale.set(sz, sz, sz * (s.kind === 'grenade' ? 1 : 2.4));
        this.dyn.add(m); this.shells.set(s.id, m);
      }
      m.userData.seen = this.frame;
      if (s.kind === 'arty') { m.position.set(s.x, s.y, s.z); m.rotation.x = Math.PI / 2; }
      else { const px = m.position.x, py = m.position.y, pz = m.position.z; m.position.set(s.x, s.y, s.z); if (px || pz) m.lookAt(2 * s.x - px, 2 * s.y - py, 2 * s.z - pz); }
      if (s.kind === 'rocket' && Math.random() < 0.8) this.particles.smoke(s.x, s.y, s.z, 1, 0.5, 0.7, 0.3, 0.7);
    }
    for (const [id, m] of this.shells) if (m.userData.seen !== this.frame) { this.dyn.remove(m); this.shells.delete(id); }
    // crates
    for (const c of sim.crates) {
      let g = this.crates.get(c.id);
      if (!g) { g = makeCrate(); this.dyn.add(g); this.crates.set(c.id, g); const b = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.8, depthWrite: false })); b.scale.setScalar(1.6); b.position.y = 0.07; g.add(b); g.userData.beacon = b; }
      g.userData.seen = this.frame;
      g.position.set(c.x, c.y, c.z); g.userData.chute.visible = c.y > 0;
      g.rotation.z = c.y > 0 ? Math.sin(this.time * 1.7) * 0.1 : 0;
      g.userData.beacon.position.y = 0.07 - c.y; g.userData.beacon.scale.setScalar(1.5 + Math.sin(this.time * 4) * 0.25);
    }
    for (const [id, g] of this.crates) if (g.userData.seen !== this.frame) { this.dyn.remove(g); this.crates.delete(id); }
    // pending radio calls
    for (const c of sim.calls) {
      if (!c.def.target) continue;
      let m = this.callMarks.get(c);
      if (!m) {
        if (c.def.line) { m = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, c.def.radius * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7040, transparent: true, opacity: 0.2, depthWrite: false })); m.position.set(0, 0.08, c.z); }
        else { m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xff7040, transparent: true, opacity: 0.7, depthWrite: false })); m.position.set(c.x, 0.08, c.z); m.scale.setScalar(c.def.radius); }
        this.dyn.add(m); this.callMarks.set(c, m);
      }
      m.userData.seen = this.frame;
      m.material.opacity = (c.def.line ? 0.14 : 0.5) + Math.sin(this.time * 8) * 0.08;
    }
    for (const [c, m] of this.callMarks) if (m.userData.seen !== this.frame) { m.userData.linger = (m.userData.linger || 0) + dt; if (m.userData.linger > 6) { this.dyn.remove(m); this.callMarks.delete(c); } else m.material.opacity = 0.12; }
  }

  // ---------- events
  handle(ev, sim) {
    const P = this.particles;
    switch (ev.type) {
      case 'shot': {
        const v = this.units.get(ev.id); const u = v && sim.units.find((q) => q.id === ev.id);
        let m = [ev.x1, ev.veh ? 2 : 1.8, ev.z1];
        if (v && u) { m = this.muzzleOf(u, v, ev.x2, ev.z2); if (v.kind === 'inf') { v.recoil = 1; v.aimT = 2.6; } }
        const ty = ev.tv ? 1.3 : ev.hit ? 1.3 : 0.1 + Math.random() * 0.8;
        this.tracers.fire(m[0], m[1], m[2], ev.x2, ty, ev.z2, ev.veh);
        if (!ev.hit && Math.random() < 0.5) P.dirt(ev.x2, ev.z2, 2, 2.5);
        if (ev.hit && ev.tv) P.sparks(ev.x2, 1.3, ev.z2, 4);
        break;
      }
      case 'hit': { P.blood(ev.x, 1.6, ev.z, 6); const v = this.units.get(ev.id); if (v && v.kind === 'inf') v.flinch = 1; break; }
      case 'throw': { const v = this.units.get(ev.id); if (v && v.kind === 'inf') v.throwT = 0.7; break; }
      case 'explosion': {
        P.explosion(ev.x, ev.z, ev.r, ev.fire);
        this.addFlash(ev.x, ev.z, ev.r);
        const d = Math.hypot(ev.x - this.cam.tx, ev.z - this.cam.tz);
        this.shake = Math.min(2.2, this.shake + ev.r * 0.22 * Math.max(0.25, 1 - d / 90));
        if (ev.r >= 3) this.addDecal(ev.x, ev.z, ev.r * 0.7, 0x1a1612, 0.4, 45);
        break;
      }
      case 'flame': {
        const dx = Math.sin(ev.face), dz = Math.cos(ev.face);
        { const v = this.units.get(ev.id); if (v && v.kind === 'inf') v.aimT = 1.2; }
        for (let i = 0; i < 5; i++) {
          const sp = 13 + Math.random() * 5, s = (Math.random() - 0.5) * 0.25;
          P.spawn(ev.x + dx * 1.2, 1.7, ev.z + dz * 1.2, (dx + dz * s) * sp, 0.6 + Math.random(), (dz - dx * s) * sp, 0.55 + Math.random() * 0.2, 0.5, 2.4, 1, 0.5 + Math.random() * 0.35, 0.1, 0.9, -1.5, 1.2);
        }
        if (Math.random() < 0.3) P.smoke(ev.x + dx * ev.range * 0.8, 1.5, ev.z + dz * ev.range * 0.8, 1, 1.4, 0.12, 2);
        break;
      }
      case 'launch': {
        const dx = Math.sin(ev.face), dz = Math.cos(ev.face);
        { const v = this.units.get(ev.id); if (v) { if (v.kind === 'inf') { v.recoil = 1; v.aimT = 3; v.duck = 1; } else kickVehicle(v, ev.kind === 'cannon'); } }
        P.smoke(ev.x + dx * 1.5, 1.6, ev.z + dz * 1.5, ev.kind === 'cannon' ? 8 : 4, ev.kind === 'cannon' ? 1.6 : 0.9, 0.6, 0.8, 1.4);
        if (ev.kind !== 'mortar') P.smoke(ev.x - dx * 1.2, 1.6, ev.z - dz * 1.2, 3, 0.9, 0.7, 0.5, 1.0);
        this.addFlash(ev.x + dx * 2, ev.z + dz * 2, ev.kind === 'cannon' ? 2.2 : 1.2, 1.8);
        if (ev.kind === 'cannon') this.shake = Math.min(2, this.shake + 0.35);
        break;
      }
      case 'death': {
        const v = this.dropUnit(ev.id);
        if (!v) break;
        if (ev.veh) {
          wreckVehicle(v);
          this.wrecks.set(ev.id, { v, root: v.root, t: 0, x: ev.x, z: ev.z });
          P.fire(ev.x, 1, ev.z, 40, 2.5);
        } else {
          killSoldier(v, ev.cause === 'fire');
          this.corpses.push({ v, t: 0, burnt: ev.cause === 'fire' });
          if (ev.cause !== 'fire') { P.blood(ev.x, 1.4, ev.z, 12); this.addDecal(ev.x + (Math.random() - 0.5), ev.z + (Math.random() - 0.5), 0.6 + Math.random() * 0.5, 0x4a0d0a, 0.7, 60); }
          if (this.corpses.length > 70) { const c = this.corpses.shift(); this.dyn.remove(c.v.root); free(c.v); }
        }
        break;
      }
      case 'gone': { const v = this.dropUnit(ev.id); if (v) { this.dyn.remove(v.root); free(v); } break; }
      case 'wreckGone': { const w = this.wrecks.get(ev.unitId); if (w) { this.dyn.remove(w.root); free(w.v); this.wrecks.delete(ev.unitId); } break; }
      case 'structDown': if (!ev.quiet) { P.dirt(ev.x, ev.z, 16, 6); P.smoke(ev.x, 1, ev.z, 8, 2, 0.4); } break;
      case 'built': P.smoke(ev.x, 0.4, ev.z, 8, 2, 0.5, 0.8, 1.5); break;
      case 'plane': {
        const g = makePlane(ev.side, ev.kind); const dir = ev.side === 'us' ? 1 : -1;
        if (dir < 0) g.rotation.y = Math.PI;
        g.traverse((o) => { if (o.isMesh && !o.userData.noShadow) o.castShadow = true; });
        this.dyn.add(g); this.planes.push({ g, t: 0, T: 3.6, z: ev.z, dir, y: ev.kind === 'transport' ? 30 : 15, kind: ev.kind });
        break;
      }
      case 'warn': if (ev.x !== undefined) this.addMarker(ev.x, ev.z, 8, 0xff3020, 5); break;
      case 'moveMark': this.addMarker(ev.x, ev.z, 0.9, 0x9fe870, 0.8); break;
    }
  }
  addFlash(x, z, r, y = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y + r * 0.3, z); s.scale.setScalar(r * 2.6); this.scene.add(s); this.flashes.push({ s, t: 0, r });
  }
  addDecal(x, z, r, color, opacity, life) {
    const d = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    d.scale.set(r * (0.8 + Math.random() * 0.4), 1, r); d.rotation.y = Math.random() * 3; d.position.set(x, 0.025 + Math.random() * 0.01, z);
    this.dyn.add(d); this.decals.push({ d, t: 0, life, o: opacity });
    if (this.decals.length > 90) { const o = this.decals.shift(); this.dyn.remove(o.d); }
  }
  addMarker(x, z, r, color, life) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, 0.09, z); m.scale.setScalar(r); this.dyn.add(m); this.markers.push({ m, t: 0, life, r });
  }

  updateFx(dt0) {
    const dt = dt0 * this.animScale;
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i]; c.t += dt;
      if (c.t < 3.5) animSoldier(c.v, null, dt, this.animTime);
      if (c.burnt && c.t < 5 && Math.random() < dt * 8) this.particles.smoke(c.v.root.position.x, 0.5, c.v.root.position.z, 1, 0.8, 0.1);
      if (c.t > 28) { c.v.root.position.y -= dt * 0.25; if (c.t > 32) { this.dyn.remove(c.v.root); free(c.v); this.corpses.splice(i, 1); } }
    }
    for (const [, w] of this.wrecks) {
      w.t += dt;
      if (w.t < 70 && Math.random() < dt * (w.t < 20 ? 9 : 3)) this.particles.smoke(w.x + (Math.random() - 0.5), 1.6, w.z + (Math.random() - 0.5), 1, 1.6, 0.08, 2.6, 4);
      if (w.t < 14 && Math.random() < dt * 14) this.particles.fire(w.x + (Math.random() - 0.5) * 1.5, 1.2, w.z + (Math.random() - 0.5) * 1.5, 1, 1.4);
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i]; d.t += dt;
      if (d.t > d.life * 0.6) d.d.material.opacity = d.o * Math.max(0, 1 - (d.t - d.life * 0.6) / (d.life * 0.4));
      if (d.t > d.life) { this.dyn.remove(d.d); this.decals.splice(i, 1); }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]; f.t += dt; const k = f.t / 0.22;
      f.s.scale.setScalar(f.r * (2.6 + k * 2.5)); f.s.material.opacity = Math.max(0, 1 - k);
      if (k >= 1) { this.scene.remove(f.s); f.s.material.dispose(); this.flashes.splice(i, 1); }
    }
    for (let i = this.markers.length - 1; i >= 0; i--) {
      const m = this.markers[i]; m.t += dt;
      m.m.material.opacity = 0.9 * (1 - m.t / m.life) * (0.7 + 0.3 * Math.sin(m.t * 14));
      if (m.life < 1.5) m.m.scale.setScalar(m.r * (1 + m.t * 0.8));
      if (m.t > m.life) { this.dyn.remove(m.m); this.markers.splice(i, 1); }
    }
    for (let i = this.planes.length - 1; i >= 0; i--) {
      const p = this.planes[i]; p.t += dt; const k = p.t / p.T;
      p.g.position.set(p.dir * (-150 + 300 * k), p.y + (p.kind === 'stuka' ? Math.abs(k - 0.5) * 30 : 0), p.z);
      p.g.rotation.x = Math.sin(p.t * 3) * 0.06 * p.dir;
      if (p.kind === 'fighter' && k > 0.36 && k < 0.55) this.tracers.fire(p.g.position.x, p.y - 0.5, p.z, p.g.position.x + p.dir * 9, 0.2, p.z + (Math.random() - 0.5) * 3, true);
      if (k >= 1) { this.dyn.remove(p.g); this.planes.splice(i, 1); }
    }
    this.tracers.update(dt); this.particles.update(dt);
  }

  // ghost: {shape:'disc'|'rect'|'line', x, z, r, hw, hd, ok}
  setGhost(g) {
    this.ghostDisc.visible = this.ghostRect.visible = false;
    if (!g) return;
    this.ghostMat.color.set(g.ok === false ? 0xff5040 : g.hostile ? 0xff9040 : 0x9fe870);
    if (g.shape === 'disc') { this.ghostDisc.visible = true; this.ghostDisc.position.set(g.x, 0.09, g.z); this.ghostDisc.scale.setScalar(g.r); }
    else if (g.shape === 'rect') { this.ghostRect.visible = true; this.ghostRect.position.set(g.x, 0.09, g.z); this.ghostRect.scale.set(g.hw * 2, 1, g.hd * 2); }
    else if (g.shape === 'line') { this.ghostRect.visible = true; this.ghostRect.position.set(0, 0.09, g.z); this.ghostRect.scale.set(HALF_W * 2, 1, g.r * 2); }
  }

  frameUpdate(sim, dt, sel, ui) {
    this.frame++; this.time += dt; this.animTime += dt * this.animScale;
    for (const ev of sim.events) this.handle(ev, sim);
    this.syncUnits(sim, dt, sel);
    this.syncWorld(sim, dt);
    this.updateFx(dt);
    // range ring for a single selection
    let one = null; if (sel.size === 1) { const id = sel.values().next().value; one = sim.units.find((u) => u.id === id); }
    if (one && one.w && one.w.range < 90) { this.rangeRing.visible = true; this.rangeRing.position.set(one.x, 0.08, one.z); this.rangeRing.scale.setScalar(one.w.range); } else this.rangeRing.visible = false;
    if (sim.focus && sim.focus.alive) { this.focusRing.visible = true; this.focusRing.position.set(sim.focus.x, 0.1, sim.focus.z); this.focusRing.scale.setScalar(1.3 + Math.sin(this.time * 10) * 0.15); } else this.focusRing.visible = false;
    const h = ui && ui.hover;
    if (h && h.alive) { this.hoverRing.visible = true; this.hoverRing.position.set(h.x, 0.08, h.z); this.hoverRing.scale.setScalar(h.type === 'veh' ? h.r * 1.3 : 1.05); } else this.hoverRing.visible = false;
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
