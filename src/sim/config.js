// Every number that decides how the game plays lives here.
// `npm run balance` plays the whole game with a bot and prints how these feel.

export const BASE = {
  tank: 100,    // most helium the balloon holds
  pack: 40,     // most helium your own pack holds
  wings: false, dash: false, boots: false, glove: false,
  cargo: 20,    // most scrap you can carry by yourself
  reach: 160,   // how far light jumps from one lamp to the next (metres)
  speed: 22,    // top drifting speed (m/s)
  leak: 1,      // how fast helium leaks away (multiplier)
};

export const FLIGHT = {
  hDrag: 1.05,
  vDrag: 1.25,
  lift: 18,        // upward push while burning
  vent: 20,        // downward push while venting
  sink: 7,         // downward pull with an empty tank
  burn: 2.6,       // helium per second while burning
  firstBurn: 0.4,  // ...but the very first climb to the Hearth is kind
  leak: 0.25,      // helium per second, always
  thinFrom: 560,   // above here the air thins and helium leaks faster...
  thinTo: 1250,    // ...reaching its worst here
  thinLeak: 1.5,
  ceiling: 1500,
  clearance: 15,   // closest you can get to the ground
};

// You, out of the balloon: light as long as there is helium in your pack.
export const FOOT = {
  run: 9.5, jump: 7.5, springJump: 17,
  air: 13, airDrag: 1.0,
  light: 6, heavy: 14,     // gravity with helium in the pack, and without
  thrust: 17, burn: 3.6,
  dive: 17,
  glideMin: 11, glideMax: 62,
  dash: 30, dashCost: 5, dashWait: 0.9,
  board: 14, eye: 1.7,
  magnet: 7,
};
export const PATCH = 4;      // scrap to mend the balloon
export const CALL_SPEED = 42;

// The Gloomeels: they live in the dark and will not come near a light.
export const EEL = { see: 115, speed: 18, chase: 9, bite: 9, wait: 14, helium: 22, scrap: 3, afraid: 66, length: 16 };

export const GUST = { radius: 27, fill: 21, updraft: 11 };
export const NODE = { rest: 32, fill: 17, spacing: 40 };
export const RIVER = { radius: 30, speed: 50, grip: 1.7 };

export const SCRAP = {
  clusters: 8,       // clusters kept drifting around the player
  near: 80, far: 300,
  forget: 460, below: 190,
  top: 540,          // nothing from the ground rises higher than this
  magnet: 17,
  grab: 6,
};

export const STORM = { radius: 235, every: [2.4, 4.2], warn: 1.45, hit: 17, helium: 22, scrap: 2 };

// Every friend carries some scrap for you, too.
export const FRIEND = { range: 28, relSpeed: 11, time: 3.2, max: 6, magnet: 6, speed: 0.05, cargo: 5 };

// Machines need a lit lamp this close. Light is their power and their road.
export const POWER = 125;
export const PARCEL_SPEED = 36;
export const STORE_CAP = 60;    // scrap kept at the Hearth, handed out at any lit lamp

export const PIECES = {
  lamp:  { name: 'Lamp', scrap: 5, helium: 20, does: 'Carries the light, fills your helium, powers machines' },
  tap:   { name: 'Gust tap', scrap: 4, helium: 0, does: 'Goes on a blue gust. Bottles puffs', on: 'gust', needs: 1 },
  net:   { name: 'Dew net', scrap: 4, helium: 0, does: 'Goes on a lamp down in the clouds. Catches dew', on: 'lamp', needs: 1 },
  organ: { name: 'Bubble organ', scrap: 6, helium: 0, does: 'Dew + puffs = bubbles', on: 'lamp', needs: 1 },
  digger: { name: 'Digger', scrap: 6, helium: 0, does: 'Drop it on a glowing seam. Digs sand, or scrap', on: 'seam', needs: 1 },
  loom:  { name: 'Chime loom', scrap: 6, helium: 0, does: 'Sand + dew = chimes', on: 'lamp', needs: 2 },
  press: { name: 'Firework press', scrap: 6, helium: 0, does: 'Sand + puffs = fireworks', on: 'lamp', needs: 3 },
  deck:  { name: 'Deck', scrap: 1, helium: 0, does: 'Build whatever you like', on: 'lamp', needs: 0 },
};
export const PIECE_KEYS = Object.keys(PIECES);

export const MACHINES = {
  tap:    { makes: 'puff', every: 4 },
  net:    { makes: 'dew', every: 4.5 },
  digger: { makes: 'sand', every: 4.5 },
  organ:  { makes: 'bubbles', takes: ['dew', 'puff'], every: 5, delight: true },
  loom:   { makes: 'chimes', takes: ['sand', 'dew'], every: 5, delight: true },
  press:  { makes: 'fireworks', takes: ['sand', 'puff'], every: 5, delight: true },
};
export const DEW_TOP = 262;   // nets only catch dew below here, among the clouds
export const CELL = { x: 8.6, y: 5, z: 8.6 };
export const BUILD_REACH = 170;  // how far away you can add to one of your bases
