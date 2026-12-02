// Game loop, input and glue between simulation, view, HUD and sound.
import { Sim } from './sim.js';
import { View } from './render.js';
import { UI } from './ui.js';
import { Sound } from './audio.js';
import { ALLIES, STRUCTS, SUPPORT, ORDERS, ORDER_KEYS, GEAR, HALF_W, HALF_L } from './data.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 30;

class Game {
  constructor() {
    this.canvas = $('c');
    this.view = new View(this.canvas);
    this.sound = new Sound();
    this.sim = null; this.sel = new Set(); this.action = null;
    this.paused = false; this.speed = 1; this.acc = 0; this.last = 0; this.uiT = 0; this.running = false;
    this.keys = new Set(); this.mouse = { x: 0, y: 0, in: false }; this.drag = null;
    this.ui = new UI(this);
    this.bind();
    // idle backdrop behind the title screen
    this.sim = new Sim(); this.view.reset(this.sim); this.demo = true;
    this.showBest();
    requestAnimationFrame((t) => this.loop(t));
    if (/[?&]auto/.test(location.search)) this.start();
  }
  best() { try { return JSON.parse(localStorage.getItem('mnb3d-best') || 'null'); } catch (e) { return null; } }
  showBest() { const b = this.best(); $('best-note').textContent = b ? `Your best: wave ${b.wave}, ${b.kills} kills, score ${b.score}.` : 'The original is famous for being unfair. So is this.'; }

  start() {
    this.sound.init();
    const m = /[?&]seed=(\d+)/.exec(location.search);
    this.sim = new Sim(m ? { seed: +m[1] } : {});
    this.view.reset(this.sim); this.ui.reset();
    this.sel.clear(); this.setAction(null); this.demo = false; this.helpOpen = false; this.running = true; this.paused = false; this.acc = 0;
    $('start').classList.add('hidden'); $('over').classList.add('hidden'); $('hud').classList.remove('hidden'); $('paused').classList.add('hidden');
    $('b-start').textContent = 'RESUME';
    this.view.resize();
    this.ui.refresh(this.sim, this.sel);
  }

  // ---------- selection & actions
  selectedUnits() { return this.sim ? this.sim.units.filter((u) => this.sel.has(u.id) && u.alive && u.side === 'us') : []; }
  selectId(id, add) {
    if (!add) this.sel.clear();
    if (add && this.sel.has(id)) this.sel.delete(id); else this.sel.add(id);
    this.sound.play('click'); this.ui.refresh(this.sim, this.sel);
  }
  focusCamera(id) { const u = this.sim.units.find((q) => q.id === id); if (u) { this.view.cam.tx = u.x; this.view.cam.tz = u.z; } }
  setAction(a) { this.action = a; this.restoreHint(); if (!a) this.view.setGhost(null); this.ui.refreshMenu(); }
  restoreHint() {
    const a = this.action;
    if (!a) { this.ui.hint(null); return; }
    const txt = { deploy: `Click the field to send in: ${a.name}`, build: `Click where the engineer should build: ${a.name}`, support: `Mark the target for: ${a.name}`, focus: 'Click the enemy to concentrate fire on', heroism: 'Click the man to inspire (Corporal or higher)' }[a.type];
    this.ui.hint(`${txt}   ·   Esc / right-click cancels`);
  }
  fail(err) { this.ui.hint(err, true); this.sound.play('error'); }

  menuPick(tab, k) {
    const s = this.sim; if (!s || s.over) return;
    const why = this.ui.reason(tab, k);
    if (why) { this.fail(why); return; }
    this.sound.play('click');
    if (tab === 'units') this.setAction({ type: 'deploy', tab, kind: k, name: ALLIES[k].name });
    else if (tab === 'build') this.setAction({ type: 'build', tab, kind: k, name: STRUCTS[k].name });
    else if (tab === 'support') {
      if (SUPPORT[k].target) this.setAction({ type: 'support', tab, kind: k, name: SUPPORT[k].name });
      else { const e = s.callSupport(k); if (e) this.fail(e); }
    } else if (tab === 'orders') {
      if (k === 'focus') this.setAction({ type: 'focus', tab, kind: k, name: ORDERS[k].name });
      else if (k === 'heroism') this.setAction({ type: 'heroism', tab, kind: k, name: ORDERS[k].name });
      else if (k === 'retreat') { if (this.confirmT && performance.now() - this.confirmT < 3000) s.order('retreat'); else { this.confirmT = performance.now(); this.ui.hint('Click Surrender again to end the battle.', true); } }
      else { const e = s.order(k); if (e) this.fail(e); }
    } else if (tab === 'gear') {
      let done = 0, err = null;
      for (const u of this.selectedUnits()) { const e = s.gear(u.id, k); if (e) err = e; else done++; }
      if (!done && err) this.fail(err);
    }
    this.ui.refresh(s, this.sel);
  }

  click(px, py, shift) {
    const s = this.sim, v = this.view; if (!s || s.over || this.demo) return;
    const g = v.groundAt(px, py); const a = this.action;
    if (a) {
      let err = null;
      if (a.type === 'focus') { const e = v.pickUnit(px, py, s, (u) => u.side === 'de'); err = e ? s.order('focus', e.id) : 'Click on an enemy'; }
      else if (a.type === 'heroism') { const e = v.pickUnit(px, py, s, (u) => u.side === 'us' && u.type === 'inf'); err = e ? s.order('heroism', e.id) : 'Click on one of your men'; }
      else if (!g || Math.abs(g.x) > HALF_W + 2 || Math.abs(g.z) > HALF_L + 2) err = 'Outside the battlefield';
      else if (a.type === 'deploy') err = s.deploy(a.kind, g.x, g.z);
      else if (a.type === 'build') err = s.build(a.kind, g.x, g.z);
      else if (a.type === 'support') err = s.callSupport(a.kind, g.x, g.z);
      if (err) this.fail(err);
      else { this.sound.play('click'); if (!(shift && (a.type === 'deploy' || a.type === 'build') && !this.ui.reason(a.tab, a.kind))) this.setAction(null); }
      this.ui.refresh(s, this.sel);
      return;
    }
    const u = v.pickUnit(px, py, s, (q) => q.side === 'us');
    if (u) { this.selectId(u.id, shift); return; }
    // left-click on open ground drops the selection (Shift keeps it, so a missed shift-click doesn't lose the group)
    if (!shift && this.sel.size) { this.sel.clear(); this.ui.refresh(s, this.sel); }
  }
  moveSel(g) {
    if (!g || !this.sel.size) return;
    const ids = [...this.sel]; if (!this.selectedUnits().length) return;
    const x = Math.max(-HALF_W, Math.min(HALF_W, g.x)), z = Math.max(-HALF_L, Math.min(HALF_L, g.z));
    this.sim.move(ids, x, z); this.view.addMarker(x, z, 0.9, 0x9fe870, 0.8); this.sound.play('click');
  }

  bind() {
    const c = this.canvas;
    window.addEventListener('resize', () => this.view.resize());
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('mousedown', (e) => { this.drag = { b: e.button, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, shift: e.shiftKey }; e.preventDefault(); });
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.in = e.target === c;
      const d = this.drag; if (!d) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.moved = true;
      if (d.b !== 0 && d.moved) { this.view.cam.yaw -= (e.clientX - d.lx) * 0.006; this.view.cam.pitch += (e.clientY - d.ly) * 0.005; }
      d.lx = e.clientX; d.ly = e.clientY;
      if (d.b === 0 && d.moved && !this.action) {
        const b = $('selbox'); b.classList.remove('hidden');
        b.style.left = Math.min(d.x, e.clientX) + 'px'; b.style.top = Math.min(d.y, e.clientY) + 'px';
        b.style.width = Math.abs(e.clientX - d.x) + 'px'; b.style.height = Math.abs(e.clientY - d.y) + 'px';
      }
    });
    window.addEventListener('mouseup', (e) => {
      const d = this.drag; if (!d) return; this.drag = null; $('selbox').classList.add('hidden');
      if (!this.running || this.demo) return;
      if (d.b === 0) {
        if (d.moved && !this.action) {
          const us = this.view.unitsInBox(d.x, d.y, e.clientX, e.clientY, this.sim);
          if (!e.shiftKey) this.sel.clear(); for (const u of us) this.sel.add(u.id);
          this.ui.refresh(this.sim, this.sel);
        } else this.click(e.clientX, e.clientY, e.shiftKey);
      } else if (d.b === 2 && !d.moved) {
        if (this.action) this.setAction(null); else this.moveSel(this.view.groundAt(e.clientX, e.clientY));
      }
    });
    c.addEventListener('dblclick', (e) => {
      if (!this.running || this.action) return;
      const u = this.view.pickUnit(e.clientX, e.clientY, this.sim, (q) => q.side === 'us');
      if (u) { this.sel.clear(); for (const q of this.sim.units) if (q.side === 'us' && q.kind === u.kind) this.sel.add(q.id); this.ui.refresh(this.sim, this.sel); }
    });
    c.addEventListener('wheel', (e) => { this.view.cam.dist *= e.deltaY > 0 ? 1.1 : 0.9; e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase(); this.keys.add(k);
      if (!this.running) { if ((k === 'enter') && !$('start').classList.contains('hidden')) this.start(); return; }
      if (k === 'escape') { if (!$('start').classList.contains('hidden')) this.toggleHelp(false); else if (this.action) this.setAction(null); else { this.sel.clear(); this.ui.refresh(this.sim, this.sel); } }
      else if (k === ' ' || k === 'p') { this.togglePause(); e.preventDefault(); }
      else if (k === 'f') this.toggleSpeed();
      else if (k === 'm') this.toggleSound();
      else if (k === 'h') this.toggleHelp();
      else if (ORDER_KEYS[k] && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!this.demo && !this.helpOpen) this.menuPick('orders', ORDER_KEYS[k]); }
      else if (k >= '1' && k <= '5') this.ui.setTab(['units', 'build', 'support', 'orders', 'gear'][+k - 1]);
      else if (k === 'tab') {
        e.preventDefault();
        const us = this.sim.units.filter((u) => u.side === 'us' && u.alive); if (!us.length) return;
        const cur = us.findIndex((u) => this.sel.has(u.id)); const n = us[(cur + (e.shiftKey ? us.length - 1 : 1)) % us.length];
        this.sel.clear(); this.sel.add(n.id); this.ui.refresh(this.sim, this.sel);
      } else if (k === 'a' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.sel.clear(); for (const u of this.sim.units) if (u.side === 'us' && u.type === 'inf') this.sel.add(u.id); this.ui.refresh(this.sim, this.sel); }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.drag = null; });
    $('b-start').onclick = () => { if (this.running && !this.sim.over) this.toggleHelp(false); else this.start(); };
    $('b-again').onclick = () => this.start();
    $('b-pause').onclick = () => this.togglePause();
    $('b-speed').onclick = () => this.toggleSpeed();
    $('b-sound').onclick = () => this.toggleSound();
    $('b-help').onclick = () => this.toggleHelp();
  }
  togglePause(v) { this.paused = v === undefined ? !this.paused : v; $('paused').classList.toggle('hidden', !this.paused); $('b-pause').classList.toggle('on', this.paused); }
  toggleSpeed() { this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1; $('b-speed').textContent = this.speed + '×'; $('b-speed').classList.toggle('on', this.speed > 1); }
  toggleSound() { this.sound.setMuted(!this.sound.muted); $('b-sound').classList.toggle('on', this.sound.muted); $('b-sound').textContent = this.sound.muted ? '×' : '♪'; }
  toggleHelp(show) {
    const el = $('start'); const on = show === undefined ? el.classList.contains('hidden') : show;
    el.classList.toggle('hidden', !on); this.helpOpen = on;
  }

  // ---------- events → sound & HUD
  events() {
    const S = this.sound, ui = this.ui;
    for (const ev of this.sim.events) {
      switch (ev.type) {
        case 'shot': S.shot(ev.snd); break;
        case 'launch': S.play(ev.snd); break;
        case 'flame': S.play('flame'); break;
        case 'explosion': S.play('explosion', ev.r); break;
        case 'whistle': S.play('whistle'); break;
        case 'plane': S.play('plane'); break;
        case 'radio': S.play('radio'); break;
        case 'promo': S.play('promo'); break;
        case 'tp': S.play('tp'); break;
        case 'breach': S.play('breach'); break;
        case 'msg': ui.log(ev.text, ev.cls); break;
        case 'float': ui.float(ev.x, ev.z, ev.text, ev.color); break;
        case 'wave': if (ev.blitz) { ui.banner('BLITZ!', ev.blitz.toUpperCase(), 'blitz'); S.play('blitz'); } else { ui.banner(`WAVE ${ev.n}`, '', ''); S.play('wave'); } break;
        case 'over': this.gameOver(); break;
      }
    }
  }
  gameOver() {
    const s = this.sim; this.running = false; this.setAction(null); S_over(this.sound);
    const mm = Math.floor(s.time / 60), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
    $('o-reason').textContent = s.overReason.toUpperCase();
    $('o-title').innerHTML = /broken through/.test(s.overReason) ? 'THE LINE <b>IS LOST</b>' : s.overReason.startsWith('You') ? 'WITHDRAWN <b>FROM THE LINE</b>' : 'NO ONE <b>LEFT</b>';
    const cell = (l, v) => `<div><label>${l}</label><span>${v}</span></div>`;
    $('o-stats').innerHTML = cell('WAVES', s.wave) + cell('KILLS', s.kills) + cell('LOSSES', s.losses) + cell('TIME', `${mm}:${ss}`) + cell('MEN SENT IN', s.deployed + 4) + cell('BREACHES', s.breaches) + cell('SCORE', s.score) + cell('TP UNSPENT', s.tp);
    const prev = this.best(); let line = `Top soldier: ${s.best.name} with ${s.best.kills} kills.`;
    if (!prev || s.score > prev.score) { try { localStorage.setItem('mnb3d-best', JSON.stringify({ wave: s.wave, kills: s.kills, score: s.score })); } catch (e) { /* storage unavailable */ } line += ' New personal best.'; }
    else line += ` Your best: wave ${prev.wave}, score ${prev.score}.`;
    $('o-best').textContent = line;
    setTimeout(() => { $('over').classList.remove('hidden'); $('b-start').textContent = 'TAKE COMMAND'; this.showBest(); }, 1800);
  }

  loop(ts) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.1, (ts - this.last) / 1000 || 0); this.last = ts;
    const s = this.sim, v = this.view;
    // camera keys
    const k = this.keys, cam = v.cam; const pan = cam.dist * 0.75 * dt;
    let fx = 0, fz = 0;
    if (this.running && !(k.has('control') || k.has('meta'))) {
      if (k.has('w') || k.has('arrowup')) fz -= 1; if (k.has('s') || k.has('arrowdown')) fz += 1;
      if (k.has('a') || k.has('arrowleft')) fx -= 1; if (k.has('d') || k.has('arrowright')) fx += 1;
      if (k.has('q')) cam.yaw += dt * 1.4; if (k.has('e')) cam.yaw -= dt * 1.4;
    }
    if (fx || fz) { const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw); cam.tx += (fx * cy + fz * sy) * pan; cam.tz += (fz * cy - fx * sy) * pan; }
    if (this.demo) cam.yaw = Math.sin(ts / 9000) * 0.25;

    if (this.running && !this.paused && !this.helpOpen && !s.over) {
      this.acc += dt * this.speed; let n = 0;
      while (this.acc >= STEP && n++ < 8) { s.update(STEP); this.acc -= STEP; }
      if (n >= 8) this.acc = 0;
    }
    this.events();
    // hover & placement ghost
    if (this.running && this.mouse.in && !this.drag) {
      const a = this.action;
      this.ui.hover = v.pickUnit(this.mouse.x, this.mouse.y, s, a && a.type === 'focus' ? (u) => u.side === 'de' : a && a.type === 'heroism' ? (u) => u.side === 'us' : null);
      if (a && a.type !== 'focus' && a.type !== 'heroism') {
        const g = v.groundAt(this.mouse.x, this.mouse.y);
        if (g) {
          const ok = Math.abs(g.x) <= HALF_W + 2 && Math.abs(g.z) <= HALF_L + 2;
          if (a.type === 'deploy') v.setGhost({ shape: 'disc', x: g.x, z: g.z, r: ALLIES[a.kind].vehicle ? ALLIES[a.kind].radius : ALLIES[a.kind].airdrop ? 6 : 0.8, ok });
          else if (a.type === 'build') v.setGhost({ shape: 'rect', x: g.x, z: g.z, hw: STRUCTS[a.kind].hw, hd: STRUCTS[a.kind].hd, ok });
          else if (a.type === 'support') v.setGhost({ shape: SUPPORT[a.kind].line ? 'line' : 'disc', x: g.x, z: g.z, r: SUPPORT[a.kind].radius, ok, hostile: true });
        }
      }
    } else if (!this.mouse.in) this.ui.hover = null;
    v.animScale = this.demo || s.over ? 1 : !this.running || this.paused || this.helpOpen ? 0 : this.speed;
    v.frameUpdate(s, dt, this.sel, this.ui);
    s.events.length = 0;
    for (const id of this.sel) if (!s.units.some((u) => u.id === id && u.alive)) this.sel.delete(id);
    this.ui.frame(dt, v);
    this.uiT -= dt;
    if (this.uiT <= 0 && !this.demo) { this.uiT = 0.2; this.ui.refresh(s, this.sel); }
  }
}
function S_over(sound) { sound.play('over'); }

window.__game = new Game();
