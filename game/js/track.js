// TIDEWHEEL GP — Port Sable harbor circuit.
// One closed spline, 14 named sectors. The tide is the twist: at LOW tide
// the Dockside Shortcut (sector 4) is dry tarmac; at HIGH tide it drowns
// and the Canal Ramp (sector 9) opens instead. Each lap flips the tide,
// so the racing line you memorised on lap 1 is underwater on lap 2.
import { clamp, TAU } from './rng.js';

// Control points of the main loop (world units; 1 unit ~ 1 metre).
export const CONTROL = [
  [0, -560], [300, -540], [520, -420], [600, -200], [560, 40],
  [640, 260], [520, 470], [300, 560], [40, 520], [-220, 580],
  [-470, 480], [-600, 260], [-540, 0], [-620, -240], [-460, -460], [-220, -560],
];
export const SECTORS = [
  { name: 'Harbour Gate', kind: 'straight', note: 'Start/finish under the tide arch' },
  { name: 'Container Mile', kind: 'straight', note: 'Cranes swing crates over the racing line' },
  { name: 'Gullwing Bend', kind: 'corner', note: 'Fast right, gulls scatter at the apex' },
  { name: 'Dockside Shortcut', kind: 'shortcut-low', note: 'Dry only at LOW tide — drowns at high' },
  { name: 'Fishmarket Hairpin', kind: 'hairpin', note: 'Tightest turn on the circuit' },
  { name: 'Net Loft Rise', kind: 'climb', note: 'Uphill past the drying nets' },
  { name: 'Lighthouse Sweep', kind: 'sweep', note: 'Long left around the beacon' },
  { name: 'Ferry Slip', kind: 'straight', note: 'Item row beside the moored ferry' },
  { name: 'Canal Ramp', kind: 'shortcut-high', note: 'Open only at HIGH tide — launch the gap' },
  { name: 'Salt Pan Chicane', kind: 'chicane', note: 'Left-right-left over white salt' },
  { name: 'Breakwater Run', kind: 'straight', note: 'Waves slap the outer wall' },
  { name: 'Anchor Yard', kind: 'corner', note: 'Rust-red anchors line the outside' },
  { name: 'Customs Corner', kind: 'corner', note: 'Checkpoint banners, tight entry' },
  { name: 'Tide Arch Straight', kind: 'straight', note: 'Flat out back to the gate' },
];
export const ROAD_HALF = 46;          // half width of main road
export const SHORTCUT_HALF = 36;
export const WORLD = { minX: -820, maxX: 820, minY: -760, maxY: 760 };

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build sampled centreline: N points with tangent, normal, curvature, sector.
export function buildTrack(samplesPerSeg = 40) {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < samplesPerSeg; j++) pts.push(catmull(p0, p1, p2, p3, j / samplesPerSeg));
  }
  const N = pts.length;
  const nodes = [];
  let length = 0;
  for (let i = 0; i < N; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % N];
    const [px, py] = pts[(i - 1 + N) % N];
    let tx = nx - px, ty = ny - py;
    const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const segLen = Math.hypot(nx - x, ny - y);
    nodes.push({
      i, x, y, tx, ty, nx: -ty, ny: tx, segLen, s: length,
      sector: Math.floor(i / N * SECTORS.length) % SECTORS.length,
      curvature: 0,
    });
    length += segLen;
  }
  for (let i = 0; i < N; i++) {
    const a = nodes[(i - 6 + N) % N], b = nodes[(i + 6) % N];
    const dAng = Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx);
    let d = dAng; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    nodes[i].curvature = d / (12 * (length / N));
  }
  // Shortcut chords: dockside (low) cuts sector 3-4, canal ramp (high) cuts 8-9.
  const at = (frac) => nodes[Math.floor(frac * N) % N];
  const shortcuts = {
    dockside: { a: at(0.185), b: at(0.285), name: 'Dockside Shortcut', tide: 'low' },
    canal: { a: at(0.565), b: at(0.665), name: 'Canal Ramp', tide: 'high' },
  };
  for (const sc of Object.values(shortcuts)) {
    sc.mx = (sc.a.x + sc.b.x) / 2; sc.my = (sc.a.y + sc.b.y) / 2;
    // bow the chord outward toward the water for a readable arc
    const ox = sc.mx, oy = sc.my, ol = Math.hypot(ox, oy) || 1;
    sc.cx = sc.mx + (ox / ol) * 60; sc.cy = sc.my + (oy / ol) * 60;
    sc.len = Math.hypot(sc.b.x - sc.a.x, sc.b.y - sc.a.y);
  }
  return { nodes, N, length, shortcuts, sectors: SECTORS };
}

export function nodeAt(track, frac) {
  const f = ((frac % 1) + 1) % 1;
  return track.nodes[Math.floor(f * track.N) % track.N];
}
export function pointAt(track, frac, lateral = 0) {
  const nd = nodeAt(track, frac);
  return { x: nd.x + nd.nx * lateral, y: nd.y + nd.ny * lateral, tx: nd.tx, ty: nd.ty, node: nd };
}
// Nearest centreline node (coarse-to-fine; hint = last index for karts).
export function nearestNode(track, x, y, hint = -1) {
  const { nodes, N } = track;
  let best = 0, bestD = Infinity;
  if (hint >= 0) {
    for (let k = -16; k <= 16; k++) {
      const i = ((hint + k) % N + N) % N;
      const dx = nodes[i].x - x, dy = nodes[i].y - y, d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (bestD < 160 * 160) return { node: nodes[best], dist: Math.sqrt(bestD) };
  }
  for (let i = 0; i < N; i += 4) {
    const dx = nodes[i].x - x, dy = nodes[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -4; k <= 4; k++) {
    const i = ((best + k) % N + N) % N;
    const dx = nodes[i].x - x, dy = nodes[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { node: nodes[best], dist: Math.sqrt(bestD) };
}
function distToSeg(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / ((abx * abx + aby * aby) || 1), 0, 1);
  const cx = ax + abx * t, cy = ay + aby * t;
  return { d: Math.hypot(px - cx, py - cy), t, cx, cy };
}
// Surface under a kart: 'road' | 'shortcut' | 'dock' | 'water' | 'salt'.
// tide: 0 = low, 1 = high (animated). The dockside chord is road only when
// tide < 0.45; the canal chord only when tide > 0.55. Between, both are wet.
export function surfaceAt(track, x, y, tide, hint = -1) {
  const near = nearestNode(track, x, y, hint);
  const dock = track.shortcuts.dockside, canal = track.shortcuts.canal;
  const dDock = Math.min(
    distToSeg(x, y, dock.a.x, dock.a.y, dock.cx, dock.cy).d,
    distToSeg(x, y, dock.cx, dock.cy, dock.b.x, dock.b.y).d);
  if (dDock <= SHORTCUT_HALF && dDock < near.dist) {
    if (tide < 0.45) return { kind: 'shortcut', name: dock.name, node: near.node, dist: dDock, grip: 0.92, drag: 0 };
    return { kind: 'water', name: dock.name + ' (drowned)', node: near.node, dist: dDock, grip: 0.35, drag: 2.6 };
  }
  const dCanal = Math.min(
    distToSeg(x, y, canal.a.x, canal.a.y, canal.cx, canal.cy).d,
    distToSeg(x, y, canal.cx, canal.cy, canal.b.x, canal.b.y).d);
  if (dCanal <= SHORTCUT_HALF && dCanal < near.dist) {
    if (tide > 0.55) return { kind: 'shortcut', name: canal.name, node: near.node, dist: dCanal, grip: 0.95, drag: 0, ramp: true };
    return { kind: 'water', name: canal.name + ' (dry bed)', node: near.node, dist: dCanal, grip: 0.4, drag: 2.2 };
  }
  if (near.dist <= ROAD_HALF) return { kind: 'road', node: near.node, dist: near.dist, grip: 1, drag: 0 };
  if (near.dist <= ROAD_HALF + 26) return { kind: 'dock', node: near.node, dist: near.dist, grip: 0.8, drag: 0.55 };
  return { kind: 'water', node: near.node, dist: near.dist, grip: 0.3, drag: 3.0 };
}
export function startGrid(track) {
  // 8 slots, 2-wide, behind the Harbour Gate line (frac 0).
  const slots = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const back = 30 + r * 44, lat = c === 0 ? -20 : 20;
    const p = pointAt(track, 1 - back / track.length, lat);
    slots.push({ x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx) });
  }
  return slots;
}
export const ITEM_ROWS = [0.10, 0.30, 0.47, 0.62, 0.80, 0.93]; // centreline fractions
export const CHECKPOINTS = [0.25, 0.5, 0.75];
