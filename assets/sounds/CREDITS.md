# Sound credits

Every clip in this folder was cut from a freely licensed recording, then trimmed, faded, level-matched and encoded as mono MP3. All sources are CC0 (public domain dedication), so no attribution is legally required; the authors are credited here anyway.

`build.mjs` embeds every `<key>-<n>.mp3` in this folder into `index.html`. `src/audio.js` picks a random variant of the key each time the sound plays. To add a variant, drop in another numbered file and rebuild.

## Small arms

All from **The Free Firearm Sound Library** ("Prepared SFX Library") by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney. CC0.
https://opengameart.org/content/the-free-firearm-sound-library

| Clip | Used for | Recorded weapon | Source file, start (s) |
|---|---|---|---|
| `rifle-1`, `rifle-2` | Springfield, Garand, Kar98k, Gewehr 43, old rifles | M1917, .30-06, near | `1917/B_24P.wav` 1.308, 6.730 |
| `rifle-3` | same | Mosin-Nagant, near | `Mosin Nagant/M_21P.wav` 9.154 |
| `rifle-4` | same | Tikka T3, .30-06, near | `Tikka/W_29P.wav` 0.576 |
| `sniper-1` | scoped rifles | M1917, mid distance | `1917/B_16P.wav` 0.606 |
| `sniper-2` | scoped rifles | Mosin-Nagant, mid distance | `Mosin Nagant/M_26P.wav` 1.136 |
| `carbine-1` to `-3` | M1 Carbine | SKS, near | `SKS/U_14P.wav` 3.576, 10.210, 13.290 |
| `smg-1` to `-3` | Thompson, Grease Gun, MP40 | Carl Gustav M45, 9 mm, single shots | `Carl Gustav M45/G_31P.wav` 0.310, 3.500, 6.726 |
| `mg-1` to `-3` | BAR, .30 cal, FG 42 | AK-47, single shots | `AK-47/C_28P.wav` 3.256, 6.020, 9.156 |
| `mg42-1`, `mg42-2` | MG42, MG34 | Mosin-Nagant, near, cut short | `Mosin Nagant/M_21P.wav` 1.032, 5.018 |
| `mg42-3` | MG42, MG34 | Arisaka, near, cut short | `Arisaka/E_25P.wav` 4.030 |
| `pistol-1`, `pistol-2` | Colt .45, Walther P38 | M1911 .45 | `1911/A_42P.wav` 0.940, 5.000 |
| `pistol-3` | same | Walther PPQ, 9 mm | `Walther PPQ/X_39P.wav` 10.660 |
| `shotgun-1`, `shotgun-2` | Trench shotgun | Winchester Model 12 | `Model 12/K_22P.wav` 0.842, 7.444 |

The left channel of each recording is used.

## Everything else

| Clip | Used for | Source | Author | License |
|---|---|---|---|---|
| `explosion-1` | shell, grenade and mine blasts | [Synthesized explosion](https://opengameart.org/content/synthesized-explosion), `synthetic_explosion_1.flac` | qubodup | CC0 |
| `explosion-2` | same | [Battle at sea](https://opengameart.org/content/battle-at-sea), `cannon_hit_1.ogg`, first 2.2 s | Thimras | CC0 |
| `explosion-3`, `explosion-4` | same | [25 CC0 bang / firework SFX](https://opengameart.org/content/25-cc0-bang-firework-sfx), `bang_06.ogg`, `bang_09.ogg` | rubberduck | CC0 |
| `cannon-1` | tank and anti-tank guns | [Cannon fire](https://opengameart.org/content/cannon-fire), `cannon_fire_0.ogg`, first 1.9 s | Thimras | CC0 |
| `cannon-2` | same | 25 CC0 bang / firework SFX, `cannon_02.ogg` | rubberduck | CC0 |
| `mortar-1`, `mortar-2` | mortar launch (played at 0.75× speed) | 25 CC0 bang / firework SFX, `shot_03.ogg`, `shot_01.ogg` | rubberduck | CC0 |
| `rocket-1` | Bazooka, Panzerschreck | [Rocket launch](https://opengameart.org/content/rocket-launch), `launch.wav`, 1.68–2.93 s | qubodup | CC0 |
| `flame-1` | flamethrowers | [Catching fire](https://opengameart.org/content/catching-fire), `flame_0.ogg` | themightyglider | CC0 |
| `plane-1` | aircraft passes | [War on Water sndfx](https://opengameart.org/content/war-on-water-sndfx), `Airplanes/paratroopersplane.ogg`, 0.4–5.2 s | yd | CC0 |
| `radio-1` | radio call static | [Radio noise](https://opengameart.org/content/radio-noise-1), `radio_noise_loop.wav`, 2.0–2.7 s | Kresiek The Furry | CC0 |

Licenses were read from each page on 2 December 2026.

## Still synthesised

The incoming-shell whistle and the interface cues (click, error, promotion, Tactical Points, wave, blitz, breach, game over) are generated in `src/audio.js`.
