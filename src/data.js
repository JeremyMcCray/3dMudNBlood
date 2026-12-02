// Static game data: field, weapons, units, structures, support, enemies.

export const HALF_W = 26;   // field spans x in [-26, 26]
export const HALF_L = 36;   // z in [-36, 36]; Germans enter at -36, your line is +36
export const BREACH_LIMIT = 10;
export const WAVE_INTERVAL = 27;

export const RANKS = [
  { name: 'Pvt', xp: 0 }, { name: 'Pfc', xp: 10 }, { name: 'Cpl', xp: 25 },
  { name: 'Sgt', xp: 45 }, { name: 'SSgt', xp: 65 }, { name: 'MSgt', xp: 85 },
];

// type: bullet | rocket | cannon | mortar | flame
// dmg [min,max]; range; cd = seconds between trigger pulls; burst = rounds per pull;
// gap = seconds between burst rounds; mag = trigger pulls per magazine; reload seconds;
// acc = accuracy multiplier; sup = suppression per round; ap = damage multiplier vs light armour
export const WEAPONS = {
  // --- Allied
  lebel:       { name: 'Old hunting rifle', type: 'bullet', dmg: [16, 38], range: 26, cd: 2.8, mag: 3, reload: 4.0, acc: 0.8, sup: 6, snd: 'rifle' },
  springfield: { name: 'M1903 Springfield', type: 'bullet', dmg: [30, 62], range: 30, cd: 2.3, mag: 5, reload: 3.6, acc: 1.0, sup: 8, snd: 'rifle' },
  carbine:     { name: 'M1 Carbine', type: 'bullet', dmg: [18, 38], range: 26, cd: 0.95, mag: 15, reload: 3.0, acc: 1.0, sup: 6, snd: 'carbine' },
  garand:      { name: 'M1 Garand', type: 'bullet', dmg: [30, 62], range: 31, cd: 1.15, mag: 8, reload: 2.6, acc: 1.05, sup: 8, snd: 'rifle' },
  thompson:    { name: 'Thompson SMG', type: 'bullet', dmg: [14, 30], range: 17, cd: 1.3, burst: 4, gap: 0.09, mag: 5, reload: 3.0, acc: 0.85, sup: 7, snd: 'smg' },
  grease:      { name: 'M3 Grease Gun', type: 'bullet', dmg: [13, 28], range: 16, cd: 1.5, burst: 4, gap: 0.12, mag: 7, reload: 3.0, acc: 0.85, sup: 7, snd: 'smg' },
  bar:         { name: 'BAR', type: 'bullet', dmg: [26, 52], range: 31, cd: 1.5, burst: 4, gap: 0.12, mag: 5, reload: 3.2, acc: 0.95, sup: 11, snd: 'mg' },
  shotgun:     { name: 'Trench shotgun', type: 'bullet', dmg: [55, 120], range: 10, cd: 1.3, mag: 6, reload: 4.0, acc: 1.6, sup: 10, snd: 'shotgun' },
  colt:        { name: 'Colt .45', type: 'bullet', dmg: [14, 30], range: 13, cd: 1.2, mag: 7, reload: 2.5, acc: 0.9, sup: 4, snd: 'pistol' },
  browning30:  { name: 'Browning .30 cal', type: 'bullet', dmg: [22, 46], range: 34, cd: 1.7, burst: 7, gap: 0.085, mag: 9, reload: 5.0, acc: 0.8, sup: 13, snd: 'mg', setup: 1.6, ap: 0.3 },
  spring_scope:{ name: 'Scoped Springfield', type: 'bullet', dmg: [80, 170], range: 200, cd: 3.6, mag: 5, reload: 3.6, acc: 1.5, sup: 16, snd: 'sniper', head: 0.15 },
  bazooka:     { name: 'M1 Bazooka', type: 'rocket', dmg: [260, 560], range: 34, cd: 6.5, mag: 1, reload: 0, acc: 0.9, blast: 3.2, snd: 'rocket' },
  flamer:      { name: 'M2 Flamethrower', type: 'flame', dmg: [10, 16], range: 8.5, cd: 0.16, mag: 9999, reload: 0, acc: 1, snd: 'flame' },
  mortar60:    { name: '60mm Mortar', type: 'mortar', dmg: [50, 140], range: 62, minRange: 13, cd: 6.5, mag: 1, reload: 0, acc: 1, blast: 4.5, snd: 'mortar', setup: 1.5 },
  sherman75:   { name: '75mm Gun', type: 'cannon', dmg: [220, 480], range: 44, cd: 5.5, mag: 1, reload: 0, acc: 1.1, blast: 3.6, snd: 'cannon' },
  at57:        { name: '57mm AT Gun', type: 'cannon', dmg: [340, 640], range: 52, cd: 5.0, mag: 1, reload: 0, acc: 1.25, blast: 2.4, snd: 'cannon' },
  veh_mg:      { name: '.30 cal MG', type: 'bullet', dmg: [20, 42], range: 30, cd: 1.6, burst: 6, gap: 0.09, mag: 999, reload: 0, acc: 0.75, sup: 12, snd: 'mg', ap: 0.3 },
  // --- German
  volks:       { name: 'Old rifle', type: 'bullet', dmg: [14, 34], range: 24, cd: 3.2, mag: 5, reload: 4.5, acc: 0.7, sup: 5, snd: 'rifle' },
  k98:         { name: 'Kar98k', type: 'bullet', dmg: [28, 58], range: 29, cd: 2.6, mag: 5, reload: 3.8, acc: 0.95, sup: 8, snd: 'rifle' },
  mp40:        { name: 'MP40', type: 'bullet', dmg: [13, 28], range: 16, cd: 1.5, burst: 4, gap: 0.11, mag: 6, reload: 3.0, acc: 0.85, sup: 7, snd: 'smg' },
  g43:         { name: 'Gewehr 43', type: 'bullet', dmg: [28, 56], range: 30, cd: 1.3, mag: 10, reload: 3.0, acc: 1.0, sup: 8, snd: 'rifle' },
  fg42:        { name: 'FG 42', type: 'bullet', dmg: [22, 46], range: 27, cd: 1.6, burst: 3, gap: 0.1, mag: 6, reload: 3.0, acc: 0.95, sup: 9, snd: 'mg' },
  p38:         { name: 'Walther P38', type: 'bullet', dmg: [10, 24], range: 13, cd: 1.5, mag: 8, reload: 2.5, acc: 0.8, sup: 3, snd: 'pistol' },
  mg42:        { name: 'MG42', type: 'bullet', dmg: [22, 46], range: 33, cd: 1.9, burst: 9, gap: 0.06, mag: 7, reload: 5.5, acc: 0.72, sup: 15, snd: 'mg42', setup: 2.0 },
  k98_scope:   { name: 'Scoped Kar98k', type: 'bullet', dmg: [70, 150], range: 200, cd: 4.6, mag: 5, reload: 4.0, acc: 1.35, sup: 16, snd: 'sniper', head: 0.1 },
  knife:       { name: 'Knife & MP40', type: 'bullet', dmg: [16, 34], range: 12, cd: 1.3, burst: 3, gap: 0.1, mag: 8, reload: 3.0, acc: 1.0, sup: 7, snd: 'smg' },
  flammen:     { name: 'Flammenwerfer 35', type: 'flame', dmg: [10, 16], range: 8.5, cd: 0.16, mag: 9999, reload: 0, acc: 1, snd: 'flame' },
  schreck:     { name: 'Panzerschreck', type: 'rocket', dmg: [280, 600], range: 32, cd: 8.0, mag: 1, reload: 0, acc: 0.85, blast: 3.2, snd: 'rocket' },
  granat:      { name: 'Granatwerfer 34', type: 'mortar', dmg: [40, 115], range: 60, minRange: 13, cd: 9.0, mag: 1, reload: 0, acc: 1, blast: 4.0, snd: 'mortar', setup: 2.0 },
  kwk75:       { name: '7.5cm KwK 40', type: 'cannon', dmg: [200, 440], range: 40, cd: 7.0, mag: 1, reload: 0, acc: 1.0, blast: 3.6, snd: 'cannon' },
  kwk88:       { name: '8.8cm KwK 36', type: 'cannon', dmg: [320, 640], range: 46, cd: 7.5, mag: 1, reload: 0, acc: 1.15, blast: 4.2, snd: 'cannon' },
  mg34:        { name: 'MG34', type: 'bullet', dmg: [20, 42], range: 29, cd: 2.2, burst: 6, gap: 0.08, mag: 999, reload: 0, acc: 0.68, sup: 13, snd: 'mg42', ap: 0.3 },
};

// Allied units. skill/morale are [min,max] rolled at deployment ("you get who you get").
export const ALLIES = {
  frenchie: { name: 'Frenchie', cost: 1, hp: 75, skill: [8, 28], morale: [18, 42], speed: 3.3, weapon: 'lebel',
    desc: 'French Resistance volunteer. Cheap, brave enough, cannot shoot straight.', look: { coat: 0x2f3b55, pants: 0x4a4038, hat: 'beret', hatCol: 0x1c2233, gun: 'rifle' } },
  rifleman: { name: 'Rifleman', cost: 2, hp: 100, skill: [20, 52], morale: [30, 62], speed: 3.4, weapon: 'springfield',
    desc: 'Regular GI with a Springfield. Stats are random; experience makes him deadly.', look: { gun: 'rifle' } },
  officer:  { name: 'Officer', cost: 3, hp: 100, skill: [25, 50], morale: [55, 80], speed: 3.4, weapon: 'colt', officer: true,
    desc: 'Steadies nearby men, unlocks Orders, and sometimes wrangles extra TP. His death shakes everyone.', look: { hat: 'm1', stripe: true, gun: 'pistol' } },
  medic:    { name: 'Medic', cost: 3, hp: 100, skill: [0, 0], morale: [40, 70], speed: 4.6, weapon: null, medic: true,
    desc: 'Unarmed and fast. Slowly heals every soldier near him.', look: { hatCol: 0xe8e8e0, cross: true, pack: 'med', gun: 'none' } },
  engineer: { name: 'Engineer', cost: 4, hp: 100, skill: [20, 45], morale: [30, 60], speed: 3.0, weapon: 'grease', engineer: true,
    desc: 'Required to build defenses. Walks to the site and digs in under fire.', look: { pack: 'tool', gun: 'smg' } },
  signaler: { name: 'Signaler', cost: 3, hp: 100, skill: [15, 40], morale: [30, 60], speed: 2.6, weapon: 'carbine', signaler: true,
    desc: 'Required for artillery and air support. Slow; calls take time, less with experience.', look: { pack: 'radio', gun: 'rifle' } },
  gunner:   { name: 'Gunner', cost: 4, hp: 100, skill: [25, 50], morale: [35, 65], speed: 2.8, weapon: 'browning30',
    desc: '.30 cal machine gun. Pins whole groups. Needs a moment to set up after moving.', look: { gun: 'mg' } },
  bazooka:  { name: 'Bazooka', cost: 4, hp: 100, skill: [25, 50], morale: [30, 60], speed: 3.0, weapon: 'bazooka', antiTank: true,
    desc: 'Rocket launcher. Hunts vehicles first. Slow to reload, wild at low skill.', look: { gun: 'tube' } },
  flamer:   { name: 'Flamethrower', cost: 3, hp: 100, skill: [30, 50], morale: [35, 65], speed: 2.9, weapon: 'flamer', fuel: true,
    desc: 'Short range, horrifying. Burns friend and foe; the tank can blow if hit.', look: { pack: 'fuel', gun: 'flame' } },
  specops:  { name: 'Spec Ops', cost: 5, hp: 110, skill: [55, 75], morale: [80, 95], speed: 4.2, weapon: 'grease', grenades: 3, fearless: true,
    desc: 'Elite. Grease gun, grenades, never routs. A bullet magnet.', look: { hat: 'beret', hatCol: 0x8c1d18, gun: 'smg' } },
  scout:    { name: 'Scout', cost: 6, hp: 100, skill: [35, 55], morale: [40, 70], speed: 4.4, weapon: 'carbine', detect: 44, scout: true,
    desc: 'Spots camouflaged snipers and infiltrators at long range and reports when the next wave is due.', look: { hat: 'cap', hatCol: 0x4c5233, gun: 'rifle' } },
  sniper:   { name: 'Sniper', cost: 6, hp: 100, skill: [50, 72], morale: [45, 75], speed: 3.0, weapon: 'spring_scope', detect: 36, stealth: true,
    desc: 'Unlimited range, headshots, spots camouflage. Hard for the enemy to see until he fires.', look: { hat: 'cap', hatCol: 0x37401f, coat: 0x3d4526, gun: 'long' } },
  mortar:   { name: 'Mortar', cost: 8, hp: 100, skill: [25, 50], morale: [35, 65], speed: 2.5, weapon: 'mortar60',
    desc: '60mm mortar. Shells the far field. Has a minimum range and will happily hit your own men.', look: { gun: 'mortar' } },
  para:     { name: 'Paratroopers', cost: 12, hp: 100, skill: [40, 62], morale: [60, 85], speed: 3.8, weapon: 'garand', grenades: 1, squad: 4, airdrop: true,
    desc: 'Four airborne veterans with Garands dropped where you point. Mind the trees.', look: { hatCol: 0x3f4a2a, gun: 'rifle' } },
  // vehicles / emplacements
  atgun:    { name: 'M1 57mm AT Gun', cost: 8, vehicle: true, hp: 320, armor: 1, speed: 0.9, weapons: ['at57'], skill: [45, 60], model: 'atgun', radius: 1.4,
    desc: 'Towed anti-tank gun. Kills armour from across the map. Crawls when moved.' },
  jeep:     { name: 'Jeep', cost: 6, vehicle: true, hp: 480, armor: 0, speed: 7.0, weapons: ['veh_mg'], skill: [35, 50], model: 'jeep', radius: 1.5,
    desc: 'Fast .30 cal gun platform. Soaks rifle fire, fears anything heavier.' },
  tank:     { name: 'M4 Sherman', cost: 20, vehicle: true, hp: 1000, armor: 2, speed: 2.6, weapons: ['sherman75', 'veh_mg'], skill: [45, 60], model: 'sherman', radius: 2.2,
    desc: 'Medium tank. Immune to rifles; draws every Panzerschreck on the field.' },
};
export const UNIT_MENU = ['frenchie', 'rifleman', 'officer', 'medic', 'engineer', 'signaler', 'gunner', 'bazooka', 'flamer', 'specops', 'scout', 'sniper', 'mortar', 'atgun', 'jeep', 'para', 'tank'];

// Weapon upgrades / training for a selected foot soldier
export const GEAR = {
  shotgun:  { name: 'Trench Shotgun', cost: 1, weapon: 'shotgun', desc: 'Devastating up close, useless beyond.' },
  grenades: { name: 'Frag Grenades', cost: 1, grenades: 2, desc: 'Two frags. He will throw them at close targets, friends nearby or not.' },
  carbine:  { name: 'M1 Carbine', cost: 2, weapon: 'carbine', desc: 'Light semi-auto. Volume of fire for poor shots.' },
  garand:   { name: 'M1 Garand', cost: 2, weapon: 'garand', desc: 'Semi-auto rifle. Best in skilled hands.' },
  thompson: { name: 'Thompson', cost: 3, weapon: 'thompson', desc: 'Close-range bursts.' },
  bar:      { name: 'BAR', cost: 6, weapon: 'bar', desc: 'Automatic rifle. Long range bursts that pin.' },
  ranger:   { name: 'Ranger Training', cost: 5, ranger: true, desc: 'Garand, a grenade, +15 rifle skill and +20 morale.' },
};
export const GEAR_MENU = ['shotgun', 'grenades', 'carbine', 'garand', 'thompson', 'bar', 'ranger'];

// Constructions (need an Engineer). hw/hd = half extents on x/z.
export const STRUCTS = {
  sandbag: { name: 'Sandbags', cost: 1, time: 5, hp: 220, hw: 1.9, hd: 0.5, desc: 'A low wall. Good cover for men right behind it. Explosives wreck it.' },
  wire:    { name: 'Barbed Wire', cost: 1, time: 5, hp: 160, hw: 3.4, hd: 0.8, desc: 'Slows and cuts infantry crossing it. Vehicles crush it.' },
  mines:   { name: 'Minefield', cost: 1, time: 6, hp: 1, hw: 2.2, hd: 1.2, desc: 'Three mines. Great against bikes and cars.' },
  trench:  { name: 'Trench', cost: 2, time: 10, hp: 99999, hw: 3.4, hd: 1.0, desc: 'Strong cover from bullets and some from blasts. Cannot be destroyed.' },
  bunker:  { name: 'Bunker', cost: 5, time: 18, hp: 900, hw: 2.6, hd: 2.1, desc: 'Log bunker for four. Shrugs off bullets, artillery and air attack. Fire and tanks are another matter.' },
  camnet:  { name: 'Camo Net', cost: 5, time: 9, hp: 70, hw: 4.2, hd: 4.2, desc: 'Hides everyone under it from enemy artillery and aircraft. Fragile.' },
  antenna: { name: 'Antenna', cost: 1, time: 6, hp: 80, hw: 0.5, hd: 0.5, desc: 'Radio calls go through much faster.' },
  radar:   { name: 'Radar', cost: 3, time: 12, hp: 160, hw: 1.0, hd: 1.0, desc: 'Early warning: fighters usually intercept enemy air raids.' },
};
export const STRUCT_MENU = ['sandbag', 'wire', 'mines', 'trench', 'bunker', 'camnet', 'antenna', 'radar'];

// Radio support (needs a Signaler)
export const SUPPORT = {
  arty:    { name: '81mm Barrage', cost: 4, time: 9, target: true, radius: 7, desc: 'Six mortar rounds on the marked area.' },
  heavy:   { name: '155mm Fire Mission', cost: 8, time: 13, target: true, radius: 10, desc: 'Ten heavy shells. Flattens an area, and anyone of yours in it.' },
  strafe:  { name: 'P-47 Strafing Run', cost: 5, time: 10, target: true, radius: 3, line: true, desc: 'A fighter rakes a line across the whole field at the marked depth.' },
  bombs:   { name: 'Bomb Run', cost: 9, time: 12, target: true, radius: 5, line: true, desc: 'Five 250 lb bombs dropped in a row across the marked depth. Kills tanks.' },
  airsup:  { name: 'Air Superiority', cost: 3, time: 8, desc: 'Fighter cover for three minutes: enemy aircraft are driven off.' },
  sitrep:  { name: 'Sitrep', cost: 1, time: 5, desc: 'Report in to HQ. Usually nothing. One time in ten they send 5 TP.' },
};
export const SUPPORT_MENU = ['arty', 'heavy', 'strafe', 'bombs', 'airsup', 'sitrep'];

export const ORDERS = {
  focus:    { name: 'Concentrate Fire', cost: 0, officer: true, target: 'enemy', cd: 45, desc: 'Every man in range fires on one enemy with improved aim.' },
  hold:     { name: 'Hold Fire', cost: 0, officer: true, cd: 15, desc: 'Cease fire for 10 seconds. Let them walk into the open.' },
  heroism:  { name: 'Heroism', cost: 4, officer: true, target: 'ally', desc: 'A Corporal or better is raised to 200 health and full morale.' },
  taunt:    { name: 'Taunt', cost: 0, cd: 20, key: 'r', desc: 'Call the next wave in right now for +1 TP.' },
  retreat:  { name: 'Surrender', cost: 0, desc: 'End the battle and tally the score.' },
};
export const ORDER_MENU = ['focus', 'hold', 'heroism', 'taunt', 'retreat'];
// Hotkeys: an order with a `key` fires from the keyboard whichever menu tab is open.
export const ORDER_KEYS = Object.fromEntries(ORDER_MENU.filter((k) => ORDERS[k].key).map((k) => [ORDERS[k].key, k]));

// German forces. cost = wave budget; min = first wave they can appear.
export const ENEMIES = {
  volks:     { name: 'Volkssturm', cost: 1, min: 1, w: 5, hp: 60, skill: [5, 22], morale: [15, 35], speed: 1.5, weapon: 'volks', look: { coat: 0x5b4a3a, pants: 0x3c352c, hat: 'cap', hatCol: 0x3a3028, gun: 'rifle' } },
  wehr:      { name: 'Wehrmacht', cost: 2, min: 1, w: 8, hp: 100, skill: [18, 40], morale: [30, 55], speed: 1.6, weapon: 'k98', look: { gun: 'rifle' } },
  pzgren:    { name: 'Panzergrenadier', cost: 3, min: 4, w: 5, hp: 100, skill: [25, 45], morale: [40, 65], speed: 1.7, weapon: 'k98', grenades: 2, look: { coat: 0x5c6152, gun: 'rifle' } },
  ss:        { name: 'Waffen SS', cost: 3, min: 6, w: 5, hp: 110, skill: [28, 48], morale: [70, 92], speed: 2.1, weapon: 'mp40', aggressive: true, look: { coat: 0x2c2d2b, pants: 0x262725, gun: 'smg' } },
  ss12:      { name: '12th SS Panzer', cost: 3, min: 9, w: 4, hp: 100, skill: [32, 52], morale: [60, 85], speed: 1.8, weapon: 'g43', look: { coat: 0x5a5a3a, pants: 0x4a4a32, gun: 'rifle' } },
  officer:   { name: 'German Officer', cost: 3, min: 5, w: 2, hp: 100, skill: [25, 45], morale: [60, 85], speed: 1.5, weapon: 'p38', officer: true, look: { hat: 'peak', hatCol: 0x4d5450, gun: 'pistol' } },
  mg42:      { name: 'MG42 Gunner', cost: 4, min: 7, w: 3, hp: 100, skill: [28, 46], morale: [45, 70], speed: 1.4, weapon: 'mg42', support: true, look: { gun: 'mg' } },
  bike:      { name: 'Zündapp KS750', cost: 4, min: 9, w: 2, vehicle: true, hp: 150, armor: 0, speed: 5.5, weapons: ['mg34'], skill: [20, 35], model: 'bike', radius: 1.1, rusher: true },
  sniper:    { name: 'German Sniper', cost: 5, min: 11, w: 2, hp: 90, skill: [50, 70], morale: [50, 75], speed: 1.4, weapon: 'k98_scope', camo: true, support: true, deploy: 36, look: { coat: 0x3c4428, pants: 0x38402a, hat: 'cap', hatCol: 0x343c22, gun: 'long' } },
  flamer:    { name: 'Flammenwerfer', cost: 4, min: 12, w: 2, hp: 100, skill: [30, 45], morale: [50, 75], speed: 1.9, weapon: 'flammen', fuel: true, aggressive: true, look: { pack: 'fuel', gun: 'flame' } },
  mortar:    { name: 'German Mortar', cost: 5, min: 13, w: 2, hp: 100, skill: [25, 45], morale: [40, 65], speed: 1.3, weapon: 'granat', support: true, deploy: 48, look: { gun: 'mortar' } },
  kubel:     { name: 'Kübelwagen', cost: 6, min: 13, w: 2, vehicle: true, hp: 320, armor: 0, speed: 4.2, weapons: ['mg34'], skill: [25, 40], model: 'kubel', radius: 1.5, rusher: true },
  schreck:   { name: 'Panzerschreck', cost: 4, min: 14, w: 2, hp: 100, skill: [30, 50], morale: [40, 65], speed: 1.5, weapon: 'schreck', antiTank: true, look: { gun: 'tube' } },
  fallschirm:{ name: 'Fallschirmjäger', cost: 4, min: 15, w: 2, hp: 100, skill: [40, 58], morale: [70, 90], speed: 1.9, weapon: 'fg42', airdrop: true, look: { coat: 0x4a5560, pants: 0x48503c, hat: 'rimless', gun: 'rifle' } },
  brandenburg:{ name: 'Brandenburger', cost: 5, min: 18, w: 2, hp: 100, skill: [45, 62], morale: [75, 92], speed: 2.3, weapon: 'knife', camo: true, aggressive: true, flanker: true, look: { coat: 0x4f5a34, pants: 0x4a4332, hat: 'm1', hatCol: 0x49522f, gun: 'smg' } },
  halftrack: { name: 'Sd.Kfz. 251', cost: 10, min: 18, w: 2, vehicle: true, hp: 600, armor: 1, speed: 2.6, weapons: ['mg34'], skill: [30, 45], model: 'halftrack', radius: 2.0, carries: 4 },
  panzer:    { name: 'Panzer IV', cost: 17, min: 24, w: 2, vehicle: true, hp: 1100, armor: 2, speed: 1.5, weapons: ['kwk75', 'mg34'], skill: [40, 55], model: 'panzer', radius: 2.2 },
  tiger:     { name: 'Tiger I', cost: 30, min: 38, w: 1, vehicle: true, hp: 2400, armor: 2, speed: 1.1, weapons: ['kwk88', 'mg34'], skill: [50, 65], model: 'tiger', radius: 2.5 },
};

export const BLITZES = [
  { id: 'infantry', name: 'Infantry Blitz', min: 6, mix: ['wehr', 'wehr', 'pzgren', 'volks'], mult: 2.4 },
  { id: 'ss', name: 'SS Blitz', min: 12, mix: ['ss', 'ss', 'ss12'], mult: 2.2 },
  { id: 'motor', name: 'Motorized Blitz', min: 12, mix: ['bike', 'bike', 'kubel'], mult: 2.0 },
  { id: 'sniper', name: 'Sniper Blitz', min: 16, mix: ['sniper'], mult: 1.6 },
  { id: 'para', name: 'Paratrooper Blitz', min: 16, mix: ['fallschirm'], mult: 2.2 },
  { id: 'special', name: 'Special Weapons Blitz', min: 18, mix: ['flamer', 'schreck', 'mg42'], mult: 2.0 },
  { id: 'brand', name: 'Brandenburg Blitz', min: 20, mix: ['brandenburg'], mult: 1.8 },
  { id: 'arty', name: 'Artillery Blitz', min: 14, mix: ['wehr', 'mortar'], mult: 1.2, arty: 3 },
  { id: 'armor', name: 'Panzer Blitz', min: 28, mix: ['panzer', 'halftrack', 'pzgren'], mult: 2.0 },
];

export const SURNAMES = ['Miller', 'Kowalski', 'Hayes', 'Ortiz', 'Brennan', 'Whitlock', 'Dawson', 'Petrakis', 'Novak', 'Ellison', 'Garrity', 'Sorensen', 'Tate', 'Lombardi', 'Finch', 'Holloway', 'Abbott', 'Ramsey', 'Voss', 'Callahan', 'Duquette', 'Mercer', 'Sandoval', 'Pruitt', 'Okafor', 'Lindqvist', 'Barlow', 'Yates', 'Keegan', 'Sutter', 'Marlowe', 'Greer', 'Tobin', 'Vance', 'Castell', 'Winslow', 'Rourke', 'Haskins', 'Leary', 'Boone', 'Stroud', 'Whelan', 'Crane', 'Maddox', 'Farrow', 'Ingram', 'Becker', 'Dillard', 'Foss', 'Quigley'];
export const FRENCH_NAMES = ['Lefèvre', 'Moreau', 'Girard', 'Roussel', 'Marchand', 'Fontaine', 'Besson', 'Aubert', 'Perrin', 'Delacroix', 'Chevalier', 'Gauthier'];
