// TIDEWHEEL GP — browser shell: screens, input (keyboard/mouse/touch),
// attract-mode demo behind the title, staged screenshot states (?shot=),
// achievements, and the read-only state exposure used by QA canaries.
import { createRace, stepRace } from './sim.js';
import { buildWorld } from './world.js';
import { drawScene, makeCamera, spawnParticles } from './render.js';
import { drawHud, drawTitle, drawGarage, drawAlmanac, drawTideHelp, drawPodium, drawPause, TITLE } from './hud.js';
import { HarbourAudio } from './audio.js';
import { CUPS, DIFFICULTIES } from './racers.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const audio = new HarbourAudio();

const ui = {
  screen: 'title', difficulty: 1, cup: 0, buttons: [],
  flash: '', flashColor: '#ffd23f', flashUntil: 0,
  achievements: new Set(JSON.parse(localStorage.getItem('tidewheel-achievements') || '[]')),
  mouseSteer: null, lastCountdownBeep: 99,
};
let race = null, world = null, cam = makeCamera(), particles = [];
const keys = {};
const touchState = { left: false, right: false, gas: false, brake: false, drift: false, item: false };

function newRace(seed) {
  const cup = CUPS[ui.cup];
  race = createRace({
    seed: seed || `race-${Date.now()}`,
    laps: cup.laps, tideStart: cup.tideStart,
    difficulty: DIFFICULTIES[ui.difficulty].id,
  });
  world = buildWorld(race.track);
  cam = makeCamera(); particles = [];
  ui.lastCountdownBeep = 99;
  document.getElementById('touch').classList.add('on');
}
function startRace() { audio.ensure(); newRace(); ui.screen = 'race'; }
function toMenu() {
  ui.screen = 'title';
  document.getElementById('touch').classList.remove('on');
  // attract mode: AI demo race behind the title
  race = createRace({ seed: 'attract-port-sable', laps: 99, difficulty: 'regatta' });
  race.phase = 'racing';
  race.karts[0].isPlayer = false; // attract demo: all 8 on AI
  world = buildWorld(race.track);
  cam = makeCamera(); particles = [];
}
function flash(text, color = '#ffd23f', secs = 1.6) {
  ui.flash = text; ui.flashColor = color; ui.flashUntil = race.time + secs;
}
function unlock(id) {
  if (!ui.achievements.has(id)) {
    ui.achievements.add(id);
    localStorage.setItem('tidewheel-achievements', JSON.stringify([...ui.achievements]));
  }
}
function handleEvents(events) {
  const p = race.karts[0];
  for (const e of events) {
    if (e.type === 'go') { audio.beep(true); flash('GO!', '#06d6a0', 0.9); }
    if (e.type === 'tide-flip') {
      audio.bell();
      flash(e.to === 'high' ? '🌊 HIGH TIDE — CANAL RAMP OPEN!' : '☀ LOW TIDE — DOCKSIDE OPEN!',
        e.to === 'high' ? '#90e0ef' : '#ffd23f', 2.2);
    }
    if (e.type === 'item-drawn' && e.kart === 0) audio.itemDraw();
    if (e.type === 'drift-boost' && e.kart === 0) { audio.boost(); flash('≋ TIDE BOOST!', '#4cc9f0', 0.8); }
    if (e.type === 'spin' && e.kart === 0) { audio.hit(); flash('💥 SPUN OUT!', '#ef476f', 1.1); }
    if (e.type === 'shield-pop' && e.kart === 0) { audio.shieldPop(); flash('◯ SHIELD POPPED!', '#90e0ef', 1.1); }
    if (e.type === 'lap' && e.kart === 0) {
      flash(e.lap === race.laps ? '🏁 FINAL LAP!' : `LAP ${e.lap}/${race.laps}`,
        e.lap === race.laps ? '#ef476f' : '#fff', 1.6);
    }
    if (e.type === 'finish' && e.kart === 0) {
      audio.fanfare(p.position === 1);
      if (p.position === 1) unlock('first-win');
      if (p.driftBoosts >= 10) unlock('drift-10');
      if (p.tookDockside && p.tookCanal) unlock('shortcut-both');
      if (p.position === 1 && p.wasLast) unlock('comeback');
      if (p.wetTime < 0.5) unlock('clean');
      if (p.usedTideCall) unlock('tide-caller');
      const second = race.karts[race.standings[1]];
      if (p.position === 1 && second && second.finished && second.finishTime - p.finishTime < 0.5) unlock('photo');
      if (DIFFICULTIES[ui.difficulty].id === 'storm' && p.position <= 3) unlock('storm');
      setTimeout(() => { if (ui.screen === 'race') ui.screen = 'podium'; }, 2600);
    }
  }
}
function playerInput() {
  const steerKeys = (keys.ArrowLeft || keys.KeyA || touchState.left ? -1 : 0) +
    (keys.ArrowRight || keys.KeyD || touchState.right ? 1 : 0);
  let steer = steerKeys;
  if (steer === 0 && ui.mouseSteer != null) steer = ui.mouseSteer;
  return {
    steer,
    throttle: (keys.ArrowUp || keys.KeyW || touchState.gas) ? 1 : 0,
    brake: !!(keys.ArrowDown || keys.KeyS || touchState.brake),
    drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyX || touchState.drift),
    useItem: !!(keys.Space || keys.KeyE || touchState.item),
  };
}
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const W = canvas.width = innerWidth * devicePixelRatio;
  const H = canvas.height = innerHeight * devicePixelRatio;
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  const racing = ui.screen === 'race' || ui.screen === 'podium';
  if (ui.screen !== 'pause') {
    acc += dt;
    const step = 1 / 60;
    let guard = 0;
    while (acc >= step && guard++ < 8) {
      acc -= step;
      if (ui.screen === 'title' || ui.screen === 'garage' || ui.screen === 'almanac' || ui.screen === 'tide') {
        // attract mode: player kart on autopilot via AI input path
        stepRace(race, step, null);
      } else if (racing) {
        const events = stepRace(race, step, playerInput());
        handleEvents(events);
        if (touchState.item) touchState.item = false;
      }
      spawnParticles(particles, race, step);
    }
    if (ui.screen === 'race' && race.phase === 'countdown') {
      const n = Math.ceil(race.countdown - 0.2);
      if (n !== ui.lastCountdownBeep && n > 0) { ui.lastCountdownBeep = n; audio.beep(false); }
    }
  }
  const p = race.karts[0];
  audio.updateEngine(p.speed / 235, p.drifting, ui.screen === 'race' && race.phase === 'racing');
  drawScene(ctx, W, H, race, world, cam, particles,
    ui.screen === 'title' ? { focus: race.karts[1] } : {});
  if (racing || ui.screen === 'pause') drawHud(ctx, W, H, race, ui);
  if (ui.screen === 'title') drawTitle(ctx, W, H, ui);
  if (ui.screen === 'garage') drawGarage(ctx, W, H, ui);
  if (ui.screen === 'almanac') drawAlmanac(ctx, W, H, ui);
  if (ui.screen === 'tide') drawTideHelp(ctx, W, H, ui);
  if (ui.screen === 'podium') drawPodium(ctx, W, H, race, ui);
  if (ui.screen === 'pause') drawPause(ctx, W, H, ui);
}
function handleEventsSilent() { /* attract mode: no flashes, no audio */ }

function activate(id) {
  audio.ensure();
  if (id === 'race' || id === 'again' || id === 'restart') startRace();
  else if (id === 'garage') ui.screen = 'garage';
  else if (id === 'almanac') ui.screen = 'almanac';
  else if (id === 'tide') ui.screen = 'tide';
  else if (id === 'back' || id === 'menu') toMenu();
  else if (id === 'resume') ui.screen = 'race';
}
canvas.addEventListener('pointerdown', e => {
  audio.ensure();
  const x = e.clientX * devicePixelRatio, y = e.clientY * devicePixelRatio;
  for (const b of ui.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { activate(b.id); return; }
  }
  if (ui.screen === 'race') touchState.item = true; // tap canvas = use item
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && ui.screen === 'race' && e.buttons > 0) {
    ui.mouseSteer = clamp((e.clientX / innerWidth - 0.5) * 2.4, -1, 1);
  }
});
canvas.addEventListener('pointerup', () => { ui.mouseSteer = null; });
addEventListener('keydown', e => {
  keys[e.code] = true;
  audio.ensure();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (ui.screen === 'title') {
    if (e.code === 'Enter' || e.code === 'Space') startRace();
    if (e.code === 'ArrowLeft') ui.difficulty = (ui.difficulty + 2) % 3;
    if (e.code === 'ArrowRight') ui.difficulty = (ui.difficulty + 1) % 3;
    if (e.code === 'ArrowUp') ui.cup = (ui.cup + 2) % 3;
    if (e.code === 'ArrowDown') ui.cup = (ui.cup + 1) % 3;
    if (e.code === 'KeyG') ui.screen = 'garage';
    if (e.code === 'KeyI') ui.screen = 'almanac';
  } else if (ui.screen === 'race') {
    if (e.code === 'KeyP' || e.code === 'Escape') ui.screen = 'pause';
    if (e.code === 'KeyR') startRace();
    if (e.code === 'KeyM') audio.toggleMute();
  } else if (ui.screen === 'pause') {
    if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Enter') ui.screen = 'race';
    if (e.code === 'KeyR') startRace();
  } else if (ui.screen === 'podium') {
    if (e.code === 'KeyR' || e.code === 'Enter') startRace();
    if (e.code === 'Escape') toMenu();
  } else if (e.code === 'Escape' || e.code === 'Enter') toMenu();
});
addEventListener('keyup', e => { keys[e.code] = false; });
for (const [id, key] of [['t-left', 'left'], ['t-right', 'right'], ['t-gas', 'gas'],
  ['t-brake', 'brake'], ['t-drift', 'drift'], ['t-item', 'item']]) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); audio.ensure(); touchState[key] = true; };
  const off = e => { e.preventDefault(); if (key !== 'item') touchState[key] = false; };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
}

// Staged screenshot states (deterministic; used for the contact sheet).
function stageShot(name) {
  newRace('shot-' + name);
  race.phase = 'racing';
  const p = race.karts[0];
  const step = 1 / 60;
  const run = seconds => {
    for (let i = 0; i < seconds * 60; i++) {
      // autopilot the player for staging
      const save = p.isPlayer; p.isPlayer = false;
      stepRace(race, step, null);
      p.isPlayer = save;
      spawnParticles(particles, race, step);
    }
  };
  if (name === 'cover') { toMenu(); return; }
  if (name === 'action') {
    run(26);
    p.item = 'homing-buoy'; p.itemCharges = 1; p.drifting = true; p.driftCharge = 1.5;
    p.boostTimer = 1; p.speed = 215; ui.screen = 'race'; cam = makeCamera();
    flash('🌊 HIGH TIDE — CANAL RAMP OPEN!', '#90e0ef', 99);
  } else if (name === 'progression') {
    run(58);
    p.item = 'tide-call'; p.itemCharges = 1; p.shield = 1; p.speed = 195;
    ui.screen = 'race'; cam = makeCamera();
    flash('LAP 2/3 — THE TIDE FLIPS!', '#ffd23f', 99);
  } else if (name === 'victory') {
    run(30);
    // stage a finished podium: player wins by 0.42s
    race.standings = [0, 1, 3, 2, 5, 4, 6, 7];
    race.standings.forEach((idx, i) => {
      const k = race.karts[idx];
      k.position = i + 1; k.finished = true;
      k.finishTime = 94.217 + i * 0.42 + (i > 2 ? i * 1.7 : 0);
      k.bestLap = 30.4 + i * 0.31; k.lap = race.laps;
    });
    race.phase = 'finished'; race.tideFlips = 3; race.raceTime = 94.217;
    ui.screen = 'podium';
  } else if (name === 'garage') { toMenu(); ui.screen = 'garage'; }
  else if (name === 'almanac') { toMenu(); ui.screen = 'almanac'; }
  else { ui.screen = 'race'; }
}
toMenu();
if (params.get('shot')) stageShot(params.get('shot'));
if (params.get('race') === '1') startRace();
requestAnimationFrame(frame);

// Read-only QA exposure (canary reads numbers; it cannot drive the game).
window.TIDEWHEEL = {
  title: TITLE,
  state: () => ({
    screen: ui.screen, phase: race.phase, tide: +race.tide.toFixed(3),
    tideName: race.tideName, tideFlips: race.tideFlips,
    player: {
      x: Math.round(race.karts[0].x), y: Math.round(race.karts[0].y),
      speed: Math.round(race.karts[0].speed), lap: race.karts[0].lap,
      position: race.karts[0].position, item: race.karts[0].item,
      drifting: race.karts[0].drifting, driftBoosts: race.karts[0].driftBoosts,
      finished: race.karts[0].finished, surface: race.karts[0].surface,
    },
    racers: race.karts.length, itemsUsed: race.stats.itemsUsed,
    commentary: race.commentary.length,
  }),
};
