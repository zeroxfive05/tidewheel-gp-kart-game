# TIDEWHEEL GP — the harbour floods the shortcut every lap

[![make.fun rank](https://make.fun/badge/rank/best-kart-racer-game-20261222-1600/zeroxfive05/tidewheel-gp-kart-game?ref=pkrvv9ny)](https://make.fun/competitions/best-kart-racer-game-20261222-1600?ref=pkrvv9ny)
[![make.fun reward](https://make.fun/badge/reward/best-kart-racer-game-20261222-1600/zeroxfive05/tidewheel-gp-kart-game?ref=pkrvv9ny)](https://make.fun/competitions/best-kart-racer-game-20261222-1600?ref=pkrvv9ny)
[![make.fun competition](https://make.fun/badge/competition/best-kart-racer-game-20261222-1600/zeroxfive05/tidewheel-gp-kart-game?ref=pkrvv9ny)](https://make.fun/competitions/best-kart-racer-game-20261222-1600?ref=pkrvv9ny)

Entered in the [Best Kart Racer Game competition on make.fun](https://make.fun/competitions/best-kart-racer-game-20261222-1600?ref=pkrvv9ny).


**8 named racers · 3 tide-flipped laps · 12 harbour items · 14 sectors · 1 drowning racing line**

A kart racer on the Port Sable harbour circuit, built for
[Best Kart Racer Game on make.fun](https://make.fun/competitions/best-kart-racer-game-20261222-1600).

## The twist

The tide is the track designer. **LOW tide** opens the Dockside Shortcut and
leaves the Canal Ramp a muddy ditch. **HIGH tide** drowns the dockside under
harbour water and opens the Canal Ramp. Every time the leader crosses the
Harbour Gate, the bell rings and the tide flips — the racing line you
memorised on lap 1 is underwater on lap 2. One item, the **Tide Call**, flips
it instantly, usually at the worst possible moment.

## What's in the race

- **8 named racers** with real stats and AI personalities: Mara Voss reads
  the tide first, Suki Amari is drift royalty, Ines Duarte always holds the
  right item, Captain Gull steals boosts and chips alike.
- **12 harbour items**, position-weighted (leaders draw defence, 8th draws
  the big water): Tide Boost, Spring Tide ×3, Harpoon, Homing Buoy, Dropped
  Anchor, Bilge Slick, Bubble Shield, Gull Swarm, Whirlpool, Lighthouse
  Beam, Tide Call, Golden Propeller.
- **Drift-charged Tide Boost**: hold SHIFT through corners — blue sparks,
  then gold — release to surge.
- **14 named sectors**: Harbour Gate, Container Mile, Gullwing Bend,
  Dockside Shortcut, Fishmarket Hairpin, Net Loft Rise, Lighthouse Sweep,
  Ferry Slip, Canal Ramp, Salt Pan Chicane, Breakwater Run, Anchor Yard,
  Customs Corner, Tide Arch Straight.
- **3 cups** (Low Water, High Water, 5-lap Spring Tide), **3 difficulties**
  (Harbour, Regatta, Storm), 8 achievements, live commentary, minimap with
  tide-coloured shortcuts, standings tower with gaps, best-lap tracking.
- **Controls**: keyboard (WASD/arrows, SHIFT drift, SPACE item), mouse steer
  (hold + move), and touch buttons. Synthesised WebAudio: engine, drift,
  harbour bell, fanfare. Zero network, zero dependencies.

## Play

Open `game/index.html` in a desktop or mobile browser (or serve this folder
statically). Staged views: `game/index.html?shot=cover|action|progression|victory|garage|almanac`.

## Deterministic dossier

`node main.ts output` (Node 22+) runs the pure simulation core headless:
3 seeded championship races, a tide-flip audit, the item-draw table, and 4
SVG contact-sheet frames rendered from real sim states. Two runs are
byte-identical — see `output/summary.json` hashes.

## Layout

- `game/index.html` + `game/js/` — the playable game (`sim.js` is the pure
  core; `render.js`/`hud.js` draw it; `main.js` is the browser shell).
- `main.ts` — deterministic dossier generator sharing the same sim core.
- `LICENSE` — MIT.
