# Mud & Blood 3D

An unofficial 3D tribute to urbz's *Mud and Blood 2*. All code, models and text here are original, and the recorded sound effects are public-domain (CC0) clips credited in `assets/sounds/CREDITS.md`; nothing is taken from the Flash game.

## Play

Open `index.html` in Chrome, Edge or Firefox. It is one self-contained file (Three.js is bundled in), so it works offline with a double-click.

## The loop

- Germans enter from the far treeline in endless, randomly composed waves and walk for your line. Ten of them past it, or no men left, ends the battle.
- Each wave pays Tactical Points: 2 for the first five waves, then 1. TP buys men, constructions, radio support, orders and gear.
- Your men choose their own targets. You only choose where they stand.
- Every soldier rolls his own rifle skill and morale. Kills earn experience and promotions, which raise skill, morale and rate of fire.
- Incoming fire suppresses and pins. Morale that collapses makes a man run. Losing an officer shakes everyone.
- Engineers build (sandbags, wire, mines, trench, bunker, camo net, antenna, radar). Signalers call artillery and aircraft. Officers unlock Concentrate Fire, Hold Fire and Heroism.
- More than six men in the open invites German artillery and Stukas. Camo nets and bunkers hide them.
- Blitz waves, supply crates, camouflaged snipers and infiltrators, halftracks, Panzers and Tigers arrive as the wave count climbs.

## Controls

| Input | Action |
|---|---|
| Click / drag box / Shift | Select soldiers |
| Right-click ground | Move the selection |
| Click ground | Clear the selection |
| Left menu, then click the field | Deploy, build or mark a target (Shift keeps placing) |
| W A S D, wheel, Q E or right-drag | Pan, zoom, rotate |
| Space, F, Tab, Esc | Pause, speed, next man, cancel |
| 1–5, M, H | Menu tabs, mute, help |
| R | Taunt (call the next wave in now) |

## Changing it

Source is in `src/`. Unit stats, costs, weapons and wave composition are all in `src/data.js`.

Every model is built in code. The only asset files are the sound clips in `assets/sounds/`, which the build embeds into `index.html`; add a variant by dropping in another `<key>-<n>.mp3` and rebuilding.

| File | What it draws |
|---|---|
| `src/soldier.js` | Infantry: uniforms and kit per unit type, the 13-bone rig, poses (walk, aim, kneel, prone, dig, parachute, death) and arm IK |
| `src/weapons.js` | Small arms, mortars and the engineer's shovel |
| `src/vehicles.js` | Tanks, halftrack, cars, sidecar bike and AT gun, with their crews, tracks and wheels |
| `src/models.js` | Structures, supply crates and aircraft |
| `src/geo.js` | The helper that bakes coloured primitives into one mesh per model |

A man's outfit is one entry in the `OUTFITS` table at the top of `src/soldier.js`; his weapon model follows whatever weapon the simulation gives him, so gear upgrades show in his hands.

```
npm install
npm run build     # rebuilds index.html from src/
npm run soak      # headless balance run with a scripted commander
npm run fuzz      # random-action stress test of the simulation
```
