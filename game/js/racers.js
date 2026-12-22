// TIDEWHEEL GP — the 8 named racers of Port Sable.
// Stats are real: topSpeed/accel/grip/drift feed the physics, aggression and
// itemSkill feed the AI, tideSense decides who reads the flip earliest.
export const RACERS = [
  { id: 'you', name: 'YOU', full: 'You — the harbour rookie', color: '#ffd23f', accent: '#14213d',
    topSpeed: 1.00, accel: 1.00, grip: 1.00, drift: 1.00, aggression: 0.5, itemSkill: 0.5, tideSense: 0.5,
    kart: 'Tidewheel Mk.I', trait: 'Balanced — your hands decide', number: 7 },
  { id: 'mara', name: 'MARA VOSS', full: 'Mara Voss, ferry captain', color: '#ef476f', accent: '#ffffff',
    topSpeed: 1.04, accel: 0.96, grip: 0.97, drift: 1.05, aggression: 0.85, itemSkill: 0.8, tideSense: 0.9,
    kart: 'Ferry Queen', trait: 'Reads the tide first, brakes last', number: 1 },
  { id: 'otto', name: 'OTTO KRELL', full: 'Otto Krell, crane operator', color: '#118ab2', accent: '#ffd23f',
    topSpeed: 0.98, accel: 1.06, grip: 1.05, drift: 0.9, aggression: 0.6, itemSkill: 0.55, tideSense: 0.45,
    kart: 'Container King', trait: 'Heavy kart, unmovable in corners', number: 3 },
  { id: 'suki', name: 'SUKI AMARI', full: 'Suki Amari, net-loft drifter', color: '#06d6a0', accent: '#073b4c',
    topSpeed: 0.99, accel: 1.0, grip: 0.94, drift: 1.18, aggression: 0.7, itemSkill: 0.65, tideSense: 0.6,
    kart: 'Netrunner', trait: 'Drift royalty of the net loft', number: 9 },
  { id: 'bram', name: 'BRAM HALE', full: 'Bram Hale, lighthouse keeper', color: '#f4f1de', accent: '#e07a5f',
    topSpeed: 1.01, accel: 0.98, grip: 1.02, drift: 0.95, aggression: 0.4, itemSkill: 0.7, tideSense: 0.95,
    kart: 'Beacon', trait: 'Never surprised by the water', number: 5 },
  { id: 'pio', name: 'PIO FERRARO', full: 'Pio Ferraro, fishmarket sprinter', color: '#ff8c42', accent: '#14213d',
    topSpeed: 1.03, accel: 1.04, grip: 0.92, drift: 1.0, aggression: 0.95, itemSkill: 0.6, tideSense: 0.35,
    kart: 'Mackerel', trait: 'All attack, sometimes the canal', number: 12 },
  { id: 'ines', name: 'INES DUARTE', full: 'Ines Duarte, customs inspector', color: '#9b5de5', accent: '#f1fa8c',
    topSpeed: 1.0, accel: 1.01, grip: 1.0, drift: 1.02, aggression: 0.55, itemSkill: 0.95, tideSense: 0.7,
    kart: 'Manifest', trait: 'Item economist, always prepared', number: 4 },
  { id: 'gull', name: 'CAPT. GULL', full: 'Captain Gull, harbour mascot', color: '#e0fbfc', accent: '#ee6c4d',
    topSpeed: 0.97, accel: 1.08, grip: 0.98, drift: 1.1, aggression: 0.75, itemSkill: 0.5, tideSense: 0.8,
    kart: 'Chip Thief', trait: 'Steals boosts and chips alike', number: 8 },
];
export const DIFFICULTIES = [
  { id: 'harbour', name: 'HARBOUR', aiSpeed: 0.90, aiSkill: 0.75, rubber: 0.05, note: 'A friendly tide' },
  { id: 'regatta', name: 'REGATTA', aiSpeed: 0.97, aiSkill: 0.92, rubber: 0.035, note: 'The Port Sable standard' },
  { id: 'storm', name: 'STORM', aiSpeed: 1.03, aiSkill: 1.05, rubber: 0.02, note: 'Mara is not joking' },
];
export const CUPS = [
  { name: 'Low Water Cup', laps: 3, tideStart: 'low', note: 'Dockside open first, then it drowns' },
  { name: 'High Water Cup', laps: 3, tideStart: 'high', note: 'Canal Ramp first, then the dock returns' },
  { name: 'Spring Tide Cup', laps: 5, tideStart: 'low', note: 'Five flips — nobody memorises this' },
];
export const COMMENTARY = {
  start: ['Eight karts, one harbour, and the tide is already turning!',
    'Port Sable holds its breath — the gate drops!'],
  tideFlip: ['THE TIDE TURNS — the route you knew is gone!',
    'Water over the dockside! The canal ramp is open!',
    'Harbour bell rings: new water, new racing line!'],
  overtake: ['{a} muscles past {b}!', '{a} finds a gap that was not there!', '{a} sends it around the outside!'],
  item: ['{a} arms a {item}!', '{a} is holding something nasty…'],
  finalLap: ['FINAL LAP — the tide gets the last word!', 'One lap left and the water is rising!'],
  finish: ['{a} takes the chequered flag at Port Sable!', '{a} beats the tide and the field!'],
};
export function fillCommentary(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
