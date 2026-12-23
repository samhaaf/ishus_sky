// Where everything is. Fixed, so the sky is a place you can learn.
import { CatmullRomCurve3, Vector3 } from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const V = (x, y, z) => new Vector3(x, y, z);

export const HEARTH = V(0, 215, 0);


// The five sleeping stars. Each one wakes a new gift for the balloon.
export const STARS = [
  { key: 'ember', name: 'Ember', pos: V(250, 262, -262), color: 0xff8a5c,
    where: 'just over the cloud sea', wants: {}, gift: 'Glider wings', giftText: 'Step out, hold W and fly where you look. Dive for speed. Your balloon holds 150 now, too',
    apply: (s) => { s.wings = true; s.tank = 150; } },
  { key: 'tide', name: 'Tide', pos: V(800, 420, -440), color: 0x5ce0ff,
    where: 'out where the wind rivers run', wants: { bubbles: 8 }, gift: 'A wind sail', giftText: 'Your balloon flies a third faster',
    apply: (s) => { s.speed = 30; } },
  { key: 'root', name: 'Root', pos: V(-430, 2, 330), color: 0x8dff9a,
    where: 'fallen, down under the clouds', wants: { chimes: 10 }, gift: 'Brighter lamps', giftText: 'Light now jumps 210 m between lamps',
    apply: (s) => { s.reach = 210; } },
  { key: 'storm', name: 'Thunder', pos: V(-650, 560, -500), color: 0xb58cff,
    where: 'inside the storm', wants: { fireworks: 12 }, gift: 'Storm silk', giftText: 'Helium leaks half as fast, and you can carry 30 scrap',
    apply: (s) => { s.leak = 0.5; s.cargo = 30; } },
  { key: 'crown', name: 'Crown', pos: V(90, 1310, 130), color: 0xfff0b0,
    where: 'at the very top of the sky', wants: { bubbles: 8, chimes: 8, fireworks: 8 }, gift: 'Morning', giftText: 'The sun can rise again',
    apply: () => {} },
];

export const STORM_POS = STARS[3].pos;

// Low, barren ground. Shared by the physics and the picture of it.
export function groundHeight(x, z) {
  const ridge = Math.abs(Math.sin(x * 0.0041 + Math.sin(z * 0.0023) * 1.7));
  return -66
    + Math.sin(x * 0.0016) * Math.cos(z * 0.0014) * 20
    + Math.sin(x * 0.006 + z * 0.004) * 7
    + Math.pow(1 - ridge, 5) * 30
    + Math.sin(x * 0.021) * Math.sin(z * 0.018) * 2.5;
}

// Where you wake up, and where your balloon came down.
export const WRECK = V(58, 0, 74);
WRECK.y = groundHeight(WRECK.x, WRECK.z) + 1.6;
export const START = V(72, 0, 92);
START.y = groundHeight(START.x, START.z);

// Helium gusts: columns that rise from the ground up through the cloud sea.
export const GUSTS = [
  [95, 70, 330], [-150, -120, 340], [175, -330, 360], [420, -250, 390], [640, -560, 430],
  [-250, 210, 300], [-480, 250, 260], [-420, -330, 430], [-760, -330, 470], [230, 330, 320],
  [-90, 480, 300], [700, 80, 360],
].map(([x, z, top]) => ({ x, z, base: groundHeight(x, z), top }));

// Glowing seams in the ground, where a digger will find something.
export const SEAMS = [
  ['scrap', 20, 20], ['sand', 128, 128], ['sand', -110, 40], ['scrap', -150, 170], ['sand', -300, 230],
  ['sand', -372, 402], ['scrap', -505, 300], ['sand', 150, -230], ['scrap', 330, -190], ['sand', 560, -330],
  ['sand', -430, -260], ['scrap', -230, -330],
].map(([kind, x, z]) => ({ kind, pos: V(x, groundHeight(x, z), z) }));

function river(name, points, closed) {
  const curve = new CatmullRomCurve3(points, closed, 'centripetal');
  const n = 240;
  const pts = [], tan = [];
  for (let i = 0; i < n; i++) {
    const u = closed ? i / n : i / (n - 1);
    pts.push(curve.getPointAt(u));
    tan.push(curve.getTangentAt(u));
  }
  return { name, closed, pts, tan, length: curve.getLength() };
}

function ring(cx, cz, r, y, wob, n, squash = 1, turn = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + turn;
    out.push(V(cx + Math.cos(a) * r, y + Math.sin(a * 2 + 1) * wob, cz + Math.sin(a) * r * squash));
  }
  return out;
}

function stair() {
  const out = [];
  for (let i = 0; i <= 14; i++) {
    const k = i / 14, a = k * Math.PI * 4.2 + 0.6;
    out.push(V(Math.cos(a) * (250 - k * 90), 430 + k * 560, Math.sin(a) * (250 - k * 90)));
  }
  return out;
}

// Wind rivers: get in and be carried.
export const RIVERS = [
  river('The Little Round', ring(20, -40, 330, 285, 34, 10), true),
  river('The Long Way', ring(60, -300, 790, 455, 60, 14, 0.62, 0.4), true),
  river('The Stair', stair(), false),
];

// Floating islands: landmarks to steer by.
export const ISLANDS = (() => {
  const r = rng(71);
  const out = [{ pos: V(0, 203, 0), size: 27, seed: 5, home: true }];
  // x, y, z, radius
  const spots = [
    [150, 250, 120, 16], [-190, 275, -60, 20], [90, 330, -190, 13], [330, 300, -120, 22],
    [470, 360, -420, 26], [620, 470, -260, 18], [860, 380, -560, 20], [-330, 330, -260, 24],
    [-480, 455, -330, 17], [-150, 420, 240, 20], [-330, 220, 210, 22], [260, 520, 170, 19],
    [-120, 660, -130, 23], [170, 800, 40, 16], [-60, 950, 170, 19], [150, 1110, 60, 13],
    [30, 1250, 190, 11], [-560, 640, -640, 21], [980, 520, -300, 24], [-700, 300, 60, 26],
    [520, 250, 330, 25], [-40, 260, 560, 23],
  ];
  for (const [x, y, z, s] of spots) out.push({ pos: V(x, y, z), size: s, seed: Math.floor(r() * 1e6) });
  return out;
})();

// The shape of an island, shared by your feet and the picture of it.
export function isleEdge(isle, a) {
  return isle.size * (0.92 + 0.1 * Math.sin(a * 3 + isle.seed) + 0.05 * Math.sin(a * 7 + isle.seed * 2));
}
export function isleSurface(isle, x, z) {
  const dx = x - isle.pos.x, dz = z - isle.pos.z;
  const r = Math.hypot(dx, dz);
  const edge = isleEdge(isle, Math.atan2(dz, dx));
  if (r > edge) return null;
  const k = r / edge;
  const lip = Math.max(0, (k - 0.72) / 0.28);
  return {
    top: isle.pos.y + Math.sin(dx * 0.16 + isle.seed) * Math.cos(dz * 0.19) * 1.1 * (1 - lip) - lip * lip * 2.6,
    bottom: isle.pos.y - 3 - isle.size * 1.15 * Math.pow(1 - Math.pow(k, 1.5), 0.8),
    edge,
  };
}

// Things an earlier balloonist left behind. Finding them changes how you move.
const onIsle = (i) => { const p = ISLANDS[i].pos.clone(); p.x += 5; p.z += 4; p.y = isleSurface(ISLANDS[i], p.x, p.z).top + 1.6; return p; };
const onGround = (x, z) => V(x, groundHeight(x, z) + 1.6, z);
export const RELICS = [
  { key: 'boots', name: 'Spring boots', text: 'You can jump right over things', pos: onGround(-70, 190), apply: (s) => { s.boots = true; } },
  { key: 'pack', name: 'A second tank', text: 'Your pack holds twice the helium', pos: onIsle(4), apply: (s) => { s.pack = 80; } },
  { key: 'dash', name: 'The puff cannon', text: 'Press F to dash where you look', pos: onIsle(9), apply: (s) => { s.dash = true; } },
  { key: 'glove', name: 'A magnet glove', text: 'Scrap flies to you from much further', pos: onIsle(21), apply: (s) => { s.glove = true; } },
];

export const EELS = [
  { pos: V(-430, 22, 330), radius: 120, star: 2 },
  { pos: V(-650, 545, -500), radius: 170, star: 3 },
];

export const BANDS = [
  { name: 'The Murk', from: -80, to: 60 },
  { name: 'The Cloud Sea', from: 60, to: 240 },
  { name: 'The Blue', from: 240, to: 560 },
  { name: 'The Thin', from: 560, to: 1000 },
  { name: 'The Crown', from: 1000, to: 1500 },
];
export const bandAt = (y) => BANDS.find((b) => y < b.to) || BANDS[BANDS.length - 1];
