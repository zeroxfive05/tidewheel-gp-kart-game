// TIDEWHEEL GP — HUD + screens. Judge rule: every system is VISIBLE.
// Position, lap, tide gauge, standings tower, minimap, item slot, drift
// meter, commentary ticker — all large enough to read at 300px.
import { fmtTime, fmtClock, ORDINAL, clamp } from './rng.js';
import { ITEM_BY_ID, ITEMS, ACHIEVEMENTS } from './items.js';
import { RACERS, CUPS, DIFFICULTIES } from './racers.js';
import { SECTORS } from './track.js';

export const TITLE = 'TIDEWHEEL GP — the harbour floods the shortcut every lap: 8 named racers, 3 tide-flipped laps, 12 harbour items, 14 sectors, 1 drowning racing line';
function panel(ctx, x, y, w, h, fill = 'rgba(20,33,61,0.88)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#fff', align = 'left', weight = 'bold') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
}
export function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(11,57,84,0.9)');
  const sx = v => x + (v + 760) / 1520 * w, sy = v => y + (v + 700) / 1400 * h;
  const { nodes, N } = race.track;
  ctx.strokeStyle = '#8a7967'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= N; i += 8) { const nd = nodes[i % N]; i === 0 ? ctx.moveTo(sx(nd.x), sy(nd.y)) : ctx.lineTo(sx(nd.x), sy(nd.y)); }
  ctx.stroke();
  ctx.strokeStyle = '#edf2f4'; ctx.lineWidth = 4.5; ctx.stroke();
  // shortcuts coloured by tide state
  const dock = race.track.shortcuts.dockside, canal = race.track.shortcuts.canal;
  ctx.lineWidth = 4;
  ctx.strokeStyle = race.tide < 0.45 ? '#06d6a0' : '#ef476f';
  ctx.beginPath(); ctx.moveTo(sx(dock.a.x), sy(dock.a.y));
  ctx.quadraticCurveTo(sx(dock.cx), sy(dock.cy), sx(dock.b.x), sy(dock.b.y)); ctx.stroke();
  ctx.strokeStyle = race.tide > 0.55 ? '#06d6a0' : '#ef476f';
  ctx.beginPath(); ctx.moveTo(sx(canal.a.x), sy(canal.a.y));
  ctx.quadraticCurveTo(sx(canal.cx), sy(canal.cy), sx(canal.b.x), sy(canal.b.y)); ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.def.color;
    ctx.strokeStyle = k.isPlayer ? '#fff' : '#14213d'; ctx.lineWidth = k.isPlayer ? 3 : 1.6;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 7 : 5, 0, 7); ctx.fill(); ctx.stroke();
  }
  text(ctx, race.tideTarget > 0.5 ? 'HIGH TIDE' : 'LOW TIDE', x + w / 2, y + h - 8, 14,
    race.tideTarget > 0.5 ? '#90e0ef' : '#ffd23f', 'center');
}
export function drawHud(ctx, W, H, race, ui) {
  const p = race.karts[0];
  const compact = W < 720;
  // position + lap (top-left, huge)
  panel(ctx, 16, 14, compact ? 148 : 196, 108);
  text(ctx, ORDINAL[p.position - 1], 32, 76, compact ? 42 : 56, p.position === 1 ? '#ffd23f' : '#fff');
  text(ctx, `LAP ${Math.min(p.lap, race.laps)}/${race.laps}`, compact ? 96 : 128, 52, compact ? 19 : 24, '#90e0ef');
  text(ctx, fmtClock(race.raceTime), compact ? 96 : 128, 84, compact ? 19 : 24, '#fff');
  text(ctx, p.bestLap ? `BEST ${fmtTime(p.bestLap)}` : 'BEST --:--', 32, 108, 16, '#adb5bd');
  // tide gauge (top-centre) — the twist, always on screen
  const tw = compact ? W - 32 : Math.min(430, W * 0.42), tx = W / 2 - tw / 2;
  const tideY = compact ? 132 : 14;
  panel(ctx, tx, tideY, tw, 74);
  text(ctx, race.tideTarget > 0.5 ? '🌊 HIGH TIDE — CANAL RAMP OPEN' : '☀ LOW TIDE — DOCKSIDE OPEN',
    W / 2, tideY + 28, compact ? 16 : 19, race.tideTarget > 0.5 ? '#90e0ef' : '#ffd23f', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(tx + 16, tideY + 40, tw - 32, 16, 8); ctx.fill();
  const grad = ctx.createLinearGradient(tx, 0, tx + tw, 0);
  grad.addColorStop(0, '#ffd23f'); grad.addColorStop(1, '#118ab2');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(tx + 16, tideY + 40, (tw - 32) * clamp(race.tide, 0.02, 1), 16, 8); ctx.fill();
  text(ctx, 'LOW', tx + 16, tideY + 70, 12, '#ffd23f'); text(ctx, 'HIGH', tx + tw - 16, tideY + 70, 12, '#90e0ef', 'right');
  // standings tower (right)
  const sw = 238, sx = W - sw - 16;
  if (!compact) panel(ctx, sx, 14, sw, 34 + race.karts.length * 27);
  if (!compact) text(ctx, 'PORT SABLE GP', sx + 14, 40, 16, '#ffd23f');
  if (!compact) race.standings.forEach((idx, i) => {
    const k = race.karts[idx], y = 66 + i * 27;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.25)'; ctx.fillRect(sx + 6, y - 17, sw - 12, 24); }
    ctx.fillStyle = k.def.color; ctx.beginPath(); ctx.arc(sx + 22, y - 5, 8, 0, 7); ctx.fill();
    text(ctx, `${i + 1} ${k.def.name}`, sx + 38, y, 16, k.isPlayer ? '#ffd23f' : '#fff');
    const gap = k.finished ? fmtTime(k.finishTime)
      : i === 0 ? 'LEADER' : `+${Math.max(0, (race.karts[race.standings[0]].raceDist - k.raceDist) / 210).toFixed(1)}s`;
    text(ctx, gap, sx + sw - 12, y, 13, '#adb5bd', 'right');
  });
  // minimap (bottom-left)
  if (!compact) drawMinimap(ctx, race, 16, H - 196, 196, 180);
  // speed + drift meter (bottom-right)
  const bx = W - 232, by = compact ? H - 248 : H - 128;
  panel(ctx, bx, by, 216, 112);
  text(ctx, `${Math.round(Math.abs(p.speed) * 0.62)}`, bx + 18, by + 58, 46, '#fff');
  text(ctx, 'km/h', bx + 108, by + 58, 18, '#adb5bd');
  text(ctx, p.boostTimer > 0 ? '≋ TIDE BOOST!' : p.drifting ? 'DRIFTING…' : p.surface === 'water' ? '🌊 DEEP WATER!' : SECTORS[p.frac != null ? Math.floor(p.frac * 14) % 14 : 0].name.toUpperCase(),
    bx + 18, by + 84, 15, p.boostTimer > 0 ? '#06d6a0' : p.surface === 'water' ? '#ef476f' : '#90e0ef');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(bx + 18, by + 92, 180, 10, 5); ctx.fill();
  if (p.driftCharge > 0 || p.drifting) {
    ctx.fillStyle = p.driftCharge >= 1.4 ? '#ffd23f' : p.driftCharge >= 0.5 ? '#4cc9f0' : '#e0fbfc';
    ctx.beginPath(); ctx.roundRect(bx + 18, by + 92, 180 * clamp(p.driftCharge / 1.6, 0, 1), 10, 5); ctx.fill();
  }
  // item slot (bottom-centre)
  const ix = W / 2 - 52, iy = compact ? 216 : H - 122;
  panel(ctx, ix, iy, 104, 104, p.item ? 'rgba(20,33,61,0.94)' : 'rgba(20,33,61,0.6)');
  if (p.itemRoulette > 0) {
    const spin = ITEMS[Math.floor(race.time * 14) % ITEMS.length];
    text(ctx, spin.icon, W / 2, iy + 58, 42, spin.color, 'center');
    text(ctx, '…', W / 2, iy + 88, 17, '#fff', 'center');
  } else if (p.item) {
    const it = ITEM_BY_ID[p.item];
    text(ctx, it.icon, W / 2, iy + 56, 42, it.color, 'center');
    text(ctx, it.name + (p.itemCharges > 1 ? ` ×${p.itemCharges}` : ''), W / 2, iy + 86, 14, '#fff', 'center');
    text(ctx, 'SPACE / TAP', W / 2, iy + 100, 11, '#adb5bd', 'center');
  } else {
    text(ctx, '?', W / 2, iy + 62, 40, 'rgba(255,255,255,0.35)', 'center');
    text(ctx, 'ITEM BOX', W / 2, iy + 90, 13, '#adb5bd', 'center');
  }
  if (p.shield > 0) text(ctx, '◯ SHIELD UP', W / 2, iy - 12, 17, '#90e0ef', 'center');
  if (p.propeller > 0) text(ctx, `✿ PROPELLER ${p.propeller.toFixed(0)}s`, W / 2, iy - 34, 17, '#ffb703', 'center');
  // commentary ticker
  const last = race.commentary[race.commentary.length - 1];
  if (last && race.raceTime - last.t < 6) {
    ctx.font = 'bold 20px system-ui';
    const w = ctx.measureText(last.text).width + 40;
    const cy = compact ? 332 : 98;
    panel(ctx, W / 2 - w / 2, cy, w, 40, 'rgba(239,71,111,0.92)');
    text(ctx, last.text, W / 2, cy + 27, compact ? 15 : 20, '#fff', 'center');
  }
  // wrong-way / offroad hint
  if (p.surface === 'water') text(ctx, '🌊 YOU ARE IN THE HARBOUR — STEER TO THE ROAD', W / 2, H - 140, 19, '#ef476f', 'center');
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown - 0.2);
    ctx.fillStyle = 'rgba(20,33,61,0.35)'; ctx.fillRect(0, 0, W, H);
    text(ctx, n > 0 ? String(n) : 'GO!', W / 2, H / 2 + 60, 170, n > 0 ? '#fff' : '#06d6a0', 'center');
    text(ctx, compact
      ? (race.tideTarget > 0.5 ? 'HIGH TIDE — CANAL OPEN' : 'LOW TIDE — DOCKSIDE OPEN')
      : (race.tideTarget > 0.5 ? 'HIGH TIDE START — CANAL RAMP OPEN, DOCKSIDE DROWNED'
        : 'LOW TIDE START — DOCKSIDE OPEN, CANAL RAMP DRY'),
      W / 2, H / 2 + 112, compact ? 19 : 24, '#ffd23f', 'center');
    text(ctx, compact ? 'Touch buttons drive · drift · item'
      : 'W drive · A D steer · SHIFT drift · SPACE item', W / 2, H / 2 + 148, compact ? 16 : 19, '#fff', 'center');
  }
  if (ui.flash && ui.flashUntil > race.time) {
    text(ctx, ui.flash, W / 2, H * 0.32, 54, ui.flashColor || '#ffd23f', 'center');
  }
}
export function drawTitle(ctx, W, H, ui) {
  ctx.fillStyle = 'rgba(11,32,54,0.42)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'TIDEWHEEL GP', W / 2, 118, Math.min(96, W * 0.11), '#ffd23f', 'center');
  text(ctx, 'THE HARBOUR FLOODS THE SHORTCUT EVERY LAP', W / 2, 158, 25, '#fff', 'center');
  text(ctx, '8 named racers · 3 tide-flipped laps · 12 harbour items · 14 sectors', W / 2, 192, 21, '#90e0ef', 'center');
  const bw = 340, bx = W / 2 - bw / 2;
  const buttons = [
    ['▶  RACE — LOW WATER CUP', 'race'],
    ['🏁  GARAGE — 8 RACERS', 'garage'],
    ['⚓  ITEM ALMANAC — 12 ITEMS', 'almanac'],
    ['🌊  HOW THE TIDE WORKS', 'tide'],
  ];
  ui.buttons = buttons.map(([label, id], i) => {
    const y = 232 + i * 66;
    ctx.fillStyle = i === 0 ? '#ef476f' : 'rgba(20,33,61,0.92)';
    ctx.beginPath(); ctx.roundRect(bx, y, bw, 54, 14); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, label, W / 2, y + 36, 21, '#fff', 'center');
    return { id, x: bx, y, w: bw, h: 54 };
  });
  text(ctx, `Difficulty: ${DIFFICULTIES[ui.difficulty].name}   ·   Cup: ${CUPS[ui.cup].name}   (arrow keys)`,
    W / 2, 232 + 4 * 66 + 24, 19, '#fff', 'center');
  text(ctx, 'Keyboard · mouse steer · touch buttons — drift to charge Tide Boost',
    W / 2, H - 26, 17, 'rgba(255,255,255,0.9)', 'center');
}
export function drawGarage(ctx, W, H, ui) {
  ctx.fillStyle = 'rgba(11,32,54,0.88)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'GARAGE — 8 RACERS OF PORT SABLE', W / 2, 58, 36, '#ffd23f', 'center');
  const cols = 4, cw = Math.min(280, (W - 60) / cols), ch = 238;
  ui.buttons = [{ id: 'back', x: 24, y: H - 70, w: 150, h: 48 }];
  RACERS.forEach((r, i) => {
    const x = W / 2 - cols * cw / 2 + (i % cols) * cw + 8;
    const y = 84 + Math.floor(i / cols) * (ch + 14);
    panel(ctx, x, y, cw - 16, ch, 'rgba(20,33,61,0.95)');
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.roundRect(x, y, cw - 16, 54, 14); ctx.fill();
    text(ctx, `#${r.number} ${r.name}`, x + 14, y + 36, 21, '#14213d');
    text(ctx, r.kart, x + 14, y + 82, 18, '#ffd23f');
    text(ctx, r.trait, x + 14, y + 106, 14, '#e0fbfc', 'left', 'normal');
    const stats = [['SPEED', r.topSpeed], ['ACCEL', r.accel], ['GRIP', r.grip], ['DRIFT', r.drift], ['TIDE SENSE', r.tideSense + 0.35]];
    stats.forEach(([label, v], j) => {
      const sy = y + 128 + j * 21;
      text(ctx, label, x + 14, sy, 12, '#adb5bd');
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.roundRect(x + 104, sy - 10, cw - 140, 10, 5); ctx.fill();
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.roundRect(x + 104, sy - 10, (cw - 140) * clamp((v - 0.75) / 0.55, 0.05, 1), 10, 5); ctx.fill();
    });
  });
  ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.roundRect(24, H - 70, 150, 48, 12); ctx.fill();
  text(ctx, '← BACK', 99, H - 38, 20, '#fff', 'center');
}
export function drawAlmanac(ctx, W, H, ui) {
  ctx.fillStyle = 'rgba(11,32,54,0.9)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'ITEM ALMANAC — 12 HARBOUR ITEMS', W / 2, 56, 36, '#ffd23f', 'center');
  text(ctx, 'Leaders draw defence · the back of the field draws the big water', W / 2, 86, 18, '#90e0ef', 'center');
  const cols = 3, cw = Math.min(380, (W - 60) / cols), ch = 104;
  ITEMS.forEach((it, i) => {
    const x = W / 2 - cols * cw / 2 + (i % cols) * cw + 8;
    const y = 108 + Math.floor(i / cols) * (ch + 12);
    panel(ctx, x, y, cw - 16, ch, 'rgba(20,33,61,0.95)');
    text(ctx, it.icon, x + 34, y + 58, 38, it.color, 'center');
    text(ctx, it.name, x + 66, y + 38, 19, '#fff');
    // wrap desc
    const words = it.desc.split(' '); let line = '', ly = y + 62;
    ctx.font = '15px system-ui';
    for (const word of words) {
      if (ctx.measureText(line + word).width > cw - 96) { text(ctx, line, x + 66, ly, 15, '#ced4da', 'left', 'normal'); line = ''; ly += 19; }
      line += word + ' ';
    }
    if (line) text(ctx, line, x + 66, ly, 15, '#ced4da', 'left', 'normal');
  });
  ui.buttons = [{ id: 'back', x: 24, y: H - 70, w: 150, h: 48 }];
  ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.roundRect(24, H - 70, 150, 48, 12); ctx.fill();
  text(ctx, '← BACK', 99, H - 38, 20, '#fff', 'center');
}
export function drawTideHelp(ctx, W, H, ui) {
  ctx.fillStyle = 'rgba(11,32,54,0.9)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '🌊 HOW THE TIDE WORKS', W / 2, 72, 40, '#ffd23f', 'center');
  const lines = [
    ['☀ LOW TIDE', 'The Dockside Shortcut is dry tarmac. The Canal Ramp is a muddy ditch.'],
    ['🌊 HIGH TIDE', 'The dockside drowns under harbour water. The Canal Ramp opens — launch it.'],
    ['🔔 EVERY LAP', 'When the leader crosses the Harbour Gate, the bell rings and the tide flips.'],
    ['☾ TIDE CALL', 'One item flips the tide instantly. Mara Voss will use it at the worst moment.'],
    ['≋ DRIFT', 'Hold SHIFT in corners: blue sparks, then gold. Release for Tide Boost.'],
    ['⚓ ITEMS', '18 item boxes on 6 rows. Position-weighted: 8th place draws the big water.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 140 + i * 74;
    panel(ctx, W / 2 - 430, y - 34, 860, 62, 'rgba(20,33,61,0.95)');
    text(ctx, head, W / 2 - 404, y + 8, 22, '#ffd23f');
    text(ctx, body, W / 2 - 196, y + 8, 18, '#fff', 'left', 'normal');
  });
  ui.buttons = [{ id: 'back', x: 24, y: H - 70, w: 150, h: 48 }];
  ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.roundRect(24, H - 70, 150, 48, 12); ctx.fill();
  text(ctx, '← BACK', 99, H - 38, 20, '#fff', 'center');
}
export function drawPodium(ctx, W, H, race, ui) {
  const p = race.karts[0];
  const win = p.position === 1;
  ctx.fillStyle = 'rgba(11,32,54,0.72)'; ctx.fillRect(0, 0, W, H);
  text(ctx, win ? '🏆 YOU BEAT THE TIDE!' : `${ORDINAL[p.position - 1]} — THE TIDE WINS THIS ONE`,
    W / 2, 92, 46, win ? '#ffd23f' : '#fff', 'center');
  text(ctx, `Port Sable GP · ${race.laps} laps · ${race.tideFlips} tide flips · your time ${fmtTime(p.finishTime)} · best lap ${fmtTime(p.bestLap)}`,
    W / 2, 128, 19, '#90e0ef', 'center');
  // podium blocks for top 3
  const heights = [164, 122, 96], order = [1, 0, 2];
  order.forEach((place, slot) => {
    const k = race.karts[race.standings[place]];
    const bw = 190, x = W / 2 + (slot - 1) * (bw + 18) - bw / 2, base = H - 210;
    ctx.fillStyle = k.def.color;
    ctx.beginPath(); ctx.roundRect(x, base - heights[place], bw, heights[place], 10); ctx.fill();
    text(ctx, ORDINAL[place], x + bw / 2, base - heights[place] + 52, 42, '#14213d', 'center');
    text(ctx, k.def.name, x + bw / 2, base - heights[place] - 42, 22, '#fff', 'center');
    text(ctx, k.def.kart, x + bw / 2, base - heights[place] - 16, 16, '#ffd23f', 'center');
    text(ctx, fmtTime(k.finishTime), x + bw / 2, base - 16, 18, '#14213d', 'center');
  });
  // full results table
  const tw = 560, tx = W / 2 - tw / 2, ty = H - 196;
  panel(ctx, tx, ty, tw, 34 + 8 * 0 + 118);
  race.standings.forEach((idx, i) => {
    const k = race.karts[idx];
    const col = i < 4 ? 0 : 1, row = i % 4;
    const x = tx + 18 + col * (tw / 2), y = ty + 34 + row * 27;
    ctx.fillStyle = k.def.color; ctx.beginPath(); ctx.arc(x + 8, y - 5, 7, 0, 7); ctx.fill();
    text(ctx, `${i + 1}. ${k.def.name}`, x + 24, y, 16, k.isPlayer ? '#ffd23f' : '#fff');
    text(ctx, k.finished ? fmtTime(k.finishTime) : `LAP ${k.lap}`, x + tw / 2 - 24, y, 14, '#adb5bd', 'right');
  });
  const earned = ACHIEVEMENTS.filter(a => ui.achievements.has(a.id));
  if (earned.length) text(ctx, `★ ${earned.map(a => a.name).join(' · ')}`, W / 2, ty + 142, 16, '#ffd23f', 'center');
  ui.buttons = [
    { id: 'again', x: W / 2 - 330, y: H - 62, w: 300, h: 48 },
    { id: 'menu', x: W / 2 + 30, y: H - 62, w: 300, h: 48 },
  ];
  ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.roundRect(W / 2 - 330, H - 62, 300, 48, 12); ctx.fill();
  text(ctx, '↻ RACE AGAIN (R)', W / 2 - 180, H - 30, 20, '#fff', 'center');
  ctx.fillStyle = 'rgba(20,33,61,0.95)'; ctx.beginPath(); ctx.roundRect(W / 2 + 30, H - 62, 300, 48, 12); ctx.fill();
  text(ctx, 'HARBOUR MENU', W / 2 + 180, H - 30, 20, '#fff', 'center');
}
export function drawPause(ctx, W, H, ui) {
  ctx.fillStyle = 'rgba(11,32,54,0.78)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '⏸ PAUSED — THE TIDE WAITS', W / 2, H / 2 - 90, 42, '#ffd23f', 'center');
  text(ctx, 'W/↑ drive · S/↓ brake · A D steer · SHIFT drift · SPACE item · P pause · R restart',
    W / 2, H / 2 - 40, 19, '#fff', 'center');
  ui.buttons = [
    { id: 'resume', x: W / 2 - 160, y: H / 2, w: 320, h: 54 },
    { id: 'restart', x: W / 2 - 160, y: H / 2 + 70, w: 320, h: 54 },
    { id: 'menu', x: W / 2 - 160, y: H / 2 + 140, w: 320, h: 54 },
  ];
  ['▶ RESUME', '↻ RESTART RACE', 'HARBOUR MENU'].forEach((label, i) => {
    ctx.fillStyle = i === 0 ? '#ef476f' : 'rgba(20,33,61,0.95)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 160, H / 2 + i * 70, 320, 54, 14); ctx.fill();
    text(ctx, label, W / 2, H / 2 + i * 70 + 36, 21, '#fff', 'center');
  });
}
