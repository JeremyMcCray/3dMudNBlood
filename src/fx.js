// Particles, tracers and muzzle flashes.
import * as THREE from 'three';

export class Particles {
  constructor(scene, max = 3200) {
    this.max = max; this.i = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.a0 = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute vec4 pcolor; attribute float psize; varying vec4 vC; uniform float scale;
        void main(){ vC = pcolor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = psize * scale / max(0.1,-mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5 || vC.a <= 0.003) discard; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.18, d)); }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, grav = 0, drag = 0) {
    const i = this.i; this.i = (i + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a;
    this.grav[i] = grav; this.drag[i] = drag; this.size[i] = s0;
  }
  update(dt) {
    const { pos, vel, life, maxLife, col, size } = this;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { col[i * 4 + 3] = 0; size[i] = 0; continue; }
      const k = 1 - life[i] / maxLife[i];
      const d = Math.max(0, 1 - this.drag[i] * dt);
      vel[i * 3] *= d; vel[i * 3 + 2] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d - this.grav[i] * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < 0.03 && this.grav[i] > 0) { pos[i * 3 + 1] = 0.03; vel[i * 3] = vel[i * 3 + 2] = 0; vel[i * 3 + 1] = 0; }
      size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * k;
      col[i * 4 + 3] = this.a0[i] * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.pcolor.needsUpdate = true; g.attributes.psize.needsUpdate = true;
  }
  clear() { this.life.fill(0); this.col.fill(0); this.size.fill(0); }

  // --- recipes
  smoke(x, y, z, n, size = 1.6, dark = 0.25, up = 1.6, life = 2.6) {
    for (let i = 0; i < n; i++) {
      const c = dark + Math.random() * 0.15;
      this.spawn(x + (Math.random() - 0.5) * size * 0.6, y + Math.random() * 0.4, z + (Math.random() - 0.5) * size * 0.6,
        (Math.random() - 0.5) * 1.4, up * (0.5 + Math.random()), (Math.random() - 0.5) * 1.4, life * (0.6 + Math.random() * 0.8), size * 0.6, size * 2.4, c, c, c * 0.96, 0.55, 0, 0.6);
    }
  }
  fire(x, y, z, n, size = 1) {
    for (let i = 0; i < n; i++) {
      this.spawn(x + (Math.random() - 0.5) * size, y + Math.random() * size * 0.5, z + (Math.random() - 0.5) * size,
        (Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 1.5, 0.35 + Math.random() * 0.4, size * 1.2, size * 0.3, 1, 0.45 + Math.random() * 0.4, 0.08, 0.95, -1, 0.5);
    }
  }
  dust(x, z, n, size = 1) {
    for (let i = 0; i < n; i++) {
      const c = 0.36 + Math.random() * 0.1;
      this.spawn(x + (Math.random() - 0.5) * size, 0.15 + Math.random() * 0.2, z + (Math.random() - 0.5) * size,
        (Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.7, (Math.random() - 0.5) * 1.2, 1.1 + Math.random() * 0.9, size * 0.5, size * 2.2, c * 1.12, c * 0.95, c * 0.68, 0.3, 0, 0.9);
    }
  }
  dirt(x, z, n, power = 7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = Math.random() * power * 0.6, c = 0.2 + Math.random() * 0.14;
      this.spawn(x, 0.2, z, Math.cos(a) * s, power * (0.5 + Math.random() * 0.9), Math.sin(a) * s, 1.4 + Math.random(), 0.22 + Math.random() * 0.3, 0.2, c * 1.25, c, c * 0.65, 1, 16, 0.2);
    }
  }
  blood(x, y, z, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = Math.random() * 2.5;
      this.spawn(x, y, z, Math.cos(a) * s, 1 + Math.random() * 3, Math.sin(a) * s, 0.6 + Math.random() * 0.5, 0.22, 0.12, 0.5, 0.03, 0.02, 0.95, 14, 0.3);
    }
  }
  sparks(x, y, z, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = 2 + Math.random() * 6;
      this.spawn(x, y, z, Math.cos(a) * s, 1 + Math.random() * 5, Math.sin(a) * s, 0.25 + Math.random() * 0.3, 0.16, 0.05, 1, 0.85, 0.4, 1, 14, 0.5);
    }
  }
  explosion(x, z, r, fire) {
    const n = Math.min(60, Math.round(r * 7));
    for (let i = 0; i < n * 0.6; i++) {
      const a = Math.random() * 6.283, s = Math.random() * r * 2.2;
      this.spawn(x, 0.4, z, Math.cos(a) * s, 2 + Math.random() * r * 1.6, Math.sin(a) * s, 0.25 + Math.random() * 0.35, r * 0.9, r * 0.25, 1, 0.55 + Math.random() * 0.35, 0.12, 1, 0, 2.5);
    }
    this.dirt(x, z, n, 4 + r * 1.5);
    this.smoke(x, 0.6, z, Math.round(n * 0.5), r * 0.7, 0.18, 2.2, 3.2);
    if (fire) this.fire(x, 0.3, z, 30, r * 0.8);
  }
}

export class Tracers {
  constructor(scene, n = 90) {
    this.items = [];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.9, depthWrite: false });
    const fm = new THREE.SpriteMaterial({ color: 0xffd98a, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, map: glowTexture() });
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(geo, m); mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
      const flash = new THREE.Sprite(fm); flash.visible = false; scene.add(flash);
      this.items.push({ mesh, flash, t: 0 });
    }
    this.i = 0;
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }
  fire(x1, y1, z1, x2, y2, z2, big) {
    const it = this.items[this.i]; this.i = (this.i + 1) % this.items.length;
    const a = this._a.set(x1, y1, z1), b = this._b.set(x2, y2, z2);
    const len = a.distanceTo(b);
    // show a streak covering part of the path so it reads as a round in flight
    const k0 = Math.random() * 0.35, k1 = Math.min(1, k0 + 0.45 + Math.random() * 0.25);
    it.mesh.position.lerpVectors(a, b, (k0 + k1) / 2);
    it.mesh.lookAt(b);
    it.mesh.scale.set(big ? 0.09 : 0.055, big ? 0.09 : 0.055, len * (k1 - k0));
    it.mesh.visible = true;
    it.flash.position.copy(a); it.flash.scale.setScalar(big ? 2.2 : 1.1 + Math.random() * 0.5); it.flash.visible = true;
    it.t = 0.07;
  }
  update(dt) {
    for (const it of this.items) { if (it.t > 0) { it.t -= dt; if (it.t <= 0) { it.mesh.visible = false; it.flash.visible = false; } else if (it.t < 0.035) it.flash.visible = false; } }
  }
  clear() { for (const it of this.items) { it.t = 0; it.mesh.visible = false; it.flash.visible = false; } }
}

let _glow = null;
export function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,230,160,0.8)'); g.addColorStop(1, 'rgba(255,160,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(c); _glow.colorSpace = THREE.SRGBColorSpace;
  return _glow;
}
