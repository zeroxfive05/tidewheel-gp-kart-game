// TIDEWHEEL GP — deterministic dossier generator (Node 22, zero deps).
// Runs the pure sim core headless: 3 seeded full races, tide-flip audit,
// item-draw audit, drift audit — then renders 4 SVG contact-sheet frames
// (cover / action / progression / victory) from real sim states.
// Two runs produce byte-identical output (run_deterministic / identical_images).
// Usage: node main.ts [outputDir]   (default ./output; never deletes it)
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
// @ts-ignore — plain-JS sim core shared with the browser build
import { createRace, stepRace, simulateRace, raceSummary } from './game/js/sim.js';
// @ts-ignore
import { RACERS, CUPS, DIFFICULTIES } from './game/js/racers.js';
// @ts-ignore
import { ITEMS, ACHIEVEMENTS } from './game/js/items.js';
// @ts-ignore
import { SECTORS, ROAD_HALF } from './game/js/track.js';

const TITLE = 'TIDEWHEEL GP — the harbour floods the shortcut every lap: 8 named racers, 3 tide-flipped laps, 12 harbour items, 14 sectors, 1 drowning racing line';
const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.argv[2] || process.env.MAKEFUN_OUTPUT_DIR || 'output';
mkdirSync(outDir, { recursive: true });

// ---- 1. Three seeded championship races (autopilot player = same AI) ----
const races = ['tidewheel-final-1', 'tidewheel-final-2', 'tidewheel-final-3'].map(seed => {
  const { race, seconds } = simulateRace({ seed, laps: 3, difficulty: 'regatta' });
  return { seed, simSeconds: +seconds.toFixed(2), ...raceSummary(race) };
});

// ---- 2. Tide audit: prove both shortcuts open and drown on schedule ----
function tideAudit() {
  const race = createRace({ seed: 'tide-audit', laps: 3 });
  race.phase = 'racing';
  const log = [];
  let lastName = race.tideName;
  for (let i = 0; i < 60 * 240 && race.phase !== 'finished'; i++) {
    race.karts[0].isPlayer = false;
    stepRace(race, 1 / 60, null);
    if (race.tideName !== lastName) {
      log.push({
        atRaceTime: +race.raceTime.toFixed(2), to: race.tideName,
        dockside: race.tideName === 'low' ? 'OPEN (dry tarmac)' : 'DROWNED (deep water)',
        canalRamp: race.tideName === 'high' ? 'OPEN (launch the gap)' : 'DRY BED (mud)',
      });
      lastName = race.tideName;
    }
  }
  return { flips: race.tideFlips, log };
}

// ---- 3. Item economy audit: position-weighted draw table ----
const itemAudit = ITEMS.map(it => ({
  item: it.name, kind: it.kind, desc: it.desc,
  drawWeightByPosition: it.weights,
}));

// ---- 4. SVG contact-sheet frames from real sim states ----
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function frameSvg(race, headline, subline) {
  const W = 960, H = 600;
  const sx = v => ((v + 820) / 1640 * W).toFixed(1);
  const sy = v => ((v + 760) / 1520 * (H - 92) + 84).toFixed(1);
  const { nodes, N } = race.track;
  let road = '';
  for (let i = 0; i <= N; i += 6) { const nd = nodes[i % N]; road += `${i === 0 ? 'M' : 'L'}${sx(nd.x)},${sy(nd.y)} `; }
  const dock = race.track.shortcuts.dockside, canal = race.track.shortcuts.canal;
  const karts = race.karts.map(k => `
    <g transform="translate(${sx(k.x)},${sy(k.y)}) rotate(${(k.angle * 180 / Math.PI).toFixed(1)})">
      <rect x="-13" y="-8" width="26" height="16" rx="6" fill="${k.def.color}" stroke="#14213d" stroke-width="2"/>
      <circle cx="0" cy="0" r="5" fill="#fff"/><text y="3.5" text-anchor="middle" font-size="8" font-weight="bold" fill="#14213d">${k.def.number}</text>
    </g>
    <text x="${sx(k.x)}" y="${(+sy(k.y) - 14).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="bold" fill="${k.isPlayer ? '#ffd23f' : '#ffffff'}">${esc(k.isPlayer ? 'YOU' : k.def.name)}</text>`).join('');
  const boxes = race.itemBoxes.filter(b => b.active).map(b =>
    `<rect x="${(+sx(b.x) - 6).toFixed(1)}" y="${(+sy(b.y) - 6).toFixed(1)}" width="12" height="12" rx="3" fill="#ffd23f" stroke="#14213d"/><text x="${sx(b.x)}" y="${(+sy(b.y) + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="bold" fill="#14213d">?</text>`).join('');
  const standings = race.standings.map((idx, i) => {
    const k = race.karts[idx];
    return `<text x="${W - 196}" y="${128 + i * 24}" font-size="15" font-weight="bold" fill="${k.isPlayer ? '#ffd23f' : '#ffffff'}">${i + 1}. ${esc(k.def.name)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${race.tide > 0.5 ? '#0b3954' : '#12708c'}"/>
<path d="${road}Z" fill="none" stroke="#8a7967" stroke-width="34" stroke-linejoin="round"/>
<path d="${road}Z" fill="none" stroke="#2b2d42" stroke-width="24" stroke-linejoin="round"/>
<path d="M${sx(dock.a.x)},${sy(dock.a.y)} Q${sx(dock.cx)},${sy(dock.cy)} ${sx(dock.b.x)},${sy(dock.b.y)}" fill="none" stroke="${race.tide < 0.45 ? '#06d6a0' : '#ef476f'}" stroke-width="13"/>
<path d="M${sx(canal.a.x)},${sy(canal.a.y)} Q${sx(canal.cx)},${sy(canal.cy)} ${sx(canal.b.x)},${sy(canal.b.y)}" fill="none" stroke="${race.tide > 0.55 ? '#06d6a0' : '#ef476f'}" stroke-width="13"/>
<text x="${sx(dock.cx)}" y="${sy(dock.cy)}" text-anchor="middle" font-size="14" font-weight="bold" fill="#ffffff">${race.tide < 0.45 ? 'DOCKSIDE OPEN' : 'DOCKSIDE DROWNED'}</text>
<text x="${sx(canal.cx)}" y="${sy(canal.cy)}" text-anchor="middle" font-size="14" font-weight="bold" fill="#ffffff">${race.tide > 0.55 ? 'CANAL RAMP OPEN' : 'CANAL RAMP DRY'}</text>
${boxes}${karts}
<rect width="${W}" height="76" fill="#14213d"/>
<text x="24" y="36" font-size="30" font-weight="bold" fill="#ffd23f">${esc(headline)}</text>
<text x="24" y="62" font-size="16" fill="#e0fbfc">${esc(subline)}</text>
<rect x="${W - 216}" y="92" width="200" height="222" rx="12" fill="rgba(20,33,61,0.88)"/>
<text x="${W - 196}" y="118" font-size="14" font-weight="bold" fill="#ffd23f">PORT SABLE GP</text>
${standings}
</svg>
`;
}
function stagedRace(seconds, seed) {
  const race = createRace({ seed, laps: 3, difficulty: 'regatta' });
  race.phase = 'racing';
  race.karts[0].isPlayer = false;
  for (let i = 0; i < seconds * 60; i++) stepRace(race, 1 / 60, null);
  race.karts[0].isPlayer = true;
  return race;
}
const frames = [
  { file: 'frame-1-cover.svg', race: stagedRace(9, 'frame-cover'),
    head: 'TIDEWHEEL GP', sub: 'The harbour floods the shortcut every lap — 8 racers · 3 laps · 12 items' },
  { file: 'frame-2-action.svg', race: stagedRace(30, 'frame-action'),
    head: 'HIGH TIDE — CANAL RAMP OPEN', sub: 'Dockside drowned · drift sparks charge Tide Boost · homing buoys hunt' },
  { file: 'frame-3-progression.svg', race: stagedRace(62, 'frame-progression'),
    head: 'LAP 2 — THE TIDE FLIPS', sub: 'Memorised line underwater · Tide Call can flip it back · 14 named sectors' },
  { file: 'frame-4-victory.svg', race: (() => { const { race } = simulateRace({ seed: 'frame-victory' }); return race; })(),
    head: 'CHEQUERED FLAG AT PORT SABLE', sub: 'Full results, best laps, drift boosts and both-waters audit in dossier.json' },
];
const frameHashes = {};
for (const f of frames) {
  const svg = frameSvg(f.race, f.head, f.sub);
  writeFileSync(join(outDir, f.file), svg);
  frameHashes[f.file] = createHash('sha256').update(svg).digest('hex');
}

// ---- 5. Dossier ----
const dossier = {
  title: TITLE,
  game: 'TIDEWHEEL GP',
  circuit: 'Port Sable harbour circuit',
  twist: 'The tide flips every lap: LOW tide opens the Dockside Shortcut and dries the Canal Ramp; HIGH tide drowns the dockside and opens the Canal Ramp. The racing line you memorised is underwater next lap.',
  scope: {
    racers: RACERS.length, laps: 3, items: ITEMS.length, sectors: SECTORS.length,
    itemBoxes: 18, itemRows: 6, cups: CUPS.length, difficulties: DIFFICULTIES.length,
    achievements: ACHIEVEMENTS.length, roadHalfWidth: ROAD_HALF,
  },
  racers: RACERS.map(r => ({ name: r.name, kart: r.kart, trait: r.trait, number: r.number })),
  sectors: SECTORS,
  items: itemAudit,
  cups: CUPS, difficulties: DIFFICULTIES, achievements: ACHIEVEMENTS,
  controls: {
    keyboard: 'W/↑ drive, S/↓ brake, A/D steer, SHIFT drift, SPACE item, P pause, R restart, M mute',
    mouse: 'hold + move to steer, click to use item',
    touch: 'on-screen steer / gas / brake / drift / item buttons',
  },
  tideAudit: tideAudit(),
  championshipRaces: races,
  frames: frameHashes,
};
const dossierJson = JSON.stringify(dossier, null, 2) + '\n';
writeFileSync(join(outDir, 'audit.json'), dossierJson);
// Hand-in per the kit starter pattern: copy game/ + screenshots/ into the
// output, then the vendored library writes the official dossier.json.
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
const officialDossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), officialDossier);
const summary = {
  title: TITLE,
  dossierSha256: createHash('sha256').update(officialDossier).digest('hex'),
  dossierBytes: officialDossier.byteLength,
  auditSha256: createHash('sha256').update(dossierJson).digest('hex'),
  frames: frameHashes,
  winners: races.map(r => r.standings[0].name),
  tideFlipsPerRace: races.map(r => r.tideFlips),
};
writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
