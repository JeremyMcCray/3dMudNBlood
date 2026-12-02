// Pure simulation: no rendering, no DOM. The renderer reads state and drains sim.events.
import {
  HALF_W, HALF_L, BREACH_LIMIT, WAVE_INTERVAL, RANKS, WEAPONS, ALLIES, GEAR, STRUCTS, SUPPORT, ORDERS,
  ENEMIES, BLITZES, SURNAMES, FRENCH_NAMES,
} from './data.js';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const OFFICER_RANKS = ['2Lt', '2Lt', '1Lt', '1Lt', 'Cpt', 'Maj'];

export function rankName(u) {
  if (u.type === 'veh') return '';
  if (u.def.officer) return OFFICER_RANKS[u.rank];
  return RANKS[u.rank].name;
}

export class Sim {
  constructor(opts = {}) {
    this.r = mulberry32(opts.seed ?? ((Math.random() * 2 ** 32) >>> 0));
    this.time = 0; this.wave = 0; this.tp = opts.tp ?? 6;
    this.breaches = 0; this.kills = 0; this.losses = 0; this.deployed = 0;
    this.nextId = 1;
    this.units = []; this.structs = []; this.props = []; this.shells = []; this.crates = [];
    this.timers = []; this.events = []; this.log = []; this.calls = [];
    this.waveT = 16; this.lastBlitz = -9;
    this.cd = {};                 // order cooldowns: id -> time when ready
    this.holdT = 0; this.focus = null; this.focusT = 0; this.airSupT = 0;
    this.over = false; this.overReason = ''; this.noMenT = 0;
    this.crateT = this.rr(55, 95);
    this.zoneT = 0; this.detT = 0; this.engT = 0;
    this.best = { name: '—', kills: 0 };
    this.usedNames = new Set();
    this.genProps();
    for (const x of [-9, -3, 3, 9]) {
      const u = this.makeInf('us', 'rifleman', ALLIES.rifleman, x + this.rr(-1, 1), 17 + this.rr(-1.5, 1.5));
      this.units.push(u);
    }
    this.msg('Hold the line. Germans come from the far treeline; ten of them past you and it is over.', 'info');
  }

  // ---------- helpers
  rr(a, b) { return a + this.r() * (b - a); }
  ri(a, b) { return Math.floor(this.rr(a, b + 1)); }
  roll(range) { return this.rr(range[0], range[1]); }
  pick(arr) { return arr[Math.floor(this.r() * arr.length)]; }
  ev(type, data) { this.events.push(Object.assign({ type }, data)); }
  msg(text, cls = '') { this.log.push({ t: this.time, text, cls }); if (this.log.length > 200) this.log.shift(); this.ev('msg', { text, cls }); }
  after(delay, fn) { this.timers.push({ t: this.time + delay, fn }); }
  addTP(n, why, x, z) {
    this.tp += n;
    this.ev('tp', { n, why });
    if (x !== undefined) this.ev('float', { x, z, text: `+${n} TP`, color: '#ffd76a' });
  }
  label(u) { return u.type === 'veh' ? u.def.name : `${rankName(u)}. ${u.name}`; }

  genProps() {
    const tryAdd = (kind, x, z, r, cover) => {
      for (const p of this.props) if (Math.hypot(p.x - x, p.z - z) < p.r + r + 2.2) return;
      this.props.push({ id: this.nextId++, kind, x, z, r, cover, seed: this.r() });
    };
    for (let i = 0; i < 30; i++) {
      // trees thicker toward the flanks
      const edge = this.r() < 0.6;
      const x = edge ? (this.r() < 0.5 ? -1 : 1) * this.rr(HALF_W * 0.55, HALF_W - 1) : this.rr(-HALF_W + 2, HALF_W - 2);
      const z = edge ? this.rr(-HALF_L + 3, HALF_L - 6) : this.rr(-HALF_L + 3, 8);
      tryAdd('tree', x, z, 0.55, 0.3);
    }
    for (let i = 0; i < 12; i++) tryAdd('rock', this.rr(-HALF_W + 3, HALF_W - 3), this.rr(-HALF_L + 6, HALF_L - 10), this.rr(0.8, 1.3), 0.45);
    for (let i = 0; i < 5; i++) tryAdd('crater', this.rr(-HALF_W + 4, HALF_W - 4), this.rr(-HALF_L + 8, HALF_L - 12), 1.7, 0.4);
  }

  newName(french) {
    const pool = french ? FRENCH_NAMES : SURNAMES;
    for (let i = 0; i < 30; i++) {
      const n = `${String.fromCharCode(65 + this.ri(0, 25))}. ${this.pick(pool)}`;
      if (!this.usedNames.has(n)) { this.usedNames.add(n); return n; }
    }
    return `${String.fromCharCode(65 + this.ri(0, 25))}. ${this.pick(pool)}`;
  }

  makeInf(side, kind, def, x, z) {
    const morale = Math.round(this.roll(def.morale));
    const u = {
      id: this.nextId++, side, kind, def, type: 'inf', x, z, r: 0.4,
      name: side === 'us' ? this.newName(kind === 'frenchie') : def.name,
      hp: def.hp, maxHp: def.hp, alive: true,
      skill: Math.round(this.roll(def.skill)), morale, baseMorale: morale, xp: 0, rank: 0, kills: 0,
      weapon: def.weapon, w: def.weapon ? WEAPONS[def.weapon] : null, ammo: 0, cd: this.rr(0.4, 1.6), burstLeft: 0, burstT: 0,
      sup: 0, pinned: false, pinT: 0, routing: false, burning: 0,
      dest: null, target: null, seek: null, acqT: this.r() * 0.4, face: side === 'us' ? Math.PI : 0, moving: false,
      grenades: def.grenades || 0, setupT: 0, air: 0, lastShot: -99, revealed: !def.camo, revealT: 0,
      task: null, flashT: 0, inBunker: false, inTrench: false, underNet: false, inWire: false, officerNear: false,
      laneX: x, halted: false, boundT: this.rr(1, 4), coverDest: null, callT: this.rr(18, 28),
    };
    if (u.w) u.ammo = u.w.mag;
    return u;
  }

  makeVeh(side, kind, def, x, z) {
    return {
      id: this.nextId++, side, kind, def, type: 'veh', x, z, r: def.radius, name: def.name,
      hp: def.hp, maxHp: def.hp, alive: true, armor: def.armor, skill: Math.round(this.roll(def.skill)),
      morale: 100, baseMorale: 100, xp: 0, rank: 0, kills: 0, sup: 0, pinned: false, routing: false, burning: 0,
      weapons: def.weapons.map((k) => ({ k, w: WEAPONS[k], cd: this.rr(1, 3), burstLeft: 0, burstT: 0, target: null, acqT: this.r() * 0.5 })),
      w: WEAPONS[def.weapons[0]],
      dest: null, face: side === 'us' ? Math.PI : 0, aim: side === 'us' ? Math.PI : 0, moving: false, air: 0, lastShot: -99, revealed: true, revealT: 0,
      flashT: 0, laneX: x, halted: false, boundT: this.rr(3, 6), cargo: def.carries || 0, unloadZ: this.rr(-10, 2),
      inBunker: false, inTrench: false, underNet: false, inWire: false,
    };
  }

  // ---------- player API
  hasRole(role) { return this.units.some((u) => u.alive && u.side === 'us' && u.def[role] && !u.routing); }
  canDeploy(kind) {
    const d = ALLIES[kind];
    if (this.tp < d.cost) return `Need ${d.cost} TP`;
    if (d.airdrop && !this.hasRole('signaler')) return 'Needs a Signaler';
    return null;
  }
  deploy(kind, x, z) {
    const d = ALLIES[kind]; const err = this.canDeploy(kind);
    if (err) return err;
    x = clamp(x, -HALF_W + 1, HALF_W - 1); z = clamp(z, -HALF_L + 4, HALF_L - 1);
    this.tp -= d.cost; this.deployed += d.squad || 1;
    if (d.vehicle) {
      const v = this.makeVeh('us', kind, d, x, HALF_L + 2.5);
      v.dest = { x, z }; this.units.push(v);
      this.msg(`${d.name} moving up.`, 'us');
    } else if (d.airdrop) {
      this.ev('plane', { side: 'us', z, kind: 'transport' });
      this.msg('Airborne inbound. Green light!', 'us');
      for (let i = 0; i < d.squad; i++) {
        this.after(1.6 + i * 0.45, () => {
          const u = this.makeInf('us', kind, d, clamp(x + this.rr(-6, 6), -HALF_W + 1, HALF_W - 1), clamp(z + this.rr(-4, 4), -HALF_L + 2, HALF_L - 1));
          u.air = 26; this.units.push(u);
        });
      }
    } else {
      const u = this.makeInf('us', kind, d, x, HALF_L + 1.5);
      u.dest = { x, z }; this.units.push(u);
      this.msg(`${this.label(u)} (${d.name}) reporting. Rifle ${u.skill}, morale ${u.morale}.`, 'us');
    }
    return null;
  }

  canBuild(kind) {
    const d = STRUCTS[kind];
    if (!this.hasRole('engineer')) return 'Needs an Engineer';
    if (this.tp < d.cost) return `Need ${d.cost} TP`;
    return null;
  }
  build(kind, x, z) {
    const d = STRUCTS[kind]; const err = this.canBuild(kind);
    if (err) return err;
    x = clamp(x, -HALF_W + d.hw, HALF_W - d.hw); z = clamp(z, -HALF_L + 6, HALF_L - d.hd - 0.5);
    this.tp -= d.cost;
    const s = { id: this.nextId++, type: 'struct', kind, def: d, x, z, hw: d.hw, hd: d.hd, hp: d.hp, maxHp: d.hp, alive: true, built: false, progress: 0, worker: null, occupants: 0 };
    if (kind === 'mines') s.mines = [-1, 0, 1].map((i) => ({ x: x + i * 1.5 + this.rr(-0.3, 0.3), z: z + this.rr(-0.8, 0.8), live: true }));
    this.structs.push(s);
    this.assignEngineers();
    return null;
  }

  canCall(kind) {
    const d = SUPPORT[kind];
    if (!this.hasRole('signaler')) return 'Needs a Signaler';
    if (this.tp < d.cost) return `Need ${d.cost} TP`;
    if (!this.freeSignaler()) return 'Signaler is on the radio';
    return null;
  }
  freeSignaler() {
    return this.units.find((u) => u.alive && u.side === 'us' && u.def.signaler && !u.routing && !this.calls.some((c) => c.by === u));
  }
  callSupport(kind, x = 0, z = 0) {
    const d = SUPPORT[kind]; const err = this.canCall(kind);
    if (err) return err;
    const by = this.freeSignaler();
    this.tp -= d.cost;
    const antenna = this.structs.some((s) => s.alive && s.built && s.kind === 'antenna');
    const total = d.time * (1 - by.rank * 0.1) * (antenna ? 0.5 : 1);
    this.calls.push({ kind, def: d, x: clamp(x, -HALF_W, HALF_W), z: clamp(z, -HALF_L, HALF_L), by, t: 0, total });
    this.msg(`${this.label(by)} is calling for ${d.name}...`, 'radio');
    this.ev('radio', {});
    return null;
  }

  canOrder(kind) {
    const d = ORDERS[kind];
    if (d.officer && !this.hasRole('officer')) return 'Needs an Officer';
    if (this.tp < d.cost) return `Need ${d.cost} TP`;
    if (this.cd[kind] && this.cd[kind] > this.time) return `Ready in ${Math.ceil(this.cd[kind] - this.time)}s`;
    return null;
  }
  order(kind, arg) {
    const d = ORDERS[kind]; const err = this.canOrder(kind);
    if (err) return err;
    if (kind === 'focus') {
      const t = this.units.find((u) => u.id === arg && u.alive && u.side === 'de');
      if (!t) return 'Pick an enemy';
      this.focus = t; this.focusT = 9; this.msg(`Concentrate fire on the ${t.def.name}!`, 'order');
    } else if (kind === 'hold') {
      this.holdT = 10; this.msg('Hold your fire!', 'order');
    } else if (kind === 'heroism') {
      const t = this.units.find((u) => u.id === arg && u.alive && u.side === 'us' && u.type === 'inf');
      if (!t) return 'Pick one of your men';
      if (t.rank < 2 && !t.def.officer) return 'Must be a Corporal or higher';
      t.hp = 200; t.maxHp = Math.max(t.maxHp, 200); t.morale = 100; t.sup = 0; t.pinned = false; t.burning = 0;
      this.msg(`${this.label(t)} rallies. Heroism!`, 'order');
      this.ev('float', { x: t.x, z: t.z, text: 'HEROISM', color: '#ffd76a' });
    } else if (kind === 'taunt') {
      this.msg('Your men jeer at the treeline. The Germans oblige.', 'order');
      this.addTP(1, 'taunt');
      this.startWave(true);
    } else if (kind === 'retreat') {
      this.endGame('You pulled your men off the line.');
    }
    this.tp -= d.cost;
    if (d.cd) this.cd[kind] = this.time + d.cd;
    return null;
  }

  canGear(u, key) {
    const g = GEAR[key];
    if (!u || !u.alive || u.side !== 'us' || u.type !== 'inf') return 'Select a soldier';
    if (this.tp < g.cost) return `Need ${g.cost} TP`;
    const fixed = ['medic', 'gunner', 'bazooka', 'flamer', 'sniper', 'mortar'];
    if (g.weapon || g.ranger) {
      if (fixed.includes(u.kind)) return 'Specialist keeps his weapon';
      if (u.def.officer) return 'Officers carry a sidearm';
      if (g.weapon && u.weapon === g.weapon) return 'Already equipped';
    }
    if (g.grenades && u.kind === 'medic') return 'Medics carry no weapons';
    if (g.weapon === 'bar' && u.rank < 1) return 'Needs Pfc or higher';
    if (g.ranger && u.ranger) return 'Already Ranger trained';
    return null;
  }
  gear(id, key) {
    const u = this.units.find((q) => q.id === id); const g = GEAR[key];
    const err = this.canGear(u, key);
    if (err) return err;
    this.tp -= g.cost;
    if (g.weapon) { u.weapon = g.weapon; u.w = WEAPONS[g.weapon]; u.ammo = u.w.mag; u.cd = 1.5; u.burstLeft = 0; }
    if (g.grenades) u.grenades += g.grenades;
    if (g.ranger) {
      u.ranger = true; u.weapon = 'garand'; u.w = WEAPONS.garand; u.ammo = u.w.mag; u.grenades += 1;
      u.skill = Math.min(100, u.skill + 15); u.baseMorale = Math.min(100, u.baseMorale + 20); u.morale = Math.min(100, u.morale + 20);
    }
    this.msg(`${this.label(u)}: ${g.name}.`, 'us');
    this.ev('gear', { id: u.id });
    return null;
  }

  move(ids, x, z) {
    const list = this.units.filter((u) => ids.includes(u.id) && u.alive && u.side === 'us' && !u.routing && u.air <= 0);
    const n = list.length; if (!n) return;
    const cols = Math.ceil(Math.sqrt(n));
    list.forEach((u, i) => {
      const sp = u.type === 'veh' ? 4.5 : 1.5;
      const ox = n === 1 ? 0 : ((i % cols) - (cols - 1) / 2) * sp;
      const oz = n === 1 ? 0 : (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * sp;
      u.dest = { x: clamp(x + ox, -HALF_W + 0.5, HALF_W - 0.5), z: clamp(z + oz, -HALF_L + 1, HALF_L - 0.5) };
      if (u.task && u.task.type === 'build') { u.task.s.worker = null; u.task = null; u.manualT = this.time + 6; }
    });
  }

  // ---------- zones, cover
  inRect(s, x, z, pad = 0) { return Math.abs(x - s.x) < s.hw + pad && Math.abs(z - s.z) < s.hd + pad; }
  updateZones() {
    for (const s of this.structs) s.occupants = 0;
    for (const u of this.units) {
      u.inBunker = u.inTrench = u.underNet = u.inWire = false; u.bunker = null;
      if (!u.alive || u.air > 0) continue;
      for (const s of this.structs) {
        if (!s.alive || !s.built || !this.inRect(s, u.x, u.z)) continue;
        if (s.kind === 'bunker') { if (u.type === 'inf' && u.side === 'us' && s.occupants < 4) { u.inBunker = true; u.bunker = s; s.occupants++; } }
        else if (s.kind === 'trench' && u.type === 'inf') u.inTrench = true;
        else if (s.kind === 'camnet' && u.side === 'us') u.underNet = true;
        else if (s.kind === 'wire') {
          if (u.type === 'veh') { this.destroyStruct(s, 'crushed'); } else u.inWire = true;
        }
      }
    }
    // officer aura
    const offs = this.units.filter((u) => u.alive && u.def.officer && !u.routing);
    for (const u of this.units) {
      u.officerNear = false;
      if (!u.alive || u.type !== 'inf') continue;
      for (const o of offs) if (o.side === u.side && o !== u && dist(o, u) < 11 + o.rank * 1.5) { u.officerNear = true; break; }
    }
  }
  coverOf(t, sx, sz) {
    if (t.type !== 'inf') return 0;
    let c = t.inBunker ? 0.85 : t.inTrench ? 0.65 : 0;
    const vx = sx - t.x, vz = sz - t.z;
    for (const p of this.props) {
      const dx = p.x - t.x, dz = p.z - t.z; const d = Math.hypot(dx, dz);
      if (p.kind === 'crater') { if (d < p.r) c = Math.max(c, p.cover); }
      else if (d < p.r + 1.7 && dx * vx + dz * vz > 0) c = Math.max(c, p.cover);
    }
    for (const s of this.structs) {
      if (s.kind !== 'sandbag' || !s.alive || !s.built) continue;
      if (Math.abs(t.x - s.x) < s.hw + 0.5 && Math.abs(t.z - s.z) < 2.0 && (s.z - t.z) * vz > 0) c = Math.max(c, 0.55);
    }
    return c;
  }
  friendlyNear(side, x, z, rad, except) {
    for (const u of this.units) if (u.alive && u.side === side && u !== except && u.air <= 0 && Math.hypot(u.x - x, u.z - z) < rad) return true;
    return false;
  }

  // ---------- damage
  gainXp(u, n) {
    if (u.type !== 'inf') { u.kills = u.kills; return; }
    u.xp = Math.min(100, u.xp + n);
    while (u.rank < RANKS.length - 1 && u.xp >= RANKS[u.rank + 1].xp) {
      u.rank++; u.skill = Math.min(100, u.skill + 6); u.baseMorale = Math.min(100, u.baseMorale + 6);
      if (u.side === 'us') {
        this.msg(`${u.name} promoted to ${rankName(u)}.`, 'promo');
        this.ev('float', { x: u.x, z: u.z, text: `▲ ${rankName(u)}`, color: '#9fe870' });
        this.ev('promo', { id: u.id });
      }
    }
  }
  damage(t, dmg, src, kind, w) {
    if (!t.alive) return;
    if (t.type === 'veh') {
      if (kind === 'bullet') { if (t.armor >= 2) return; if (t.armor === 1) dmg *= (w && w.ap) || 0.12; }
      else if (kind === 'blast') dmg *= t.armor >= 2 ? 0.22 : t.armor === 1 ? 0.6 : 1;
      else if (kind === 'heavy') dmg *= t.armor >= 2 ? 0.75 : 1;
      else if (kind === 'at') dmg *= t.armor >= 2 ? 1 : 1.4;
      else if (kind === 'fire') dmg *= t.armor >= 2 ? 0.25 : 1;
    } else {
      if (!t.def.fearless) t.morale -= dmg * 0.1;
      if (kind !== 'fire') this.ev('hit', { id: t.id, x: t.x, z: t.z, side: t.side });
      if (t.def.fuel && kind === 'bullet' && this.r() < 0.07) {
        this.msg(t.side === 'us' ? `${this.label(t)}'s fuel tank is hit!` : 'A flamethrower tank goes up!', t.side === 'us' ? 'bad' : 'good');
        t.hp = 0; this.kill(t, src, kind);
        this.explode(t.x, t.z, 4, [50, 130], src, { fire: true });
        return;
      }
    }
    t.hp -= dmg;
    if (t.hp <= 0) this.kill(t, src, kind);
  }
  kill(t, src, cause) {
    if (!t.alive) return;
    t.alive = false; t.hp = 0; t.deadAt = this.time;
    this.ev('death', { id: t.id, x: t.x, z: t.z, side: t.side, veh: t.type === 'veh', cause });
    if (t.side === 'de') {
      this.kills++;
      if (src && src.side === 'us' && src.alive) {
        src.kills++;
        if (src.kills > this.best.kills) this.best = { name: this.label(src), kills: src.kills };
        this.gainXp(src, t.type === 'veh' ? 9 : 3);
        if (src.type === 'inf') src.morale = Math.min(100, src.morale + 3);
      }
      const off = t.def.officer;
      for (const u of this.units) if (u.alive && u.side === 'de' && u.type === 'inf' && !u.def.fearless && dist(u, t) < (off ? 20 : 9)) u.morale -= off ? 15 : 6;
      if (t.type === 'veh') this.msg(`${t.def.name} destroyed!`, 'good');
    } else {
      this.losses++;
      const how = { bullet: 'was shot', blast: 'was killed by a blast', heavy: 'was blown apart', at: 'took a direct hit', fire: 'burned to death', fall: 'died in the trees' }[cause] || 'was killed';
      this.msg(t.type === 'veh' ? `We lost the ${t.def.name}!` : `${this.label(t)} (${t.def.name}) ${how}.`, 'bad');
      const off = t.def.officer;
      for (const u of this.units) if (u.alive && u.side === 'us' && u.type === 'inf' && !u.def.fearless && (off || dist(u, t) < 10)) u.morale -= off ? 18 : 8;
      if (off) this.msg('The men are shaken by the loss of their officer.', 'bad');
      if (src && src.alive && src.side === 'de' && src.type === 'inf') this.gainXp(src, 5);
    }
    if (t.type === 'veh') {
      this.ev('explosion', { x: t.x, z: t.z, r: 4.5, big: true });
      this.props.push({ id: this.nextId++, kind: 'wreck', x: t.x, z: t.z, r: t.r * 0.85, cover: 0.5, unitId: t.id, born: this.time });
    }
  }
  destroyStruct(s, why) {
    if (!s.alive) return;
    s.alive = false;
    this.ev('structDown', { id: s.id, x: s.x, z: s.z, kind: s.kind });
    if (s.worker) { s.worker.task = null; s.worker = null; }
    if (s.kind === 'bunker' && s.built) {
      this.msg('The bunker has been destroyed!', 'bad');
      for (const u of this.units) if (u.alive && u.bunker === s) { u.inBunker = false; this.damage(u, this.rr(35, 90), null, 'blast'); }
    } else if (s.kind === 'camnet' && s.built) this.msg('A camo net was torn apart.', 'bad');
  }
  explode(x, z, radius, dmg, src, o = {}) {
    this.ev('explosion', { x, z, r: radius, fire: !!o.fire, big: radius > 5 });
    const kind = o.heavy ? 'heavy' : 'blast';
    for (const u of this.units) {
      if (!u.alive || u.air > 0) continue;
      const d = Math.max(0, Math.hypot(u.x - x, u.z - z) - (u.type === 'veh' ? u.r * 0.6 : 0));
      const direct = o.direct === u;
      if (d > radius && !direct) continue;
      const f = direct ? 1 : 1 - d / radius;
      let dm = this.roll(dmg) * (0.3 + 0.7 * f);
      if (u.type === 'inf') {
        if (u.inBunker && u.bunker && !this.inRect(u.bunker, x, z)) dm *= o.heavy ? 0.2 : 0.08;
        else if (u.inTrench && d > 1.4) dm *= 0.5;
        u.sup = Math.min(100, u.sup + 50 * f);
        if (o.fire && this.r() < 0.5 * f) u.burning = Math.max(u.burning, 4);
      }
      this.damage(u, dm, src, direct ? 'at' : kind);
    }
    for (const s of this.structs) {
      if (!s.alive || s.kind === 'trench') continue;
      const dx = Math.max(0, Math.abs(x - s.x) - s.hw), dz = Math.max(0, Math.abs(z - s.z) - s.hd);
      const d = Math.hypot(dx, dz);
      const direct = o.direct === s;
      if (d > radius * 0.8 && !direct) continue;
      if (s.kind === 'mines') { if (s.built && d < 1) this.triggerMines(s, true); continue; }
      let dm = this.roll(dmg) * (direct ? 1 : 0.3 + 0.5 * (1 - d / radius));
      if (s.kind === 'bunker' && !direct && !o.heavy) dm *= 0.3;
      if (!s.built) dm *= 0.3;
      s.hp -= dm;
      if (s.hp <= 0) this.destroyStruct(s, 'blast');
    }
    if (radius >= 3.5 && !o.noCrater && Math.abs(x) < HALF_W && Math.abs(z) < HALF_L) {
      let ok = true;
      for (const p of this.props) if (p.kind === 'crater' && Math.hypot(p.x - x, p.z - z) < 2.6) { ok = false; break; }
      for (const s of this.structs) if (s.alive && this.inRect(s, x, z, 1)) { ok = false; break; }
      if (ok) {
        this.props.push({ id: this.nextId++, kind: 'crater', x, z, r: 1.7, cover: 0.4, seed: this.r(), born: this.time });
        const craters = this.props.filter((p) => p.kind === 'crater' && p.born !== undefined);
        if (craters.length > 26) this.props.splice(this.props.indexOf(craters[0]), 1);
      }
    }
  }
  triggerMines(s, all, near) {
    for (const m of s.mines) {
      if (!m.live) continue;
      if (!all && m !== near) continue;
      m.live = false;
      this.explode(m.x, m.z, 3.2, [130, 300], null, { noCrater: true, direct: near && near.target });
    }
    if (!s.mines.some((m) => m.live)) { s.alive = false; this.ev('structDown', { id: s.id, x: s.x, z: s.z, kind: s.kind, quiet: true }); }
  }

  // ---------- targeting & firing
  canHurt(w, t) {
    if (t.type !== 'veh') return true;
    if (w.type === 'bullet') return t.armor < 2;
    return true;
  }
  acquire(u, w) {
    const us = u.side === 'us';
    const range = w.range * (u.inBunker ? 1.1 : 1);
    const expl = w.type !== 'bullet' && w.type !== 'flame';
    if (us && this.focus && this.focus.alive) {
      const d = dist(u, this.focus);
      if (d <= range && (!w.minRange || d >= w.minRange) && this.canHurt(w, this.focus)) return this.focus;
    }
    let best = null, bs = 1e9;
    for (const t of this.units) {
      if (!t.alive || t.side === u.side || t.air > 0) continue;
      if (t.def.camo && !t.revealed) continue;
      const d = dist(u, t);
      if (d > range || (w.minRange && d < w.minRange)) continue;
      if (!this.canHurt(w, t)) continue;
      if (!us && t.def.stealth && d > 14 && this.time - t.lastShot > 2.5) continue;
      if (!us && w.type === 'mortar' && t.underNet) continue;
      let s = d;
      if (t.type === 'veh') {
        if (u.def.antiTank || w.type === 'cannon' || w.type === 'rocket') s -= 100;
        else if (w.type === 'bullet') s += t.armor ? (w.ap ? 8 : 30) : 0;
      }
      if (t.kind === 'specops') s -= 6;
      if (t.pinned) s += 3;
      if (t.routing) s += 10;
      if (expl && this.friendlyNear(u.side, t.x, t.z, (w.blast || 3) + 1.2, u)) continue;
      if (s < bs) { bs = s; best = t; }
    }
    if (!us && expl && w.type !== 'mortar' && (!best || best.type !== 'veh')) {
      for (const s of this.structs) {
        if (!s.alive || !s.built || s.kind !== 'bunker' || !s.occupants) continue;
        const d = dist(u, s);
        if (d <= range && d - 30 < bs) { bs = d - 30; best = s; }
      }
    }
    return best;
  }
  hitChance(u, w, t, skill) {
    const d = dist(u, t);
    let p = (0.1 + 0.0062 * skill) * w.acc;
    p *= 1.2 - 0.65 * Math.min(1, d / Math.min(w.range, 60));
    if (t.type === 'veh' || t.type === 'struct') p *= 1.7;
    else {
      p *= 1 - this.coverOf(t, u.x, u.z);
      if (t.pinned) p *= 0.7;
      if (t.underNet && d > 20) p *= 0.75;
    }
    if (u.sup > 25) p *= 0.75;
    if (u.type === 'veh' && u.moving) p *= 0.6;
    return clamp(p, 0.02, 0.95);
  }
  skillOf(u, t) { return u.skill + (u.officerNear ? 6 : 0) + (u.side === 'us' && this.focus === t ? 18 : 0); }
  fireBullet(u, w, t) {
    const p = this.hitChance(u, w, t, this.skillOf(u, t));
    const hit = this.r() < p;
    const miss = hit ? 0 : this.rr(0.6, 2.2);
    const a = this.r() * 6.283;
    this.ev('shot', { id: u.id, x1: u.x, z1: u.z, x2: t.x + Math.cos(a) * miss, z2: t.z + Math.sin(a) * miss, snd: w.snd, hit, veh: u.type === 'veh', tv: t.type === 'veh' });
    u.lastShot = this.time; u.flashT = 0.07;
    if (u.def.camo) u.revealT = 1.6;
    if (t.type === 'inf') {
      const k = t.inBunker ? 0.3 : t.inTrench ? 0.6 : 1;
      t.sup = Math.min(100, t.sup + w.sup * (hit ? 1.3 : 1) * k);
      for (const o of this.units) if (o !== t && o.alive && o.side === t.side && o.type === 'inf' && Math.abs(o.x - t.x) < 2.6 && Math.abs(o.z - t.z) < 2.6) o.sup = Math.min(100, o.sup + w.sup * 0.45 * (o.inBunker ? 0.3 : 1));
    }
    if (hit) {
      let dmg = this.roll(w.dmg);
      if (t.type === 'inf' && this.r() < (w.head || 0.03)) dmg *= 3;
      this.damage(t, dmg, u, 'bullet', w);
    }
  }
  launch(u, w, t) {
    const d = dist(u, t);
    u.lastShot = this.time; u.flashT = 0.12;
    if (u.def.camo) u.revealT = 1.6;
    let tx = t.x, tz = t.z, direct = null, T;
    if (w.type === 'mortar') {
      const sc = Math.max(1.4, 7.5 - u.skill * 0.065); const a = this.r() * 6.283, m = this.r() * sc;
      tx += Math.cos(a) * m; tz += Math.sin(a) * m; T = 2.7;
    } else {
      const hit = this.r() < this.hitChance(u, w, t, this.skillOf(u, t)) * 1.25;
      if (hit) direct = t; else { const a = this.r() * 6.283, m = this.rr(1.8, 5); tx += Math.cos(a) * m; tz += Math.sin(a) * m; }
      T = Math.max(0.12, d / (w.type === 'rocket' ? 34 : 110));
    }
    this.shells.push({ id: this.nextId++, kind: w.type, x0: u.x, z0: u.z, x: u.x, z: u.z, y: 1.4, tx, tz, t: 0, T, src: u, dmg: w.dmg, blast: w.blast, direct });
    this.ev('launch', { id: u.id, x: u.x, z: u.z, snd: w.snd, face: Math.atan2(tx - u.x, tz - u.z), kind: w.type });
  }
  throwGrenade(u, t) {
    u.grenades--;
    const a = this.r() * 6.283, m = this.r() * 1.8;
    this.shells.push({ id: this.nextId++, kind: 'grenade', x0: u.x, z0: u.z, x: u.x, z: u.z, y: 1.4, tx: t.x + Math.cos(a) * m, tz: t.z + Math.sin(a) * m, t: 0, T: 1.15, src: u, dmg: [40, 125], blast: 3.6 });
    this.ev('throw', { id: u.id, x: u.x, z: u.z });
  }
  flameTick(u, w, t) {
    u.lastShot = this.time;
    const face = Math.atan2(t.x - u.x, t.z - u.z);
    this.ev('flame', { id: u.id, x: u.x, z: u.z, face, range: w.range });
    for (const o of this.units) {
      if (!o.alive || o === u || o.air > 0) continue;
      const d = dist(u, o); if (d > w.range + (o.type === 'veh' ? o.r : 0)) continue;
      const ang = Math.abs(wrap(Math.atan2(o.x - u.x, o.z - u.z) - face));
      if (ang > 0.3 && d > 1.5) continue;
      if (o.type === 'inf') {
        o.sup = Math.min(100, o.sup + 6);
        if (this.r() < 0.16) { if (o.burning <= 0 && o.side === 'us') this.msg(`${this.label(o)} is on fire!`, 'bad'); o.burning = Math.max(o.burning, 4.5); }
      }
      this.damage(o, this.roll(w.dmg) * 0.6, u, 'fire');
    }
    if (u.def.camo) u.revealT = 1.6;
  }

  // Shared trigger logic. st holds cd/burst state (the unit itself for infantry, a weapon slot for vehicles).
  trigger(u, st, w, t, dt) {
    st.cd -= dt;
    if (st.burstLeft > 0) {
      st.burstT -= dt;
      if (st.burstT <= 0) {
        st.burstLeft--; st.burstT = w.gap;
        if (t && t.alive && t.type !== 'struct') this.fireBullet(u, w, t);
      }
      return;
    }
    if (!t || st.cd > 0) return;
    if (u.side === 'us' && this.holdT > 0) return;
    const rate = (1 - u.rank * 0.06) * (u.officerNear ? 0.9 : 1);
    if (w.type === 'bullet') {
      if (t.type === 'struct') return;
      this.fireBullet(u, w, t);
      st.burstLeft = (w.burst || 1) - 1; st.burstT = w.gap || 0;
      if (st.ammo !== undefined) { st.ammo--; if (st.ammo <= 0) { st.ammo = w.mag; st.cd = w.reload * rate; return; } }
      st.cd = w.cd * rate * this.rr(0.85, 1.2);
    } else if (w.type === 'flame') {
      this.flameTick(u, w, t); st.cd = w.cd;
    } else {
      this.launch(u, w, t); st.cd = w.cd * rate * this.rr(0.9, 1.15);
    }
  }

  // ---------- movement
  step(u, tx, tz, speed, dt) {
    const dx = tx - u.x, dz = tz - u.z; const d = Math.hypot(dx, dz);
    if (d < 0.15) return true;
    const st = Math.min(d, speed * dt);
    u.x += (dx / d) * st; u.z += (dz / d) * st; u.face = Math.atan2(dx, dz);
    return d - st < 0.15;
  }
  drive(u, tx, tz, speed, dt) {
    const dx = tx - u.x, dz = tz - u.z; const d = Math.hypot(dx, dz);
    if (d < 0.6) return true;
    const diff = wrap(Math.atan2(dx, dz) - u.face);
    u.face += Math.sign(diff) * Math.min(Math.abs(diff), 1.6 * dt);
    if (Math.abs(diff) < 0.7) { const st = Math.min(d, speed * dt); u.x += Math.sin(u.face) * st; u.z += Math.cos(u.face) * st; }
    return false;
  }
  infSpeed(u) { return u.def.speed * (u.inWire ? (u.side === 'de' ? 0.28 : 0.5) : 1) * (u.hp < u.maxHp * 0.3 ? 0.7 : 1); }

  // ---------- infantry
  updateInf(u, dt) {
    if (u.air > 0) {
      u.air -= 4.6 * dt;
      if (u.air <= 0) {
        u.air = 0;
        for (const p of this.props) if (p.kind === 'tree' && Math.hypot(p.x - u.x, p.z - u.z) < 1.6 && this.r() < 0.5) {
          if (u.side === 'us') this.msg(`${this.label(u)} came down in a tree.`, 'bad');
          this.damage(u, this.rr(30, 85), null, 'fall');
        }
      }
      return;
    }
    u.flashT -= dt; u.revealT -= dt;
    // fire
    if (u.burning > 0) {
      u.burning -= dt; u.pinned = false; u.moving = true;
      if (!u.panic || this.r() < dt * 1.5) u.panic = this.r() * 6.283;
      u.x = clamp(u.x + Math.sin(u.panic) * 3.2 * dt, -HALF_W, HALF_W); u.z = clamp(u.z + Math.cos(u.panic) * 3.2 * dt, -HALF_L, HALF_L);
      u.face = u.panic;
      this.damage(u, 21 * dt, u.burnSrc || null, 'fire');
      if (u.alive && u.burning <= 0) { u.morale -= 25; u.dest = null; }
      return;
    }
    // suppression & morale
    const calm = u.inBunker ? 2 : u.officerNear ? 1.5 : 1;
    u.sup = Math.max(0, u.sup - (8 + u.morale * 0.1) * calm * dt);
    if (u.sup < 8) u.morale += (u.baseMorale - u.morale) * (u.officerNear ? 0.12 : 0.04) * dt;
    const thresh = 30 + Math.max(0, u.morale) * 0.5;
    if (!u.pinned && u.sup > thresh) { u.pinned = true; u.pinT = this.rr(1.5, 3.5); if (!u.def.fearless) u.morale -= 2; }
    if (u.pinned) {
      u.pinT -= dt; if (!u.def.fearless) u.morale -= 0.8 * dt;
      if (u.pinT <= 0 && u.sup < thresh * 0.55) u.pinned = false;
    }
    if (!u.routing && u.morale < 6 && !u.def.fearless && !u.inBunker) {
      u.routing = true; u.pinned = false; u.task = null; u.target = null;
      if (u.side === 'us') this.msg(`${this.label(u)} has broken and is running!`, 'bad');
    }
    if (u.routing) {
      u.moving = true;
      const tz = u.side === 'us' ? HALF_L + 4 : -HALF_L - 4;
      this.step(u, u.x, tz, u.def.speed * (u.side === 'us' ? 1.2 : 1.6), dt);
      if (Math.abs(u.z) > HALF_L + 2.5) {
        u.alive = false; u.gone = true;
        if (u.side === 'us') { this.losses++; this.ev('gone', { id: u.id }); } else this.ev('gone', { id: u.id });
      }
      return;
    }
    if (u.inWire && u.side === 'de') { this.damage(u, 6 * dt, null, 'blast'); if (!u.alive) return; }

    if (u.side === 'us') this.aiUS(u, dt); else this.aiDE(u, dt);
    if (!u.alive) return;

    // weapon handling
    const w = u.w;
    if (!w) return;
    if (u.moving) { if (w.setup) u.setupT = w.setup; u.burstLeft = 0; u.cd = Math.max(u.cd, 0.35); return; }
    if (u.pinned) { u.burstLeft = 0; return; }
    if (u.setupT > 0) { u.setupT -= dt; return; }
    u.acqT -= dt;
    if (u.acqT <= 0 || (u.target && !u.target.alive)) { u.acqT = 0.4; u.target = this.acquire(u, w); }
    const t = u.target;
    if (t) {
      u.face = Math.atan2(t.x - u.x, t.z - u.z);
      if (u.grenades > 0 && u.cd <= 0 && t.type !== 'struct') {
        const d = dist(u, t);
        if (d > 5 && d < 13 && this.r() < 0.3 && !(u.side === 'us' && this.holdT > 0)) { this.throwGrenade(u, t); u.cd = 2.6; return; }
      }
    }
    this.trigger(u, u, w, t, dt);
  }

  aiUS(u, dt) {
    u.moving = false;
    if (u.def.medic) {
      const rate = 2.4 * (1 + u.rank * 0.25) * dt;
      for (const o of this.units) {
        if (!o.alive || o.side !== 'us' || o.type !== 'inf' || o.air > 0 || o.hp >= o.maxHp) continue;
        if (dist(u, o) < 6.5) { o.hp = Math.min(o.maxHp, o.hp + rate); u.healed = (u.healed || 0) + rate; if (u.healed > 40) { u.healed = 0; this.gainXp(u, 3); } }
      }
    }
    if (u.task && u.task.type === 'build') {
      const s = u.task.s;
      if (!s.alive || s.built) u.task = null;
      else if (Math.abs(u.x - s.x) > s.hw + 1.2 || Math.abs(u.z - (s.z + s.hd + 0.6)) > 1.6) u.dest = { x: clamp(u.x, s.x - s.hw, s.x + s.hw), z: s.z + s.hd + 0.6 };
      else if (!u.pinned) {
        u.dest = null; u.working = true;
        s.progress += dt / (s.def.time * (1 - u.rank * 0.08));
        if (s.progress >= 1) {
          s.built = true; s.progress = 1; s.worker = null; u.task = null; u.working = false;
          this.msg(`${s.def.name} completed.`, 'us'); this.ev('built', { id: s.id, x: s.x, z: s.z }); this.gainXp(u, 4);
        }
      }
    } else u.working = false;
    if (u.dest && !u.pinned) {
      u.moving = true;
      if (this.step(u, u.dest.x, u.dest.z, this.infSpeed(u), dt)) { u.dest = null; u.face = Math.PI; }
    }
    if (u.working) u.moving = true; // busy: don't shoot
  }

  aiDE(u, dt) {
    const def = u.def;
    const hasT = u.target && u.target.alive;
    let move = true, tx = u.laneX, tz = u.z + 8;
    if (def.officer) {
      u.callT -= dt;
      if (u.callT <= 0 && !u.pinned) {
        u.callT = this.rr(28, 40);
        this.msg('A German officer waves up reinforcements.', 'warn');
        for (let i = 0; i < 2; i++) this.spawnEnemy(this.wave >= 8 && this.r() < 0.4 ? 'pzgren' : 'wehr', clamp(u.x + this.rr(-6, 6), -HALF_W + 2, HALF_W - 2));
      }
    }
    if (def.support) {
      if (hasT && dist(u, u.target) < (def.deploy || u.w.range)) move = false;
    } else if (def.aggressive) {
      const s = hasT ? u.target : u.seek && u.seek.alive ? u.seek : null;
      if (s) { tx = s.x; tz = s.z; if (hasT && dist(u, s) < u.w.range * 0.55) move = false; }
    } else {
      u.boundT -= dt;
      if (hasT) {
        if (u.halted) {
          move = false;
          if (u.coverDest) { if (this.step(u, u.coverDest.x, u.coverDest.z, this.infSpeed(u), dt)) u.coverDest = null; u.moving = true; if (u.z > HALF_L) this.breach(u); return; }
          if (u.boundT <= 0) { u.halted = false; u.boundT = this.rr(1.5, 4); }
        } else if (u.boundT <= 0) {
          u.halted = true; u.boundT = this.rr(3, 7); move = false; u.coverDest = null;
          let bd = 4.5;
          for (const p of this.props) {
            const d = Math.hypot(p.x - u.x, p.z - u.z);
            if (d < bd && p.z > u.z - 1.5) { bd = d; u.coverDest = p.kind === 'crater' ? { x: p.x, z: p.z } : { x: p.x, z: p.z - p.r - 0.7 }; }
          }
        }
      } else { u.halted = false; u.coverDest = null; }
    }
    if (u.pinned) move = false;
    u.moving = move;
    if (move) {
      if (this.r() < dt * 0.05) u.laneX = clamp(u.laneX + this.rr(-7, 7), -HALF_W + 1.5, HALF_W - 1.5);
      this.step(u, tx, tz, this.infSpeed(u), dt);
    }
    if (u.z > HALF_L) this.breach(u);
  }
  breach(u) {
    u.alive = false; u.gone = true; this.breaches++;
    this.ev('gone', { id: u.id }); this.ev('breach', { x: u.x });
    this.msg(`${u.def.name} broke through your line! (${this.breaches}/${BREACH_LIMIT})`, 'bad');
    if (this.breaches >= BREACH_LIMIT) this.endGame('The Germans have broken through. The line is lost.');
  }

  // ---------- vehicles
  updateVeh(u, dt) {
    u.flashT -= dt;
    let move = false, speed = u.def.speed;
    const main = u.weapons[0];
    if (u.side === 'us') {
      if (u.dest) { move = true; if (this.drive(u, u.dest.x, u.dest.z, speed, dt)) { u.dest = null; move = false; } }
    } else {
      move = true;
      const hasT = main.target && main.target.alive;
      if (!u.def.rusher) {
        u.boundT -= dt;
        if (u.halted) { move = false; if (u.boundT <= 0 || !hasT) { u.halted = false; u.boundT = this.rr(4, 8); } }
        else if (hasT && u.boundT <= 0) { u.halted = true; u.boundT = this.rr(5, 9); move = false; }
        if (u.cargo > 0 && u.z > u.unloadZ) {
          for (let i = 0; i < u.cargo; i++) this.spawnEnemy(this.r() < 0.5 ? 'pzgren' : 'wehr', u.x + this.rr(-2.5, 2.5), u.z - 2 + this.rr(-1.5, 1.5));
          u.cargo = 0; this.msg('A halftrack unloads its squad.', 'warn');
        }
      }
      if (move) this.drive(u, u.laneX, u.z + 10, speed, dt);
      if (u.z > HALF_L) { this.breach(u); return; }
    }
    u.moving = move;
    for (const st of u.weapons) {
      const w = st.w;
      st.acqT -= dt;
      if (st.acqT <= 0 || (st.target && !st.target.alive)) { st.acqT = 0.5; st.target = this.acquire(u, w); }
      if (st === main && st.target) u.aim = Math.atan2(st.target.x - u.x, st.target.z - u.z);
      if (u.def.model === 'atgun' && u.moving) { st.cd = Math.max(st.cd, 2); continue; }
      this.trigger(u, st, w, st.target, dt);
    }
    if (!main.target) u.aim = u.face;
    if (u.def.model === 'atgun' && main.target && !u.moving) u.face = u.aim;
  }

  // ---------- waves
  budgetFor(n) { return 2.5 + n * 1.0 + this.r() * (2 + n * 0.15); }
  startWave(taunt) {
    const n = ++this.wave;
    this.waveT = WAVE_INTERVAL + this.rr(-3, 4);
    if (!taunt) this.addTP(n <= 5 ? 2 : 1, 'wave');
    for (const u of this.units) {
      if (!u.alive || u.side !== 'us' || u.type !== 'inf') continue;
      this.gainXp(u, 1);
      if (u.def.officer && this.r() < 0.07 + u.xp * 0.002) { this.msg(`${this.label(u)} talks HQ out of more support. +1 TP`, 'good'); this.addTP(1, 'officer', u.x, u.z); }
    }
    let budget = this.budgetFor(n);
    const blitzOK = BLITZES.filter((b) => b.min <= n);
    let blitz = null;
    if (blitzOK.length && n - this.lastBlitz > 3 && this.r() < 0.075) blitz = this.pick(blitzOK);
    this.ev('wave', { n, blitz: blitz ? blitz.name : null });
    const list = [];
    if (blitz) {
      this.lastBlitz = n; budget *= blitz.mult * (n < 25 ? 0.8 : 1);
      this.msg(`BLITZ! ${blitz.name}!`, 'blitz');
      this.addTP(3, 'blitz');
      let guard = 0;
      while (budget >= 1 && guard++ < 60) { const k = this.pick(blitz.mix); list.push(k); budget -= ENEMIES[k].cost; }
      if (blitz.arty) for (let i = 0; i < blitz.arty; i++) this.after(4 + i * 7, () => this.enemyArty(true));
    } else {
      let guard = 0;
      while (budget >= 1 && guard++ < 80) {
        const opts = []; let tot = 0;
        for (const k in ENEMIES) {
          const e = ENEMIES[k];
          if (e.min > n || e.cost > budget + 0.5) continue;
          let wt = e.w;
          if (k === 'volks') wt *= Math.max(0.25, 1 - n / 22);
          if (e.vehicle && e.armor >= 2) wt *= Math.min(1.6, 0.5 + (n - e.min) / 25);
          opts.push([k, wt]); tot += wt;
        }
        if (!opts.length) break;
        let x = this.r() * tot, k = opts[0][0];
        for (const o of opts) { x -= o[1]; if (x <= 0) { k = o[0]; break; } }
        list.push(k); budget -= ENEMIES[k].cost;
      }
    }
    const alive = this.units.filter((u) => u.alive && u.side === 'de').length;
    const room = Math.max(3, 90 - alive);
    list.slice(0, room).forEach((k, i) => this.after(i * this.rr(0.25, 0.9), () => this.spawnEnemy(k)));
    // enemy fire support against exposed positions
    if (n >= 6) {
      const exposed = this.units.filter((u) => u.alive && u.side === 'us' && !u.underNet && !u.inBunker).length;
      if (exposed > 6 && this.r() < Math.min(0.4, 0.07 + 0.035 * (exposed - 6))) {
        this.after(this.rr(4, 14), () => (this.r() < 0.6 ? this.enemyArty() : this.enemyAir()));
      }
    }
  }
  spawnEnemy(kind, x, z) {
    if (this.over) return;
    const def = ENEMIES[kind];
    let u;
    if (def.vehicle) {
      u = this.makeVeh('de', kind, def, x ?? this.rr(-HALF_W + 4, HALF_W - 4), z ?? -HALF_L - 3);
    } else {
      let sx = x ?? this.rr(-HALF_W + 2, HALF_W - 2), sz = z ?? -HALF_L - this.rr(0.5, 3.5);
      if (x === undefined && def.flanker) { sx = (this.r() < 0.5 ? -1 : 1) * (HALF_W - 0.5); sz = this.rr(-6, 16); }
      if (x === undefined && def.airdrop) { sx = this.rr(-HALF_W + 4, HALF_W - 4); sz = this.rr(-12, 10); }
      u = this.makeInf('de', kind, def, sx, sz);
      if (x === undefined && def.airdrop) u.air = 26;
      u.laneX = clamp(sx + this.rr(-6, 6), -HALF_W + 1.5, HALF_W - 1.5);
    }
    const bonus = Math.min(28, this.wave * 0.55);
    u.skill = Math.min(95, u.skill + bonus);
    if (u.type === 'inf') { u.baseMorale = Math.min(100, u.baseMorale + bonus * 0.5); u.morale = u.baseMorale; }
    this.units.push(u);
    return u;
  }
  exposedTarget() {
    const ex = this.units.filter((u) => u.alive && u.side === 'us' && !u.underNet && u.air <= 0);
    return ex.length ? this.pick(ex) : null;
  }
  enemyArty(force) {
    if (this.over) return;
    const t = this.exposedTarget();
    if (!t) { if (force) this.msg('German guns search for your positions and find nothing.', 'good'); return; }
    const cx = t.x, cz = t.z;
    this.msg('INCOMING! German artillery!', 'warn'); this.ev('warn', { kind: 'arty', x: cx, z: cz });
    for (let i = 0; i < 7; i++) this.after(3.2 + i * this.rr(0.4, 0.9), () => {
      const a = this.r() * 6.283, m = Math.sqrt(this.r()) * 8;
      this.fallShell(cx + Math.cos(a) * m, cz + Math.sin(a) * m, [50, 150], 4.5, null, false);
    });
  }
  enemyAir() {
    if (this.over) return;
    const t = this.exposedTarget(); if (!t) return;
    const radar = this.structs.some((s) => s.alive && s.built && s.kind === 'radar');
    if (this.airSupT > 0 || (radar && this.r() < 0.65)) {
      this.msg(this.airSupT > 0 ? 'Our fighters chase off a Stuka.' : 'Radar warning — fighters intercept a Stuka.', 'good');
      return;
    }
    this.msg('STUKA! Take cover!', 'warn'); this.ev('warn', { kind: 'air' });
    this.ev('plane', { side: 'de', z: t.z, kind: 'stuka' });
    for (let i = 0; i < 3; i++) this.after(1.9 + i * 0.25, () => this.fallShell(clamp(t.x + (i - 1) * 6 + this.rr(-2, 2), -HALF_W, HALF_W), t.z + this.rr(-2.5, 2.5), [150, 400], 5.5, null, true, 0.6));
  }
  fallShell(x, z, dmg, blast, src, heavy, T = 0.8) {
    this.shells.push({ id: this.nextId++, kind: 'arty', x0: x, z0: z, x, z, y: 40, tx: x, tz: z, t: 0, T, src, dmg, blast, heavy });
    this.ev('whistle', {});
  }

  // ---------- radio
  updateCalls(dt) {
    for (let i = this.calls.length - 1; i >= 0; i--) {
      const c = this.calls[i];
      if (!c.by.alive || c.by.routing) { this.calls.splice(i, 1); this.msg(`The call for ${c.def.name} never got through.`, 'bad'); continue; }
      if (!c.by.moving && !c.by.pinned) c.t += dt;
      if (c.t >= c.total) {
        this.calls.splice(i, 1);
        this.gainXp(c.by, 4);
        this.execSupport(c);
      }
    }
  }
  execSupport(c) {
    const { x, z } = c;
    switch (c.kind) {
      case 'arty':
        this.msg('Fire mission: shot, over.', 'radio');
        for (let i = 0; i < 6; i++) this.after(1.5 + i * this.rr(0.35, 0.7), () => { const a = this.r() * 6.283, m = Math.sqrt(this.r()) * 6; this.fallShell(x + Math.cos(a) * m, z + Math.sin(a) * m, [60, 170], 4.6, c.by, false); });
        break;
      case 'heavy':
        this.msg('155s on the way. Heads down!', 'radio');
        for (let i = 0; i < 10; i++) this.after(2 + i * this.rr(0.3, 0.7), () => { const a = this.r() * 6.283, m = Math.sqrt(this.r()) * 9; this.fallShell(x + Math.cos(a) * m, z + Math.sin(a) * m, [130, 340], 6.2, c.by, true); });
        break;
      case 'strafe':
        this.msg('Thunderbolt rolling in.', 'radio');
        this.ev('plane', { side: 'us', z, kind: 'fighter' });
        for (let i = 0; i < 24; i++) this.after(1.3 + i * 0.05, () => this.explode(-HALF_W + (i + 0.5) * (2 * HALF_W / 24), z + this.rr(-1.6, 1.6), 2.3, [45, 120], c.by, { noCrater: true }));
        break;
      case 'bombs':
        this.msg('Bombs away!', 'radio');
        this.ev('plane', { side: 'us', z, kind: 'bomber' });
        for (let i = 0; i < 5; i++) this.after(1.5 + i * 0.22, () => this.fallShell(-18 + i * 9 + this.rr(-2, 2), z + this.rr(-2, 2), [220, 560], 6.5, c.by, true, 0.7));
        break;
      case 'airsup':
        this.airSupT = 180; this.msg('Fighter cover is on station for three minutes.', 'radio');
        break;
      case 'sitrep':
        if (this.r() < 0.1) { this.msg('HQ likes what it hears. +5 TP!', 'good'); this.addTP(5, 'sitrep', c.by.x, c.by.z); }
        else this.msg(this.pick(['HQ: "Hold your position."', 'HQ: "Nothing to spare. Out."', 'HQ acknowledges. Nothing more.']), 'radio');
        break;
    }
  }

  // ---------- engineers
  assignEngineers() {
    for (const s of this.structs) {
      if (!s.alive || s.built) continue;
      if (s.worker && s.worker.alive && s.worker.task && s.worker.task.s === s) continue;
      s.worker = null;
      let best = null, bd = 1e9;
      for (const u of this.units) {
        if (!u.alive || u.side !== 'us' || !u.def.engineer || u.task || u.routing || u.air > 0) continue;
        if (u.manualT && u.manualT > this.time) continue;
        const d = dist(u, s); if (d < bd) { bd = d; best = u; }
      }
      if (best) { best.task = { type: 'build', s }; s.worker = best; }
    }
  }

  // ---------- crates
  updateCrates(dt) {
    this.crateT -= dt;
    if (this.crateT <= 0) {
      this.crateT = this.rr(80, 140);
      this.crates.push({ id: this.nextId++, x: this.rr(-HALF_W + 5, HALF_W - 5), z: this.rr(-8, 18), y: 30, ttl: 55 });
      this.msg('Supply drop! Get a man to that crate before the Germans do.', 'info');
    }
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      if (c.y > 0) { c.y = Math.max(0, c.y - 5 * dt); continue; }
      c.ttl -= dt;
      let taker = null;
      for (const u of this.units) if (u.alive && u.type === 'inf' && u.air <= 0 && !u.routing && Math.hypot(u.x - c.x, u.z - c.z) < 1.5) { taker = u; break; }
      if (taker) { this.crates.splice(i, 1); this.ev('crateGone', { id: c.id }); this.openCrate(taker); }
      else if (c.ttl <= 0) { this.crates.splice(i, 1); this.ev('crateGone', { id: c.id }); }
    }
  }
  openCrate(u) {
    if (u.side === 'de') {
      this.msg('The Germans seized the supply crate — more of them are coming.', 'bad');
      let b = this.budgetFor(this.wave) * 0.6;
      while (b >= 1) { const k = this.wave >= 6 && this.r() < 0.3 ? 'ss' : 'wehr'; b -= ENEMIES[k].cost; this.spawnEnemy(k); }
      return;
    }
    const x = this.r();
    const who = this.label(u);
    if (x < 0.25) { this.msg(`${who} opens the crate: radio batteries. +2 TP`, 'good'); this.addTP(2, 'crate', u.x, u.z); }
    else if (x < 0.33) { this.msg(`${who} opens the crate: HQ dispatches. +4 TP!`, 'good'); this.addTP(4, 'crate', u.x, u.z); }
    else if (x < 0.48) {
      const n = this.makeInf('us', 'rifleman', ALLIES.rifleman, u.x + 1, u.z + 0.5); this.units.push(n);
      this.msg(`A lost GI was sheltering by the crate. ${this.label(n)} joins you.`, 'good');
    } else if (x < 0.63) {
      for (const o of this.units) if (o.alive && o.side === 'us' && o.type === 'inf') o.hp = o.maxHp;
      this.msg(`${who} opens the crate: plasma and bandages. Everyone patched up.`, 'good');
    } else if (x < 0.75) { u.skill = Math.min(100, u.skill + 10); this.msg(`${who} finds a new rifle sight. +10 rifle skill.`, 'good'); }
    else if (x < 0.85) {
      for (const o of this.units) if (o.alive && o.side === 'us' && o.type === 'inf') { o.baseMorale = Math.min(100, o.baseMorale + 8); o.morale = Math.min(100, o.morale + 25); }
      this.msg(`${who} opens the crate: mail from home. Morale lifts.`, 'good');
    } else if (x < 0.92) { u.maxHp += 50; u.hp += 50; this.msg(`${who} straps on a flak vest. +50 health.`, 'good'); }
    else this.msg(`${who} opens the crate: spam. Just spam.`, 'info');
    this.ev('float', { x: u.x, z: u.z, text: 'CRATE', color: '#ffd76a' });
  }

  // ---------- shells
  updateShells(dt) {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t += dt; const k = Math.min(1, s.t / s.T);
      if (s.kind === 'arty') s.y = 40 * (1 - k);
      else {
        if (s.direct && s.direct.alive) { s.tx = s.direct.x; s.tz = s.direct.z; }
        s.x = s.x0 + (s.tx - s.x0) * k; s.z = s.z0 + (s.tz - s.z0) * k;
        const arc = s.kind === 'mortar' ? 16 : s.kind === 'grenade' ? 3.5 : 0;
        s.y = 1.4 * (1 - k) + arc * 4 * k * (1 - k) + 0.3;
      }
      if (k >= 1) {
        this.shells.splice(i, 1);
        const o = { direct: s.direct && s.direct.alive ? s.direct : null, heavy: s.heavy };
        if (s.kind === 'grenade') o.noCrater = true;
        this.explode(s.tx, s.tz, s.blast, s.dmg, s.src, o);
      }
    }
  }

  // ---------- main update
  update(dt) {
    if (this.over) return;
    this.time += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].t <= this.time) { const f = this.timers[i].fn; this.timers.splice(i, 1); f(); }
    this.waveT -= dt; if (this.waveT <= 0) this.startWave(false);
    if (this.over) return;
    this.holdT -= dt; this.airSupT -= dt;
    if (this.focus) { this.focusT -= dt; if (this.focusT <= 0 || !this.focus.alive) this.focus = null; }
    this.zoneT -= dt; if (this.zoneT <= 0) { this.zoneT = 0.3; this.updateZones(); }
    this.detT -= dt;
    if (this.detT <= 0) {
      this.detT = 0.45;
      const us = this.units.filter((u) => u.alive && u.side === 'us' && u.air <= 0);
      for (const e of this.units) {
        if (!e.alive || e.side !== 'de' || e.type !== 'inf') continue;
        if (e.def.camo) {
          e.revealed = e.revealT > 0;
          if (!e.revealed) for (const u of us) if (dist(u, e) < (u.def.detect || 7.5)) { e.revealed = true; break; }
        }
        if (e.def.aggressive) {
          let bd = e.def.flanker ? 70 : 26; e.seek = null;
          for (const u of us) { const d = dist(u, e); if (d < bd) { bd = d; e.seek = u; } }
        }
      }
      // mines
      for (const s of this.structs) {
        if (!s.alive || !s.built || s.kind !== 'mines') continue;
        for (const m of s.mines) {
          if (!m.live) continue;
          for (const e of this.units) if (e.alive && e.side === 'de' && e.air <= 0 && Math.hypot(e.x - m.x, e.z - m.z) < 1.0 + e.r) { m.target = e; this.triggerMines(s, false, m); break; }
        }
      }
    }
    this.engT -= dt; if (this.engT <= 0) { this.engT = 1; this.assignEngineers(); }
    this.updateCalls(dt);
    this.updateCrates(dt);
    for (const u of this.units) { if (!u.alive) continue; if (u.type === 'inf') this.updateInf(u, dt); else this.updateVeh(u, dt); }
    this.separate();
    this.updateShells(dt);
    // remove the dead
    let men = 0;
    for (let i = this.units.length - 1; i >= 0; i--) { const u = this.units[i]; if (!u.alive) this.units.splice(i, 1); else if (u.side === 'us' && !u.routing) men++; }
    for (let i = this.structs.length - 1; i >= 0; i--) if (!this.structs[i].alive) this.structs.splice(i, 1);
    // old wrecks rust away
    for (let i = this.props.length - 1; i >= 0; i--) { const p = this.props[i]; if (p.kind === 'wreck' && this.time - p.born > 150) { this.props.splice(i, 1); this.ev('wreckGone', { unitId: p.unitId }); } }
    if (men === 0) { this.noMenT += dt; if (this.noMenT > 10) this.endGame('Every man on the line is dead or gone.'); } else this.noMenT = 0;
  }
  separate() {
    const U = this.units, n = U.length;
    for (let i = 0; i < n; i++) {
      const a = U[i]; if (!a.alive || a.air > 0) continue;
      for (let j = i + 1; j < n; j++) {
        const b = U[j]; if (!b.alive || b.air > 0) continue;
        const min = a.r + b.r; const dx = b.x - a.x, dz = b.z - a.z;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz); if (d >= min) continue;
        const ov = (min - d) * 0.5; let nx = 1, nz = 0;
        if (d > 0.001) { nx = dx / d; nz = dz / d; } else { const an = this.r() * 6.283; nx = Math.cos(an); nz = Math.sin(an); }
        const av = a.type === 'veh', bv = b.type === 'veh';
        if (av === bv) { a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov; }
        else if (av) { b.x += nx * ov * 2; b.z += nz * ov * 2; } else { a.x -= nx * ov * 2; a.z -= nz * ov * 2; }
      }
      for (const p of this.props) {
        if (p.kind === 'crater') continue;
        const min = a.r + p.r * (p.kind === 'tree' ? 0.7 : 0.85); const dx = a.x - p.x, dz = a.z - p.z;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz); if (d >= min || d < 0.001) continue;
        a.x += (dx / d) * (min - d); a.z += (dz / d) * (min - d);
      }
      if (a.side === 'us') { a.x = clamp(a.x, -HALF_W, HALF_W); if (!a.routing) a.z = clamp(a.z, -HALF_L, HALF_L + 3); }
      else a.x = clamp(a.x, -HALF_W, HALF_W);
    }
  }
  endGame(reason) {
    if (this.over) return;
    this.over = true; this.overReason = reason;
    this.score = this.kills * 10 + this.wave * 25;
    this.msg(reason, 'bad');
    this.ev('over', { reason });
  }
}
