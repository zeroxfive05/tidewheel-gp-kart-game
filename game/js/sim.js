// TIDEWHEEL GP — pure simulation core (no DOM). The browser renders this;
// main.ts runs it headless to produce the deterministic dossier. State is
// data; the view copies it every frame.
import { Rng, clamp, lerp, angNorm, fmtTime } from './rng.js';
import { buildTrack, surfaceAt, startGrid, pointAt, ITEM_ROWS, CHECKPOINTS, ROAD_HALF } from './track.js';
import { RACERS, DIFFICULTIES, COMMENTARY, fillCommentary } from './racers.js';
import { ITEM_BY_ID, drawItem } from './items.js';

export const BASE_TOP = 235;        // world units / second
export const DRIFT_CHARGE_TIME = 0.5;

export function createRace(opts = {}) {
  const seed = opts.seed ?? 'tidewheel-gp';
  const rng = new Rng(seed);
  const track = buildTrack();
  const laps = opts.laps ?? 3;
  const difficulty = DIFFICULTIES.find(d => d.id === opts.difficulty) || DIFFICULTIES[1];
  const tideStart = opts.tideStart ?? 'low';
  const grid = startGrid(track);
  const order = RACERS.map((r, i) => i);
  // Player starts 7th (slot 6) — a comeback is the fantasy; AI fills the rest.
  const slots = [6, 0, 1, 2, 3, 4, 5, 7];
  const karts = RACERS.map((def, i) => {
    const g = grid[slots[i]];
    return {
      idx: i, def, isPlayer: i === 0,
      x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0, speed: 0,
      steer: 0, throttle: 0, braking: false, drifting: false, driftDir: 0,
      driftCharge: 0, driftBoosts: 0, boostTimer: 0, boostPower: 0,
      spinTimer: 0, shield: 0, propeller: 0, slowed: 0, blinded: 0,
      item: null, itemCharges: 0, itemRoulette: 0,
      lap: 1, checkpoint: 0, progress: 0, raceDist: -30 - slots[i] * 6,
      nodeHint: track.N - 20, surface: 'road', offroad: false,
      finished: false, finishTime: null, bestLap: null, lapStart: 0, lapTimes: [],
      position: slots[i] + 1, wasLast: false, tookDockside: false, tookCanal: false,
      wetTime: 0, ai: { lane: rng.range(-0.55, 0.55), wobble: rng.range(0, 6.28), itemDelay: rng.range(1, 4), mistake: 0 },
      input: { steer: 0, throttle: 0, brake: false, drift: false, useItem: false },
    };
  });
  const itemBoxes = [];
  for (const frac of ITEM_ROWS) for (const lat of [-26, 0, 26]) {
    const p = pointAt(track, frac, lat);
    itemBoxes.push({ x: p.x, y: p.y, frac, lat, active: true, respawn: 0, spin: rng.range(0, 6.28) });
  }
  return {
    seed, rng, track, laps, difficulty, karts, itemBoxes,
    projectiles: [], traps: [], slicks: [], whirlpools: [], particles: [],
    phase: 'countdown', countdown: 3.2, time: 0, raceTime: 0,
    tide: tideStart === 'low' ? 0 : 1, tideTarget: tideStart === 'low' ? 0 : 1,
    tideName: tideStart, tideFlips: 0, leaderLap: 1,
    events: [], commentary: [], shake: 0, finishedCount: 0,
    stats: { overtakes: 0, itemsUsed: 0, driftBoosts: 0, waterEntries: 0 },
  };
}
function say(race, kind, vars = {}) {
  const lines = COMMENTARY[kind]; if (!lines) return;
  const text = fillCommentary(race.rng.pick(lines), vars);
  race.commentary.push({ t: race.raceTime, text });
  if (race.commentary.length > 40) race.commentary.shift();
  race.events.push({ type: 'commentary', text });
}
export function flipTide(race, why) {
  race.tideTarget = race.tideTarget > 0.5 ? 0 : 1;
  race.tideName = race.tideTarget > 0.5 ? 'high' : 'low';
  race.tideFlips++;
  race.events.push({ type: 'tide-flip', to: race.tideName, why });
  say(race, 'tideFlip');
}

function aiInput(race, k, dt) {
  const { track } = race;
  const diff = race.difficulty;
  // Look ahead along centreline; choose shortcut when tide allows + skill.
  const lookDist = 90 + Math.abs(k.speed) * 0.55;
  const frac = ((k.raceDist % track.length) + track.length) % track.length / track.length;
  let target = pointAt(track, frac + lookDist / track.length, k.ai.lane * ROAD_HALF * 0.8);
  const dockOpen = race.tide < 0.45, canalOpen = race.tide > 0.55;
  const nearDock = frac > 0.15 && frac < 0.24, nearCanal = frac > 0.53 && frac < 0.62;
  if ((nearDock && dockOpen) || (nearCanal && canalOpen)) {
    if (race.rng.chance(0.012 * k.def.tideSense * diff.aiSkill + 0.004)) k.ai.shortcut = true;
  } else if (frac < 0.1 || (frac > 0.35 && frac < 0.5)) k.ai.shortcut = false;
  if (k.ai.shortcut && nearDock && dockOpen) target = frac < 0.225 ? { x: track.shortcuts.dockside.cx, y: track.shortcuts.dockside.cy } : { x: track.shortcuts.dockside.b.x, y: track.shortcuts.dockside.b.y };
  if (k.ai.shortcut && nearCanal && canalOpen) target = frac < 0.605 ? { x: track.shortcuts.canal.cx, y: track.shortcuts.canal.cy } : { x: track.shortcuts.canal.b.x, y: track.shortcuts.canal.b.y };
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diffAng = angNorm(want - k.angle);
  k.input.steer = clamp(diffAng * 2.4, -1, 1);
  // Corner speed from curvature ahead.
  const ahead = pointAt(track, frac + (lookDist + 70) / track.length, 0).node;
  const curve = Math.abs(ahead.curvature);
  let targetSpeed = BASE_TOP * k.def.topSpeed * diff.aiSpeed;
  targetSpeed *= clamp(1 - curve * 260 * (1.15 - diff.aiSkill * 0.25), 0.42, 1);
  // Rubber-banding, honest and small: leaders ease, trailers push.
  const leader = race.karts.reduce((a, b) => b.raceDist > a.raceDist ? b : a);
  const gap = leader.raceDist - k.raceDist;
  targetSpeed *= 1 + clamp(gap / 2600, -0.5, 1) * diff.rubber;
  if (k.ai.mistake > 0) { k.ai.mistake -= dt; targetSpeed *= 0.55; }
  else if (race.rng.chance(0.0006 * (1.2 - diff.aiSkill))) k.ai.mistake = race.rng.range(0.4, 1.1);
  k.input.throttle = k.speed < targetSpeed ? 1 : 0;
  k.input.brake = k.speed > targetSpeed * 1.22 && Math.abs(diffAng) > 0.5;
  k.input.drift = (Math.abs(diffAng) > 0.38 || curve > 0.0038) && k.speed > BASE_TOP * 0.52;
  if (k.drifting && k.driftCharge < 0.95 && k.speed > BASE_TOP * 0.4) k.input.drift = true;
  if (k.input.drift && Math.abs(k.input.steer) < 0.45) k.input.steer = 0.45 * Math.sign(diffAng || ahead.curvature || 1);
  // Item use.
  k.ai.itemDelay -= dt;
  if (k.item && k.ai.itemDelay <= 0 && race.phase === 'racing') {
    k.input.useItem = true;
    k.ai.itemDelay = race.rng.range(1.5, 4.5) / Math.max(0.3, k.def.itemSkill);
  } else k.input.useItem = false;
  k.ai.wobble += dt * 0.7;
  k.ai.lane = clamp(k.ai.lane + Math.sin(k.ai.wobble) * 0.0016, -0.7, 0.7);
}

function useItem(race, k) {
  if (!k.item || k.spinTimer > 0) return;
  const id = k.item, def = ITEM_BY_ID[id];
  race.stats.itemsUsed++;
  race.events.push({ type: 'item-use', kart: k.idx, item: id });
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  switch (def.kind) {
    case 'boost': k.boostTimer = Math.max(k.boostTimer, 1.15); k.boostPower = 1.45; break;
    case 'boost3':
      k.boostTimer = Math.max(k.boostTimer, 1.0); k.boostPower = 1.5;
      k.itemCharges--; if (k.itemCharges > 0) { k.item = id; return; } break;
    case 'projectile':
      race.projectiles.push({ x: k.x + fx * 26, y: k.y + fy * 26, vx: fx * 430 + k.vx * 0.4, vy: fy * 430 + k.vy * 0.4, owner: k.idx, kind: 'harpoon', life: 2.6 }); break;
    case 'homing': {
      const ahead = race.karts.filter(o => o !== k && !o.finished && o.raceDist > k.raceDist)
        .sort((a, b) => a.raceDist - b.raceDist)[0];
      race.projectiles.push({ x: k.x + fx * 26, y: k.y + fy * 26, vx: fx * 330, vy: fy * 330, owner: k.idx, kind: 'buoy', life: 5, target: ahead ? ahead.idx : -1 }); break; }
    case 'trap':
      race.traps.push({ x: k.x - fx * 30, y: k.y - fy * 30, owner: k.idx, life: 25, arm: 0.8 }); break;
    case 'slick':
      race.slicks.push({ x: k.x - fx * 30, y: k.y - fy * 30, owner: k.idx, life: 18, r: 30 }); break;
    case 'shield': k.shield = 1; break;
    case 'swarm': {
      const leader = race.karts.filter(o => o !== k && !o.finished).sort((a, b) => b.raceDist - a.raceDist)[0];
      if (leader) { leader.slowed = Math.max(leader.slowed, 2.6); race.events.push({ type: 'swarm', target: leader.idx }); } break; }
    case 'whirlpool':
      race.whirlpools.push({ x: k.x - fx * 70, y: k.y - fy * 70, owner: k.idx, life: 6, r: 95 }); break;
    case 'beam':
      for (const o of race.karts) if (o !== k && o.raceDist > k.raceDist && o.raceDist - k.raceDist < 700) {
        o.blinded = Math.max(o.blinded, 1.8); o.slowed = Math.max(o.slowed, 1.2);
      } break;
    case 'tidecall': flipTide(race, 'tide-call'); k.usedTideCall = true; break;
    case 'propeller': k.propeller = 8; k.boostTimer = Math.max(k.boostTimer, 2); k.boostPower = 1.35; break;
  }
  k.item = null; k.itemCharges = 0;
}

function hitKart(race, k, source) {
  if (k.finished) return;
  if (k.shield > 0) {
    k.shield = 0;
    race.events.push({ type: 'shield-pop', kart: k.idx, source });
    return;
  }
  if (k.spinTimer > 0) return;
  k.spinTimer = 1.15;
  k.boostTimer = 0; k.drifting = false; k.driftCharge = 0;
  race.events.push({ type: 'spin', kart: k.idx, source });
  if (k.isPlayer) race.shake = Math.max(race.shake, 0.55);
}

function stepKart(race, k, dt) {
  const surf = surfaceAt(race.track, k.x, k.y, race.tide, k.nodeHint);
  k.nodeHint = surf.node.i;
  k.surface = surf.kind; k.surfaceName = surf.name || surf.node.sector;
  k.offroad = surf.kind !== 'road' && surf.kind !== 'shortcut';
  if (surf.kind === 'shortcut' && surf.name === 'Dockside Shortcut') k.tookDockside = true;
  if (surf.kind === 'shortcut' && surf.name === 'Canal Ramp') k.tookCanal = true;
  if (surf.kind === 'water') { k.wetTime += dt; if (k.wetTime < dt * 1.5) race.stats.waterEntries++; }
  const inp = k.input;
  const top = BASE_TOP * k.def.topSpeed * (k.boostTimer > 0 ? k.boostPower : 1) *
    (k.slowed > 0 ? 0.62 : 1) * (k.propeller > 0 ? 1.12 : 1);
  if (k.spinTimer > 0) {
    k.spinTimer -= dt;
    k.angle += dt * 11;
    k.speed = lerp(k.speed, 0, 1 - Math.exp(-2.4 * dt));
  } else if (race.phase === 'racing' || race.phase === 'finished') {
    const accel = 150 * k.def.accel;
    if (inp.throttle > 0) k.speed += accel * inp.throttle * dt * clamp(1 - k.speed / (top * 1.25), 0.12, 1);
    if (inp.brake) k.speed -= 260 * dt;
    if (!inp.throttle && !inp.brake) k.speed -= 26 * dt;
    // Drift: hold drift + steer at speed -> charge; release -> Tide Boost.
    const wantDrift = inp.drift && Math.abs(inp.steer) > 0.25 && k.speed > BASE_TOP * 0.42;
    if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(inp.steer); k.driftCharge = 0; }
    if (k.drifting) {
      if (!inp.drift || k.speed < BASE_TOP * 0.3) {
        if (k.driftCharge >= DRIFT_CHARGE_TIME) {
          k.boostTimer = Math.max(k.boostTimer, 0.75 + Math.min(0.8, k.driftCharge * 0.35));
          k.boostPower = 1.42; k.driftBoosts++; race.stats.driftBoosts++;
          race.events.push({ type: 'drift-boost', kart: k.idx, charge: k.driftCharge });
        }
        k.drifting = false; k.driftCharge = 0;
      } else {
        k.driftCharge += dt * k.def.drift;
        k.speed -= 14 * dt;
      }
    }
    const steerAuthority = clamp(Math.abs(k.speed) / 90, 0, 1) * (k.drifting ? 1.5 : 1);
    const turnRate = 2.05 * k.def.grip * surf.grip * steerAuthority;
    k.angle += inp.steer * turnRate * dt * (k.speed < 0 ? -1 : 1);
    k.steer = lerp(k.steer, inp.steer, 1 - Math.exp(-10 * dt));
  }
  // Drag: water and dock edges bite unless the propeller is spinning.
  const drag = k.propeller > 0 ? 0 : surf.drag;
  if (drag > 0 && k.speed > 60) k.speed = Math.max(60, k.speed - drag * 55 * dt);
  k.speed = clamp(k.speed, -70, BASE_TOP * 1.62);
  if (k.boostTimer > 0) k.boostTimer -= dt;
  if (k.slowed > 0) k.slowed -= dt;
  if (k.blinded > 0) k.blinded -= dt;
  if (k.propeller > 0) k.propeller -= dt;
  // Velocity follows heading with grip-limited lateral slide while drifting.
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  const slide = k.drifting ? 0.38 : 0.08;
  const txv = fx * k.speed, tyv = fy * k.speed;
  const gripRate = 1 - Math.exp(-(k.drifting ? 3.2 : 9) * dt);
  k.vx = lerp(k.vx, txv, gripRate); k.vy = lerp(k.vy, tyv, gripRate);
  if (k.drifting) { k.vx += -fy * k.driftDir * slide * 30 * dt; k.vy += fx * k.driftDir * slide * 30 * dt; }
  k.x += k.vx * dt; k.y += k.vy * dt;
  // Progress along centreline (node index delta, wrap-aware).
  const node = surf.node;
  if (k.lastNode != null) {
    let d = node.i - k.lastNode;
    const N = race.track.N;
    if (d > N / 2) d -= N; if (d < -N / 2) d += N;
    if (Math.abs(d) < 120) k.raceDist += d * (race.track.length / N);
  }
  k.lastNode = node.i;
  // Checkpoints + laps (must pass in order — shortcuts still cross them).
  const frac = ((k.raceDist % race.track.length) + race.track.length) % race.track.length / race.track.length;
  k.frac = frac;
  if (race.phase === 'racing' && !k.finished) {
    const nextCp = CHECKPOINTS[k.checkpoint];
    if (nextCp != null && frac > nextCp && frac < nextCp + 0.12) k.checkpoint++;
    if (k.checkpoint >= CHECKPOINTS.length && frac < 0.08 && k.raceDist > race.track.length * 0.5) {
      const lapTime = race.raceTime - k.lapStart;
      k.lapTimes.push(lapTime);
      if (!k.bestLap || lapTime < k.bestLap) k.bestLap = lapTime;
      k.lapStart = race.raceTime; k.checkpoint = 0;
      if (k.lap >= race.laps) {
        k.finished = true; k.finishTime = race.raceTime; race.finishedCount++;
        race.events.push({ type: 'finish', kart: k.idx, time: k.finishTime });
        if (race.finishedCount === 1) say(race, 'finish', { a: k.def.name });
      } else {
        k.lap++;
        race.events.push({ type: 'lap', kart: k.idx, lap: k.lap, lapTime });
        if (k.lap === race.laps && (k.isPlayer || k.position === 1)) say(race, 'finalLap');
        // THE TWIST: leader crossing the line flips the tide for everyone.
        const leader = race.karts.reduce((a, b) => b.raceDist > a.raceDist ? b : a);
        if (k === leader && race.laps > 1) flipTide(race, 'lap');
      }
    }
  }
  // Item boxes.
  if (!k.item && k.itemRoulette <= 0) {
    for (const box of race.itemBoxes) {
      if (!box.active) continue;
      const dx = box.x - k.x, dy = box.y - k.y;
      if (dx * dx + dy * dy < 34 * 34) {
        box.active = false; box.respawn = 11;
        k.itemRoulette = 0.85;
        race.events.push({ type: 'item-box', kart: k.idx });
        break;
      }
    }
  }
  if (k.itemRoulette > 0) {
    k.itemRoulette -= dt;
    if (k.itemRoulette <= 0) {
      k.item = drawItem(race.rng, k.position);
      k.itemCharges = k.item === 'triple-boost' ? 3 : 1;
      race.events.push({ type: 'item-drawn', kart: k.idx, item: k.item });
    }
  }
  if (inp.useItem) { useItem(race, k); inp.useItem = false; }
}

function stepWorld(race, dt) {
  for (const box of race.itemBoxes) {
    box.spin += dt * 2.4;
    if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; }
  }
  for (const p of race.projectiles) {
    p.life -= dt;
    if (p.kind === 'buoy' && p.target >= 0) {
      const t = race.karts[p.target];
      const want = Math.atan2(t.y - p.y, t.x - p.x);
      const cur = Math.atan2(p.vy, p.vx);
      const na = cur + clamp(angNorm(want - cur), -2.6 * dt, 2.6 * dt);
      const sp = Math.min(460, Math.hypot(p.vx, p.vy) + 260 * dt);
      p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (const k of race.karts) {
      if (k.idx === p.owner || k.finished) continue;
      const dx = k.x - p.x, dy = k.y - p.y;
      if (dx * dx + dy * dy < 30 * 30) { hitKart(race, k, p.kind); p.life = 0; break; }
    }
  }
  race.projectiles = race.projectiles.filter(p => p.life > 0);
  for (const t of race.traps) {
    t.life -= dt; if (t.arm > 0) t.arm -= dt;
    if (t.arm <= 0) for (const k of race.karts) {
      if (k.idx === t.owner) continue;
      const dx = k.x - t.x, dy = k.y - t.y;
      if (dx * dx + dy * dy < 28 * 28) { hitKart(race, k, 'anchor'); t.life = 0; break; }
    }
  }
  race.traps = race.traps.filter(t => t.life > 0);
  for (const s of race.slicks) {
    s.life -= dt;
    for (const k of race.karts) {
      if (k.idx === s.owner || k.spinTimer > 0) continue;
      const dx = k.x - s.x, dy = k.y - s.y;
      if (dx * dx + dy * dy < s.r * s.r && Math.abs(k.speed) > 90) hitKart(race, k, 'slick');
    }
  }
  race.slicks = race.slicks.filter(s => s.life > 0);
  for (const w of race.whirlpools) {
    w.life -= dt;
    for (const k of race.karts) {
      if (k.idx === w.owner) continue;
      const dx = w.x - k.x, dy = w.y - k.y, d = Math.hypot(dx, dy);
      if (d < w.r && d > 4) {
        k.vx += (dx / d) * 190 * dt + (-dy / d) * 150 * dt;
        k.vy += (dy / d) * 190 * dt + (dx / d) * 150 * dt;
        k.angle += 1.6 * dt;
      }
    }
  }
  race.whirlpools = race.whirlpools.filter(w => w.life > 0);
  // Kart-kart soft collision.
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 < 34 * 34 && d2 > 0.01) {
      const d = Math.sqrt(d2), push = (34 - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < -60) { a.speed *= 0.92; b.speed *= 0.92; race.events.push({ type: 'bump', a: a.idx, b: b.idx }); }
    }
  }
}

function updatePositions(race) {
  const sorted = race.karts.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return b.raceDist - a.raceDist;
  });
  sorted.forEach((k, i) => {
    if (k.position !== i + 1 && race.phase === 'racing') {
      if (k.isPlayer && i + 1 < k.position && race.raceTime - (race.lastOvertake||-9) > 1.2) { race.stats.overtakes++; race.lastOvertake = race.raceTime; }
    }
    k.position = i + 1;
    if (k.position === 8) k.wasLast = true;
  });
  race.standings = sorted.map(k => k.idx);
}

export function stepRace(race, dt, playerInput) {
  race.events = [];
  race.time += dt;
  // Tide animates toward target over ~6 seconds — watch the dock drown.
  const rate = dt / 6;
  race.tide += clamp(race.tideTarget - race.tide, -rate, rate);
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing'; race.raceTime = 0;
      for (const k of race.karts) k.lapStart = 0;
      race.events.push({ type: 'go' });
      say(race, 'start');
    }
  } else if (race.phase === 'racing') {
    race.raceTime += dt;
  }
  for (const k of race.karts) {
    if (k.isPlayer && playerInput) Object.assign(k.input, playerInput);
    else if (!k.isPlayer) aiInput(race, k, dt);
    else if (k.finished) aiInput(race, k, dt); // victory lap autopilot
    stepKart(race, k, dt);
  }
  stepWorld(race, dt);
  updatePositions(race);
  const player = race.karts[0];
  if (race.phase === 'racing' && player.finished) race.phase = 'finished';
  if (race.shake > 0) race.shake = Math.max(0, race.shake - dt * 1.6);
  return race.events;
}

// Headless full race: player driven by the same AI (autopilot) — used by
// main.ts dossier + QA sweep. Deterministic for a given seed.
export function simulateRace(opts = {}, maxSeconds = 600) {
  const race = createRace(opts);
  const dt = 1 / 60;
  let steps = 0;
  while (race.phase !== 'finished' && steps < maxSeconds * 60) {
    const p = race.karts[0];
    aiInput(race, p, dt);
    stepRace(race, dt, { ...p.input });
    steps++;
    if (race.karts.every(k => k.finished)) break;
  }
  return { race, steps, seconds: steps * dt };
}
export function raceSummary(race) {
  return {
    seed: race.seed, laps: race.laps, tideFlips: race.tideFlips,
    trackLength: Math.round(race.track.length),
    standings: race.standings.map(i => {
      const k = race.karts[i];
      return {
        position: k.position, name: k.def.name, kart: k.def.kart,
        finishTime: k.finishTime ? +k.finishTime.toFixed(3) : null,
        finishFmt: fmtTime(k.finishTime), bestLap: k.bestLap ? +k.bestLap.toFixed(3) : null,
        driftBoosts: k.driftBoosts, tookDockside: k.tookDockside, tookCanal: k.tookCanal,
      };
    }),
    stats: race.stats,
    commentary: race.commentary.map(c => c.text),
  };
}
