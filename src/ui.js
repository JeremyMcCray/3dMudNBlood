// DOM HUD: command menu, roster, soldier card, log, banners.
import { ALLIES, UNIT_MENU, GEAR, GEAR_MENU, STRUCTS, STRUCT_MENU, SUPPORT, SUPPORT_MENU, ORDERS, ORDER_MENU, WEAPONS, RANKS, BREACH_LIMIT } from './data.js';
import { rankName } from './sim.js';

const $ = (id) => document.getElementById(id);
const TABS = [
  { id: 'units', name: 'MEN', list: UNIT_MENU, data: ALLIES },
  { id: 'build', name: 'BUILD', list: STRUCT_MENU, data: STRUCTS, req: 'engineer', reqText: 'Constructions need a living Engineer.' },
  { id: 'support', name: 'RADIO', list: SUPPORT_MENU, data: SUPPORT, req: 'signaler', reqText: 'Radio support needs a living Signaler.' },
  { id: 'orders', name: 'ORDERS', list: ORDER_MENU, data: ORDERS },
  { id: 'gear', name: 'GEAR', list: GEAR_MENU, data: GEAR },
];
const ABBR = { frenchie: 'FR', rifleman: 'RFL', officer: 'OFF', medic: 'MED', engineer: 'ENG', signaler: 'SIG', gunner: 'MG', bazooka: 'BAZ', flamer: 'FLM', specops: 'SPC', scout: 'SCT', sniper: 'SNP', mortar: 'MOR', para: 'PARA', atgun: 'AT', jeep: 'JEEP', tank: 'TANK' };

export class UI {
  constructor(game) {
    this.game = game; this.tab = 'units'; this.hover = null; this.floats = []; this.hintT = 0; this.descKey = null;
    const tabs = $('tabs');
    TABS.forEach((t, i) => {
      const b = document.createElement('button'); b.innerHTML = `${t.name}<small>${i + 1}</small>`; b.dataset.tab = t.id;
      b.onclick = () => { this.setTab(t.id); game.sound.play('click'); };
      tabs.appendChild(b);
    });
    $('items').addEventListener('click', (e) => { const it = e.target.closest('.it'); if (it) game.menuPick(this.tab, it.dataset.k); });
    $('items').addEventListener('mouseover', (e) => { const it = e.target.closest('.it'); if (it) { this.descKey = it.dataset.k; this.showDesc(); } });
    // roster rows are re-rendered several times a second, so act on mousedown rather than click
    $('r-list').addEventListener('mousedown', (e) => {
      const r = e.target.closest('.r'); if (!r) return;
      const id = +r.dataset.id, now = performance.now();
      if (this.lastRow === id && now - this.lastRowT < 350) game.focusCamera(id); else game.selectId(id, e.shiftKey);
      this.lastRow = id; this.lastRowT = now;
    });
    let pips = ''; for (let i = 0; i < BREACH_LIMIT; i++) pips += '<i></i>'; $('s-line').innerHTML = pips;
    this.setTab('units');
  }
  reset() { $('log').innerHTML = ''; $('floats').innerHTML = ''; this.floats = []; this.hover = null; $('card').classList.add('hidden'); this.setTab('units'); }

  setTab(id) {
    this.tab = id; this.descKey = null;
    for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === id);
    const t = TABS.find((q) => q.id === id);
    $('items').innerHTML = t.list.map((k) => {
      const d = t.data[k];
      return `<div class="it" data-k="${k}"><span class="n">${d.name}</span><span class="c">${d.cost ? d.cost + '<small> TP</small>' : '<small>FREE</small>'}</span></div>`;
    }).join('');
    $('desc').innerHTML = id === 'gear' ? 'Select a soldier, then pick his kit.' : 'Hover an item for details.';
    this.refreshMenu();
  }
  reason(tabId, k) {
    const s = this.game.sim; if (!s) return null;
    if (tabId === 'units') return s.canDeploy(k);
    if (tabId === 'build') return s.canBuild(k);
    if (tabId === 'support') return s.canCall(k);
    if (tabId === 'orders') return s.canOrder(k);
    if (tabId === 'gear') {
      const us = this.game.selectedUnits().filter((u) => u.type === 'inf');
      if (!us.length) return 'Select a soldier';
      let why = null; for (const u of us) { why = s.canGear(u, k); if (!why) return null; }
      return why;
    }
    return null;
  }
  refreshMenu() {
    const s = this.game.sim; if (!s) return;
    const t = TABS.find((q) => q.id === this.tab);
    const act = this.game.action;
    for (const el of $('items').children) {
      const why = this.reason(this.tab, el.dataset.k);
      el.classList.toggle('no', !!why); el.dataset.why = why || '';
      el.classList.toggle('act', !!act && act.tab === this.tab && act.kind === el.dataset.k);
    }
    const req = $('req');
    if (t.req && !s.hasRole(t.req)) { req.textContent = t.reqText; req.classList.remove('hidden'); } else req.classList.add('hidden');
    if (this.descKey) this.showDesc();
  }
  showDesc() {
    const t = TABS.find((q) => q.id === this.tab), d = t.data[this.descKey]; if (!d) return;
    const why = this.reason(this.tab, this.descKey);
    let extra = '';
    if (this.tab === 'units') {
      if (d.vehicle) extra = `<br>${d.hp} HP · ${d.weapons.map((w) => WEAPONS[w].name).join(' + ')}`;
      else extra = `<br>${d.hp} HP · rifle ${d.skill[0]}–${d.skill[1]} · morale ${d.morale[0]}–${d.morale[1]}${d.weapon ? ' · ' + WEAPONS[d.weapon].name : ''}`;
    }
    $('desc').innerHTML = `<b>${d.name.toUpperCase()}</b><br>${d.desc}${extra}${why ? `<br><span class="why">${why}</span>` : ''}`;
  }

  refresh(sim, sel) {
    $('s-wave').textContent = sim.wave; $('s-tp').textContent = sim.tp; $('s-kills').textContent = sim.kills; $('s-loss').textContent = sim.losses;
    const pips = $('s-line').children; for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('x', i < sim.breaches);
    const nx = $('s-next');
    if (sim.units.some((u) => u.alive && u.side === 'us' && u.def.scout)) {
      const left = Math.max(0, sim.waveT); nx.firstElementChild.style.width = `${Math.max(0, Math.min(100, 100 - left / 31 * 100))}%`; nx.lastElementChild.textContent = `${Math.ceil(left)}s`;
    } else { nx.firstElementChild.style.width = '0%'; nx.lastElementChild.textContent = 'no scout — unknown'; }
    this.refreshMenu();
    // roster
    const us = sim.units.filter((u) => u.side === 'us' && u.alive);
    $('r-count').textContent = us.length;
    $('r-list').innerHTML = us.map((u) => {
      const f = Math.max(0, Math.min(1, u.hp / u.maxHp));
      const cls = (sel.has(u.id) ? ' sel' : '') + (u.routing ? ' rout' : u.burning > 0 ? ' burn' : u.pinned ? ' pin' : '');
      const col = f > 0.6 ? 'var(--good)' : f > 0.3 ? 'var(--warn)' : 'var(--bad)';
      const st = u.routing ? ' ROUT' : u.burning > 0 ? ' FIRE' : u.pinned ? ' PIN' : u.working ? ' DIG' : sim.calls.some((c) => c.by === u) ? ' RADIO' : '';
      const nm = u.type === 'veh' ? u.def.name : `${rankName(u)} ${u.name}`;
      return `<div class="r${cls}" data-id="${u.id}"><span class="k">${ABBR[u.kind] || '?'}</span><span class="nm">${nm}<span class="st">${st}</span></span><span class="hp"><i style="width:${f * 100}%;background:${col}"></i></span></div>`;
    }).join('');
    // card
    const card = $('card'); const list = us.filter((u) => sel.has(u.id));
    if (!list.length) card.classList.add('hidden');
    else {
      card.classList.remove('hidden');
      if (list.length > 1) {
        const k = list.reduce((a, u) => a + u.kills, 0);
        card.innerHTML = `<h4>${list.length} SELECTED</h4><div class="sub">${k} kills between them</div><div class="tags">Click the field to move them.</div>`;
      } else {
        const u = list[0]; const bar = (v, max, col) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%;background:${col}"></i></div>`;
        const tags = [];
        if (u.routing) tags.push('ROUTING'); if (u.pinned) tags.push('PINNED'); if (u.burning > 0) tags.push('ON FIRE');
        if (u.inBunker) tags.push('In bunker'); else if (u.inTrench) tags.push('In trench'); if (u.underNet) tags.push('Under net');
        if (u.working) tags.push('Building'); if (sim.calls.some((c) => c.by === u)) tags.push('On the radio'); if (u.officerNear) tags.push('Officer near');
        if (u.grenades) tags.push(`${u.grenades}× frag`); if (u.ranger) tags.push('Ranger');
        if (u.type === 'veh') {
          card.innerHTML = `<h4>${u.def.name.toUpperCase()}</h4><div class="sub">${u.weapons.map((w) => w.w.name).join(' + ')}</div>
            <div class="row"><label>HULL</label>${bar(u.hp, u.maxHp, 'var(--good)')}<b>${Math.ceil(u.hp)}</b></div>
            <div class="row"><label>CREW</label>${bar(u.skill, 100, '#c9c5a6')}<b>${u.skill}</b></div>
            <div class="row"><label>KILLS</label><span>${u.kills}</span></div>`;
        } else {
          const next = u.rank < RANKS.length - 1 ? RANKS[u.rank + 1].xp : 100;
          card.innerHTML = `<h4>${rankName(u)}. ${u.name}</h4><div class="sub">${u.def.name} · ${u.w ? u.w.name : 'unarmed'}</div>
            <div class="row"><label>HEALTH</label>${bar(u.hp, u.maxHp, u.hp / u.maxHp > 0.6 ? 'var(--good)' : u.hp / u.maxHp > 0.3 ? 'var(--warn)' : 'var(--bad)')}<b>${Math.ceil(u.hp)}</b></div>
            <div class="row"><label>RIFLE</label>${bar(u.skill, 100, '#c9c5a6')}<b>${Math.round(u.skill)}</b></div>
            <div class="row"><label>MORALE</label>${bar(u.morale, 100, '#6aa9d8')}<b>${Math.max(0, Math.round(u.morale))}</b></div>
            <div class="row"><label>EXP</label>${bar(u.xp, next, 'var(--amber)')}<b>${Math.floor(u.xp)}/${next}</b></div>
            <div class="row"><label>KILLS</label><span>${u.kills}</span></div>
            <div class="tags">${tags.join(' · ')}</div>`;
        }
      }
    }
  }

  log(text, cls) {
    const l = $('log'); const d = document.createElement('div'); d.className = cls || ''; d.textContent = text; l.appendChild(d);
    while (l.children.length > 8) l.removeChild(l.firstChild);
  }
  banner(text, sub, cls) {
    const b = $('banner'); b.className = cls || ''; b.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    void b.offsetWidth; b.classList.add('show');
  }
  hint(text, err) {
    const h = $('hint');
    if (!text) { h.classList.add('hidden'); return; }
    h.textContent = text; h.classList.toggle('err', !!err); h.classList.remove('hidden');
    this.hintT = err ? 1.8 : 0;
  }
  float(x, z, text, color) {
    const el = document.createElement('span'); el.textContent = text; el.style.color = color; $('floats').appendChild(el);
    this.floats.push({ el, x, z, t: 0 });
  }
  frame(dt, view) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.t += dt;
      const p = view.project(f.x, 3.6 + f.t * 2.2, f.z);
      f.el.style.left = p.x + 'px'; f.el.style.top = p.y + 'px'; f.el.style.opacity = Math.max(0, 1 - f.t / 1.8);
      if (f.t > 1.8) { f.el.remove(); this.floats.splice(i, 1); }
    }
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) this.game.restoreHint(); }
    const tip = $('tip'); const h = this.hover;
    if (h && h.alive) {
      const p = view.project(h.x, h.air + (h.type === 'veh' ? 5 : 4.3), h.z);
      tip.classList.remove('hidden'); tip.classList.toggle('de', h.side === 'de');
      tip.style.left = Math.round(p.x + 12) + 'px'; tip.style.top = Math.round(p.y - 10) + 'px';
      tip.textContent = h.side === 'us' ? (h.type === 'veh' ? h.def.name : `${rankName(h)}. ${h.name} — ${h.def.name}`) : `${h.def.name}${h.w ? ' — ' + h.w.name : ''}`;
    } else tip.classList.add('hidden');
  }
}
