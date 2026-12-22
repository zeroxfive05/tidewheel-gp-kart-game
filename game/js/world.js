// TIDEWHEEL GP — Port Sable set dressing. Deterministic placement (seeded),
// generated once: container stacks, cranes, warehouses, boats, buoys, lamps,
// market stalls, anchors, salt pans, gulls. Props keep clear of the road.
import { Rng } from './rng.js';
import { nearestNode, ROAD_HALF, WORLD } from './track.js';

export const PALETTE = {
  deepWater: '#0b3954', water: '#12708c', shallow: '#2a9d8f', foam: '#e0fbfc',
  dock: '#8a7967', dockDark: '#6f5f4f', road: '#2b2d42', roadEdge: '#edf2f4',
  kerbA: '#ef476f', kerbB: '#f4f1de', sand: '#e9c46a', salt: '#f8f9fa',
  ink: '#14213d', gold: '#ffd23f', coral: '#ff8c42', teal: '#06d6a0',
};
export const CONTAINER_COLORS = ['#ef476f', '#118ab2', '#06d6a0', '#ff8c42', '#9b5de5', '#ffd23f', '#2a9d8f', '#e07a5f'];
export const BUILDING_NAMES = ['FISHMARKET', 'NET LOFT', 'CUSTOMS', 'FERRY Co.', 'SALT WORKS',
  'ANCHOR YARD', 'CHANDLERY', 'ICE HOUSE', 'ROPEWALK', 'TIDE OFFICE', 'GULL CAFÉ', 'DRY DOCK'];

export function buildWorld(track) {
  const rng = new Rng('port-sable-set');
  const props = [];
  const clear = (x, y, pad = 30) => nearestNode(track, x, y).dist > ROAD_HALF + pad;
  // Container stacks in the infield and around the docks.
  for (let i = 0; i < 90; i++) {
    const x = rng.range(WORLD.minX + 60, WORLD.maxX - 60);
    const y = rng.range(WORLD.minY + 60, WORLD.maxY - 60);
    if (!clear(x, y, 42)) continue;
    props.push({ kind: 'container', x, y, rot: rng.pick([0, Math.PI / 2, 0.3, -0.3]),
      color: rng.pick(CONTAINER_COLORS), stack: rng.int(1, 3), w: rng.range(52, 74) });
  }
  // Warehouses with painted names.
  let bi = 0;
  for (let i = 0; i < 40 && bi < BUILDING_NAMES.length * 2; i++) {
    const x = rng.range(-640, 640), y = rng.range(-600, 600);
    if (!clear(x, y, 95)) continue;
    if (props.some(q => q.kind === 'warehouse' && Math.hypot(q.x - x, q.y - y) < 190)) continue;
    props.push({ kind: 'warehouse', x, y, rot: rng.pick([0, Math.PI / 2]),
      name: BUILDING_NAMES[bi++ % BUILDING_NAMES.length],
      color: rng.pick(['#e07a5f', '#81b29a', '#f2cc8f', '#8ecae6', '#e5989b']), w: rng.range(110, 160), h: rng.range(64, 92) });
  }
  // Cranes over Container Mile + Ferry Slip.
  for (const frac of [0.08, 0.14, 0.44, 0.5, 0.86]) {
    const nd = track.nodes[Math.floor(frac * track.N)];
    const side = frac < 0.5 ? 1 : -1;
    props.push({ kind: 'crane', x: nd.x + nd.nx * 120 * side, y: nd.y + nd.ny * 120 * side,
      rot: Math.atan2(-nd.ny * side, -nd.nx * side), phase: rng.range(0, 6.28) });
  }
  // Lighthouse on its rock (inside Lighthouse Sweep).
  const lh = track.nodes[Math.floor(0.40 * track.N)];
  props.push({ kind: 'lighthouse', x: lh.x - lh.nx * 150, y: lh.y - lh.ny * 150 });
  // Boats + buoys in the outer water.
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(760, 980);
    props.push({ kind: 'boat', x: Math.cos(a) * r, y: Math.sin(a) * r * 0.92,
      rot: rng.range(0, 6.28), color: rng.pick(CONTAINER_COLORS), phase: rng.range(0, 6.28) });
  }
  for (let i = 0; i < 34; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(700, 900);
    props.push({ kind: 'buoy', x: Math.cos(a) * r, y: Math.sin(a) * r * 0.92, phase: rng.range(0, 6.28) });
  }
  // Market stalls, anchors, lamps, barrels near the road edge.
  for (let i = 0; i < 130; i++) {
    const frac = rng.float();
    const nd = track.nodes[Math.floor(frac * track.N)];
    const side = rng.chance(0.5) ? 1 : -1;
    const off = ROAD_HALF + rng.range(26, 78);
    const x = nd.x + nd.nx * off * side, y = nd.y + nd.ny * off * side;
    props.push({ kind: rng.pick(['stall', 'anchor', 'lamp', 'barrels', 'crates', 'net']),
      x, y, rot: rng.range(0, 6.28), color: rng.pick(CONTAINER_COLORS) });
  }
  // Salt pans (white polygons) near the chicane.
  for (let i = 0; i < 10; i++) {
    const nd = track.nodes[Math.floor((0.68 + rng.range(0, 0.08)) * track.N)];
    const side = rng.chance(0.5) ? 1 : -1;
    props.push({ kind: 'saltpan', x: nd.x + nd.nx * rng.range(150, 280) * side,
      y: nd.y + nd.ny * rng.range(150, 280) * side, r: rng.range(22, 42), rot: rng.range(0, 3) });
  }
  // Gulls (animated in render).
  const gulls = Array.from({ length: 22 }, () => ({
    x: rng.range(-700, 700), y: rng.range(-650, 650),
    r: rng.range(60, 260), speed: rng.range(0.15, 0.4) * (rng.chance(0.5) ? 1 : -1),
    phase: rng.range(0, 6.28), scale: rng.range(0.7, 1.3),
  }));
  return { props, gulls };
}
export const SECTOR_SIGNS = [
  'HARBOUR GATE', 'CONTAINER MILE', 'GULLWING BEND', 'DOCKSIDE →', 'FISHMARKET',
  'NET LOFT RISE', 'LIGHTHOUSE SWEEP', 'FERRY SLIP', 'CANAL RAMP →', 'SALT PAN CHICANE',
  'BREAKWATER RUN', 'ANCHOR YARD', 'CUSTOMS CORNER', 'TIDE ARCH STRAIGHT',
];
