// Small-arms models. Each is built in gun space: origin at the firing hand, +z towards the muzzle, +y up.
// Returns { fore, muzzle, butt, hold } so the rig knows where the off hand goes and where the stock ends.

const STEEL = 0x33363a, STEEL_L = 0x4d5156, STEEL_D = 0x232528, WOOD = 0x74502c, WOOD_D = 0x51361f, WOOD_L = 0x8d6638;
const LEATHER = 0x4a3220, BRASS = 0xb38f3d, BAKELITE = 0x2a1f1a, OD = 0x4b5330, DGELB = 0x8b7d52, PGRAU = 0x494f51;

function stock(b, wood, len, o = {}) {
  const drop = o.drop === undefined ? 0.04 : o.drop, h = o.buttH || 0.13;
  b.loft(wood, [[-len, -drop, 0.05, h], [-len + 0.04, -drop, 0.05, h], [-0.07, 0.0, 0.048, 0.072], [0.05, 0.006, 0.054, 0.07]]);
  b.box(STEEL_D, [0.052, h + 0.004, 0.012], [0, -drop, -len - 0.004]);
}

function boltRifle(b, o = {}) {
  const wood = o.wood || WOOD, L = o.len || 1, fl = 0.5 * L, ml = (o.barrel || 0.8) * L;
  stock(b, wood, 0.33, o);
  b.loft(wood, [[0.05, 0.006, 0.054, 0.07], [fl * 0.6, 0.012, 0.05, 0.06], [fl, 0.018, 0.044, 0.05]]);        // fore-end
  b.loft(wood, [[0.2, 0.05, 0.036, 0.024], [fl - 0.04, 0.05, 0.034, 0.022]]);                                   // handguard
  b.cylz(STEEL, 0.03, 0.05, ml, 0, 0.046, 6);                                                                   // barrel
  b.box(STEEL, [0.04, 0.04, 0.2], [0, 0.052, 0.07]);                                                            // receiver
  b.cyl(STEEL_L, 0.018, 0.07, [-0.045, 0.045, -0.01], [0, 0, 1.0], 5); b.sph(STEEL_L, [0.03, 0.03, 0.03], [-0.075, 0.025, -0.01], null, null, 6, 4); // bolt
  b.box(STEEL_D, [0.05, 0.022, 0.04], [0, 0.028, fl - 0.02]); b.box(STEEL_D, [0.05, 0.02, 0.03], [0, 0.03, fl * 0.62]); // bands
  b.box(STEEL_D, [0.012, 0.032, 0.02], [0, 0.074, ml - 0.02]);                                                  // front sight
  b.box(STEEL_D, [0.03, 0.016, 0.05], [0, 0.076, 0.2]);                                                         // rear sight
  b.box(STEEL_D, [0.012, 0.03, 0.09], [0, -0.04, 0.04]);                                                        // trigger guard
  b.box(LEATHER, [0.01, 0.03, 0.52 * L], [0.03, -0.028, 0.14]);                                                 // sling
  if (o.scope) {
    b.cylz(STEEL_D, 0.036, 0.0, 0.3, 0, 0.115, 8); b.cylz(STEEL_D, 0.05, 0.27, 0.34, 0, 0.115, 8); b.cylz(STEEL_D, 0.046, -0.04, 0.0, 0, 0.115, 8);
    b.box(STEEL_D, [0.02, 0.04, 0.03], [0, 0.09, 0.04]); b.box(STEEL_D, [0.02, 0.04, 0.03], [0, 0.09, 0.22]);
    if (o.wrap) for (let i = 0; i < 5; i++) b.box(o.wrap[i % o.wrap.length], [0.062, 0.062, 0.05], [0, 0.03, 0.3 + i * 0.09], [0, 0, i * 0.5]);
  }
  if (o.mag) b.box(STEEL_D, [0.036, 0.11 * o.mag, 0.06], [0, -0.06 * o.mag, 0.1], [0.12, 0, 0]);
  if (o.gas) { b.cylz(STEEL, 0.028, fl - 0.02, ml - 0.04, 0, 0.016, 6); b.box(STEEL_D, [0.036, 0.06, 0.02], [0, 0.03, ml - 0.05]); }
  return { fore: [0, -0.012, 0.31 * L], muzzle: [0, 0.046, ml], butt: -0.33, hold: 'rifle' };
}

const MODELS = {
  springfield: (b) => boltRifle(b, { wood: WOOD }),
  spring_scope: (b) => boltRifle(b, { wood: WOOD_D, scope: true, wrap: [0x5b5a30, 0x4a5228, 0x6a6238] }),
  k98: (b) => boltRifle(b, { wood: 0x6a4424, barrel: 0.79 }),
  k98_scope: (b) => boltRifle(b, { wood: 0x5a3a20, scope: true, wrap: [0x4a5236, 0x5a4a34, 0x6b6a4a] }),
  lebel: (b) => boltRifle(b, { wood: WOOD_D, len: 1.06, drop: 0.055 }),
  volks: (b) => boltRifle(b, { wood: 0x4a3018, len: 1.02, drop: 0.055 }),
  garand: (b) => boltRifle(b, { wood: WOOD_L, gas: true, barrel: 0.78 }),
  g43: (b) => boltRifle(b, { wood: 0x70492a, mag: 1, gas: true, barrel: 0.78 }),
  carbine: (b) => { const m = boltRifle(b, { wood: WOOD_L, len: 0.8, mag: 0.9, buttH: 0.11 }); return m; },
  shotgun: (b) => {
    stock(b, WOOD, 0.33);
    b.box(STEEL, [0.046, 0.07, 0.22], [0, 0.03, 0.07]);
    b.cylz(STEEL, 0.036, 0.16, 0.72, 0, 0.055, 6); b.cylz(STEEL_D, 0.032, 0.16, 0.66, 0, 0.018, 6);
    b.loft(WOOD_D, [[0.3, 0.018, 0.06, 0.06], [0.46, 0.018, 0.06, 0.06]]);
    b.box(STEEL_L, [0.05, 0.02, 0.26], [0, 0.082, 0.5]);                       // heat shield
    b.box(STEEL_D, [0.012, 0.03, 0.09], [0, -0.04, 0.04]);
    return { fore: [0, 0.0, 0.38], muzzle: [0, 0.055, 0.72], butt: -0.33, hold: 'rifle' };
  },
  bar: (b) => {
    stock(b, WOOD, 0.34, { buttH: 0.14 });
    b.box(STEEL, [0.05, 0.085, 0.3], [0, 0.03, 0.12]);
    b.loft(WOOD, [[0.27, 0.01, 0.062, 0.07], [0.48, 0.016, 0.056, 0.06]]);
    b.cylz(STEEL, 0.032, 0.27, 0.86, 0, 0.05, 6); b.cylz(STEEL_D, 0.04, 0.84, 0.9, 0, 0.05, 6);
    b.cylz(STEEL_D, 0.026, 0.3, 0.6, 0, 0.022, 6);
    b.box(STEEL_D, [0.036, 0.17, 0.07], [0, -0.09, 0.16]);                      // magazine
    b.box(STEEL_D, [0.015, 0.035, 0.1], [0, -0.045, 0.02]);
    b.box(STEEL_D, [0.014, 0.014, 0.3], [0.03, 0.02, 0.68], [0.25, 0.12, 0]); b.box(STEEL_D, [0.014, 0.014, 0.3], [-0.03, 0.02, 0.68], [0.25, -0.12, 0]); // folded bipod
    b.box(LEATHER, [0.01, 0.03, 0.5], [0.032, -0.02, 0.1]);
    return { fore: [0, -0.01, 0.37], muzzle: [0, 0.05, 0.9], butt: -0.34, hold: 'rifle' };
  },
  fg42: (b) => {
    b.loft(STEEL_D, [[-0.3, 0.0, 0.045, 0.1], [-0.26, 0.005, 0.045, 0.085], [-0.06, 0.02, 0.04, 0.06]]);
    b.box(STEEL, [0.046, 0.07, 0.36], [0, 0.03, 0.12]);
    b.box(BAKELITE, [0.036, 0.11, 0.045], [0, -0.05, -0.01], [-0.6, 0, 0]);    // raked pistol grip
    b.loft(WOOD, [[0.2, 0.012, 0.052, 0.055], [0.42, 0.016, 0.048, 0.05]]);
    b.cylz(STEEL, 0.028, 0.3, 0.72, 0, 0.045, 6); b.cylz(STEEL_D, 0.042, 0.66, 0.74, 0, 0.045, 6);
    b.box(STEEL_D, [0.2, 0.05, 0.035], [0.11, 0.03, 0.1]);                      // side magazine (left)
    b.box(STEEL_D, [0.03, 0.03, 0.22], [0, 0.095, 0.12]);                       // scope/sight block
    b.box(STEEL_D, [0.014, 0.014, 0.28], [0.028, 0.02, 0.55], [0.2, 0.1, 0]); b.box(STEEL_D, [0.014, 0.014, 0.28], [-0.028, 0.02, 0.55], [0.2, -0.1, 0]);
    return { fore: [0, -0.012, 0.32], muzzle: [0, 0.045, 0.74], butt: -0.3, hold: 'rifle' };
  },
  thompson: (b) => {
    stock(b, WOOD, 0.3, { buttH: 0.12, drop: 0.05 });
    b.box(STEEL, [0.05, 0.075, 0.27], [0, 0.03, 0.11]);
    b.box(WOOD_D, [0.036, 0.1, 0.045], [0, -0.05, -0.005], [-0.35, 0, 0]);
    b.loft(WOOD, [[0.25, 0.0, 0.05, 0.05], [0.4, 0.004, 0.048, 0.046]]);       // horizontal foregrip
    b.cylz(STEEL, 0.034, 0.24, 0.5, 0, 0.042, 6); b.cylz(STEEL_D, 0.046, 0.5, 0.56, 0, 0.042, 6);
    for (let i = 0; i < 4; i++) b.cylz(STEEL_D, 0.044, 0.27 + i * 0.045, 0.285 + i * 0.045, 0, 0.042, 6); // cooling fins
    b.box(STEEL_D, [0.032, 0.2, 0.05], [0, -0.1, 0.19], [0.06, 0, 0]);         // stick magazine
    b.box(STEEL_D, [0.012, 0.03, 0.08], [0, -0.035, 0.05]);
    b.box(STEEL_D, [0.024, 0.02, 0.03], [0, 0.078, 0.02]);
    return { fore: [0, -0.02, 0.33], muzzle: [0, 0.042, 0.56], butt: -0.3, hold: 'rifle' };
  },
  grease: (b) => {
    b.cylz(STEEL, 0.058, -0.06, 0.24, 0, 0.03, 8); b.cylz(STEEL_D, 0.028, 0.24, 0.44, 0, 0.03, 6);
    b.box(STEEL_D, [0.034, 0.105, 0.045], [0, -0.045, -0.01], [-0.3, 0, 0]);
    b.box(STEEL_D, [0.034, 0.22, 0.042], [0, -0.1, 0.15]);                      // magazine doubles as foregrip
    b.box(STEEL_L, [0.01, 0.012, 0.28], [0.022, 0.02, -0.19]); b.box(STEEL_L, [0.01, 0.012, 0.28], [-0.022, 0.02, -0.19]); // wire stock
    b.box(STEEL_L, [0.056, 0.07, 0.012], [0, 0.0, -0.33]);
    b.box(STEEL_D, [0.012, 0.028, 0.07], [0, -0.02, 0.05]);
    return { fore: [0, -0.1, 0.15], muzzle: [0, 0.03, 0.44], butt: -0.33, hold: 'rifle' };
  },
  mp40: (b) => {
    b.cylz(STEEL, 0.05, -0.07, 0.25, 0, 0.032, 8); b.cylz(STEEL_D, 0.026, 0.25, 0.48, 0, 0.032, 6);
    b.box(BAKELITE, [0.044, 0.05, 0.26], [0, -0.012, 0.08]);
    b.box(BAKELITE, [0.036, 0.105, 0.045], [0, -0.06, -0.012], [-0.25, 0, 0]);
    b.box(STEEL_D, [0.03, 0.25, 0.04], [0, -0.14, 0.2]);                        // long straight magazine
    b.box(STEEL_D, [0.036, 0.04, 0.06], [0, -0.01, 0.2]);
    b.box(STEEL_D, [0.012, 0.022, 0.1], [0, 0.005, 0.4]);                       // barrel rest
    b.box(STEEL_L, [0.012, 0.014, 0.3], [0.02, -0.045, 0.06]); b.box(STEEL_L, [0.012, 0.014, 0.3], [-0.02, -0.045, 0.06]); // folded stock
    b.box(STEEL_D, [0.012, 0.03, 0.016], [0, 0.066, 0.46]);
    return { fore: [0, -0.13, 0.2], muzzle: [0, 0.032, 0.48], butt: -0.12, hold: 'rifle' };
  },
  colt: (b) => pistol(b, STEEL, WOOD_D),
  p38: (b) => pistol(b, STEEL_D, BAKELITE),
  mg42: (b) => {
    b.loft(WOOD_D, [[-0.4, -0.02, 0.05, 0.13], [-0.34, -0.015, 0.045, 0.1], [-0.12, 0.02, 0.04, 0.06]]);  // fishtail stock
    b.box(STEEL, [0.06, 0.09, 0.42], [0, 0.03, 0.09]);
    b.box(STEEL_L, [0.066, 0.02, 0.26], [0, 0.085, 0.1]);                       // top cover
    b.box(BAKELITE, [0.036, 0.1, 0.045], [0, -0.055, -0.01], [-0.25, 0, 0]);
    b.box(STEEL_D, [0.056, 0.07, 0.52], [0, 0.035, 0.56]);                      // barrel shroud
    for (let i = 0; i < 5; i++) b.box(0x16171a, [0.06, 0.03, 0.05], [0, 0.04, 0.38 + i * 0.09]); // cooling slots
    b.cylz(STEEL, 0.03, 0.82, 0.9, 0, 0.035, 6); b.cylz(STEEL_D, 0.062, 0.88, 0.96, 0, 0.035, 8, 0.6);
    b.box(STEEL_D, [0.016, 0.33, 0.016], [0.1, -0.11, 0.74], [0.25, 0, 0.55]); b.box(STEEL_D, [0.016, 0.33, 0.016], [-0.1, -0.11, 0.74], [0.25, 0, -0.55]); // bipod
    b.box(STEEL_D, [0.05, 0.012, 0.02], [0.185, -0.265, 0.7]); b.box(STEEL_D, [0.05, 0.012, 0.02], [-0.185, -0.265, 0.7]);
    b.cylx(OD_DE, 0.15, 0.07, [0.075, -0.01, 0.16], 10);                        // belt drum
    for (let i = 0; i < 5; i++) b.box(BRASS, [0.03, 0.05, 0.018], [-0.05 - i * 0.012, -0.0 - i * 0.045, 0.14], [0, 0, 0.2]); // loose belt
    return { fore: [0, -0.02, 0.34], muzzle: [0, 0.035, 0.96], butt: -0.4, hold: 'mg', deployY: 0.3, prop: 0.74 };
  },
  browning30: (b) => {
    b.box(STEEL, [0.07, 0.115, 0.36], [0, 0.03, 0.05]);
    b.box(STEEL_L, [0.076, 0.02, 0.2], [0, 0.095, 0.08]);
    b.box(WOOD_D, [0.036, 0.11, 0.045], [0, -0.06, -0.13], [-0.2, 0, 0]);       // pistol grip at the back plate
    b.cylz(STEEL_D, 0.07, 0.23, 0.82, 0, 0.045, 8); b.cylz(0x18191c, 0.074, 0.3, 0.74, 0, 0.045, 8, 1, { pal: [0x18191c, STEEL_D, STEEL_D] });
    b.cylz(STEEL, 0.045, 0.82, 0.9, 0, 0.045, 6);
    // M2 tripod
    b.cyl(STEEL_D, 0.05, 0.1, [0, -0.07, 0.12], null, 6);
    b.box(OD, [0.03, 0.03, 0.5], [0, -0.21, 0.36], [0.42, 0, 0]);
    b.box(OD, [0.03, 0.03, 0.52], [0.17, -0.2, -0.1], [-0.4, -0.75, 0]); b.box(OD, [0.03, 0.03, 0.52], [-0.17, -0.2, -0.1], [-0.4, 0.75, 0]);
    b.box(OD, [0.3, 0.02, 0.02], [0, -0.2, -0.08]);
    b.box(OD, [0.11, 0.13, 0.2], [0.115, -0.04, 0.06]);                         // ammo box
    for (let i = 0; i < 4; i++) b.box(BRASS, [0.02, 0.022, 0.07], [0.045 + i * 0.012, 0.04 + (i === 0 ? 0.01 : 0.02), 0.06]);
    return { fore: [0.02, 0.1, 0.02], muzzle: [0, 0.045, 0.9], butt: -0.14, hold: 'mg', deployY: 0.33, prop: 0.4 };
  },
  bazooka: (b) => {
    b.cylz(OD, 0.085, -0.56, 0.84, 0, 0.1, 8, 1, { open: false });
    b.cylz(0x23261a, 0.07, 0.835, 0.845, 0, 0.1, 8); b.cylz(0x23261a, 0.07, -0.565, -0.555, 0, 0.1, 8);
    b.cylz(OD, 0.12, 0.8, 0.84, 0, 0.1, 8, 0.75); b.cylz(STEEL_D, 0.1, -0.56, -0.5, 0, 0.1, 8);   // muzzle ring, tail guard
    b.loft(WOOD, [[-0.34, 0.0, 0.045, 0.1], [-0.1, 0.03, 0.045, 0.06]]);        // shoulder stock
    b.box(WOOD, [0.036, 0.11, 0.045], [0, 0.0, 0.0], [-0.2, 0, 0]); b.box(WOOD, [0.036, 0.1, 0.045], [0, 0.005, 0.2], [-0.1, 0, 0]);
    b.box(STEEL_D, [0.012, 0.07, 0.012], [0.05, 0.17, 0.36]); b.box(STEEL_D, [0.012, 0.05, 0.012], [0.05, 0.16, 0.02]);
    b.box(STEEL_D, [0.05, 0.03, 0.08], [0, 0.04, -0.4]);
    return { fore: [0, 0.0, 0.2], muzzle: [0, 0.1, 0.84], butt: -0.34, hold: 'tube', back: -0.56 };
  },
  schreck: (b) => {
    b.cylz(DGELB, 0.105, -0.72, 0.92, 0, 0.11, 8);
    b.cylz(0x2a2618, 0.088, 0.915, 0.925, 0, 0.11, 8); b.cylz(0x2a2618, 0.088, -0.725, -0.715, 0, 0.11, 8);
    b.cylz(DGELB, 0.15, -0.72, -0.64, 0, 0.11, 8, 0.72);                        // rear cone
    b.cylz(STEEL_D, 0.12, 0.9, 0.925, 0, 0.11, 8);
    b.box(DGELB, [0.34, 0.3, 0.012], [0.07, 0.17, 0.28]); b.box(0x9fb4c0, [0.07, 0.05, 0.016], [0.11, 0.25, 0.28]); // blast shield with window
    b.box(STEEL_D, [0.036, 0.1, 0.045], [0, 0.0, 0.0], [-0.2, 0, 0]); b.box(STEEL_D, [0.036, 0.1, 0.045], [0, 0.005, 0.18]);
    b.box(STEEL_D, [0.05, 0.06, 0.2], [0, 0.03, 0.09]); b.box(STEEL_D, [0.1, 0.05, 0.03], [0, 0.03, -0.26]);
    return { fore: [0, 0.0, 0.18], muzzle: [0, 0.11, 0.92], butt: -0.3, hold: 'tube', back: -0.72 };
  },
  flamer: (b) => flameWand(b, OD),
  flammen: (b) => flameWand(b, PGRAU),
};
const OD_DE = 0x454d47;

function pistol(b, metal, grip) {
  b.box(metal, [0.032, 0.05, 0.2], [0, 0.045, 0.07]);
  b.box(grip, [0.03, 0.11, 0.048], [0, -0.025, -0.005], [-0.22, 0, 0]);
  b.box(STEEL_D, [0.012, 0.03, 0.05], [0, 0.0, 0.05]);
  return { fore: [0, -0.03, 0.02], muzzle: [0, 0.045, 0.17], butt: -0.03, hold: 'pistol' };
}
function flameWand(b, col) {
  b.cylz(STEEL_D, 0.032, -0.22, 0.7, 0, 0.02, 6);
  b.cylz(col, 0.05, -0.2, 0.06, 0, 0.02, 6);
  b.cylz(STEEL_L, 0.05, 0.68, 0.78, 0, 0.02, 6, 0.7); b.box(STEEL_D, [0.02, 0.05, 0.04], [0, 0.06, 0.72]);
  b.box(col, [0.034, 0.11, 0.044], [0, -0.05, 0.0], [-0.15, 0, 0]); b.box(col, [0.034, 0.11, 0.044], [0, -0.05, 0.4], [0.1, 0, 0]);
  b.cylz(0x1c1c1c, 0.036, -0.34, -0.2, 0, 0.0, 6); b.cyl(0x1c1c1c, 0.036, 0.2, [0, -0.09, -0.34], [0.3, 0, 0], 6); // hose stub
  return { fore: [0, -0.04, 0.4], muzzle: [0, 0.02, 0.78], butt: -0.22, hold: 'flame' };
}

// Crew-served mortar, built around the base plate (origin on the ground, firing towards +z).
export function buildMortar(b, big) {
  const c = big ? 0x4a4f4c : OD, s = big ? 1.25 : 1;
  b.box(STEEL_D, [0.26 * s, 0.03, 0.3 * s], [0, 0.02, 0], [0.12, 0, 0]);
  const L = 0.74 * s, el = 0.42;
  b.cyl(c, 0.085 * s, L, [0, Math.cos(el) * L / 2 + 0.03, Math.sin(el) * L / 2], [el, 0, 0], 8);
  b.cyl(0x15161a, 0.066 * s, 0.01, [0, Math.cos(el) * L + 0.035, Math.sin(el) * L], [el, 0, 0], 8);
  b.cyl(STEEL_D, 0.11 * s, 0.05, [0, Math.cos(el) * L * 0.62 + 0.03, Math.sin(el) * L * 0.62], [el, 0, 0], 8);
  const cy = Math.cos(el) * L * 0.62 + 0.03, cz = Math.sin(el) * L * 0.62;
  for (const sx of [-1, 1]) b.box(STEEL_D, [0.022, 0.6 * s, 0.022], [sx * 0.14 * s, cy / 2, cz + 0.13 * s], [0.42, 0, -sx * 0.42]);
  b.box(STEEL_D, [0.3 * s, 0.018, 0.018], [0, cy * 0.45, cz + 0.16 * s]);
  // ready rounds
  for (let i = 0; i < 3; i++) { b.cyl(c, 0.05 * s, 0.2 * s, [-0.3 * s, 0.035, -0.1 + i * 0.09], [0, 0, Math.PI / 2], 6); b.cone(BRASS, [0.05 * s, 0.07 * s, 0.05 * s], [-0.43 * s, 0.035, -0.1 + i * 0.09], [0, 0, Math.PI / 2], null, 6); }
  return { top: [0, Math.cos(el) * L + 0.03, Math.sin(el) * L] };
}

export function buildShovel(b) {
  b.cylz(WOOD, 0.03, 0, 0.72, 0, 0, 6);
  b.box(WOOD, [0.09, 0.03, 0.03], [0, 0, 0]);
  b.loft(STEEL_L, [[0.7, 0, 0.13, 0.014], [0.9, 0, 0.14, 0.014], [0.98, 0, 0.06, 0.012]]);
  return { r: [0, 0, 0.04], l: [0, 0, 0.46] };
}

export function buildWeapon(b, key) {
  const f = MODELS[key];
  return f ? f(b) : { fore: [0, 0, 0], muzzle: [0, 0, 0.3], butt: 0, hold: 'none' };
}
