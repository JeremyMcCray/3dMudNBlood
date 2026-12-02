// Fuzz every player action and late-wave content looking for exceptions / NaNs.
import { Sim } from '../src/sim.js';
import { ALLIES, UNIT_MENU, STRUCT_MENU, SUPPORT_MENU, GEAR_MENU, ENEMIES, HALF_W, HALF_L } from '../src/data.js';
let total = 0;
for (let seed = 1; seed <= 24; seed++) {
  const sim = new Sim({ seed: seed * 104729 });
  sim.wave = (seed % 4) * 14;
  const r = sim.r; const dt = 1 / 30; let t = 0; const seen = new Set();
  while (!sim.over && sim.time < 900) {
    sim.update(dt); for (const e of sim.events) seen.add(e.type); sim.events.length = 0; t += dt;
    if (t > 0.5) {
      t = 0; sim.tp = Math.max(sim.tp, 12); sim.breaches = Math.min(sim.breaches, 5);
      const us = sim.units.filter((u) => u.side === 'us'); const de = sim.units.filter((u) => u.side === 'de');
      const x = (r() * 2 - 1) * HALF_W, z = (r() * 2 - 1) * HALF_L;
      const a = r();
      if (a < 0.12 && us.length < 40) sim.deploy(UNIT_MENU[Math.floor(r() * UNIT_MENU.length)], x, 5 + r() * 25);
      else if (a < 0.2) sim.build(STRUCT_MENU[Math.floor(r() * STRUCT_MENU.length)], x, z);
      else if (a < 0.28) sim.callSupport(SUPPORT_MENU[Math.floor(r() * SUPPORT_MENU.length)], x, z);
      else if (a < 0.4 && us.length) sim.gear(us[Math.floor(r() * us.length)].id, GEAR_MENU[Math.floor(r() * GEAR_MENU.length)]);
      else if (a < 0.5 && us.length) sim.move([us[Math.floor(r() * us.length)].id, us[Math.floor(r() * us.length)].id], x, z);
      else if (a < 0.55 && de.length) sim.order('focus', de[Math.floor(r() * de.length)].id);
      else if (a < 0.58) sim.order('hold');
      else if (a < 0.62 && us.length) sim.order('heroism', us[Math.floor(r() * us.length)].id);
      else if (a < 0.64) sim.order('taunt');
      else if (a < 0.7 && sim.crates.length && us.length) sim.move([us[0].id], sim.crates[0].x, sim.crates[0].z);
      else if (a < 0.74) { const ks = Object.keys(ENEMIES); sim.spawnEnemy(ks[Math.floor(r() * ks.length)]); }
      else if (a < 0.76) sim.enemyArty(true); else if (a < 0.78) sim.enemyAir();
      for (const u of sim.units) if (!Number.isFinite(u.x + u.z + u.hp + u.morale + u.sup + (u.face || 0))) throw new Error('NaN in unit ' + u.kind + ' ' + JSON.stringify({ x: u.x, z: u.z, hp: u.hp, m: u.morale, s: u.sup, f: u.face }));
    }
  }
  total += sim.time;
  if (seed % 6 === 0) console.log(seed, 'wave', sim.wave, 'kills', sim.kills, 'losses', sim.losses, 'over:', sim.overReason || '-', 'events:', [...seen].length);
}
console.log('fuzz ok, simulated seconds:', Math.round(total));
