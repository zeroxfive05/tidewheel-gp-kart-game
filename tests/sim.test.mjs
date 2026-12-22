// TIDEWHEEL GP — sim-core QA. Run: node tests/sim.test.mjs
// Proves: full races finish, tide flips, both shortcuts get used, items
// fire, drift boosts release, determinism holds, item weights are sane.
import assert from 'node:assert';
import { createRace, stepRace, simulateRace, raceSummary } from '../game/js/sim.js';
import { ITEMS, drawItem } from '../game/js/items.js';
import { Rng } from '../game/js/rng.js';
import { buildTrack, surfaceAt } from '../game/js/track.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`PASS ${name}`); };

check('track: 14 sectors, ~4.1km lap, both shortcuts defined', () => {
  const t = buildTrack();
  assert.equal(t.sectors.length, 14);
  assert.ok(t.length > 3800 && t.length < 4400, `length ${t.length}`);
  assert.ok(t.shortcuts.dockside && t.shortcuts.canal);
});
check('surface: dockside is road at low tide, water at high tide', () => {
  const t = buildTrack();
  const d = t.shortcuts.dockside;
  assert.equal(surfaceAt(t, d.cx, d.cy, 0).kind, 'shortcut');
  assert.equal(surfaceAt(t, d.cx, d.cy, 1).kind, 'water');
  const c = t.shortcuts.canal;
  assert.equal(surfaceAt(t, c.cx, c.cy, 1).kind, 'shortcut');
  assert.equal(surfaceAt(t, c.cx, c.cy, 0).kind, 'water');
});
check('items: 12 items, leaders cannot draw gull swarm / golden propeller', () => {
  assert.equal(ITEMS.length, 12);
  const rng = new Rng('weights');
  for (let i = 0; i < 400; i++) {
    const id = drawItem(rng, 1);
    assert.notEqual(id, 'gull-swarm'); assert.notEqual(id, 'golden-prop');
  }
  const back = new Set(Array.from({ length: 400 }, () => drawItem(rng, 8)));
  assert.ok(back.size >= 8, `8th-place variety ${back.size}`);
});
for (const seed of ['qa-a', 'qa-b', 'qa-c']) {
  check(`race ${seed}: finishes, tide flips, items + drift fire`, () => {
    const { race } = simulateRace({ seed });
    const s = raceSummary(race);
    assert.equal(race.phase, 'finished');
    assert.ok(s.tideFlips >= 2, `flips ${s.tideFlips}`);
    assert.ok(s.stats.itemsUsed >= 20, `items ${s.stats.itemsUsed}`);
    assert.ok(s.standings[0].finishTime > 70 && s.standings[0].finishTime < 150);
    assert.ok(s.standings.some(x => x.tookDockside), 'dockside used');
    assert.ok(s.standings.some(x => x.tookCanal), 'canal used');
  });
}
check('determinism: same seed, identical summary', () => {
  const a = raceSummary(simulateRace({ seed: 'det-1' }).race);
  const b = raceSummary(simulateRace({ seed: 'det-1' }).race);
  assert.deepEqual(a, b);
});
check('countdown: karts do not move before GO, race clock starts at GO', () => {
  const race = createRace({ seed: 'cd' });
  const x0 = race.karts[0].x;
  for (let i = 0; i < 60; i++) stepRace(race, 1 / 60, { steer: 0, throttle: 1, brake: false, drift: false, useItem: false });
  assert.equal(race.phase, 'countdown');
  assert.ok(Math.abs(race.karts[0].x - x0) < 1);
  for (let i = 0; i < 180; i++) stepRace(race, 1 / 60, { steer: 0, throttle: 1, brake: false, drift: false, useItem: false });
  assert.equal(race.phase, 'racing');
  assert.ok(race.karts[0].speed > 40, `speed ${race.karts[0].speed}`);
});
check('drift: holding drift+steer at speed charges and releases a boost', () => {
  const race = createRace({ seed: 'drift' });
  race.phase = 'racing';
  const p = race.karts[0];
  p.speed = 200;
  let maxCharge = 0, everDrifted = false;
  for (let i = 0; i < 70; i++) {
    stepRace(race, 1 / 60, { steer: 0.8, throttle: 1, brake: false, drift: true, useItem: false });
    maxCharge = Math.max(maxCharge, p.driftCharge);
    everDrifted = everDrifted || p.drifting;
  }
  assert.ok(everDrifted && maxCharge > 0.3, `drift engaged, maxCharge ${maxCharge}`);
  for (let i = 0; i < 10; i++)
    stepRace(race, 1 / 60, { steer: 0, throttle: 1, brake: false, drift: false, useItem: false });
  assert.ok(p.driftBoosts >= 1 || p.boostTimer > 0, `boosts ${p.driftBoosts}`);
});
console.log(`\n${passed}/${passed} sim QA checks passed`);
