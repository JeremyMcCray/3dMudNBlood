// Infantry: one skinned, vertex-coloured mesh per man, a 13-bone rig, pose blending and two-bone arm IK.
// Model space: feet at y=0, +z is forward, +x is the soldier's LEFT. Units are roughly metres before SOLDIER_SCALE.
import * as THREE from 'three';
import { Builder, G } from './geo.js';
import { buildWeapon, buildMortar, buildShovel } from './weapons.js';

export const SOLDIER_SCALE = 1.65;
const HIPS = 0, SPINE = 1, HEAD = 2, ARML = 3, FOREL = 4, ARMR = 5, FORER = 6, THL = 7, SHL = 8, THR = 9, SHR = 10, GUN = 11, PROP = 12;
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, -1, -1];
const LOCAL = [[0, 0.95, 0], [0, 0.08, 0], [0, 0.47, 0], [0.245, 0.38, 0], [0, -0.28, 0], [-0.245, 0.38, 0], [0, -0.28, 0], [0.105, -0.04, 0], [0, -0.43, 0], [-0.105, -0.04, 0], [0, -0.43, 0], [0, 0, 0], [0, 0, 0]];
const UA = 0.28, FA = 0.29, SHX = 0.245, SHY = 0.38;
const REST = LOCAL.map(() => new THREE.Matrix4());
LOCAL.forEach((p, i) => { REST[i].makeTranslation(p[0], p[1], p[2]); if (PARENT[i] >= 0) REST[i].premultiply(REST[PARENT[i]]); });
const INV = REST.map((m) => m.clone().invert());
// geometry is built a little stockier than the skeleton: chunky reads better from an RTS camera
const bulk = (i, sx, sy, sz) => REST[i].clone().multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
const RS = REST.map((m, i) => (i === HIPS || i === SPINE ? bulk(i, 1.14, 1, 1.16) : i === HEAD ? bulk(i, 1.17, 1.17, 1.17) : i === GUN ? bulk(i, 1.12, 1.12, 1.12) : i === PROP ? m.clone() : i === SHL || i === SHR || i === THL || i === THR ? bulk(i, 1.3, 1, 1.22) : bulk(i, 1.3, 1, 1.3)));
const GUN_SCALE = 1.12;

const SKIN = [0xd6a580, 0xc8936e, 0xe0b594, 0xb27c57, 0x8b5b3d, 0xd9ab88];
const HAIR = [0x3b2a1c, 0x5a4126, 0x1e1a17, 0x8a6a3a, 0x2a221c];
const WHITE = 0xe6e2d2, RED = 0xb3261d, BLACK = 0x1d1b19, BRASS = 0xb38f3d, STEEL = 0x33363a, WOOD = 0x74502c, CANVAS = 0xa59a6e;
const CAMO = {
  splinter: [0x6f6d4c, 0x4a5236, 0x5c4a34, 0x7b7854, 0x3f4630],
  oak: [0x3f3b28, 0x2c2e22, 0x56452b, 0x5f5431, 0x23241c],
  pea: [0x716a43, 0x4c5631, 0x7d6d47, 0x3c4029, 0x5d4c31],
  ghillie: [0x4a5228, 0x5d5c31, 0x394121, 0x6c6439, 0x4f4a2a],
  scrim: [0x4f5a30, 0x6a6238, 0x3f482a, 0x525b36],
};

const US = { coat: 0x978d5f, pants: 0x74683f, skirt: 0.11, legs: 'leggings', boot: 0x4a3423, legging: 0xa89e76, web: 0x666b42, belt: 0x666b42, buckle: 0x3a3d28, collar: 0x857b52, hat: 'm1', hatCol: 0x4f5833, kit: 'us', pack: 'haversack' };
const DE = { coat: 0x5c6b5d, pants: 0x626961, skirt: 0.16, legs: 'jackboot', boot: 0x1b1a18, web: BLACK, belt: BLACK, buckle: 0xb9b9ac, collar: 0x38443b, hat: 'stahl', hatCol: 0x3b4540, kit: 'de', pack: 'de' };
const OUTFITS = {
  'us:frenchie': { coat: 0x2f3d5c, pants: 0x5a4a38, legs: 'plain', boot: 0x2a211a, web: 0x5a4028, belt: 0x4a3220, collar: 0x27324a, hat: 'beret', hatCol: 0x1b1d24, kit: 'civ', pack: 'satchel', band: [0x2a4a9a, WHITE, RED], scarf: RED },
  'us:rifleman': { bandolier: true },
  'us:officer': { stripe: true, pack: 'musette', binoc: true, holster: 0x5a3c24, mapcase: true },
  'us:medic': { hat: 'm1med', cross: true, pack: 'med', kit: 'usLight' },
  'us:engineer': { pack: 'tool', rope: 0x8a7a50 },
  'us:signaler': { pack: 'radio' },
  'us:gunner': { beltAmmo: true, pack: 'ammo' },
  'us:bazooka': { pack: 'rockets' },
  'us:flamer': { pack: 'fuel', goggles: true },
  'us:specops': { coat: 0x4b4b35, pants: 0x4a4632, hat: 'beret', hatCol: 0x7c201c, pack: 'none', face: 'paint', gloves: BLACK, rope: 0x2a2a26, legs: 'jump', knife: true, kit: 'usLight', collar: 0x3c3c2a, sash: 0x8c1d18 },
  'us:scout': { hat: 'jeepcap', hatCol: 0x5c5a3a, pack: 'musette', binoc: true, kit: 'usLight', scarf: 0x6c6a48 },
  'us:sniper': { hat: 'boonie', hatCol: 0x4a5228, coat: 0x4a5330, pants: 0x4f5232, camo: CAMO.ghillie, camoPants: CAMO.ghillie, pack: 'none', kit: 'usLight', face: 'paint', scrim: true, legs: 'plain', boot: 0x3a2c1e },
  'us:mortar': { pack: 'ammo' },
  'us:para': { coat: 0xa29668, pants: 0xa29668, legs: 'jump', hat: 'm1net', pack: 'musette', flag: true, patches: 0x5b6238, pockets: true, collar: 0x8d8259 },
  'de:volks': { coat: 0x5e4c3b, pants: 0x3c352c, skirt: 0.24, legs: 'plain', boot: 0x221c17, belt: 0x3a2a1c, web: 0x3a2a1c, collar: 0x4a3c2e, hat: 'flatcap', hatCol: 0x3a3028, kit: 'civ', pack: 'none', band: [BLACK, WHITE, RED], scarf: 0x6a6a5a },
  'de:wehr': {},
  'de:pzgren': { hat: 'stahlcamo', hatPal: CAMO.splinter, grenades: true, coat: 0x5c6152 },
  'de:ss': { camo: CAMO.oak, coat: 0x3f3b28, hat: 'stahlcamo', hatPal: CAMO.oak, collar: 0x151515, pants: 0x4a4f48, smock: true, pack: 'light' },
  'de:ss12': { camo: CAMO.pea, coat: 0x716a43, camoPants: CAMO.pea, pants: 0x716a43, hat: 'stahlcamo', hatPal: CAMO.pea, smock: true, pack: 'light' },
  'de:officer': { hat: 'peak', hatCol: 0x5c6b5d, legs: 'breeches', pants: 0x6c726c, belt: 0x4a3220, web: 0x4a3220, pack: 'none', kit: 'deOff', binoc: true, gloves: 0x7c7f79, holster: 0x2a1f18, mapcase: true },
  'de:mg42': { beltAmmo: true },
  'de:sniper': { camo: CAMO.splinter, coat: 0x4a5236, camoPants: CAMO.splinter, pants: 0x4a5236, hat: 'stahlcamo', hatPal: CAMO.ghillie, face: 'paint', pack: 'none', smock: true, scrim: true, kit: 'deLight' },
  'de:flamer': { pack: 'fuelDE', goggles: true, gloves: 0x2a2520 },
  'de:mortar': { pack: 'light' },
  'de:schreck': { pack: 'rocketsDE' },
  'de:fallschirm': { coat: 0x5b6248, camo: [0x5b6248, 0x4d5a40, 0x6a6a4c, 0x4a4a36], pants: 0x535d68, hat: 'fj', hatCol: 0x4a5560, legs: 'jump', boot: BLACK, smock: true, bandolierDE: 0x66727c, pack: 'none', gloves: 0x3a3028, kit: 'deLight', skirt: 0.2 },
  'de:brandenburg': { base: 'us', coat: 0x7f7a4e, pants: 0x655c3a, hatCol: 0x49522f, pack: 'none', kit: 'usLight', knife: true },
};
function outfit(side, kind) {
  const o = OUTFITS[`${side}:${kind}`] || {};
  return Object.assign({}, (o.base || side) === 'us' ? US : DE, o);
}
function mixHex(a, b, t) { const A = new THREE.Color(a), B2 = new THREE.Color(b); return A.lerp(B2, t).getHex(); }
const shade = (c, k) => mixHex(c, k < 1 ? 0x000000 : 0xffffff, Math.abs(1 - k));

const HELM_M1 = [[0.152, -0.05], [0.142, -0.036], [0.139, 0], [0.126, 0.052], [0.097, 0.09], [0.052, 0.113], [0.001, 0.12]];
const HELM_ST = [[0.14, -0.03], [0.139, 0], [0.128, 0.05], [0.1, 0.088], [0.055, 0.11], [0.001, 0.116]];
const HELM_ST_SKIRT = [[0.184, -0.112], [0.16, -0.08], [0.146, -0.045], [0.14, -0.03]];
const HELM_ST_VISOR = [[0.186, -0.058], [0.16, -0.046], [0.14, -0.03]];
const HELM_FJ = [[0.146, -0.05], [0.143, -0.03], [0.14, 0], [0.128, 0.052], [0.098, 0.09], [0.05, 0.112], [0.001, 0.118]];
const CANOPY = [[2.35, 0], [2.3, 0.22], [2.05, 0.7], [1.5, 1.15], [0.8, 1.42], [0.12, 1.5]];

function hat(b, O, hair, skin) {
  const t = O.hat, c = O.hatCol;
  const lathe = (key, pts, col, o, seg = 12, p0, pl) => b.geo(G.lathe(key + seg + (p0 || 0), pts, seg, p0, pl), col, [0, 0.212, 0.004], null, [1, 1, 1.13], o);
  if (t !== 'boonie') b.box(hair, [0.15, 0.07, 0.03], [0, 0.098, -0.082]);   // nape
  if (t === 'm1' || t === 'm1net' || t === 'm1med') {
    if (t === 'm1net') { lathe('m1', HELM_M1, c, { pal: CAMO.scrim, cell: 6 }); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; b.box(CAMO.scrim[i % 4], [0.05, 0.02, 0.03], [Math.sin(a) * 0.12, 0.26 + (i % 3) * 0.025, Math.cos(a) * 0.135], [0, a, 0.4]); } b.box(0x8d8259, [0.07, 0.04, 0.02], [0, 0.2, 0.165]); }
    else lathe('m1', HELM_M1, t === 'm1med' ? 0x566038 : c, { grad: [0.9, 1.06] });
    b.box(O.web, [0.012, 0.012, 0.3], [0.118, 0.17, 0.004]); b.box(O.web, [0.012, 0.012, 0.3], [-0.118, 0.17, 0.004]); // liner strap
    if (t === 'm1med') {
      for (const [x, z, ry] of [[0, 0.158, 0], [0, -0.15, Math.PI], [0.136, 0.004, Math.PI / 2], [-0.136, 0.004, -Math.PI / 2]]) {
        b.cyl(WHITE, 0.1, 0.012, [x, 0.235, z], [Math.PI / 2 - 0.22, ry, 0], 10, 1, { order: 'YXZ' });
        const f = 1.06; b.box(RED, [0.07, 0.024, 0.014], [x * f, 0.236, z * f], [-0.22, ry, 0], { order: 'YXZ' }); b.box(RED, [0.024, 0.07, 0.014], [x * f, 0.236, z * f], [-0.22, ry, 0], { order: 'YXZ' });
      }
      b.cyl(WHITE, 0.11, 0.012, [0, 0.332, 0.004], null, 10); b.box(RED, [0.08, 0.016, 0.026], [0, 0.334, 0.004]); b.box(RED, [0.026, 0.016, 0.08], [0, 0.334, 0.004]);
    }
    if (O.stripe) { b.box(WHITE, [0.03, 0.085, 0.014], [0, 0.245, -0.158], [0.28, 0, 0]); b.box(WHITE, [0.014, 0.05, 0.012], [0, 0.25, 0.158], [-0.3, 0, 0]); }
  } else if (t === 'stahl' || t === 'stahlcamo') {
    const o = t === 'stahlcamo' ? { pal: O.hatPal, cell: 6 } : { grad: [0.88, 1.08] };
    lathe('st', HELM_ST, c, o, 12);
    b.geo(G.lathe('stS', HELM_ST_SKIRT, 9, 0.95, Math.PI * 2 - 1.9), t === 'stahlcamo' ? O.hatPal[0] : shade(c, 0.9), [0, 0.212, 0.004], null, [1, 1, 1.13], t === 'stahlcamo' ? { pal: O.hatPal } : null);
    b.geo(G.lathe('stV', HELM_ST_VISOR, 5, -0.95, 1.9), t === 'stahlcamo' ? O.hatPal[1] : shade(c, 0.94), [0, 0.212, 0.004], null, [1, 1, 1.13], t === 'stahlcamo' ? { pal: O.hatPal } : null);
    if (t === 'stahl') b.box(0xc9c9bd, [0.012, 0.03, 0.026], [0.137, 0.2, 0.03]);   // decal hint
    if (O.scrim) for (let i = 0; i < 9; i++) { const a = i * 0.72; b.box(O.hatPal[i % O.hatPal.length], [0.06, 0.03, 0.035], [Math.sin(a) * 0.125, 0.25 + (i % 3) * 0.03, Math.cos(a) * 0.14], [0.3, a, 0.5]); }
  } else if (t === 'fj') {
    lathe('fj', HELM_FJ, c, { grad: [0.88, 1.08] }); b.box(BLACK, [0.012, 0.09, 0.012], [0.105, 0.11, 0.03], [0.3, 0, 0]); b.box(BLACK, [0.012, 0.09, 0.012], [-0.105, 0.11, 0.03], [0.3, 0, 0]);
  } else if (t === 'beret') {
    b.sph(hair, [0.205, 0.2, 0.22], [0, 0.15, -0.012]);
    b.cyl(shade(c, 0.8), 0.216, 0.035, [0, 0.215, 0.004], null, 10);
    b.sph(c, [0.3, 0.1, 0.29], [0.035, 0.252, -0.005], [0, 0, -0.22], { grad: [0.85, 1.08] });
    b.box(0xc9c9bd, [0.03, 0.03, 0.012], [-0.05, 0.225, 0.108]);
  } else if (t === 'flatcap') {
    b.sph(hair, [0.205, 0.19, 0.22], [0, 0.15, -0.012]);
    b.sph(c, [0.27, 0.085, 0.29], [0, 0.25, 0.01], [-0.08, 0, 0], { grad: [0.85, 1.08] }); b.box(shade(c, 0.8), [0.15, 0.014, 0.08], [0, 0.222, 0.145], [0.2, 0, 0]);
  } else if (t === 'jeepcap') {
    b.dome(c, [0.235, 0.27, 0.255], [0, 0.16, 0.0], null, { grad: [0.85, 1.08] }); b.box(shade(c, 0.85), [0.14, 0.014, 0.06], [0, 0.185, 0.135], [0.15, 0, 0]);
    b.cyl(shade(c, 0.9), 0.24, 0.04, [0, 0.18, 0.0], null, 10);
  } else if (t === 'peak') {
    b.cyl(0x38443b, [0.212, 0.232], 0.05, [0, 0.235, 0.002], null, 10);
    b.cyl(c, [0.212, 0.232], 0.075, [0, 0.292, -0.004], [-0.2, 0, 0], 10, 1.42, { grad: [0.9, 1.05] });
    b.cyl(c, [0.3, 0.33], 0.012, [0, 0.332, -0.012], [-0.2, 0, 0], 10);
    b.box(BLACK, [0.17, 0.012, 0.085], [0, 0.214, 0.14], [0.38, 0, 0]);
    b.box(0xc9c9bd, [0.17, 0.014, 0.014], [0, 0.236, 0.118]); b.box(0xc9c9bd, [0.03, 0.035, 0.012], [0, 0.29, 0.14], [-0.2, 0, 0]);
  } else if (t === 'boonie') {
    b.sph(c, [0.3, 0.3, 0.32], [0, 0.17, -0.02], null, { pal: CAMO.ghillie, cell: 6 }, 8, 6);
    for (let i = 0; i < 12; i++) { const a = i * 0.55 + 0.4; b.box(CAMO.ghillie[i % 5], [0.07, 0.035, 0.03], [Math.sin(a) * 0.15, 0.1 + (i % 4) * 0.07, Math.cos(a) * 0.14 - 0.03], [0.4, a, 0.6]); }
  }
  if (O.goggles) { b.box(0x2a2a28, [0.2, 0.04, 0.03], [0, 0.26, 0.14], [-0.5, 0, 0]); b.box(0x9fb4c0, [0.07, 0.035, 0.012], [0.045, 0.265, 0.156], [-0.5, 0, 0]); b.box(0x9fb4c0, [0.07, 0.035, 0.012], [-0.045, 0.265, 0.156], [-0.5, 0, 0]); }
  void skin;
}

function buildSoldier(side, kind, weapon, variant) {
  const O = outfit(side, kind), b = new Builder(11 + variant * 97 + kind.length * 13 + (side === 'us' ? 5 : 0));
  const us = (O.base || side) === 'us';
  const skin0 = SKIN[(variant + kind.length) % SKIN.length], hair = HAIR[(variant * 3 + kind.length) % HAIR.length];
  const skin = O.face === 'paint' ? mixHex(skin0, 0x39402a, 0.55) : skin0, hand = O.gloves || skin0;
  const coat = O.coat, pants = O.pants, web = O.web;
  const cm = (extra) => Object.assign(O.camo ? { pal: O.camo } : {}, extra), cmP = (extra) => Object.assign(O.camoPants ? { pal: O.camoPants } : {}, extra);
  const coatD = shade(coat, 0.86), coatL = shade(coat, 1.1);

  // ---------- pelvis, jacket skirt, belt kit
  b.bone(HIPS, RS[HIPS]);
  b.box(pants, [0.27, 0.19, 0.185], [0, -0.055, 0], null, cmP({ taper: [1.16, 1.08] }));
  if (O.camo) b.boxN(coat, [4, 1, 2], [0.39, O.skirt, 0.25], [0, 0.085 - O.skirt / 2, 0], null, { taper: [0.9, 0.9], pal: O.camo });
  else b.box(coat, [0.39, O.skirt, 0.25], [0, 0.085 - O.skirt / 2, 0], null, { taper: [0.9, 0.9], grad: [0.84, 1] });
  b.box(O.belt, [0.356, 0.052, 0.233], [0, 0.07, 0]);
  b.box(O.buckle, [0.05, 0.044, 0.012], [0, 0.07, 0.12]);
  if (O.kit === 'us') {
    for (const sx of [-1, 1]) { for (let i = 0; i < 3; i++) b.box(i % 2 ? shade(web, 0.93) : web, [0.047, 0.07, 0.03], [sx * (0.055 + i * 0.05), 0.068, 0.124 - i * 0.004]); b.box(web, [0.03, 0.07, 0.1], [sx * 0.188, 0.068, 0.03]); }
    b.sph(shade(web, 0.82), [0.1, 0.13, 0.065], [-0.12, 0.01, -0.135]); b.cyl(0x2a2a28, 0.03, 0.02, [-0.12, 0.08, -0.135], null, 6);   // canteen
    b.box(WOOD, [0.026, 0.19, 0.026], [0.15, -0.05, -0.105]); b.box(shade(web, 0.8), [0.11, 0.12, 0.022], [0.15, 0.03, -0.12]);          // entrenching tool
    b.box(shade(web, 0.9), [0.06, 0.05, 0.03], [0.1, 0.0, 0.12]);                                                                       // first-aid pouch
  } else if (O.kit === 'usLight') {
    b.box(web, [0.06, 0.07, 0.03], [0.1, 0.068, 0.122]); b.box(web, [0.06, 0.07, 0.03], [-0.1, 0.068, 0.122]);
    b.sph(shade(web, 0.82), [0.1, 0.13, 0.065], [-0.12, 0.01, -0.135]);
  } else if (O.kit === 'de' || O.kit === 'deLight') {
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) b.box(BLACK, [0.04, 0.062, 0.036], [sx * (0.06 + i * 0.043), 0.066, 0.126 - i * 0.006], [0, 0, sx * 0.06]);
    b.box(0x8a8460, [0.17, 0.14, 0.055], [-0.09, -0.025, -0.135]); b.sph(0x5a4630, [0.085, 0.12, 0.07], [-0.15, -0.02, -0.175]); b.cyl(BLACK, 0.06, 0.03, [-0.15, 0.045, -0.175], null, 6); // bread bag + canteen
    b.box(BLACK, [0.03, 0.24, 0.022], [0.165, -0.07, -0.06], [0.1, 0, 0]); b.box(0x2a2c2a, [0.1, 0.11, 0.02], [0.165, 0.02, -0.085]);                                              // bayonet + spade
  } else if (O.kit === 'deOff') {
    b.box(BLACK, [0.03, 0.11, 0.022], [0.17, 0.0, -0.02]);
  } else if (O.kit === 'civ') {
    b.box(0x5a4028, [0.09, 0.075, 0.035], [0.1, 0.068, 0.122]); b.box(0x5a4028, [0.09, 0.075, 0.035], [-0.1, 0.068, 0.122]);
  }
  if (O.holster) { b.box(O.holster, [0.035, 0.13, 0.08], [-0.19, 0.0, 0.02], [0.15, 0, 0]); b.box(shade(O.holster, 0.8), [0.04, 0.05, 0.085], [-0.19, 0.05, 0.02], [0.15, 0, 0]); }
  if (O.mapcase) b.box(0x5a3c24, [0.03, 0.15, 0.17], [0.195, -0.06, -0.01]);
  if (O.knife) { b.box(BLACK, [0.025, 0.16, 0.03], [0.185, -0.05, 0.03]); b.box(0x8a8a86, [0.027, 0.04, 0.032], [0.185, 0.05, 0.03]); }

  // ---------- torso
  b.bone(SPINE, RS[SPINE]);
  if (O.camo) { b.boxN(coat, [4, 3, 2], [0.325, 0.36, 0.2], [0, 0.15, 0], null, { taper: [1.24, 1.15], pal: O.camo }); b.boxN(coat, [3, 1, 2], [0.403, 0.085, 0.23], [0, 0.372, 0], null, { taper: [0.62, 0.78], pal: O.camo }); }
  else { b.box(coat, [0.325, 0.36, 0.2], [0, 0.15, 0], null, { taper: [1.24, 1.15], grad: [0.86, 1.04] }); b.box(coat, [0.403, 0.085, 0.23], [0, 0.372, 0], null, { taper: [0.62, 0.78], grad: [1.04, 1.1] }); }
  b.cyl(skin0, 0.105, 0.1, [0, 0.445, 0.004], null, 6);
  b.box(O.collar, [0.16, 0.04, 0.15], [0, 0.418, -0.004]);
  if (!O.camo && !O.smock) {
    b.box(coatD, [0.012, 0.34, 0.008], [0, 0.16, 0.112], [-0.04, 0, 0]);                                         // placket
    for (const sx of [-1, 1]) { b.box(coatD, [0.1, 0.09, 0.012], [sx * 0.105, 0.24, 0.113], [-0.04, 0, 0]); b.box(coatL, [0.1, 0.028, 0.016], [sx * 0.105, 0.28, 0.114], [-0.04, 0, 0]); }
  }
  if (us && !O.smock && O.kit !== 'civ') {
    for (const sx of [-1, 1]) { b.box(web, [0.034, 0.36, 0.012], [sx * 0.092, 0.2, 0.116], [-0.045, 0, -sx * 0.05]); b.box(web, [0.034, 0.37, 0.012], [sx * 0.07, 0.2, -0.116], [0.045, 0, sx * 0.13]); }
    b.box(shade(coat, 0.8), [0.07, 0.03, 0.012], [0, 0.4, 0.085]);                                                // shirt at the open collar
  } else if (!us && O.kit !== 'civ') {
    for (const sx of [-1, 1]) { b.box(BLACK, [0.03, 0.36, 0.012], [sx * 0.09, 0.2, 0.116], [-0.045, 0, -sx * 0.04]); b.box(BLACK, [0.03, 0.2, 0.012], [sx * 0.06, 0.3, -0.118], [0.045, 0, sx * 0.3]); }
    b.box(BLACK, [0.03, 0.2, 0.012], [0, 0.12, -0.112], [0.03, 0, 0]);
    if (!O.camo) {
      for (const sx of [-1, 1]) { b.box(0xc9c9bd, [0.04, 0.022, 0.014], [sx * 0.052, 0.418, 0.07]); b.box(0x38443b, [0.06, 0.014, 0.12], [sx * 0.165, 0.408, 0]); }
      b.box(0xb9b9ac, [0.055, 0.02, 0.008], [-0.1, 0.3, 0.119]);                                                  // breast eagle
    }
  }
  if (O.bandolier) for (let i = 0; i < 5; i++) b.box(i % 2 ? shade(web, 0.95) : shade(web, 1.06), [0.062, 0.062, 0.022], [0.12 - i * 0.06, 0.32 - i * 0.065, 0.12 - Math.abs(i - 2) * 0.004], [0, 0, 0.75]);
  if (O.bandolierDE) for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) b.box(O.bandolierDE, [0.05, 0.06, 0.03], [sx * (0.05 + i * 0.012), 0.34 - i * 0.07, 0.122]);
  if (O.beltAmmo) {
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) b.box(i % 2 ? BRASS : 0x8f7230, [0.05, 0.05, 0.02], [sx * (0.075 + i * 0.006), 0.39 - i * 0.05, 0.122 - (i === 0 ? 0.03 : 0)], [0, 0, -sx * 0.1]);
    b.box(BRASS, [0.2, 0.03, 0.06], [0, 0.42, -0.07]);
  }
  if (O.binoc) { b.box(0x1d1d1d, [0.05, 0.07, 0.045], [0.03, 0.27, 0.135]); b.box(0x1d1d1d, [0.05, 0.07, 0.045], [-0.03, 0.27, 0.135]); b.box(0x4a3220, [0.012, 0.16, 0.008], [0.07, 0.36, 0.118], [0, 0, 0.3]); b.box(0x4a3220, [0.012, 0.16, 0.008], [-0.07, 0.36, 0.118], [0, 0, -0.3]); }
  if (O.scarf) { b.cyl(O.scarf, 0.15, 0.05, [0, 0.42, 0.004], null, 8); b.box(O.scarf, [0.07, 0.09, 0.02], [0.02, 0.37, 0.115], [0, 0, 0.2]); }
  if (O.sash) b.box(O.sash, [0.42, 0.05, 0.25], [0, 0.3, 0], [0, 0, 0.5]);
  if (O.cross) for (const z of [0.12, -0.12]) { b.box(WHITE, [0.13, 0.13, 0.01], [0, 0.24, z]); b.box(RED, [0.1, 0.034, 0.014], [0, 0.24, z]); b.box(RED, [0.034, 0.1, 0.014], [0, 0.24, z]); }
  if (O.grenades) for (const sx of [-1, 1]) { b.cyl(0x8a6a40, 0.024, 0.2, [sx * 0.13, 0.11, 0.13], [0, 0, sx * 0.3], 5); b.cyl(0x4a544c, 0.055, 0.075, [sx * 0.165, 0.2, 0.13], [0, 0, sx * 0.3], 6); }
  if (O.rope) for (let i = 0; i < 3; i++) b.add(G.torus(0.26, 5, 10), i % 2 ? shade(O.rope, 0.85) : O.rope, [0.205 + i * 0.012, 0.02, -0.03], [0, Math.PI / 2, 0], [0.2 - i * 0.02, 0.24 - i * 0.02, 0.2]);
  if (O.scrim) for (let i = 0; i < 10; i++) { const pal = O.camo; b.box(pal[i % pal.length], [0.09, 0.05, 0.03], [(b.rnd() - 0.5) * 0.36, 0.3 + b.rnd() * 0.12, -0.12 + (i % 2) * 0.03], [0.5, b.rnd() * 3, 0.3]); }
  pack(b, O, us);

  // ---------- head
  b.bone(HEAD, RS[HEAD]);
  b.sph(skin, [0.2, 0.245, 0.225], [0, 0.13, 0.012], null, { grad: [0.9, 1.04] }, 10, 8);
  b.box(skin, [0.032, 0.05, 0.035], [0, 0.118, 0.118], null, { taper: [0.6, 0.4] });
  for (const sx of [-1, 1]) { b.box(0x1d1612, [0.03, 0.022, 0.012], [sx * 0.045, 0.148, 0.112]); b.box(skin0, [0.022, 0.055, 0.04], [sx * 0.1, 0.125, 0.0]); }
  b.box(shade(skin, 0.8), [0.06, 0.012, 0.012], [0, 0.07, 0.108]);
  hat(b, O, hair, skin);

  // ---------- arms
  for (const s of [1, -1]) {
    b.bone(s > 0 ? ARML : ARMR, RS[s > 0 ? ARML : ARMR]);
    b.sph(coat, [0.116, 0.12, 0.116], [-s * 0.012, -0.02, 0], null, cm({ cell: 6 }), 8, 5);
    b.cyl(coat, 0.1, 0.27, [0, -0.145, 0], null, 6, 1.2, cm({ hs: 2, grad: O.camo ? undefined : [0.9, 1.04] }));
    if (O.band) { O.band.forEach((c, i) => b.cyl(c, 0.118, 0.028, [0, -0.1 - i * 0.028, 0], null, 6)); }
    if (O.cross) { b.cyl(WHITE, 0.12, 0.075, [0, -0.13, 0], null, 6); b.box(RED, [0.012, 0.05, 0.022], [s * 0.062, -0.13, 0]); b.box(RED, [0.012, 0.022, 0.05], [s * 0.062, -0.13, 0]); }
    if (O.flag && s < 0) { b.box(0x2a3a6a, [0.01, 0.035, 0.03], [s * 0.062, -0.08, -0.015]); b.box(RED, [0.01, 0.035, 0.04], [s * 0.062, -0.08, 0.02]); b.box(WHITE, [0.011, 0.01, 0.04], [s * 0.062, -0.08, 0.02]); }
    if (!O.camo && !O.band && !O.cross && O.kit !== 'civ' && s > 0) b.box(us ? 0x3a4a28 : 0x38443b, [0.01, 0.05, 0.055], [s * 0.061, -0.09, 0], null, null); // sleeve patch
    b.bone(s > 0 ? FOREL : FORER, RS[s > 0 ? FOREL : FORER]);
    b.sph(O.patches || coat, [0.1, 0.1, 0.1], [0, 0, 0], null, O.patches ? null : cm({ cell: 6 }), 8, 5);
    b.cyl(coat, 0.086, 0.23, [0, -0.125, 0], null, 6, 1.22, cm({ hs: 2 }));
    b.cyl(coatD, 0.092, 0.03, [0, -0.235, 0], null, 6);
    b.sph(hand, [0.085, 0.115, 0.095], [0, -0.295, 0.005], null, null, 6, 5);
  }

  // ---------- legs
  for (const s of [1, -1]) {
    b.bone(s > 0 ? THL : THR, RS[s > 0 ? THL : THR]);
    b.sph(pants, [0.172, 0.16, 0.185], [0, -0.02, 0], null, cmP({ cell: 6 }), 8, 5);
    if (O.legs === 'breeches') b.cyl(pants, [0.12, 0.13], 0.42, [s * 0.012, -0.215, 0], null, 6, 1.6);
    else b.cyl(pants, 0.13, 0.42, [0, -0.215, 0], null, 6, 1.28, cmP({ hs: 2, grad: O.camoPants ? undefined : [0.9, 1.02] }));
    if (O.pockets) b.box(shade(pants, 0.9), [0.03, 0.13, 0.11], [s * 0.078, -0.2, 0]);
    b.bone(s > 0 ? SHL : SHR, RS[s > 0 ? SHL : SHR]);
    b.sph(O.patches || pants, [0.122, 0.12, 0.13], [0, 0, 0.004], null, O.patches ? null : cmP({ cell: 6 }), 8, 5);
    const boot = O.boot;
    if (O.legs === 'jackboot' || O.legs === 'breeches') { b.cyl(pants, 0.12, 0.1, [0, -0.07, 0], null, 6, 1.1); b.cyl(boot, 0.105, 0.31, [0, -0.27, 0], null, 6, 1.24, { grad: [0.9, 1.25] }); }
    else if (O.legs === 'leggings') { b.cyl(pants, 0.115, 0.12, [0, -0.07, 0], null, 6, 1.1); b.cyl(O.legging, 0.098, 0.27, [0, -0.25, 0], null, 6, 1.28, { grad: [0.88, 1.04] }); b.box(shade(O.legging, 0.8), [0.012, 0.25, 0.02], [s * 0.056, -0.25, 0]); }
    else if (O.legs === 'jump') { b.cyl(pants, 0.13, 0.2, [0, -0.11, 0], null, 6, 1.02, cmP({})); b.cyl(boot, 0.1, 0.2, [0, -0.3, 0], null, 6, 1.2, { grad: [0.9, 1.2] }); }
    else { b.cyl(pants, 0.1, 0.36, [0, -0.2, 0], null, 6, 1.25, cmP({ hs: 2 })); }
    b.cyl(boot, 0.104, 0.09, [0, -0.4, 0], null, 6);
    b.loft(boot, [[-0.075, -0.443, 0.1, 0.074], [0.06, -0.44, 0.108, 0.08], [0.18, -0.456, 0.1, 0.048]]);
    b.box(shade(boot, 0.6), [0.108, 0.016, 0.25], [0, -0.474, 0.05]);
  }

  // ---------- weapon and crew prop
  b.bone(GUN, RS[GUN]);
  const meta = buildWeapon(b, weapon);
  meta.fore = meta.fore.map((x) => x * GUN_SCALE); meta.muzzle = meta.muzzle.map((x) => x * GUN_SCALE); meta.butt *= GUN_SCALE;
  b.bone(PROP, null);
  if (weapon === 'mortar60' || weapon === 'granat') { meta.hold = 'mortar'; meta.mortar = buildMortar(b, weapon === 'granat'); }
  else if (O.pack === 'tool') { meta.shovel = buildShovel(b); }
  if (variant % 3) b.tint(0, variant % 3 === 1 ? 0xffffff : 0x000000, 0.035);
  const geo = b.build(true);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.2);
  return { geo, meta, us };
}

function pack(b, O, us) {
  const p = O.pack, web = O.web, od = 0x5a6238;
  if (p === 'haversack') {
    b.box(shade(web, 0.84), [0.27, 0.27, 0.1], [0, 0.2, -0.17], null, { grad: [0.9, 1.02] }); b.box(shade(web, 0.94), [0.275, 0.1, 0.105], [0, 0.3, -0.172]);
    b.cylx(0x6a6a4a, 0.1, 0.33, [0, 0.38, -0.15], 7);                                    // blanket roll
    b.box(WOOD, [0.026, 0.2, 0.026], [0.06, 0.2, -0.228]); b.box(shade(web, 0.72), [0.1, 0.11, 0.02], [0.06, 0.26, -0.23]);
  } else if (p === 'musette') {
    b.box(shade(web, 0.86), [0.22, 0.17, 0.08], [0, 0.17, -0.155]); b.box(shade(web, 0.96), [0.225, 0.07, 0.085], [0, 0.225, -0.157]);
  } else if (p === 'satchel') {
    b.box(0x6a5234, [0.07, 0.17, 0.2], [0.2, 0.0, -0.02]); b.box(0x4a3822, [0.03, 0.5, 0.012], [0.03, 0.2, 0.118], [0, 0, 0.72]); b.box(0x4a3822, [0.03, 0.5, 0.012], [0.03, 0.2, -0.118], [0, 0, -0.72]);
  } else if (p === 'radio') {
    b.box(0x4b5330, [0.3, 0.42, 0.15], [0, 0.2, -0.195], null, { grad: [0.85, 1.05] }); b.box(0x2a2e1e, [0.3, 0.03, 0.15], [0, 0.42, -0.195]);
    b.box(0x1d1d1d, [0.05, 0.03, 0.05], [-0.08, 0.445, -0.2]); b.box(0x8a8a80, [0.04, 0.03, 0.04], [0.02, 0.445, -0.2]);
    b.cyl(0x1d1d1d, 0.014, 1.0, [0.11, 0.93, -0.22], [-0.06, 0, 0], 4); b.cyl(0x1d1d1d, 0.03, 0.08, [0.11, 0.46, -0.215], null, 5);
    b.box(0x1d1d1d, [0.035, 0.14, 0.04], [0.19, 0.3, -0.02]);                             // handset on the strap
  } else if (p === 'fuel') {
    for (const sx of [-1, 1]) { b.cyl(0x4c5340, 0.155, 0.4, [sx * 0.085, 0.2, -0.2], null, 8, 1, { grad: [0.85, 1.08] }); b.dome(0x4c5340, [0.155, 0.1, 0.155], [sx * 0.085, 0.4, -0.2]); }
    b.cyl(0x3a4032, 0.09, 0.3, [0, 0.25, -0.29], null, 6); b.dome(0x3a4032, [0.09, 0.06, 0.09], [0, 0.4, -0.29]);
    b.box(0x2a2a28, [0.3, 0.03, 0.04], [0, 0.1, -0.2]); b.box(0x2a2a28, [0.3, 0.03, 0.04], [0, 0.32, -0.2]);
  } else if (p === 'fuelDE') {
    b.cyl(0x494f51, 0.21, 0.42, [0.04, 0.2, -0.215], null, 8, 1, { grad: [0.85, 1.08] }); b.dome(0x494f51, [0.21, 0.1, 0.21], [0.04, 0.41, -0.215]);
    b.cyl(0x3a3f41, 0.1, 0.36, [-0.14, 0.2, -0.19], null, 6); b.dome(0x3a3f41, [0.1, 0.06, 0.1], [-0.14, 0.38, -0.19]);
    b.box(BLACK, [0.3, 0.03, 0.04], [0, 0.14, -0.2]);
  } else if (p === 'med') {
    for (const sx of [-1, 1]) { b.box(CANVAS, [0.08, 0.21, 0.2], [sx * 0.215, -0.0, 0.0], null, { grad: [0.88, 1.04] }); b.box(WHITE, [0.012, 0.09, 0.09], [sx * 0.258, 0.0, 0]); b.box(RED, [0.014, 0.07, 0.024], [sx * 0.26, 0.0, 0]); b.box(RED, [0.014, 0.024, 0.07], [sx * 0.26, 0.0, 0]); }
    b.box(web, [0.036, 0.48, 0.012], [0, 0.2, 0.118], [0, 0, 0.72]); b.box(web, [0.036, 0.48, 0.012], [0, 0.2, 0.119], [0, 0, -0.72]);
    b.box(web, [0.036, 0.48, 0.012], [0, 0.2, -0.118], [0, 0, 0.72]); b.box(web, [0.036, 0.48, 0.012], [0, 0.2, -0.119], [0, 0, -0.72]);
  } else if (p === 'tool') {
    b.box(0x6f6238, [0.28, 0.3, 0.11], [0, 0.2, -0.175], null, { grad: [0.88, 1.04] }); b.box(0x7d7044, [0.285, 0.1, 0.115], [0, 0.31, -0.177]);
    b.box(WOOD, [0.028, 0.5, 0.028], [-0.1, 0.33, -0.245], [0, 0, 0.1]); b.box(STEEL, [0.2, 0.03, 0.03], [-0.125, 0.57, -0.245], [0, 0, 0.1]);   // pick
    b.cylx(0x7a7a72, 0.13, 0.05, [0.08, 0.12, -0.245], 8); b.cylx(0x2a2a28, 0.07, 0.055, [0.08, 0.12, -0.245], 8);                             // wire reel
  } else if (p === 'ammo') {
    b.box(od, [0.24, 0.17, 0.1], [0, 0.26, -0.17]); b.box(shade(od, 0.8), [0.245, 0.03, 0.105], [0, 0.34, -0.17]); b.box(shade(web, 0.84), [0.22, 0.14, 0.08], [0, 0.1, -0.16]);
  } else if (p === 'rockets') {
    b.box(shade(web, 0.84), [0.26, 0.34, 0.11], [0, 0.2, -0.175]);
    for (let i = 0; i < 3; i++) { b.cyl(od, 0.062, 0.2, [-0.08 + i * 0.08, 0.44, -0.18], null, 6); b.cone(0x3a4022, [0.062, 0.08, 0.062], [-0.08 + i * 0.08, 0.58, -0.18], null, null, 6); }
  } else if (p === 'rocketsDE') {
    b.box(0x7a6a44, [0.26, 0.4, 0.13], [0, 0.2, -0.185], null, { grad: [0.88, 1.04] }); b.box(0x5a4c30, [0.27, 0.03, 0.14], [0, 0.3, -0.185]); b.box(0x5a4c30, [0.27, 0.03, 0.14], [0, 0.1, -0.185]);
    for (let i = 0; i < 2; i++) { b.cyl(0x8b7d52, 0.07, 0.14, [-0.06 + i * 0.12, 0.46, -0.185], null, 6); b.cone(0x494f51, [0.07, 0.08, 0.07], [-0.06 + i * 0.12, 0.57, -0.185], null, null, 6); }
  } else if (p === 'de' || p === 'light') {
    b.cylx(0x48524a, 0.1, 0.26, [0.02, 0.06, -0.165], 8); b.cylx(0x3a433c, 0.105, 0.03, [0.02 + 0.115, 0.06, -0.165], 8);                     // gas mask canister
    if (p === 'de') {
      b.cylx(CAMO.splinter[0], 0.1, 0.3, [0, 0.32, -0.16], 7, 1, { pal: CAMO.splinter });                                                    // rolled Zeltbahn
      b.box(0x3a3d3a, [0.15, 0.11, 0.07], [0, 0.2, -0.155]); b.box(BLACK, [0.02, 0.11, 0.075], [0, 0.2, -0.157]);                             // mess tin
    }
  }
  void us;
}

// ---------- poses
const KEYS = ['hy', 'hz', 'hx', 'hr', 'hw', 'sx', 'sy', 'sz', 'nx', 'ny', 'nz', 'tl', 'tlz', 'kl', 'tr', 'trz', 'kr', 'gx', 'gy', 'gz', 'gp', 'gw', 'gr', 'wr', 'wl', 'rx', 'ry', 'rz', 'lx', 'ly', 'lz', 'ey', 'ez', 'ex'];
const K = {}; KEYS.forEach((k, i) => { K[k] = i; });
const NK = KEYS.length;
const DEF = { wr: 1, wl: 1, rx: -0.3, ry: -0.15, rz: 0.06, lx: 0.3, ly: -0.15, lz: 0.06, ey: -0.5, ez: -0.8, ex: 0.3, gx: -0.17, gy: 1.06, gz: 0.2 };
const BODY = {
  stand: {},
  walk: { sx: 0.06 },
  run: { sx: 0.24, nx: -0.14 },
  aim: { sy: -0.72, sx: 0.1, ny: 0.6, nz: 0.14, nx: 0.04, tl: -0.24, kl: 0.22, tr: 0.2, kr: 0.14, hy: -0.025 },
  kneel: { hy: -0.42, sy: -0.62, sx: 0.14, ny: 0.5, nz: 0.12, tl: -1.55, kl: 1.55, tr: 0.15, kr: 1.4 },
  kneelIdle: { hy: -0.42, sx: 0.1, tl: -1.55, kl: 1.55, tr: 0.15, kr: 1.4 },
  prone: { hx: 1.46, hy: -0.8, hz: -0.3, sx: -0.08, nx: -0.25, tlz: 0.2, trz: -0.2, tl: 0.04, tr: 0.04 },
  proneAim: { hx: 1.44, hy: -0.8, hz: -0.3, sx: -0.32, nx: -0.82, tlz: 0.28, trz: -0.16, tl: 0.03, tr: 0.03 },
  work: { hy: -0.14, tl: -0.55, kl: 0.65, tr: 0.35, kr: 0.4, sx: 0.62, nx: -0.35 },
  chute: { tl: -0.18, kl: 0.4, tr: -0.08, kr: 0.3, wr: 0, wl: 0, rx: -0.26, ry: 0.8, rz: 0.1, lx: 0.26, ly: 0.8, lz: 0.1, ez: 0.8, ey: 0.2 },
  burn: { sx: 0.2, wr: 0, wl: 0, rx: -0.3, ry: 0.75, rz: 0.15, lx: 0.3, ly: 0.75, lz: 0.15, ez: 0.6, ey: 0.3 },
  buckle: { hy: -0.16, kl: 0.7, kr: 0.6, tl: -0.4, tr: -0.25, sx: -0.3, nx: -0.3, wr: 0, wl: 0, rx: -0.4, ry: 0.2, rz: 0.1, lx: 0.4, ly: 0.25, lz: 0.1 },
  dead0: { hx: -1.5, hy: -0.82, hz: 0.25, sx: -0.06, nx: -0.15, ny: 0.6, tl: -0.3, kl: 0.75, tr: 0.12, kr: 0.2, tlz: 0.3, trz: -0.22, wr: 0, wl: 0, rx: -0.5, ry: 0.32, rz: 0.02, lx: 0.4, ly: 0.6, lz: 0.02, ey: 0, ez: -0.4, ex: 1 },
  dead1: { hx: 1.5, hy: -0.83, hz: -0.25, sx: 0.04, nx: 0.05, ny: 1.0, tl: 0.06, kl: 0.12, tr: -0.12, kr: 0.3, tlz: 0.32, trz: -0.15, wr: 0, wl: 0, rx: -0.36, ry: 0.72, rz: 0.1, lx: 0.34, ly: 0.05, lz: 0.1, ey: 0, ez: 0.4, ex: 1 },
  dead2: { hx: 0.25, hr: 1.5, hy: -0.76, sx: 0.55, nx: 0.3, tl: -0.95, kl: 1.3, tr: -0.45, kr: 0.9, wr: 0, wl: 0, rx: -0.1, ry: 0.1, rz: 0.4, lx: 0.2, ly: -0.05, lz: 0.35 },
  seat: { hy: -0.47, tl: -1.42, kl: 1.3, tr: -1.42, kr: 1.3, tlz: 0.12, trz: -0.12, sx: 0.04, wr: 0, wl: 0, rx: -0.14, ry: 0.1, rz: 0.4, lx: 0.14, ly: 0.1, lz: 0.4 },
};
const PRONE_HANDS = { wl: 0, lx: 0.1, ly: 0.6, lz: 0.13, ey: 0.2, ez: 0.6 };
const HOLD = {
  rifle: {
    stand: { gx: -0.2, gy: 1.16, gz: 0.2, gp: 0.25, gw: 1.0 },
    walk: { gx: -0.15, gy: 1.16, gz: 0.2, gp: -0.5, gw: 0.95 },
    run: { gx: -0.13, gy: 1.1, gz: 0.27, gp: -0.3, gw: 1.05 },
    aim: { gx: -0.125, gy: 1.5, gz: 0.27, B: 1 },
    kneel: { gx: -0.12, gy: 1.085, gz: 0.31, B: 1 },
    prone: Object.assign({ gx: -0.22, gy: 0.07, gz: 0.62, gw: 0.25, gr: 1.3 }, PRONE_HANDS),
    proneAim: { gx: -0.11, gy: 0.28, gz: 0.4, B: 1, ey: -0.1, ez: 0.7, ex: 0.9 },
  },
  pistol: {
    stand: { gx: -0.3, gy: 0.9, gz: 0.1, gp: 1.2, wl: 0 },
    walk: { gx: -0.29, gy: 1.0, gz: 0.2, gp: -0.9, wl: 0 },
    run: { gx: -0.29, gy: 1.0, gz: 0.2, gp: -0.9, wl: 0 },
    aim: { gx: -0.2, gy: 1.47, gz: 0.6, wl: 0, sy: 0.5, ny: -0.45, nz: 0, lx: 0.2, ly: 0.02, lz: 0.1 },
    kneel: { gx: -0.2, gy: 1.05, gz: 0.6, wl: 0, sy: 0.4, ny: -0.35, nz: 0 },
    prone: Object.assign({ gx: -0.25, gy: 0.06, gz: 0.6, gr: 1.4 }, PRONE_HANDS),
    proneAim: { gx: -0.2, gy: 0.22, gz: 0.75, wl: 0, lx: 0.2, ly: 0.3, lz: 0.3, ez: 0.7 },
  },
  mg: {
    stand: { gx: -0.2, gy: 0.98, gz: 0.08, gw: 0.2 },
    walk: { gx: -0.2, gy: 1.0, gz: 0.06, gw: 0.25, gp: -0.08 },
    run: { gx: -0.2, gy: 1.0, gz: 0.06, gw: 0.25, gp: -0.08 },
    aim: { gx: -0.2, gy: 1.0, gz: 0.12, sy: -0.3, ny: 0.25 },
    kneel: { gx: -0.2, gy: 0.75, gz: 0.2, sy: -0.3, ny: 0.25 },
    prone: Object.assign({ gx: -0.1, gz: 0.5, B: 1, D: 1 }, PRONE_HANDS),
    proneAim: { gx: -0.1, gz: 0.38, B: 1, D: 1, ey: -0.1, ez: 0.7, ex: 0.9 },
  },
  tube: {
    stand: { gx: -0.3, gy: 0.86, gz: 0.0, gp: -0.1, wl: 0 },
    walk: { gx: -0.3, gy: 0.88, gz: 0.0, gp: -0.12, wl: 0 },
    run: { gx: -0.3, gy: 0.88, gz: 0.0, gp: -0.12, wl: 0 },
    aim: { gx: -0.215, gy: 1.4, gz: 0.19, sy: -0.22, ny: 0.2, nz: -0.22 },
    kneel: { gx: -0.215, gy: 0.985, gz: 0.2, sy: -0.22, ny: 0.2, nz: -0.22 },
    prone: Object.assign({ gx: -0.3, gy: 0.02, gz: 0.3, gr: 0.3 }, PRONE_HANDS, { wr: 0, rx: -0.3, ry: 0.5, rz: 0.2 }),
    proneAim: { gx: -0.215, gy: 0.3, gz: 0.3 },
  },
  flame: {
    stand: { gx: -0.2, gy: 1.0, gz: 0.12, gw: 0.15, gp: 0.12 },
    walk: { gx: -0.2, gy: 1.02, gz: 0.12, gw: 0.2, gp: 0.1 },
    run: { gx: -0.2, gy: 1.02, gz: 0.12, gw: 0.2, gp: 0.1 },
    aim: { gx: -0.2, gy: 1.04, gz: 0.17, gp: -0.06, sy: -0.3, ny: 0.28, nz: 0 },
    kneel: { gx: -0.2, gy: 0.74, gz: 0.2, gp: -0.06, sy: -0.3, ny: 0.28, nz: 0 },
    prone: Object.assign({ gx: -0.22, gy: 0.07, gz: 0.5, gr: 1.3 }, PRONE_HANDS),
    proneAim: { gx: -0.15, gy: 0.2, gz: 0.4 },
  },
  none: {}, mortar: {},
};
const SPECIAL = {
  radio: ['kneelIdle', { gx: -0.25, gy: 0.6, gz: 0.2, gp: -1.3, wl: 0, lx: 0.13, ly: 0.6, lz: 0.13, ny: 0.25, nx: 0.12, ez: 0.4 }],
  mortarCrew: ['kneelIdle', { wr: 0, wl: 0, rx: -0.1, ry: 0.1, rz: 0.42, lx: 0.2, ly: 0.2, lz: 0.4, nx: 0.15 }],
  mortarDuck: ['kneelIdle', { wr: 0, wl: 0, rx: -0.12, ry: 0.56, rz: 0.1, lx: 0.12, ly: 0.56, lz: 0.1, sx: 0.5, nx: 0.3, ey: 0.3, ez: 0.3, ex: 1 }],
  mortarCarry: ['walk', { wl: 0, wr: 0, rx: -0.2, ry: 0.44, rz: 0.12, ez: 0.4 }],
};
const poseCache = new Map();
function pose(body, hold, name) {
  const key = body + '|' + hold + '|' + name;
  let p = poseCache.get(key);
  if (!p) {
    const h = (HOLD[hold] && HOLD[hold][name]) || (hold === 'none' || hold === 'mortar' ? { wr: 0, wl: 0 } : HOLD.rifle[name]) || {};
    const spec = Object.assign({}, DEF, BODY[body], h);
    const a = new Float32Array(NK); KEYS.forEach((k, i) => { a[i] = spec[k] || 0; });
    p = { a, B: !!spec.B, D: !!spec.D }; poseCache.set(key, p);
  }
  return p;
}
function special(name) {
  let p = poseCache.get('#' + name);
  if (!p) { const [body, s] = SPECIAL[name]; const spec = Object.assign({}, DEF, BODY[body], s); const a = new Float32Array(NK); KEYS.forEach((k, i) => { a[i] = spec[k] || 0; }); p = { a, B: false, D: false }; poseCache.set('#' + name, p); }
  return p;
}

// ---------- instances
const cache = new Map();
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const CHAR = new THREE.MeshLambertMaterial({ color: 0x1c1a18 });
const BSPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.4);
let chuteGeo = null;
const chuteMat = [null, null];
function makeChute(us) {
  if (!chuteGeo) {
    const b = new Builder(3);
    b.geo(G.lathe('canopy', CANOPY, 16), 0xffffff, [0, 5.0, 0], null, [1, 1, 1], { pal: [0xffffff, 0xd9d9d9], seq: true, cell: (CANOPY.length - 1) * 6 });
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2, x = Math.sin(a) * 2.32, z = Math.cos(a) * 2.32, sx = x > 0 ? 0.36 : -0.36;
      const dx = x - sx, dy = 5.0 - 2.5, dz = z, len = Math.hypot(dx, dy, dz);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(sx + dx / 2, 2.5 + dy / 2, dz / 2), q, new THREE.Vector3(0.03, len, 0.03));
      b.raw(G.box(), 0xbfb9a0, m);
    }
    chuteGeo = b.build(false);
  }
  const i = us ? 0 : 1;
  if (!chuteMat[i]) chuteMat[i] = new THREE.MeshLambertMaterial({ vertexColors: true, color: us ? 0xd9d3b6 : 0xb5ad8a, side: THREE.DoubleSide });
  const m = new THREE.Mesh(chuteGeo, chuteMat[i]); m.castShadow = true; m.visible = false;
  return m;
}

function getModel(side, kind, weapon, variant) {
  const key = `${side}|${kind}|${weapon}|${variant}`;
  let m = cache.get(key);
  if (!m) { m = buildSoldier(side, kind, weapon || 'none', variant); cache.set(key, m); }
  return m;
}

export function makeSoldier(u, opts = {}) {
  const variant = u.id % 4;
  const model = getModel(u.side, u.kind, u.weapon, variant);
  const mesh = new THREE.SkinnedMesh(model.geo, MAT);
  mesh.castShadow = true; mesh.receiveShadow = false; mesh.boundingSphere = BSPHERE;
  const bones = LOCAL.map((p) => { const bn = new THREE.Bone(); bn.position.set(p[0], p[1], p[2]); return bn; });
  bones.forEach((bn, i) => { if (PARENT[i] >= 0) bones[PARENT[i]].add(bn); else mesh.add(bn); });
  for (const i of [HIPS, SPINE, HEAD]) bones[i].rotation.order = 'YXZ';
  bones[PROP].matrixAutoUpdate = false;
  mesh.bind(new THREE.Skeleton(bones, INV), new THREE.Matrix4());
  const root = new THREE.Group(), scaler = new THREE.Group();
  scaler.scale.setScalar(SOLDIER_SCALE); scaler.add(mesh); root.add(scaler);
  const v = {
    root, mesh, bones, kind: 'inf', side: u.side, unitKind: u.kind, variant, weapon: u.weapon, meta: model.meta, hold: model.meta.hold,
    cur: new Float32Array(NK), out: new Float32Array(NK), first: true, phase: Math.random() * 6.28, seed: Math.random(), walkW: 0, speed: 0,
    recoil: 0, aimT: 0, flinch: 0, throwT: 0, duck: 0, depW: 0, slingW: 0, workW: 0, dead: null,
    gunP: new THREE.Vector3(), gunQ: new THREE.Quaternion(), kneels: (u.id * 7 + 3) % 10 < 4, chute: null, chuteT: 0,
  };
  v.buttAdj = -model.meta.butt - 0.33;
  if (!opts.noChute) { v.chute = makeChute(u.side === 'us'); root.add(v.chute); }
  return v;
}
// the man picked up a different weapon
export function regearSoldier(v, u) {
  const model = getModel(u.side, u.kind, u.weapon, v.variant);
  v.mesh.geometry = model.geo; v.meta = model.meta; v.hold = model.meta.hold; v.weapon = u.weapon; v.buttAdj = -model.meta.butt - 0.33;
}
export function charSoldier(v) { v.mesh.material = CHAR; }
// release the per-man bone texture (geometry and materials are shared)
export function disposeSoldier(v) { v.mesh.skeleton.dispose(); }

const _C = new THREE.Matrix4(), _Ci = new THREE.Matrix4(), _M = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion();
const _tp = new THREE.Vector3(), _tq = new THREE.Quaternion(), _ts = new THREE.Vector3(1, 1, 1), _hr = new THREE.Vector3(), _hl = new THREE.Vector3(), _f = new THREE.Vector3();
const _S = new THREE.Vector3(), _D = new THREE.Vector3(), _N = new THREE.Vector3(), _E = new THREE.Vector3(), _W = new THREE.Vector3(), _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _B = new THREE.Matrix4();
const _qU = new THREE.Quaternion(), _qF = new THREE.Quaternion(), _one = new THREE.Vector3(1, 1, 1), _zero = new THREE.Vector3(1e-4, 1e-4, 1e-4);
const SLING = new THREE.Matrix4().compose(new THREE.Vector3(0.06, 0.12, -0.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -0.55, 'ZYX')), _one);
const MORTAR_CARRY = new THREE.Matrix4().compose(new THREE.Vector3(-0.2, 0.5, -0.12), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, 0, 0)), _one);
const MORTAR_DEPLOY = new THREE.Matrix4().makeTranslation(0.16, 0, 0.62);
const _p0 = new THREE.Vector3(), _q0 = new THREE.Quaternion(), _p1 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _s0 = new THREE.Vector3();

function basis(q, y, pole) {
  _Z.copy(pole).addScaledVector(y, -pole.dot(y));
  if (_Z.lengthSq() < 1e-6) _Z.set(0, 0, 1).addScaledVector(y, -y.z);
  _Z.normalize().negate();
  _X.crossVectors(y, _Z);
  _B.makeBasis(_X, y, _Z); q.setFromRotationMatrix(_B);
}
// two-bone IK in chest space: upper arm + forearm reach for target T, elbow biased towards the pole
function ikArm(upper, fore, sx, T, px, py, pz) {
  _S.set(sx, SHY, 0); _D.subVectors(T, _S);
  let d = _D.length(); if (d < 1e-4) { _D.set(0, -1, 0); d = 1e-4; }
  _D.multiplyScalar(1 / d);
  d = Math.max(Math.abs(UA - FA) + 0.02, Math.min(UA + FA - 0.004, d));
  const x = (UA * UA - FA * FA + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UA * UA - x * x));
  _N.set(px, py, pz); _N.addScaledVector(_D, -_N.dot(_D));
  if (_N.lengthSq() < 1e-6) _N.set(px, 0, pz + 0.01).addScaledVector(_D, -_D.x * px);
  _N.normalize();
  _E.copy(_S).addScaledVector(_D, x).addScaledVector(_N, h);
  _W.copy(_S).addScaledVector(_D, d);
  _Y.subVectors(_S, _E).normalize(); basis(_qU, _Y, _N);
  _Y.subVectors(_E, _W).normalize(); basis(_qF, _Y, _N);
  upper.quaternion.copy(_qU);
  fore.quaternion.copy(_qU).invert().multiply(_qF);
}

// s: { moving, moved (world distance this frame), run, pinned, working, air, burning, aim, calling, deployed }
export function animSoldier(v, s, dt, time) {
  const bo = v.bones, H = v.hold, meta = v.meta, cur = v.cur, o = v.out;
  let P, rate = 10, sling = false;
  const dead = v.dead;
  if (dead) {
    dead.t += dt;
    P = pose(dead.t < 0.13 ? 'buckle' : 'dead' + dead.variant, 'none', 'x'); rate = 3 + 13 * Math.min(1, dead.t / 0.45);
    s = DEADSTATE;
  } else if (s.air) { P = pose('chute', 'none', 'x'); sling = true; }
  else if (s.burning) { P = pose('burn', 'none', 'x'); sling = true; }
  else if (s.working) { P = pose('work', 'none', 'x'); sling = true; rate = 7; }
  else if (s.pinned) { P = pose('prone', H, 'prone'); rate = 9; }
  else if (s.moving) { P = H === 'mortar' ? special('mortarCarry') : s.run ? pose('run', H, 'run') : pose('walk', H, 'walk'); }
  else if (s.calling) { P = special('radio'); rate = 6; }
  else if (H === 'mortar') { P = special(v.duck > 0.05 ? 'mortarDuck' : 'mortarCrew'); rate = v.duck > 0.05 ? 16 : 6; }
  else if (s.deployed) { P = pose(s.aim ? 'proneAim' : 'prone', H, 'proneAim'); rate = 7; }
  else if (s.aim) { const kn = v.kneels || H === 'tube'; P = pose(kn ? 'kneel' : 'aim', H, kn ? 'kneel' : 'aim'); rate = 11; }
  else P = pose('stand', H, 'stand');

  const k = v.first ? 1 : 1 - Math.exp(-dt * rate), a = P.a;
  for (let i = 0; i < NK; i++) {
    let t = a[i];
    if (i === K.gz && P.B) t += v.buttAdj; else if (i === K.gy && P.D) t = meta.deployY || 0.3;
    cur[i] += (t - cur[i]) * k; o[i] = cur[i];
  }
  const kk = v.first ? 1 : Math.min(1, dt * 8);
  v.slingW += ((sling ? 1 : 0) - v.slingW) * kk;

  // locomotion cycle
  const moving = s.moving && !s.air;
  v.walkW += ((moving ? 1 : 0) - v.walkW) * Math.min(1, dt * 9);
  if (moving && dt > 0) v.speed += (Math.min(9, s.moved / dt) - v.speed) * Math.min(1, dt * 6);
  const w = v.walkW;
  if (w > 0.01) {
    const sp = Math.max(0.6, v.speed), cad = 0.55 + 0.17 * sp, A = Math.max(0.22, Math.min(0.85, sp / cad / 5.5)) * (s.run ? 1.1 : 1);
    v.phase += Math.PI * 2 * cad * dt * (s.burning ? 1.5 : 1);
    const ph = v.phase, sn = Math.sin(ph), cs = Math.cos(ph), Kn = 0.3 + A * 1.25;
    o[K.tl] += (-A * sn - 0.06) * w; o[K.tr] += (A * sn - 0.06) * w;
    o[K.kl] += (0.12 + Kn * Math.max(0, cs)) * w; o[K.kr] += (0.12 + Kn * Math.max(0, -cs)) * w;
    o[K.hy] -= w * (0.012 + 0.035 * A * (0.5 - 0.5 * Math.cos(2 * ph)));
    o[K.sy] += 0.22 * A * sn * w; o[K.hw] -= 0.12 * A * sn * w; o[K.hr] += 0.035 * cs * w; o[K.sz] -= 0.03 * cs * w;
    o[K.gy] += 0.014 * Math.cos(2 * ph) * w; o[K.gr] += 0.05 * sn * w;
    o[K.rz] += 0.26 * A * sn * w; o[K.lz] -= 0.26 * A * sn * w; o[K.ry] += 0.03 * w; o[K.ly] += 0.03 * w;
    if (s.burning) { o[K.rx] += Math.sin(time * 23 + v.seed * 9) * 0.14; o[K.ry] += Math.sin(time * 19) * 0.12; o[K.lx] += Math.sin(time * 21 + 2) * 0.14; o[K.ly] += Math.cos(time * 17) * 0.12; o[K.sz] += Math.sin(time * 14) * 0.15; }
  } else if (!dead) {
    // idle life: breathing and a slow scan when not aiming
    const br = Math.sin(time * 1.7 + v.seed * 20);
    o[K.sx] += br * 0.012; o[K.gy] += br * 0.004;
    if (!s.aim && !s.pinned && !s.working && !s.air) o[K.ny] += Math.sin(time * 0.45 + v.seed * 30) * 0.3;
  }
  if (s.air) { const sw = Math.sin(time * 2.2 + v.seed * 10); o[K.tl] += sw * 0.1; o[K.tr] -= sw * 0.08; o[K.sz] += sw * 0.04; }
  if (s.working) { const dg = Math.sin(time * 6.5 + v.seed * 10); o[K.sx] += dg * 0.14; o[K.hy] += dg * 0.02; }
  // transient overlays
  if (v.flinch > 0) { v.flinch = Math.max(0, v.flinch - dt * 4); o[K.sx] -= v.flinch * 0.28; o[K.sz] += v.flinch * 0.12 * (v.seed > 0.5 ? 1 : -1); o[K.hy] -= v.flinch * 0.05; }
  if (v.duck > 0) v.duck = Math.max(0, v.duck - dt * 1.4);
  v.recoil = Math.max(0, v.recoil - dt * 8);
  const rec = v.recoil * v.recoil;
  if (rec > 0 && !dead) { o[K.sx] -= rec * 0.045; o[K.nx] -= rec * 0.03; }
  let throwK = 0;
  if (v.throwT > 0) {
    v.throwT -= dt; const t = 1 - Math.max(0, v.throwT) / 0.7;       // 0..1
    throwK = Math.sin(Math.min(1, t * 1.15) * Math.PI);              // hand leaves the weapon, comes back
    const sw = t < 0.45 ? -(t / 0.45) : -1 + (t - 0.45) / 0.3 * 2.2; // wind back, then whip forward
    const z = Math.max(-1, Math.min(1.2, sw));
    o[K.wr] *= 1 - throwK; o[K.rx] = -0.26; o[K.ry] = 0.5 + 0.1 * z; o[K.rz] = 0.25 * z; o[K.sy] += -0.5 * z * throwK; o[K.ez] = -0.2;
  }

  // ---- skeleton
  const hips = bo[HIPS];
  hips.position.set(0, 0.95 + o[K.hy], o[K.hz]); hips.rotation.set(o[K.hx], o[K.hw], o[K.hr]);
  bo[SPINE].rotation.set(o[K.sx], o[K.sy], o[K.sz]);
  bo[HEAD].rotation.set(o[K.nx], o[K.ny], o[K.nz]);
  bo[THL].rotation.set(o[K.tl], 0, o[K.tlz]); bo[SHL].rotation.x = o[K.kl];
  bo[THR].rotation.set(o[K.tr], 0, o[K.trz]); bo[SHR].rotation.x = o[K.kr];
  hips.updateMatrix(); bo[SPINE].updateMatrix();
  _C.multiplyMatrices(hips.matrix, bo[SPINE].matrix); _Ci.copy(_C).invert();

  // ---- weapon
  const gun = bo[GUN];
  if (dead) { _tp.copy(dead.gunP); _tq.copy(dead.gunQ); }
  else {
    _tp.set(o[K.gx], o[K.gy], o[K.gz]); _tq.setFromEuler(_e.set(o[K.gp], o[K.gw], o[K.gr], 'YXZ'));
    if (v.slingW > 0.01) { _M.multiplyMatrices(_C, SLING); _M.decompose(_p0, _q0, _s0); _tp.lerp(_p0, v.slingW); _tq.slerp(_q0, v.slingW); }
  }
  const kg = v.first ? 1 : 1 - Math.exp(-dt * (dead ? 7 : 26));
  v.gunP.lerp(_tp, kg); v.gunQ.slerp(_tq, kg);
  gun.position.copy(v.gunP); gun.quaternion.copy(v.gunQ);
  if (rec > 0 && !dead) { _f.set(0, 0.25, -1).applyQuaternion(v.gunQ); gun.position.addScaledVector(_f, rec * 0.06); gun.quaternion.multiply(_q.setFromAxisAngle(_X.set(1, 0, 0), -rec * 0.07)); }
  gun.updateMatrix();

  // ---- crew prop (mortar tube / shovel)
  const prop = bo[PROP]; let useProp = false;
  if (meta.mortar) {
    const dep = !moving && !s.air && !s.pinned && !dead ? 1 : dead ? v.depW : 0;
    v.depW += (dep - v.depW) * (v.first ? 1 : Math.min(1, dt * 5));
    _M.multiplyMatrices(_C, MORTAR_CARRY); _M.decompose(_p0, _q0, _s0); MORTAR_DEPLOY.decompose(_p1, _q1, _s0);
    _p0.lerp(_p1, v.depW); _q0.slerp(_q1, v.depW); prop.matrix.compose(_p0, _q0, _one);
  } else if (meta.shovel) {
    v.workW += ((s.working ? 1 : 0) - v.workW) * (v.first ? 1 : Math.min(1, dt * 8));
    if (v.workW > 0.02) {
      const dg = Math.sin(time * 6.5 + v.seed * 10);
      _p0.set(-0.06, 0.62 + dg * 0.1, 0.1 + dg * 0.05); _q0.setFromEuler(_e.set(0.72 - dg * 0.28, 0.25, 0, 'YXZ'));
      prop.matrix.compose(_p0, _q0, _s0.setScalar(Math.max(0.01, v.workW))); useProp = v.workW > 0.5;
    } else prop.matrix.compose(_p0.set(0, 0.5, 0), _q0.identity(), _zero);
  }

  // ---- arms
  const wr = dead ? 0 : useProp ? 1 : o[K.wr] * (1 - v.slingW), wl = dead ? 0 : useProp ? 1 : o[K.wl] * (1 - v.slingW);
  _hr.set(o[K.rx], o[K.ry], o[K.rz]); _hl.set(o[K.lx], o[K.ly], o[K.lz]);
  if (wr > 0.001) { if (useProp) _f.fromArray(meta.shovel.r).applyMatrix4(prop.matrix); else _f.set(0, 0, 0).applyMatrix4(gun.matrix); _hr.lerp(_f.applyMatrix4(_Ci), wr); }
  if (wl > 0.001) { if (useProp) _f.fromArray(meta.shovel.l).applyMatrix4(prop.matrix); else _f.fromArray(meta.fore).applyMatrix4(gun.matrix); _hl.lerp(_f.applyMatrix4(_Ci), wl); }
  ikArm(bo[ARMR], bo[FORER], -SHX, _hr, -o[K.ex], o[K.ey], o[K.ez]);
  ikArm(bo[ARML], bo[FOREL], SHX, _hl, o[K.ex], o[K.ey], o[K.ez]);

  // ---- parachute
  if (v.chute) {
    if (s.air) { v.chute.visible = true; v.chuteT = 1; v.chute.scale.set(1, 1 + Math.sin(time * 3 + v.seed * 6) * 0.03, 1); v.chute.rotation.set(0, 0, 0); }
    else if (v.chuteT > 0) { v.chuteT -= dt * 1.1; const c = Math.max(0, v.chuteT); v.chute.scale.set(1 + (1 - c) * 0.25, Math.max(0.02, c * c), 1 + (1 - c) * 0.25); v.chute.rotation.z = (1 - c) * 0.5; if (v.chuteT <= 0) v.chute.visible = false; }
  }
  v.first = false;
}
const DEADSTATE = { moving: false, moved: 0, air: false, pinned: false, working: false, burning: false, aim: false };

export function killSoldier(v, burnt) {
  const variant = Math.floor(Math.random() * 3), side = Math.random() < 0.5 ? -1 : 1;
  v.dead = { t: 0, variant, gunP: new THREE.Vector3(side * (0.35 + Math.random() * 0.3), 0.045, (Math.random() - 0.3) * 0.7), gunQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6.28, Math.PI / 2 * side, 'YXZ')) };
  if (v.chute) { v.chute.visible = false; v.chuteT = 0; }
  v.mesh.castShadow = false;
  if (burnt) charSoldier(v);
}
export const corpseSettled = (v) => v.dead && v.dead.t > 2.5;

// world height of the top of the head, for health bars
export const soldierTop = (v) => (0.95 + v.out[K.hy]) * SOLDIER_SCALE + (v.out[K.hx] > 0.8 || v.out[K.hx] < -0.8 ? 0.7 : 1.5);
const _mz = new THREE.Vector3();
// world-space muzzle, from the gun bone as last rendered
export function soldierMuzzle(v, out) {
  _mz.fromArray(v.meta.mortar ? v.meta.mortar.top : v.meta.muzzle).applyMatrix4(v.bones[v.meta.mortar ? PROP : GUN].matrixWorld);
  out[0] = _mz.x; out[1] = _mz.y; out[2] = _mz.z; return out;
}

// A static, posed figure for vehicle crews. poseName is a BODY key; extra overrides pose parameters.
export function makeCrew(side, kind, poseName, extra, weapon = null) {
  const v = makeSoldier({ side, kind, weapon, id: Math.floor(Math.random() * 1000) }, { noChute: true });
  const spec = Object.assign({}, DEF, BODY[poseName], extra);
  const p = { a: new Float32Array(NK), B: false, D: false }; KEYS.forEach((k, i) => { p.a[i] = spec[k] || 0; });
  v.crewPose = p;
  poseCrew(v);
  return v;
}
export function poseCrew(v) {
  const P = v.crewPose, bo = v.bones, o = P.a;
  bo[HIPS].position.set(0, 0.95 + o[K.hy], o[K.hz]); bo[HIPS].rotation.set(o[K.hx], o[K.hw], o[K.hr]);
  bo[SPINE].rotation.set(o[K.sx], o[K.sy], o[K.sz]); bo[HEAD].rotation.set(o[K.nx], o[K.ny], o[K.nz]);
  bo[THL].rotation.set(o[K.tl], 0, o[K.tlz]); bo[SHL].rotation.x = o[K.kl]; bo[THR].rotation.set(o[K.tr], 0, o[K.trz]); bo[SHR].rotation.x = o[K.kr];
  bo[HIPS].updateMatrix(); bo[SPINE].updateMatrix(); _C.multiplyMatrices(bo[HIPS].matrix, bo[SPINE].matrix); _Ci.copy(_C).invert();
  const gun = bo[GUN];
  if (v.hold === 'none') { gun.position.set(0, 0.5, 0); gun.scale.setScalar(1e-4); }
  else { gun.position.set(o[K.gx], o[K.gy], o[K.gz]); gun.quaternion.setFromEuler(_e.set(o[K.gp], o[K.gw], o[K.gr], 'YXZ')); }
  gun.updateMatrix(); bo[PROP].matrix.compose(_p0.set(0, 0.5, 0), _q0.identity(), _zero);
  _hr.set(o[K.rx], o[K.ry], o[K.rz]); _hl.set(o[K.lx], o[K.ly], o[K.lz]);
  if (o[K.wr] > 0) _hr.lerp(_f.set(0, 0, 0).applyMatrix4(gun.matrix).applyMatrix4(_Ci), o[K.wr]);
  if (o[K.wl] > 0) _hl.lerp(_f.fromArray(v.meta.fore).applyMatrix4(gun.matrix).applyMatrix4(_Ci), o[K.wl]);
  ikArm(bo[ARMR], bo[FORER], -SHX, _hr, -o[K.ex], o[K.ey], o[K.ez]); ikArm(bo[ARML], bo[FOREL], SHX, _hl, o[K.ex], o[K.ey], o[K.ez]);
}
