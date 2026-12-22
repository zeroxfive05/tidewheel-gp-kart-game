// TIDEWHEEL GP — 12 harbour items. Position-weighted draw: leaders get
// defence, the back of the field gets the big water. Every item is a real
// simulated object (projectile, trap, shield, boost, tide tool).
export const ITEMS = [
  { id: 'boost', name: 'Tide Boost', icon: '≋', color: '#06d6a0', kind: 'boost',
    desc: 'Instant surge — the harbour pushes you', weights: [2, 4, 6, 7, 7, 6, 5, 4] },
  { id: 'triple-boost', name: 'Spring Tide ×3', icon: '≋≋', color: '#2ec4b6', kind: 'boost3',
    desc: 'Three chained surges, fire them when you dare', weights: [0, 1, 2, 4, 5, 6, 6, 6] },
  { id: 'harpoon', name: 'Harpoon', icon: '➶', color: '#ef476f', kind: 'projectile',
    desc: 'Straight-firing harpoon — spins the first kart it kisses', weights: [3, 5, 6, 6, 5, 4, 3, 2] },
  { id: 'homing-buoy', name: 'Homing Buoy', icon: '◎', color: '#ff8c42', kind: 'homing',
    desc: 'A buoy that hunts the kart ahead of you', weights: [0, 1, 3, 5, 6, 6, 5, 4] },
  { id: 'anchor', name: 'Dropped Anchor', icon: '⚓', color: '#8d99ae', kind: 'trap',
    desc: 'Leave an anchor on the line — someone will find it', weights: [6, 6, 5, 4, 3, 2, 1, 1] },
  { id: 'oil-slick', name: 'Bilge Slick', icon: '●', color: '#3a506b', kind: 'slick',
    desc: 'A slick of bilge water — grip goes to zero', weights: [5, 5, 4, 4, 3, 2, 1, 1] },
  { id: 'bubble', name: 'Bubble Shield', icon: '◯', color: '#90e0ef', kind: 'shield',
    desc: 'One hit, absorbed. Pops with a very satisfying blip', weights: [7, 6, 5, 4, 3, 2, 2, 1] },
  { id: 'gull-swarm', name: 'Gull Swarm', icon: '⌒', color: '#f4f1de', kind: 'swarm',
    desc: 'Gulls descend on the leader and steal their speed', weights: [0, 0, 1, 2, 3, 4, 5, 6] },
  { id: 'whirlpool', name: 'Whirlpool', icon: '◉', color: '#118ab2', kind: 'whirlpool',
    desc: 'A whirlpool opens behind you and drags rivals sideways', weights: [1, 2, 3, 4, 4, 4, 3, 3] },
  { id: 'lighthouse', name: 'Lighthouse Beam', icon: '✦', color: '#ffd23f', kind: 'beam',
    desc: 'Blinds and slows every kart in front of you', weights: [0, 1, 2, 3, 4, 5, 5, 5] },
  { id: 'tide-call', name: 'Tide Call', icon: '☾', color: '#9b5de5', kind: 'tidecall',
    desc: 'Ring the harbour bell — flip the tide RIGHT NOW', weights: [0, 0, 1, 1, 1, 1, 1, 1] },
  { id: 'golden-prop', name: 'Golden Propeller', icon: '✿', color: '#ffb703', kind: 'propeller',
    desc: '8 seconds of propeller thrust — water cannot slow you', weights: [0, 0, 0, 1, 2, 3, 4, 5] },
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export function drawItem(rng, position) { // position 1..8
  const pairs = ITEMS.map(it => [it.id, it.weights[position - 1] || 0]).filter(([, w]) => w > 0);
  return rng.weighted(pairs);
}
export const ACHIEVEMENTS = [
  { id: 'first-win', name: 'Beat the Tide', desc: 'Win a race at Port Sable' },
  { id: 'drift-10', name: 'Ten Blue Sparks', desc: 'Release 10 drift boosts in one race' },
  { id: 'shortcut-both', name: 'Both Waters', desc: 'Take the Dockside Shortcut AND the Canal Ramp in one race' },
  { id: 'comeback', name: 'Low Water Comeback', desc: 'Win after running 8th' },
  { id: 'clean', name: 'Dry Boots', desc: 'Finish without entering deep water' },
  { id: 'tide-caller', name: 'Bell Ringer', desc: 'Flip the tide with a Tide Call' },
  { id: 'photo', name: 'Photo Finish', desc: 'Win by less than 0.5 seconds' },
  { id: 'storm', name: 'Storm Sailor', desc: 'Podium on STORM difficulty' },
];
