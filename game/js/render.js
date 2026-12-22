// TIDEWHEEL GP — canvas renderer. Top-down harbour with depth: shadows,
// tide water that visibly drowns the dockside, foam, spray, drift smoke,
// boost flames, gulls, crane sway. Everything is drawn from sim state.
import { ROAD_HALF, SHORTCUT_HALF, SECTORS } from './track.js';
import { PALETTE, SECTOR_SIGNS } from './world.js';
import { clamp, lerp } from './rng.js';

export function makeCamera() { return { x: 0, y: 0, zoom: 1, shakeX: 0, shakeY: 0 }; }

function ribbon(ctx, track, half, style, step = 3) {
  const { nodes, N } = track;
  ctx.beginPath();
  for (let i = 0; i <= N; i += step) {
    const nd = nodes[i % N];
    const x = nd.x + nd.nx * half, y = nd.y + nd.ny * half;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  for (let i = N; i >= 0; i -= step) {
    const nd = nodes[i % N];
    ctx.lineTo(nd.x - nd.nx * half, nd.y - nd.ny * half);
  }
  ctx.closePath(); ctx.fillStyle = style; ctx.fill();
}
function chordPath(ctx, sc, half) {
  ctx.beginPath();
  ctx.moveTo(sc.a.x + sc.a.nx * half, sc.a.y + sc.a.ny * half);
  ctx.quadraticCurveTo(sc.cx, sc.cy, sc.b.x + sc.b.nx * half, sc.b.y + sc.b.ny * half);
  ctx.lineTo(sc.b.x - sc.b.nx * half, sc.b.y - sc.b.ny * half);
  ctx.quadraticCurveTo(sc.cx, sc.cy, sc.a.x - sc.a.nx * half, sc.a.y - sc.a.ny * half);
  ctx.closePath();
}
function drawProp(ctx, p, t, tide) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
  const shadow = (w, h) => { ctx.fillStyle = 'rgba(10,25,40,0.28)'; ctx.fillRect(-w / 2 + 7, -h / 2 + 9, w, h); };
  switch (p.kind) {
    case 'container': {
      shadow(p.w, 26);
      for (let s = 0; s < p.stack; s++) {
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2 + s * 3, -13 - s * 5, p.w, 26);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
        for (let x = -p.w / 2 + 8; x < p.w / 2; x += 10) {
          ctx.beginPath(); ctx.moveTo(x + s * 3, -13 - s * 5); ctx.lineTo(x + s * 3, 13 - s * 5); ctx.stroke();
        }
        ctx.strokeRect(-p.w / 2 + s * 3, -13 - s * 5, p.w, 26);
      }
      break; }
    case 'warehouse': {
      shadow(p.w, p.h);
      ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = 'rgba(20,33,61,0.85)'; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, 20);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(p.name, 0, -p.h / 2 + 15);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
      for (let x = -p.w / 2 + 14; x < p.w / 2; x += 26) ctx.strokeRect(x, -p.h / 2 + 28, 16, p.h - 38);
      break; }
    case 'crane': {
      const sway = Math.sin(t * 0.5 + p.phase) * 0.12;
      ctx.fillStyle = '#5a189a'; ctx.fillRect(-10, -10, 20, 20);
      ctx.save(); ctx.rotate(sway);
      ctx.fillStyle = '#7b2cbf'; ctx.fillRect(0, -5, 150, 10);
      ctx.fillRect(0, -3, -46, 6);
      ctx.strokeStyle = '#14213d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 34); ctx.stroke();
      ctx.fillStyle = '#ff8c42'; ctx.fillRect(104, 34, 48, 20);
      ctx.restore();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
      break; }
    case 'lighthouse': {
      ctx.fillStyle = '#6c757d'; ctx.beginPath(); ctx.arc(0, 0, 52, 0, 7); ctx.fill();
      ctx.fillStyle = '#495057'; ctx.beginPath(); ctx.arc(-8, 6, 40, 0, 7); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#ef476f' : '#f8f9fa';
        ctx.beginPath(); ctx.arc(0, 0, 30 - i * 5, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
      const a = t * 0.7;
      const grad = ctx.createRadialGradient(0, 0, 10, Math.cos(a) * 190, Math.sin(a) * 190, 60);
      grad.addColorStop(0, 'rgba(255,210,63,0.5)'); grad.addColorStop(1, 'rgba(255,210,63,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.16) * 210, Math.sin(a - 0.16) * 210);
      ctx.lineTo(Math.cos(a + 0.16) * 210, Math.sin(a + 0.16) * 210);
      ctx.closePath(); ctx.fill();
      break; }
    case 'boat': {
      const bob = Math.sin(t * 1.3 + p.phase) * 3;
      ctx.translate(0, bob);
      ctx.fillStyle = 'rgba(224,251,252,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 0, 52, 20, 0, 0, 7); ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(-42, -13); ctx.lineTo(30, -13); ctx.lineTo(48, 0); ctx.lineTo(30, 13); ctx.lineTo(-42, 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8f9fa'; ctx.fillRect(-30, -9, 34, 18);
      ctx.fillStyle = '#14213d'; ctx.fillRect(-24, -6, 10, 12);
      ctx.strokeStyle = '#6f5f4f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(8, -34); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(8, -34); ctx.lineTo(8, -4); ctx.lineTo(30, -4); ctx.closePath(); ctx.fill();
      break; }
    case 'buoy': {
      const bob = Math.sin(t * 2 + p.phase) * 2.5;
      ctx.translate(0, bob);
      ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-9, -3, 18, 6);
      ctx.fillStyle = (Math.sin(t * 3 + p.phase) > 0) ? '#ffd23f' : '#8a7967';
      ctx.beginPath(); ctx.arc(0, -8, 4, 0, 7); ctx.fill();
      break; }
    case 'stall': {
      shadow(44, 30);
      ctx.fillStyle = '#8a7967'; ctx.fillRect(-22, -15, 44, 30);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff' : p.color; ctx.fillRect(-24 + i * 10, -19, 10, 12); }
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-16 + i * 7, 6 + (i % 2) * 6, 3.4, 0, 7); ctx.fill(); }
      break; }
    case 'anchor': {
      ctx.strokeStyle = '#6c757d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 16); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 2, 17, 0.25, Math.PI - 0.25); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(13, -13); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -24, 6, 0, 7); ctx.stroke();
      break; }
    case 'lamp': {
      ctx.fillStyle = '#343a40'; ctx.fillRect(-2.5, -2.5, 5, 5);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
      g.addColorStop(0, 'rgba(255,210,63,0.55)'); g.addColorStop(1, 'rgba(255,210,63,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
      break; }
    case 'barrels': {
      for (const [bx, by] of [[-11, 0], [11, -4], [0, 12]]) {
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(bx, by, 10, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, 7); ctx.stroke();
      }
      break; }
    case 'crates': {
      shadow(38, 38);
      ctx.fillStyle = '#bc6c25'; ctx.fillRect(-19, -19, 38, 38);
      ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 3; ctx.strokeRect(-19, -19, 38, 38);
      ctx.beginPath(); ctx.moveTo(-19, -19); ctx.lineTo(19, 19); ctx.moveTo(19, -19); ctx.lineTo(-19, 19); ctx.stroke();
      break; }
    case 'net': {
      ctx.strokeStyle = 'rgba(20,33,61,0.55)'; ctx.lineWidth = 1.6;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 9, -24); ctx.lineTo(i * 9, 24); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-27, i * 8); ctx.lineTo(27, i * 8); ctx.stroke();
      }
      ctx.fillStyle = '#ff8c42';
      for (const x of [-27, 0, 27]) { ctx.beginPath(); ctx.arc(x, -24, 4, 0, 7); ctx.fill(); }
      break; }
    case 'saltpan': {
      ctx.fillStyle = PALETTE.salt;
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2, r = p.r * (0.86 + 0.14 * Math.sin(i * 2.7));
        i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ced4da'; ctx.lineWidth = 3; ctx.stroke();
      break; }
  }
  ctx.restore();
}

export function drawKart(ctx, k, t) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.angle);
  // shadow + spray wake in water
  ctx.fillStyle = 'rgba(10,25,40,0.35)';
  ctx.beginPath(); ctx.ellipse(4, 6, 24, 15, 0, 0, 7); ctx.fill();
  if (k.surface === 'water' && Math.abs(k.speed) > 40) {
    ctx.fillStyle = 'rgba(224,251,252,0.75)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(-22 - i * 9, Math.sin(t * 14 + i * 2 + k.idx) * 9, 8 - i, 4.5, 0, 0, 7);
      ctx.fill();
    }
  }
  // boost flames
  if (k.boostTimer > 0) {
    const fl = 26 + Math.sin(t * 40 + k.idx * 3) * 9;
    const g = ctx.createLinearGradient(-18, 0, -18 - fl, 0);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.4, '#ff8c42'); g.addColorStop(1, 'rgba(239,71,111,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-17, -8); ctx.lineTo(-18 - fl, 0); ctx.lineTo(-17, 8); ctx.closePath(); ctx.fill();
  }
  // wheels (front pair steers)
  ctx.fillStyle = '#212529';
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer || 0);
    ctx.fillRect(-7, -4.5, 14, 9);
    ctx.fillStyle = '#adb5bd'; ctx.fillRect(-2, -2, 4, 4); ctx.fillStyle = '#212529';
    ctx.restore();
  };
  wheel(14, -14, k.steer * 0.5); wheel(14, 14, k.steer * 0.5);
  wheel(-14, -15, 0); wheel(-14, 15, 0);
  // body
  ctx.fillStyle = k.def.color;
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.quadraticCurveTo(22, -13, 6, -14);
  ctx.lineTo(-16, -13); ctx.quadraticCurveTo(-22, 0, -16, 13);
  ctx.lineTo(6, 14); ctx.quadraticCurveTo(22, 13, 24, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.8)'; ctx.lineWidth = 2.4; ctx.stroke();
  // nose stripe + number roundel
  ctx.fillStyle = k.def.accent; ctx.fillRect(8, -4, 14, 8);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, 0, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#14213d'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.def.number), -4, 0.5);
  // seat + driver helmet
  ctx.fillStyle = '#343a40'; ctx.beginPath(); ctx.ellipse(-13, 0, 7, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = k.def.accent; ctx.beginPath(); ctx.arc(-8, 0, 7, 0, 7); ctx.fill();
  ctx.fillStyle = '#14213d'; ctx.fillRect(-4, -5, 5, 10); // visor
  // rear wing
  ctx.fillStyle = k.def.accent; ctx.fillRect(-23, -15, 5, 30);
  // shield bubble
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(144,224,239,0.95)'; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(144,224,239,0.18)';
    ctx.beginPath(); ctx.arc(0, 0, 32 + Math.sin(t * 6) * 2, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (k.propeller > 0) {
    ctx.save(); ctx.translate(-26, 0); ctx.rotate(t * 30);
    ctx.fillStyle = '#ffb703';
    for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.ellipse(0, -11, 4.5, 11, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  if (k.spinTimer > 0) {
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 17px system-ui';
    for (let i = 0; i < 3; i++) {
      const a = t * 7 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 24, Math.sin(a) * 24);
    }
  }
  ctx.restore();
  // name tag (screen-upright)
  ctx.save(); ctx.translate(k.x, k.y - 34);
  ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
  const label = k.isPlayer ? '▼ YOU' : k.def.name;
  const w = ctx.measureText(label).width + 12;
  ctx.fillStyle = k.isPlayer ? '#ffd23f' : 'rgba(20,33,61,0.78)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -10, w, 19, 9); ctx.fill();
  ctx.fillStyle = k.isPlayer ? '#14213d' : '#fff';
  ctx.fillText(label, 0, 4);
  ctx.restore();
}

export function drawScene(ctx, W, H, race, world, cam, particles, view = {}) {
  const t = race.time, tide = race.tide;
  const focus = view.focus || race.karts[0];
  const zoom = view.zoom || clamp(Math.min(W, H) / 780, 0.62, 1.25);
  cam.x = lerp(cam.x || focus.x, focus.x + Math.cos(focus.angle) * 70, view.snap ? 1 : 0.08);
  cam.y = lerp(cam.y || focus.y, focus.y + Math.sin(focus.angle) * 70, view.snap ? 1 : 0.08);
  const shake = race.shake * 14;
  cam.shakeX = Math.sin(t * 47) * shake; cam.shakeY = Math.cos(t * 53) * shake;
  // water base — colour deepens as tide rises
  ctx.fillStyle = tide > 0.5 ? PALETTE.deepWater : PALETTE.water;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);
  const viewR = Math.hypot(W, H) / zoom / 2 + 160;
  // animated wave flecks (deterministic grid, phase by position)
  ctx.strokeStyle = 'rgba(224,251,252,0.20)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  const gx0 = Math.floor((cam.x - viewR) / 90), gx1 = Math.ceil((cam.x + viewR) / 90);
  const gy0 = Math.floor((cam.y - viewR) / 90), gy1 = Math.ceil((cam.y + viewR) / 90);
  for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
    const h = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
    const f = h - Math.floor(h);
    if (f < 0.45) continue;
    const x = gx * 90 + f * 40, y = gy * 90 + Math.sin(t * 1.6 + gx + gy) * 4;
    ctx.beginPath(); ctx.moveTo(x - 13, y); ctx.quadraticCurveTo(x, y - 6, x + 13, y); ctx.stroke();
  }
  // harbour island (dock apron under the circuit)
  ribbon(ctx, race.track, ROAD_HALF + 88, PALETTE.dock, 4);
  ribbon(ctx, race.track, ROAD_HALF + 62, PALETTE.dockDark, 4);
  // foam edge that grows with the tide
  ctx.globalAlpha = 0.25 + tide * 0.55;
  ribbon(ctx, race.track, ROAD_HALF + 96 + tide * 14, PALETTE.foam, 6);
  ctx.globalAlpha = 1;
  ribbon(ctx, race.track, ROAD_HALF + 84, PALETTE.dock, 4);
  // shortcuts: dockside drowns, canal fills
  const dock = race.track.shortcuts.dockside, canal = race.track.shortcuts.canal;
  chordPath(ctx, dock, SHORTCUT_HALF + 12); ctx.fillStyle = PALETTE.dockDark; ctx.fill();
  chordPath(ctx, dock, SHORTCUT_HALF); ctx.fillStyle = '#3d405b'; ctx.fill();
  if (tide > 0.08) {
    ctx.globalAlpha = clamp(tide * 1.25, 0, 0.92);
    chordPath(ctx, dock, SHORTCUT_HALF + 6); ctx.fillStyle = PALETTE.water; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
    if (tide > 0.45) ctx.fillText('🌊 DOCKSIDE DROWNED', dock.cx, dock.cy);
  } else {
    ctx.fillStyle = '#06d6a0'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('DOCKSIDE SHORTCUT OPEN', dock.cx, dock.cy);
  }
  chordPath(ctx, canal, SHORTCUT_HALF + 12); ctx.fillStyle = PALETTE.dockDark; ctx.fill();
  chordPath(ctx, canal, SHORTCUT_HALF);
  ctx.fillStyle = tide > 0.55 ? '#3d405b' : '#7f5539'; ctx.fill();
  if (tide <= 0.55) {
    ctx.globalAlpha = clamp((0.55 - tide) * 1.4, 0, 0.85);
    chordPath(ctx, canal, SHORTCUT_HALF); ctx.fillStyle = '#5e503f'; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f4f1de'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('CANAL RAMP — NEEDS HIGH TIDE', canal.cx, canal.cy);
  } else {
    ctx.fillStyle = '#06d6a0'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('⚡ CANAL RAMP OPEN', canal.cx, canal.cy);
    // ramp chevrons
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 4; i++) {
      const u = 0.3 + i * 0.14;
      const x = lerp(canal.a.x, canal.b.x, u), y = lerp(canal.a.y, canal.b.y, u);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(canal.b.y - canal.a.y, canal.b.x - canal.a.x));
      ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(12, 0); ctx.lineTo(-10, 16); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // main road + kerbs + centre dashes
  ribbon(ctx, race.track, ROAD_HALF + 7, PALETTE.kerbB, 3);
  ribbon(ctx, race.track, ROAD_HALF, PALETTE.road, 3);
  const { nodes, N } = race.track;
  for (let i = 0; i < N; i += 6) {
    const nd = nodes[i];
    ctx.fillStyle = (i / 6) % 2 ? PALETTE.kerbA : PALETTE.kerbB;
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(nd.x + nd.nx * (ROAD_HALF + 3.5) * side, nd.y + nd.ny * (ROAD_HALF + 3.5) * side);
      ctx.rotate(Math.atan2(nd.ty, nd.tx));
      ctx.fillRect(-9, -3.5, 18, 7);
      ctx.restore();
    }
  }
  ctx.strokeStyle = 'rgba(244,241,222,0.75)'; ctx.lineWidth = 4; ctx.setLineDash([26, 30]);
  ctx.beginPath();
  for (let i = 0; i <= N; i += 4) { const nd = nodes[i % N]; i === 0 ? ctx.moveTo(nd.x, nd.y) : ctx.lineTo(nd.x, nd.y); }
  ctx.stroke(); ctx.setLineDash([]);
  // start line chequers + tide arch
  const s0 = nodes[0];
  ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(Math.atan2(s0.ty, s0.tx));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14213d' : '#fff';
    ctx.fillRect(-9 + r * 7, -ROAD_HALF + c * (ROAD_HALF * 2 / 8), 7, ROAD_HALF * 2 / 8);
  }
  ctx.restore();
  // sector signs
  ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  SECTORS.forEach((sec, i) => {
    const nd = nodes[Math.floor((i + 0.5) / SECTORS.length * N)];
    const x = nd.x + nd.nx * (ROAD_HALF + 44), y = nd.y + nd.ny * (ROAD_HALF + 44);
    if (Math.hypot(x - cam.x, y - cam.y) > viewR) return;
    const label = SECTOR_SIGNS[i];
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(20,33,61,0.88)';
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 13, w, 26, 7); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.fillText(label, x, y + 6);
  });
  // props (culled)
  for (const p of world.props) {
    if (Math.hypot(p.x - cam.x, p.y - cam.y) > viewR + 120) continue;
    drawProp(ctx, p, t, tide);
  }
  // item boxes
  for (const box of race.itemBoxes) {
    if (!box.active) continue;
    const bob = Math.sin(t * 3 + box.spin) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(t * 2 + box.spin) * 0.18);
    ctx.fillStyle = 'rgba(10,25,40,0.3)'; ctx.beginPath(); ctx.ellipse(3, 16 - bob, 17, 6, 0, 0, 7); ctx.fill();
    const g = ctx.createLinearGradient(-16, -16, 16, 16);
    g.addColorStop(0, '#ffd23f'); g.addColorStop(1, '#ff8c42');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-16, -16, 32, 32, 7); ctx.fill();
    ctx.strokeStyle = '#14213d'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#14213d'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
  // traps / slicks / whirlpools / projectiles
  for (const s of race.slicks) {
    ctx.fillStyle = 'rgba(58,80,107,0.85)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.72, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(144,224,239,0.5)';
    ctx.beginPath(); ctx.ellipse(s.x - 8, s.y - 6, s.r * 0.4, s.r * 0.22, 0.4, 0, 7); ctx.fill();
  }
  for (const tr of race.traps) {
    ctx.save(); ctx.translate(tr.x, tr.y);
    ctx.strokeStyle = '#495057'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 15, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -11); ctx.lineTo(11, -11); ctx.stroke();
    ctx.restore();
  }
  for (const w of race.whirlpools) {
    ctx.save(); ctx.translate(w.x, w.y);
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(224,251,252,${0.75 - i * 0.16})`; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 18 + i * 20, t * 3 + i, t * 3 + i + 4.2); ctx.stroke();
    }
    ctx.restore();
  }
  for (const p of race.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
    if (p.kind === 'harpoon') {
      ctx.strokeStyle = '#e9ecef'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(14, 0); ctx.stroke();
      ctx.fillStyle = '#ef476f';
      ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(8, -7); ctx.lineTo(8, 7); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-12, -4, 24, 8);
    }
    ctx.restore();
  }
  // particles under karts
  for (const pt of particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1) * 0.8;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // karts sorted by y for slight depth
  for (const k of race.karts.slice().sort((a, b) => a.y - b.y)) drawKart(ctx, k, t);
  // gulls overhead
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const g of world.gulls) {
    const a = g.phase + t * g.speed;
    const x = g.x + Math.cos(a) * g.r, y = g.y + Math.sin(a) * g.r * 0.6;
    if (Math.hypot(x - cam.x, y - cam.y) > viewR) continue;
    const flap = Math.sin(t * 9 + g.phase * 7) * 7 * g.scale;
    ctx.beginPath();
    ctx.moveTo(x - 13 * g.scale, y + flap);
    ctx.quadraticCurveTo(x - 4, y - 5, x, y);
    ctx.quadraticCurveTo(x + 4, y - 5, x + 13 * g.scale, y + flap);
    ctx.stroke();
  }
  ctx.restore();
  // blinded vignette for the player
  const player = race.karts[0];
  if (player.blinded > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.18, W / 2, H / 2, Math.max(W, H) * 0.62);
    g.addColorStop(0, 'rgba(255,243,176,0.12)'); g.addColorStop(1, 'rgba(255,243,176,0.88)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#14213d'; ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('✦ LIGHTHOUSE BEAM!', W / 2, 64);
  }
}
export function spawnParticles(particles, race, dt) {
  for (const k of race.karts) {
    if (k.drifting && Math.abs(k.speed) > 80) {
      const tier = k.driftCharge >= 1.4 ? '#ffd23f' : k.driftCharge >= 0.5 ? '#4cc9f0' : '#e0fbfc';
      particles.push({ x: k.x - Math.cos(k.angle) * 16, y: k.y - Math.sin(k.angle) * 16,
        vx: -k.vx * 0.15, vy: -k.vy * 0.15, r: 4 + k.driftCharge * 3, life: 0.5, maxLife: 0.5, color: tier });
    }
    if (k.boostTimer > 0) particles.push({ x: k.x - Math.cos(k.angle) * 24, y: k.y - Math.sin(k.angle) * 24,
      vx: -k.vx * 0.3, vy: -k.vy * 0.3, r: 6, life: 0.35, maxLife: 0.35, color: '#ff8c42' });
    if (k.surface === 'water' && Math.abs(k.speed) > 70)
      particles.push({ x: k.x, y: k.y, vx: -k.vx * 0.2, vy: -k.vy * 0.2, r: 7, life: 0.6, maxLife: 0.6, color: '#e0fbfc' });
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  if (particles.length > 700) particles.splice(0, particles.length - 700);
}
