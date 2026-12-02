// Headless soak + balance test with a simple scripted commander.
import { Sim } from '../src/sim.js';
import { ALLIES, HALF_W } from '../src/data.js';

function run(seed, style, verbose) {
  const sim = new Sim({ seed });
  const dt = 1 / 30; let bought = 0; let t = 0;
  const plan = style === 'rifles' ? ['rifleman'] :
    ['rifleman', 'gunner', 'rifleman', 'officer', 'medic', 'rifleman', 'engineer', 'gunner', 'rifleman', 'sniper', 'signaler', 'bazooka', 'rifleman', 'specops', 'gunner', 'rifleman', 'atgun', 'rifleman', 'mortar', 'rifleman', 'bazooka', 'gunner', 'tank'];
  let built = 0;
  while (!sim.over && sim.time < 3600) {
    sim.update(dt); sim.events.length = 0; t += dt;
    if (t > 1) {
      t = 0;
      const k = plan[bought % plan.length];
      if (style !== 'none' && sim.tp >= ALLIES[k].cost + (style === 'full' && sim.wave > 12 ? 4 : 0)) {
        const e = sim.deploy(k, (sim.r() * 2 - 1) * (HALF_W - 6), 14 + sim.r() * 8);
        if (!e) bought++;
      }
      if (style === 'full') {
        if (sim.hasRole('engineer') && sim.tp >= 2 && built < 14 && sim.r() < 0.1) { const kinds = ['sandbag', 'trench', 'sandbag', 'wire', 'mines', 'bunker', 'trench', 'camnet']; const kk = kinds[built % kinds.length]; if (!sim.build(kk, (sim.r() * 2 - 1) * 18, kk === 'wire' || kk === 'mines' ? 2 + sim.r() * 6 : 13 + sim.r() * 6)) built++; }
        if (sim.hasRole('signaler') && sim.tp >= 6 && sim.r() < 0.15) {
          const de = sim.units.filter((u) => u.side === 'de' && u.z < 5);
          if (de.length > 6) { const c = de[Math.floor(sim.r() * de.length)]; sim.callSupport(sim.r() < 0.5 ? 'arty' : 'strafe', c.x, c.z + 4); }
        }
      }
    }
  }
  const us = sim.units.filter((u) => u.side === 'us');
  const r = { seed, style, wave: sim.wave, time: Math.round(sim.time), kills: sim.kills, losses: sim.losses, breaches: sim.breaches, men: us.length, tp: sim.tp, reason: sim.overReason, best: sim.best };
  if (verbose) console.log(sim.log.slice(-25).map((l) => `${l.t.toFixed(0)} ${l.text}`).join('\n'));
  return r;
}
const style = process.argv[2] || 'full';
const out = [];
for (let s = 1; s <= (+process.argv[3] || 8); s++) out.push(run(s * 7919, style, process.argv[4] === 'v'));
for (const r of out) console.log(JSON.stringify(r));
console.log('avg wave', (out.reduce((a, r) => a + r.wave, 0) / out.length).toFixed(1));
