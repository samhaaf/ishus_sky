// The game itself, with no graphics: state in, state out, plus a list of events
// for the picture and the sound to react to. The balance bot plays this directly.
import { Vector3 } from 'three';
import {
  BASE, FLIGHT, FOOT, PATCH, CALL_SPEED, EEL, GUST, NODE, RIVER, SCRAP, STORM, FRIEND, PIECES, MACHINES, POWER, DEW_TOP, CELL, BUILD_REACH,
} from './config.js';
import {
  HEARTH, START, WRECK, STARS, STORM_POS, GUSTS, RIVERS, ISLANDS, RELICS, EELS, SEAMS, groundHeight, isleSurface, rng,
} from './layout.js';
import { factoryStep, forgetMachine, newMachine, relink, satisfied } from './factory.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _a = new Vector3(), _b = new Vector3();

export function createGame(save = null, seed = 1234) {
  const g = {
    t: 0,
    clock: 0,          // seconds you have actually played; stops when morning comes
    timed: true,       // false for a sky begun before there was a clock
    marks: {},         // when each milestone came, by the clock
    won: false,
    rand: rng(seed),
    mode: 'foot',      // or 'balloon'
    me: { pos: START.clone(), vel: new Vector3(), pack: BASE.pack, grounded: true, gliding: false, air: 0, dashT: 0, jumped: false },
    balloon: { pos: WRECK.clone(), vel: new Vector3(), helium: 0, fixed: false, puff: 0, called: false },
    // Wherever you are, these are you: in the basket or on your own two feet.
    get pos() { return this.mode === 'balloon' ? this.balloon.pos : this.me.pos; },
    get vel() { return this.mode === 'balloon' ? this.balloon.vel : this.me.vel; },
    get helium() { return this.mode === 'balloon' ? this.balloon.helium : this.me.pack; },
    set helium(v) { if (this.mode === 'balloon') this.balloon.helium = v; else this.me.pack = v; },
    get tank() { return this.mode === 'balloon' ? this.stats.tank : this.stats.pack; },
    // Your hands fill first, then your friends help.
    get cargo() { return this.stats.cargo + FRIEND.cargo * friendsOf(this).length; },
    scrap: 0,
    relics: [],
    eels: [],
    stats: { ...BASE },
    burning: false, venting: false, empty: false,
    inGust: null, inRiver: null, atNode: null, inStorm: 0,
    nodes: [],
    pieces: [],
    links: [], webs: 0, parcels: [], made: {},
    store: 0, storeComing: 0,
    scraps: [],
    creatures: [],
    bolts: [],
    nextBolt: 3,
    events: [],
    lit: 0,
    step: 0,          // tutorial step
    moved: 0, climbed: 0,
    tracked: 0,       // which star the compass points at
    tally: { lamps: 0, scrap: 0, helium: 0, empties: 0, strikes: 0, friends: 0, bites: 0 },
    ids: 1,
  };
  g.nodes.push({ id: g.ids++, kind: 'hearth', pos: HEARTH.clone(), source: true, lit: true, want: true, hop: 0, parent: null, wantAt: 0, litT: -99 });
  STARS.forEach((s, i) => g.nodes.push({
    id: g.ids++, kind: 'star', star: i, pos: s.pos.clone(), source: false, lit: false, want: false, hop: 0, parent: null, wantAt: 0, litT: -99, got: {}, coming: {}, asked: false,
  }));
  spawnCreatures(g);
  for (const e of EELS) {
    g.eels.push({
      home: e, pos: e.pos.clone().add(new Vector3(e.radius, 0, 0)), vel: new Vector3(), mood: 'roam', t: 0, wait: 0, gentle: false,
    });
  }
  if (save) restore(g, save);
  else strewScrap(g);
  relight(g, true);
  g.events.length = 0;
  g.tracked = nextStar(g);
  return g;
}

export const friendsOf = (g) => g.creatures.filter((c) => c.friend);
export const starNode = (g, i) => g.nodes.find((n) => n.star === i);
const emit = (g, type, data = {}) => g.events.push({ type, ...data });

// ---------------------------------------------------------------- the light

// Light spreads from the hearth and every woken star, jumping lamp to lamp.
export function relight(g, instant = false) {
  const reach = g.stats.reach;
  const cost = new Map(), parent = new Map(), hop = new Map();
  const open = [];
  for (const n of g.nodes) if (n.source) { cost.set(n, 0); hop.set(n, 0); open.push(n); }
  while (open.length) {
    open.sort((a, b) => cost.get(b) - cost.get(a));
    const n = open.pop();
    if (n.kind === 'star' && !n.source) continue; // a sleeping star is the end of a line
    for (const m of g.nodes) {
      if (m === n || m.source) continue;
      const d = n.pos.distanceTo(m.pos);
      if (d > reach) continue;
      const c = cost.get(n) + 1000 + d;
      if (cost.has(m) && cost.get(m) <= c) continue;
      cost.set(m, c); parent.set(m, n); hop.set(m, hop.get(n) + 1);
      if (!open.includes(m)) open.push(m);
    }
  }
  let base = Infinity;
  for (const n of g.nodes) if (cost.has(n) && !n.lit) base = Math.min(base, hop.get(n));
  for (const n of g.nodes) {
    if (n.source) { n.want = true; n.hop = 0; continue; }
    const on = cost.has(n);
    n.parent = on ? parent.get(n) : null;
    n.hop = on ? hop.get(n) : 0;
    if (on && !n.want) n.wantAt = g.t + 0.35 + (n.hop - base) * 0.45;
    n.want = on;
    if (!on && n.lit) { n.lit = false; emit(g, 'dark', { node: n }); }
    if (!on && n.kind === 'star') n.asked = false;
    if (instant && on && n.kind !== 'star') { n.lit = true; n.litT = -99; }
  }
  relink(g);
}

function spreadLight(g) {
  for (const n of g.nodes) {
    if (n.lit || !n.want || g.t < n.wantAt) continue;
    if (n.parent && !n.parent.lit) continue;
    if (n.kind === 'star' && !satisfied(n)) {
      if (!n.asked) { n.asked = true; relink(g); emit(g, 'asks', { node: n, star: n.star }); }
      continue;
    }
    n.lit = true;
    n.litT = g.t;
    if (n.kind === 'star') {
      const s = STARS[n.star];
      n.source = true;
      s.apply(g.stats);
      g.balloon.helium = g.stats.tank;
      g.me.pack = g.stats.pack;
      g.lit++;
      g.tracked = nextStar(g);
      emit(g, 'star', { node: n, star: n.star });
      relight(g);
      relink(g);
      if (g.lit === STARS.length && !g.won) { g.won = true; emit(g, 'morning'); }
      return;
    }
    relink(g);
    emit(g, 'lit', { node: n });
  }
}

export function gapToLight(g, pos) {
  let best = Infinity, node = null;
  for (const n of g.nodes) {
    if (!n.lit) continue;
    const d = n.pos.distanceTo(pos);
    if (d < best) { best = d; node = n; }
  }
  return { gap: best, node };
}

export function nextStar(g) {
  const n = g.nodes.filter((q) => q.kind === 'star' && !q.lit).sort((p, q) => p.star - q.star)[0];
  return n ? n.star : -1;
}

export function trackAnother(g) {
  const left = g.nodes.filter((n) => n.kind === 'star' && !n.lit).map((n) => n.star);
  if (!left.length) return;
  g.tracked = left[(left.indexOf(g.tracked) + 1) % left.length];
  emit(g, 'track', { star: g.tracked });
}

// ---------------------------------------------------------------- building

export const unlocked = (g, kind) => g.lit >= (PIECES[kind].needs || 0);

// The nearest lit lamp that could power a machine here.
function powerFor(g, pos) {
  const { gap, node } = gapToLight(g, pos);
  return gap <= POWER ? node : null;
}

// Where a piece would go if placed at `at`, and whether that is allowed.
// `ground` is where you are pointing on the ground, and `spot` the free place on
// one of your bases that you are pointing at (from spotAt), if there is one.
export function planPiece(g, kind, at, ground = null, spot = null) {
  const p = PIECES[kind];
  const plan = { kind, pos: at.clone(), ok: true, why: '', node: null, cell: null, link: null, reaches: [] };
  const no = (why) => { if (plan.ok) { plan.ok = false; plan.why = why; } return plan; };
  if (!unlocked(g, kind)) return no('A star will teach you this one');
  if (kind === 'lamp') {
    const reach = g.stats.reach;
    let { gap, node } = gapToLight(g, at);
    // A little too far? Lean back into reach.
    if (gap > reach && gap < reach * 1.2) {
      plan.pos.sub(node.pos).setLength(reach * 0.99).add(node.pos);
      ({ gap, node } = gapToLight(g, plan.pos));
    }
    let near = Infinity;
    for (const n of g.nodes) near = Math.min(near, n.pos.distanceTo(plan.pos));
    plan.gap = gap;
    plan.link = node;
    plan.linked = gap <= reach;
    for (const n of g.nodes) if (!n.lit && n.pos.distanceTo(plan.pos) <= reach) plan.reaches.push(n);
    if (near < NODE.spacing) no('Too close to another light');
  } else if (p.on === 'gust') {
    let best = 60, gust = null;
    for (const u of GUSTS) { const d = Math.hypot(u.x - at.x, u.z - at.z); if (d < best) { best = d; gust = u; } }
    if (!gust) return no('Point at a blue gust');
    plan.pos.set(gust.x, clamp(at.y, gust.base + 20, gust.top - 25), gust.z);
    if (g.pieces.some((q) => q.kind === 'tap' && q.pos.distanceTo(plan.pos) < 24)) no('There is a tap here already');
    plan.link = powerFor(g, plan.pos);
    if (!plan.link) no(`Needs a lit lamp within ${POWER} m`);
    plan.node = plan.link;
  } else if (p.on === 'seam') {
    const aim = ground || at;
    let best = 45, seam = null;
    for (const q of SEAMS) { const d = Math.hypot(q.pos.x - aim.x, q.pos.z - aim.z); if (d < best) { best = d; seam = q; } }
    if (!seam) return no('Point at a glowing seam on the ground');
    plan.pos.copy(seam.pos); plan.pos.y += 2;
    plan.seam = seam;
    if (g.pieces.some((q) => q.kind === 'digger' && q.pos.distanceTo(plan.pos) < 10)) no('There is a digger here already');
    plan.link = powerFor(g, plan.pos);
    if (!plan.link) no(`Needs a lit lamp within ${POWER} m`);
    plan.node = plan.link;
  } else {
    const s = spot || spotNear(g, at);
    if (!s) return no('Build this beside one of your lamps');
    plan.node = s.host;
    plan.cell = s.cell;
    cellPos(s.host, s.cell, plan.pos);
    if (kind === 'net' && plan.pos.y > DEW_TOP) no('Too high for dew. Use a lamp down in the clouds');
  }
  if (g.scrap < p.scrap) no(`Needs ${p.scrap} scrap`);
  if (g.helium < p.helium + 3) no(`Needs ${p.helium} helium to float`);
  return plan;
}

const key = (x, y, z) => `${x},${y},${z}`;
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
const cellPos = (host, c, out) => out.set(host.pos.x + c[0] * CELL.x, host.pos.y + c[1] * CELL.y, host.pos.z + c[2] * CELL.z);

// The free places on a base. A piece goes beside another, or on top of a deck,
// so everything joins up. Never underneath something: nobody could see it there.
export function openCells(g, host) {
  const full = new Set(), top = new Map(), from = [], others = [];
  const fill = (x, y, z, tall) => {
    for (let k = 0; k <= tall; k++) full.add(key(x, y + k, z));
    const col = x + ',' + z; top.set(col, Math.max(top.get(col) ?? -Infinity, y + tall));
    from.push([x, y, z, tall]);
  };
  fill(0, 0, 0, 2); // the lamp and its mast
  for (const p of g.pieces) {
    if (!p.cell) continue;
    if (p.node === host.id) fill(...p.cell, MACHINES[p.kind] ? 2 : 0); else others.push(p.pos);
  }
  for (const n of g.nodes) if (n !== host && n.kind === 'lamp') others.push(n.pos);
  const out = [], seen = new Set();
  for (const [x, y, z, tall] of from) for (const [dx, dy, dz] of SIDES) {
    if (dy && tall) continue; // machines and lamps have no roof to build on
    const c = [x + dx, y + dy, z + dz], k = key(...c);
    if (seen.has(k) || full.has(k) || c[1] < (top.get(c[0] + ',' + c[2]) ?? -Infinity)) continue;
    seen.add(k);
    cellPos(host, c, _a);
    if (others.some((p) => Math.abs(p.x - _a.x) < CELL.x && Math.abs(p.z - _a.z) < CELL.z && Math.abs(p.y - _a.y) < CELL.y * 2)) continue;
    out.push(c);
  }
  return out;
}

// The free place closest to a point.
function spotNear(g, at) {
  let best = 52, host = null;
  for (const n of g.nodes) if (n.kind === 'lamp') { const d = n.pos.distanceTo(at); if (d < best) { best = d; host = n; } }
  if (!host) return null;
  let cell = null; best = Infinity;
  for (const c of openCells(g, host)) { const d = cellPos(host, c, _a).distanceToSquared(at); if (d < best) { best = d; cell = c; } }
  return cell && { host, cell };
}

// The free place you are pointing at, looking along `dir` from `eye`.
export function spotAt(g, eye, dir) {
  let best = Infinity, spot = null;
  for (const host of g.nodes) {
    if (host.kind !== 'lamp' || host.pos.distanceTo(g.pos) > BUILD_REACH) continue;
    for (const cell of openCells(g, host)) {
      cellPos(host, cell, _a).sub(eye); _a.y += 2.1; // the top of the planks
      const t = _a.dot(dir); if (t < 3) continue;
      const off = Math.sqrt(Math.max(0, _a.lengthSq() - t * t)); if (off > 40) continue;
      // Near before far, and side by side before stacked up.
      const score = off + t * 0.02 + (cell[1] > 0 ? 2.5 : 0);
      if (score < best) { best = score; spot = { host, cell }; }
    }
  }
  return spot;
}

export function build(g, kind, at, ground = null, spot = null) {
  const plan = planPiece(g, kind, at, ground, spot);
  if (!plan.ok) { emit(g, 'nope', { why: plan.why }); return null; }
  const cost = PIECES[kind];
  g.scrap -= cost.scrap;
  g.helium -= cost.helium;
  let made;
  if (kind === 'lamp') {
    made = { id: g.ids++, kind: 'lamp', pos: plan.pos.clone(), source: false, lit: false, want: false, hop: 0, parent: null, wantAt: 0, litT: -99, born: g.t };
    g.nodes.push(made);
    g.tally.lamps++;
    relight(g);
  } else {
    made = { id: g.ids++, kind, pos: plan.pos.clone(), node: plan.node.id, cell: plan.cell, born: g.t, ...newMachine(kind) };
    if (plan.seam) made.makes = plan.seam.kind;
    g.pieces.push(made);
  }
  emit(g, 'built', { made, dark: kind === 'lamp' && !made.want });
  return made;
}

// Take back the nearest thing you built, for all of its scrap.
export function unbuild(g, at) {
  let best = 48, pick = null;
  for (const p of g.pieces) { const d = p.pos.distanceTo(at); if (d < best) { best = d; pick = p; } }
  for (const n of g.nodes) {
    if (n.kind !== 'lamp') continue;
    if (g.pieces.some((p) => p.node === n.id)) continue; // clear the base first
    const d = n.pos.distanceTo(at);
    if (d < best) { best = d; pick = n; }
  }
  if (!pick) { emit(g, 'nope', { why: 'Nothing of yours close enough to take back' }); return; }
  if (pick.kind === 'lamp') g.nodes.splice(g.nodes.indexOf(pick), 1);
  else { g.pieces.splice(g.pieces.indexOf(pick), 1); forgetMachine(g, pick); }
  g.scrap = Math.min(g.cargo, g.scrap + PIECES[pick.kind].scrap);
  relight(g);
  emit(g, 'unbuilt', { made: pick });
}

// ---------------------------------------------------------------- one step

// input: { x, z } wish direction in the world (length 0..1), up, down,
//        look: a unit vector, one-shot presses: use, call, dash, and
//        aside: which way is right, if friends should keep left, out of the view
export function step(g, input, dt) {
  g.t += dt;
  if (!g.won) g.clock += dt;
  if (input.look) g.look = input.look;
  g.aside = input.aside || null;
  if (input.use) use(g, input);
  if (input.call) callBalloon(g);
  if (g.mode === 'balloon') fly(g, input, dt);
  else { onFoot(g, input, dt); drift(g, dt); }
  if (g.balloon.fixed && g.balloon.puff < 1) g.balloon.puff = Math.min(1, g.balloon.puff + dt / 4.5);
  drinkHelium(g, dt);
  scrapStep(g, dt);
  factoryStep(g, dt);
  collect(g, dt);
  creatureStep(g, dt);
  stormStep(g, dt);
  eelStep(g, dt);
  relicStep(g);
  spreadLight(g);
  tutorial(g);
  keepTime(g);
}

// What pressing E would do right now.
export function usable(g) {
  if (g.mode === 'balloon') return 'leave';
  if (g.balloon.pos.distanceTo(g.me.pos) > FOOT.board) return null;
  if (!g.balloon.fixed) return g.scrap >= PATCH ? 'patch' : 'torn';
  return g.balloon.puff >= 1 ? 'board' : null;
}

function use(g, input) {
  const what = usable(g);
  const { me, balloon } = g;
  if (what === 'patch') {
    g.scrap -= PATCH;
    balloon.fixed = true;
    balloon.helium = g.stats.tank;
    emit(g, 'patched');
  } else if (what === 'torn') {
    emit(g, 'nope', { why: `Torn. ${PATCH - g.scrap} more scrap would patch it` });
  } else if (what === 'board') {
    g.mode = 'balloon';
    balloon.called = false;
    balloon.vel.lerp(me.vel, 0.3);
    me.gliding = false;
    emit(g, 'board');
  } else if (what === 'leave') {
    g.mode = 'foot';
    const l = input.look || { x: 0, z: -1 };
    const n = Math.hypot(l.x, l.z) || 1;
    me.pos.copy(balloon.pos);
    me.pos.x += (l.x / n) * 3.6; me.pos.z += (l.z / n) * 3.6; me.pos.y += 0.6;
    me.vel.copy(balloon.vel);
    me.vel.x += (l.x / n) * 4; me.vel.z += (l.z / n) * 4; me.vel.y += 3;
    me.air = 1;
    me.grounded = false;
    emit(g, 'leave');
  }
}

function callBalloon(g) {
  if (g.mode === 'balloon' || !g.balloon.fixed || g.balloon.puff < 1) return;
  g.balloon.called = true;
  emit(g, 'call');
}

// The balloon with nobody in it: it waits, or comes when it is called.
function drift(g, dt) {
  const b = g.balloon;
  if (!b.fixed) return;
  if (b.called) {
    // It pulls up in front of you, where you can see it come.
    _a.copy(g.me.pos); _a.y += 2;
    if (!g.me.grounded && g.look) { const f = Math.hypot(g.look.x, g.look.z) || 1; _a.x += g.look.x / f * 8; _a.z += g.look.z / f * 8; }
    const floor = groundHeight(_a.x, _a.z) + 3;
    if (_a.y < floor) _a.y = floor;
    _a.sub(b.pos);
    const d = _a.length();
    if (d > 900) b.pos.addScaledVector(_a, (d - 900) / d);
    // It keeps you company until you climb in, or are standing right by it.
    if (d < 9 && g.me.grounded) b.called = false;
    _a.multiplyScalar(Math.min(CALL_SPEED, d * 0.8 + 3) / (d || 1)).addScaledVector(g.me.vel, 0.6);
    b.vel.lerp(_a, 1 - Math.exp(-2 * dt));
  } else {
    b.vel.multiplyScalar(Math.exp(-1.2 * dt));
  }
  b.pos.addScaledVector(b.vel, dt);
  const floor = groundHeight(b.pos.x, b.pos.z) + 1.6;
  if (b.pos.y < floor) { b.pos.y = floor; b.vel.y = Math.max(0, b.vel.y); }
}

// The highest thing under your feet that you could be standing on.
export function floorUnder(g, p) {
  let f = groundHeight(p.x, p.z);
  for (const isle of ISLANDS) {
    if (Math.abs(p.x - isle.pos.x) > isle.size * 1.1 || Math.abs(p.z - isle.pos.z) > isle.size * 1.1) continue;
    const s = isleSurface(isle, p.x, p.z);
    if (s && p.y > s.top - 2.4) f = Math.max(f, s.top);
  }
  const box = (c) => {
    if (Math.abs(p.x - c.x) < CELL.x / 2 + 0.3 && Math.abs(p.z - c.z) < CELL.z / 2 + 0.3 && p.y > c.y + 0.4) f = Math.max(f, c.y + 2.3);
  };
  for (const n of g.nodes) if (n.kind === 'lamp') box(n.pos);
  for (const q of g.pieces) box(q.pos);
  return f;
}

function onFoot(g, input, dt) {
  const m = g.me, { pos, vel } = m;
  const s = g.stats;
  const len = Math.hypot(input.x, input.z), k = len > 1 ? 1 / len : 1;
  const wx = input.x * k, wz = input.z * k;
  const look = input.look || { x: 0, y: 0, z: -1 };
  const flat = Math.hypot(look.x, look.z) || 1;
  const forward = (wx * look.x + wz * look.z) / flat;
  const had = m.pack;
  g.burning = false;
  g.venting = !!input.down;
  g.empty = m.pack <= 0;
  m.dashT = Math.max(0, m.dashT - dt);

  let floor = floorUnder(g, pos);
  if (m.grounded && pos.y - floor < 0.6 && vel.y <= 0) pos.y = floor;
  const down = pos.y <= floor + 0.02 && vel.y <= 0.01;
  if (down) {
    if (!m.grounded) emit(g, 'land', { speed: m.fall || 0 });
    m.grounded = true; m.gliding = false; m.air = 0; vel.y = 0;
    const top = FOOT.run * (s.boots ? 1.25 : 1);
    const grip = 1 - Math.exp(-9 * dt);
    vel.x += (wx * top - vel.x) * grip;
    vel.z += (wz * top - vel.z) * grip;
    if (input.up && !m.jumped) {
      vel.y = s.boots ? FOOT.springJump : FOOT.jump;
      m.grounded = false; m.jumped = true;
      emit(g, 'jump');
    }
  } else {
    m.grounded = false;
    m.air += dt;
    m.fall = -vel.y;
    const speed = vel.length();
    m.gliding = s.wings && !input.up && !input.down && forward > 0.35 && m.air > 0.25;
    if (m.gliding) {
      // Trade height for speed and back again, the way a real glider does.
      let v = speed + (-look.y * 17 - speed * speed * 0.0024 - 0.5) * dt;
      if (v < FOOT.glideMin && look.y < 0.1) v += (FOOT.glideMin - v) * 2 * dt; // the wings catch
      v = clamp(v, 2, FOOT.glideMax);
      // Slow wings steer poorly and drop their nose until there is speed again.
      const grip = smooth(4, 14, v);
      _a.set(look.x, look.y, look.z);
      _b.copy(vel).multiplyScalar(1 / (speed || 1)).lerp(_a, 1 - Math.exp(-(0.4 + 3 * grip) * dt)).normalize();
      vel.copy(_b).multiplyScalar(v);
      vel.y -= (1.4 + (1 - grip) * 9) * dt;
    } else {
      const drag = Math.exp(-FOOT.airDrag * dt);
      vel.x = vel.x * drag + wx * FOOT.air * FOOT.airDrag * dt;
      vel.z = vel.z * drag + wz * FOOT.air * FOOT.airDrag * dt;
      if (input.up && m.pack > 0 && m.air > 0.16) {
        g.burning = true;
        vel.y += FOOT.thrust * dt;
        m.pack -= FOOT.burn * dt;
      }
      if (input.down) vel.y -= FOOT.dive * dt;
      vel.y -= (m.pack > 0 ? FOOT.light : FOOT.heavy) * dt;
      vel.y *= Math.exp(-0.95 * dt);
    }
    ride(g, input, dt);
  }
  if (!input.up) m.jumped = false;

  if (input.dash && s.dash && m.dashT <= 0 && m.pack >= FOOT.dashCost) {
    m.dashT = FOOT.dashWait;
    m.pack -= FOOT.dashCost;
    vel.addScaledVector(_a.set(look.x, look.y, look.z), FOOT.dash);
    if (m.grounded) { vel.y = Math.max(vel.y, 5); m.grounded = false; m.air = 0.2; }
    emit(g, 'dash');
  }

  const y0 = pos.y;
  pos.addScaledVector(vel, dt);

  // Islands are solid from the side and from below.
  for (const isle of ISLANDS) {
    if (Math.abs(pos.x - isle.pos.x) > isle.size * 1.1 || Math.abs(pos.z - isle.pos.z) > isle.size * 1.1) continue;
    const q = isleSurface(isle, pos.x, pos.z);
    if (!q || pos.y >= q.top - 2.4 || pos.y + 1.8 <= q.bottom) continue;
    const dx = pos.x - isle.pos.x, dz = pos.z - isle.pos.z, r = Math.hypot(dx, dz) || 1;
    if (pos.y + 1.8 - q.bottom < 3 && vel.y > 0) { pos.y = q.bottom - 1.8; vel.y = -1; continue; }
    pos.x += (dx / r) * (q.edge - r + 0.2); pos.z += (dz / r) * (q.edge - r + 0.2);
    vel.x *= 0.4; vel.z *= 0.4;
  }
  floor = floorUnder(g, pos);
  if (pos.y < floor) { pos.y = floor; if (vel.y < 0 && !m.grounded) m.fall = -vel.y; if (vel.y < 0) vel.y = 0; }
  if (pos.y > FLIGHT.ceiling) { pos.y = FLIGHT.ceiling; vel.y = Math.min(0, vel.y); }
  edgeOfWorld(pos, vel, dt);

  m.pack = Math.max(0, m.pack);
  if (had > 0 && m.pack === 0) { g.tally.empties++; emit(g, 'empty'); }
  if (had > s.pack * 0.3 && m.pack <= s.pack * 0.3) emit(g, 'low');
  g.moved += Math.hypot(vel.x, vel.z) * dt;
  g.climbed += Math.max(0, pos.y - y0);
}

// A soft edge to the world: the wind turns you back.
function edgeOfWorld(pos, vel, dt) {
  const r = Math.hypot(pos.x, pos.z);
  if (r > 1350) {
    vel.x -= (pos.x / r) * (r - 1350) * 0.25 * dt;
    vel.z -= (pos.z / r) * (r - 1350) * 0.25 * dt;
  }
}

export function speedOf(g) {
  const rays = friendsOf(g).filter((c) => c.kind === 'ray').length;
  return g.stats.speed * (1 + rays * FRIEND.speed);
}

function fly(g, input, dt) {
  const { pos, vel } = g;
  const y0 = pos.y;
  g.me.pos.copy(pos);
  g.me.grounded = false;
  const top = speedOf(g);
  const len = Math.hypot(input.x, input.z);
  const k = len > 1 ? 1 / len : 1;
  vel.x += input.x * k * top * FLIGHT.hDrag * dt;
  vel.z += input.z * k * top * FLIGHT.hDrag * dt;

  g.empty = g.helium <= 0;
  g.burning = !!input.up && !g.empty;
  g.venting = !!input.down;
  if (g.burning) vel.y += FLIGHT.lift * dt;
  if (g.venting) vel.y -= FLIGHT.vent * dt;
  if (g.empty) vel.y -= FLIGHT.sink * dt;

  // The air is never quite still.
  vel.x += Math.sin(g.t * 0.13) * 0.55 * dt;
  vel.z += Math.cos(g.t * 0.17) * 0.55 * dt;

  ride(g, input, dt);

  // Islands and lamps are solid, softly.
  for (const isle of ISLANDS) {
    _b.copy(isle.pos).y -= isle.size * 0.45;
    bump(g, _b, isle.size * 1.05 + 4, dt);
    slideOut(g, _b, isle.size * 1.05 + 10, dt);
  }

  vel.x *= Math.exp(-FLIGHT.hDrag * dt);
  vel.z *= Math.exp(-FLIGHT.hDrag * dt);
  vel.y *= Math.exp(-FLIGHT.vDrag * dt);
  pos.addScaledVector(vel, dt);

  const floor = groundHeight(pos.x, pos.z) + FLIGHT.clearance;
  if (pos.y < floor) { pos.y = floor; vel.y = Math.max(0, vel.y); }
  if (pos.y > FLIGHT.ceiling) { pos.y = FLIGHT.ceiling; vel.y = Math.min(0, vel.y); }

  edgeOfWorld(pos, vel, dt);

  const thin = smooth(FLIGHT.thinFrom, FLIGHT.thinTo, pos.y);
  const leak = g.inRiver ? 0 : (FLIGHT.leak + thin * FLIGHT.thinLeak) * g.stats.leak;
  const used = ((g.burning ? FLIGHT.burn : 0) + leak) * (g.step < 5 ? FLIGHT.firstBurn : 1);
  const before = g.helium;
  g.helium = Math.max(0, g.helium - used * dt);
  if (before > 0 && g.helium === 0) { g.tally.empties++; emit(g, 'empty'); }
  if (before > 25 && g.helium <= 25) emit(g, 'low');

  g.moved += Math.hypot(vel.x, vel.z) * dt;
  g.climbed += Math.max(0, pos.y - y0);
}

function bump(g, c, r, dt) {
  _a.copy(g.pos).sub(c);
  const d = _a.length();
  if (d < r && d > 0.01) g.vel.addScaledVector(_a, ((r - d) * 9 * dt) / d);
}

// Rising into the underside of an island, the balloon slides out and round it.
// From the basket you cannot see what is above you, so it must never wedge there.
function slideOut(g, c, r, dt) {
  const dx = g.pos.x - c.x, dy = g.pos.y - c.y, dz = g.pos.z - c.z;
  if (dy > 0 || dx * dx + dy * dy + dz * dz > r * r) return;
  const h = Math.hypot(dx, dz), push = (26 + 26 * (1 - clamp(h / r, 0, 1))) * dt;
  g.vel.x += (h > 0.5 ? dx / h : 1) * push; g.vel.z += (h > 0.5 ? dz / h : 0) * push;
}

export function nearestOnRiver(rv, p, out = {}) {
  let best = Infinity, bi = 0;
  for (let i = 0; i < rv.pts.length; i += 4) {
    const d = rv.pts[i].distanceToSquared(p);
    if (d < best) { best = d; bi = i; }
  }
  for (let j = bi - 3; j <= bi + 3; j++) {
    const i = rv.closed ? (j + rv.pts.length) % rv.pts.length : clamp(j, 0, rv.pts.length - 1);
    const d = rv.pts[i].distanceToSquared(p);
    if (d < best) { best = d; bi = i; }
  }
  out.i = bi; out.d = Math.sqrt(best);
  return out;
}

// Rivers carry you only if you let them: push across or against and they let go.
const _near = {};
function ride(g, input, dt) {
  const was = g.inRiver;
  g.inRiver = null;
  for (const rv of RIVERS) {
    nearestOnRiver(rv, g.pos, _near);
    if (_near.d > RIVER.radius) continue;
    if (!rv.closed && _near.i > rv.pts.length - 6) continue; // let go at the end
    let hold = 1 - smooth(RIVER.radius * 0.5, RIVER.radius, _near.d) * 0.7;
    const push = Math.hypot(input.x, input.z);
    const t = rv.tan[_near.i];
    if (push > 0.3 && (input.x * t.x + input.z * t.z) / push < 0.45) hold *= 0.12;
    else if (input.up || input.down) hold *= 0.35;
    if (hold < 0.2) continue;
    _a.copy(rv.tan[_near.i]).multiplyScalar(RIVER.speed);
    _b.copy(rv.pts[_near.i]).sub(g.pos).multiplyScalar(0.5);
    _a.add(_b).sub(g.vel);
    g.vel.addScaledVector(_a, Math.min(1, RIVER.grip * hold * dt));
    g.inRiver = rv;
  }
  if (g.inRiver && !was) emit(g, 'river', { river: g.inRiver });
}

function drinkHelium(g, dt) {
  const before = g.helium;
  g.inGust = null;
  g.atNode = null;
  for (const u of GUSTS) {
    if (Math.hypot(g.pos.x - u.x, g.pos.z - u.z) > GUST.radius || g.pos.y > u.top + 12) continue;
    g.inGust = u;
    g.vel.y += GUST.updraft * (1 - smooth(u.top - 60, u.top, g.pos.y)) * (g.venting ? 0.15 : 1) * dt;
    g.helium += GUST.fill * dt;
  }
  for (const n of g.nodes) {
    if (!n.lit || n.pos.distanceTo(g.pos) > NODE.rest) continue;
    g.atNode = n;
    g.helium += NODE.fill * dt;
    break;
  }
  // The balloon always tops up your pack.
  const { me, balloon } = g;
  if (g.mode === 'balloon' || (balloon.puff >= 1 && balloon.pos.distanceTo(me.pos) < FOOT.board)) {
    me.pack = Math.min(g.stats.pack, me.pack + 30 * dt);
  }
  g.helium = Math.min(g.tank, g.helium);
  if (g.helium > before) g.tally.helium += g.helium - before;
  if (before < g.tank && g.helium >= g.tank) emit(g, 'full-helium');
}

// ---------------------------------------------------------------- scrap

export function magnetOf(g) {
  return (g.mode === 'foot' ? FOOT.magnet : SCRAP.magnet) + (g.stats.glove ? 16 : 0) + FRIEND.magnet * friendsOf(g).filter((c) => c.kind === 'octopus').length;
}

function scrapStep(g, dt) {
  const { pos } = g;
  const live = new Set();
  const magnet = magnetOf(g), cargo = g.cargo;
  for (let i = g.scraps.length - 1; i >= 0; i--) {
    const s = g.scraps[i];
    const d = s.pos.distanceTo(pos);
    // Clusters left far below are let go, so new ones turn up at your own height.
    if (d > SCRAP.forget || s.pos.y > SCRAP.top + 60 || (g.mode === 'balloon' && pos.y - s.pos.y > SCRAP.below)) { g.scraps.splice(i, 1); continue; }
    if (d < magnet && g.scrap < cargo) s.pulled = true;
    if (s.pulled && g.scrap < cargo) {
      s.pull = (s.pull || 0) + dt;
      _a.copy(pos).sub(s.pos).normalize().multiplyScalar(16 + s.pull * 60).addScaledVector(g.vel, 0.9);
      s.pos.addScaledVector(_a, dt);
      if (s.pos.distanceTo(pos) < (g.mode === 'foot' ? 2.6 : SCRAP.grab)) {
        g.scraps.splice(i, 1);
        g.scrap++;
        g.tally.scrap++;
        emit(g, 'scrap', { pos: s.pos.clone(), full: g.scrap >= cargo });
        continue;
      }
    } else {
      s.pulled = false;
      s.pull = 0;
      if (!s.still) {
        s.pos.y += 0.7 * dt;
        s.pos.x += Math.sin(g.t * 0.2 + s.seed) * 0.5 * dt;
      }
    }
    live.add(s.cluster);
  }
  for (let n = live.size; n < SCRAP.clusters; n++) spawnScrap(g);
}

// The first few pieces, lying about where the balloon came down.
function strewScrap(g) {
  [[64, 84], [48, 66], [70, 66], [82, 78], [44, 86], [60, 100], [92, 98], [34, 72]].forEach(([x, z], i) => {
    g.scraps.push({ id: g.ids++, cluster: -1, seed: i * 7, shape: i % 4, still: true, pos: new Vector3(x, groundHeight(x, z) + 1.1, z) });
  });
}

function spawnScrap(g, at = null) {
  const r = g.rand;
  const a = r() * Math.PI * 2;
  const d = SCRAP.near + r() * (SCRAP.far - SCRAP.near);
  const x = at ? at.x : g.pos.x + Math.cos(a) * d, z = at ? at.z : g.pos.z + Math.sin(a) * d;
  const low = groundHeight(x, z) + (g.mode === 'foot' ? 1.2 : 22);
  const y = at ? at.y : clamp(g.pos.y + (r() - 0.55) * 110, low, SCRAP.top - r() * 90);
  const murk = y < 60;
  const count = 3 + Math.floor(r() * 3) + (murk ? 3 : 0);
  const cluster = g.ids++;
  for (let i = 0; i < count; i++) {
    g.scraps.push({
      id: g.ids++, cluster, seed: r() * 100, shape: Math.floor(r() * 4),
      pos: new Vector3(x + (r() - 0.5) * 24, y + (r() - 0.5) * 14, z + (r() - 0.5) * 24),
    });
  }
}

// Scrap dug up by machines goes to the Hearth, and any lit lamp hands it out.
function collect(g, dt) {
  g.collectT = Math.max(0, (g.collectT || 0) - dt);
  if (!g.atNode || g.store < 1 || g.scrap >= g.cargo || g.collectT > 0) return;
  g.collectT = 0.16;
  g.store--;
  g.scrap++;
  emit(g, 'scrap', { pos: g.atNode.pos.clone(), full: g.scrap >= g.cargo });
}

// ---------------------------------------------------------------- creatures

function spawnCreatures(g) {
  const r = g.rand;
  const add = (kind, home, spread, tint, flock = 0) => {
    const c = {
      id: g.ids++, kind, tint, flock, seed: r() * 100, home: home.clone(), spread,
      pos: home.clone().add(new Vector3((r() - 0.5) * spread, (r() - 0.5) * spread * 0.4, (r() - 0.5) * spread)),
      vel: new Vector3(), aim: new Vector3(), aimT: 0, bond: 0, friend: false, yaw: r() * 6,
    };
    c.aim.copy(c.pos);
    g.creatures.push(c);
  };
  const homes = [
    [70, 262, 130], [-140, 300, 60], [210, 300, -160], [-60, 240, -210], [430, 360, -300], [700, 440, -380],
    [-300, 340, -210], [-260, 120, 220], [-420, 40, 260], [100, 480, 90], [-520, 500, -300], [40, 760, 60],
  ];
  homes.forEach(([x, y, z], i) => add('octopus', new Vector3(x, y, z), 130, i % 5));
  [[180, 330, 60], [560, 420, -500], [-200, 620, -100]].forEach(([x, y, z], f) => {
    for (let i = 0; i < 5; i++) add('ray', new Vector3(x, y, z), 60, f, f + 1);
  });
}

function creatureStep(g, dt) {
  const r = g.rand;
  let slot = 0;
  const gardens = g.pieces.filter((p) => MACHINES[p.kind]?.delight);
  const mySpeed = g.vel.length();
  for (const c of g.creatures) {
    const d = c.pos.distanceTo(g.pos);
    const fast = c.kind === 'ray' ? 17 : 8;
    let top = fast;
    if (c.friend) {
      // Friends trail behind in a loose ring.
      const a = g.t * 0.25 + slot * 1.9;
      const back = 22 + (slot % 3) * 7;
      let ox = Math.cos(a) * back, oz = Math.sin(a) * back;
      // Building or looking on from outside, you need to see. They keep to your left.
      const q = g.aside, s = q ? ox * q.x + oz * q.z + 6 : 0;
      if (s > 0) { ox -= 2 * s * q.x; oz -= 2 * s * q.z; }
      c.aim.set(g.pos.x + ox, g.pos.y + 4 + Math.sin(a * 1.7 + slot) * 9, g.pos.z + oz);
      slot++;
      if (d > 700) c.pos.copy(c.aim);
      top = 10 + d * 0.75 + mySpeed * 0.6;
    } else {
      c.aimT -= dt;
      if (c.aimT <= 0 || c.pos.distanceTo(c.aim) < 9) {
        c.aimT = 9 + r() * 9;
        const visit = gardens.length && r() < 0.6 ? gardens[Math.floor(r() * gardens.length)].pos : null;
        const at = visit && visit.distanceTo(c.pos) < 520 ? visit : c.home;
        const s = at === c.home ? c.spread : 30;
        if (c.flock) {
          const a = g.t * 0.09 + c.flock * 2;
          c.aim.set(at.x + Math.cos(a) * 95 + (r() - 0.5) * 36, at.y + Math.sin(a * 1.3) * 22 + (r() - 0.5) * 14, at.z + Math.sin(a) * 95 + (r() - 0.5) * 36);
        } else {
          c.aim.set(at.x + (r() - 0.5) * 2 * s, at.y + (r() - 0.5) * s * 0.7, at.z + (r() - 0.5) * 2 * s);
        }
      }
      if (d < FRIEND.range * 2 && c.bond > 0.02 && mySpeed < 16) { c.aim.copy(g.pos); c.aim.y += 3; top = fast * 0.5; }
      const friends = friendsOf(g).length;
      const near = d < FRIEND.range && c.vel.distanceTo(g.vel) < FRIEND.relSpeed && friends < FRIEND.max;
      c.bond = clamp(c.bond + (near ? dt / FRIEND.time : -dt * 0.15), 0, 1);
      if (c.bond >= 1) {
        c.friend = true;
        g.tally.friends++;
        emit(g, 'friend', { creature: c });
      }
    }
    _a.copy(c.aim).sub(c.pos);
    const gap = _a.length();
    if (gap > 0.01) _a.multiplyScalar(Math.min(top, gap * 0.8) / gap);
    // Keep out of the basket and out of each other's way.
    if (d < 13 && d > 0.01) _a.addScaledVector(_b.copy(c.pos).sub(g.pos), (13 - d) / d * 2.2);
    c.vel.lerp(_a, 1 - Math.exp(-(c.friend ? 2.2 : 0.8) * dt));
    c.pos.addScaledVector(c.vel, dt);
    const flat = Math.hypot(c.vel.x, c.vel.z);
    const want = !c.friend && c.bond > 0.02 ? Math.atan2(g.pos.x - c.pos.x, g.pos.z - c.pos.z) : flat > 0.6 ? Math.atan2(c.vel.x, c.vel.z) : c.yaw;
    let turn = (want - c.yaw) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    c.turn = turn;
    c.yaw += turn * (1 - Math.exp(-1.8 * dt));
  }
}

// ---------------------------------------------------------------- the storm

export const stormAlive = (g) => !starNode(g, 3).lit;

function stormStep(g, dt) {
  const d = g.pos.distanceTo(STORM_POS);
  g.inStorm = stormAlive(g) ? 1 - smooth(STORM.radius * 0.75, STORM.radius, d) : 0;
  for (let i = g.bolts.length - 1; i >= 0; i--) {
    const b = g.bolts[i];
    b.t += dt;
    if (!b.fired && b.t >= STORM.warn) {
      b.fired = true;
      const hit = b.pos.distanceTo(g.pos) < STORM.hit;
      if (hit) {
        g.helium = Math.max(0, g.helium - STORM.helium);
        g.scrap = Math.max(0, g.scrap - STORM.scrap);
        g.vel.addScaledVector(_a.copy(g.pos).sub(b.pos).normalize(), 16);
        g.tally.strikes++;
      }
      emit(g, 'bolt', { pos: b.pos, hit });
    }
    if (b.t > STORM.warn + 0.5) g.bolts.splice(i, 1);
  }
  if (g.inStorm < 0.3) { g.nextBolt = 2; return; }
  g.vel.x += Math.sin(g.t * 1.3) * 5 * g.inStorm * dt;
  g.vel.y += Math.sin(g.t * 1.9 + 1) * 4 * g.inStorm * dt;
  g.nextBolt -= dt;
  if (g.nextBolt <= 0 && !g.atNode) {
    const r = g.rand;
    g.nextBolt = STORM.every[0] + r() * (STORM.every[1] - STORM.every[0]);
    const pos = g.pos.clone().addScaledVector(g.vel, 0.8);
    pos.x += (r() - 0.5) * 22; pos.y += (r() - 0.5) * 12; pos.z += (r() - 0.5) * 22;
    g.bolts.push({ pos, t: 0, fired: false });
    emit(g, 'charge', { pos });
  }
}

// ---------------------------------------------------------------- the dark

function eelStep(g, dt) {
  const { gap } = gapToLight(g, g.pos);
  for (const e of g.eels) {
    const { pos: home, radius, star } = e.home;
    e.gentle = starNode(g, star).lit; // it was only ever afraid of the dark
    e.t += dt;
    e.wait = Math.max(0, e.wait - dt);
    const d = e.pos.distanceTo(g.pos);
    const safe = gap < EEL.afraid;
    if (e.mood === 'hunt' && (e.t > EEL.chase || safe || e.gentle)) { e.mood = 'roam'; e.t = 0; e.wait = EEL.wait * 0.6; }
    if (e.mood === 'roam' && !e.gentle && !safe && e.wait <= 0 && d < EEL.see && home.distanceTo(g.pos) < radius + EEL.see) {
      e.mood = 'hunt'; e.t = 0;
      emit(g, 'eel', { eel: e });
    }
    let top = e.gentle ? 9 : 11;
    if (e.mood === 'hunt') {
      _a.copy(g.pos);
      top = EEL.speed;
      if (d < EEL.bite) {
        g.helium = Math.max(0, g.helium - EEL.helium);
        g.scrap = Math.max(0, g.scrap - EEL.scrap);
        g.vel.addScaledVector(_b.copy(g.pos).sub(e.pos).normalize(), 20);
        g.vel.y += 5;
        g.tally.bites++;
        e.mood = 'roam'; e.t = 0; e.wait = EEL.wait;
        emit(g, 'bite', { eel: e });
      }
    } else {
      const a = Math.atan2(e.pos.z - home.z, e.pos.x - home.x) + 0.5;
      _a.set(home.x + Math.cos(a) * radius, home.y + 14 + Math.sin(g.t * 0.23 + star) * 26, home.z + Math.sin(a) * radius);
    }
    _a.sub(e.pos).normalize().multiplyScalar(top);
    e.vel.lerp(_a, 1 - Math.exp(-(e.mood === 'hunt' ? 1.5 : 0.9) * dt));
    e.pos.addScaledVector(e.vel, dt);
    const floor = groundHeight(e.pos.x, e.pos.z) + 7;
    if (e.pos.y < floor) e.pos.y = floor;
  }
}

function relicStep(g) {
  for (const r of RELICS) {
    if (g.relics.includes(r.key) || r.pos.distanceTo(g.pos) > (g.mode === 'foot' ? 4.5 : 11)) continue;
    g.relics.push(r.key);
    r.apply(g.stats);
    g.me.pack = g.stats.pack;
    emit(g, 'relic', { relic: r });
  }
}

// ---------------------------------------------------------------- first flight

const has = (g, kind) => g.pieces.some((p) => p.kind === kind);
const aloft = (g) => g.tally.lamps > 0;
const atHearth = (g) => g.pos.distanceTo(HEARTH) < 75 && g.pos.y > HEARTH.y - 14;
export const STEPS = [
  { say: 'Look with the mouse. Walk with W A S D', done: (g) => g.moved > 9 || g.balloon.fixed },
  { say: `Your balloon is torn. Gather ${PATCH} scrap to patch it`, done: (g) => g.scrap >= PATCH || g.balloon.fixed, at: 'scrap' },
  { say: 'Go to the balloon and press E to patch it', done: (g) => g.balloon.fixed, at: 'balloon' },
  { say: 'Press E to climb into the basket', done: (g) => g.mode === 'balloon' || aloft(g), at: 'balloon' },
  { say: 'Hold Space to burn helium. Rise to the Hearth, above the clouds', done: (g) => atHearth(g) || aloft(g), at: 'hearth' },
  { say: 'The Hearth is the last light left. Gather 5 scrap to carry it further', done: (g) => g.scrap >= 5 || aloft(g), at: 'scrap' },
  { say: 'Fly toward Ember. Press B, then click to hang a lamp', done: aloft, at: 'star' },
  { say: 'Each lamp must be in reach of the last light. Carry it to Ember', done: (g) => g.lit > 0, at: 'star' },
  { say: 'Tide will only wake for bubbles. Bubbles are dew and puffs. Put a Gust tap on a blue gust near a lamp', done: (g) => has(g, 'tap') || g.lit > 1, at: 'gust' },
  { say: 'Hang a Dew net on a lamp down in the clouds', done: (g) => has(g, 'net') || g.lit > 1, at: 'lamp' },
  { say: 'Now a Bubble organ on any lamp. The light carries everything for you', done: (g) => has(g, 'organ') || g.lit > 1, at: 'lamp' },
  { say: 'Watch the little balloons go. Now carry the light to Tide, and send it bubbles', done: (g) => g.lit > 1, at: 'star' },
  { say: 'Root wants chimes, made from sand and dew. Go under the clouds and drop a Digger on a green seam', done: (g) => g.pieces.some((p) => p.makes === 'sand') || g.lit > 2, at: 'sand' },
  { say: 'Build a Chime loom on a lamp, and carry the light down to Root', done: (g) => g.lit > 2, at: 'star' },
  { say: 'Thunder wants fireworks: sand and puffs. The storm hides it. Keep moving when the air glows', done: (g) => g.lit > 3, at: 'star' },
  { say: 'The Crown wants everything at once. Climb to the top of the sky', done: (g) => g.lit > 4, at: 'star' },
];

function tutorial(g) {
  while (g.step < STEPS.length && STEPS[g.step].done(g)) {
    g.step++;
    // The first scrap you go looking for is waiting around the Hearth, on the way to Ember.
    if (g.step === 5 && !aloft(g)) for (const [x, y, z] of [[74, 230, -52], [34, 238, -98], [98, 226, 14], [-62, 232, -46]]) spawnScrap(g, { x, y, z });
    emit(g, 'step', { step: g.step });
  }
}

// ---------------------------------------------------------------- the clock

const woke = (i) => (g) => starNode(g, i).lit;
const some = (k) => (g) => g.made[k] > 0;
export const MILESTONES = [
  { key: 'patched', name: 'Balloon patched', done: (g) => g.balloon.fixed },
  { key: 'hearth', name: 'The Hearth', done: (g) => atHearth(g) || aloft(g) },
  { key: 'lamp', name: 'First lamp', done: aloft },
  { key: 'ember', name: 'Ember', done: woke(0) },
  { key: 'bubbles', name: 'First bubbles', done: some('bubbles') },
  { key: 'tide', name: 'Tide', done: woke(1) },
  { key: 'chimes', name: 'First chimes', done: some('chimes') },
  { key: 'root', name: 'Root', done: woke(2) },
  { key: 'fireworks', name: 'First fireworks', done: some('fireworks') },
  { key: 'thunder', name: 'Thunder', done: woke(3) },
  { key: 'morning', name: 'Morning', done: (g) => g.won },
];

function keepTime(g) {
  if (g.timed) for (const m of MILESTONES) if (!(m.key in g.marks) && m.done(g)) { g.marks[m.key] = g.clock; emit(g, 'mark', { key: m.key, at: g.clock }); }
}

// ---------------------------------------------------------------- saving

const xyz = (v) => [Math.round(v.x * 10) / 10, Math.round(v.y * 10) / 10, Math.round(v.z * 10) / 10];

export function snapshot(g) {
  return {
    v: 2, t: g.t, clock: g.clock, timed: g.timed, marks: g.marks, won: g.won, scrap: g.scrap, step: g.step, tally: g.tally, mode: g.mode, relics: g.relics,
    me: xyz(g.me.pos), pack: g.me.pack,
    balloon: xyz(g.balloon.pos), helium: g.balloon.helium, fixed: g.balloon.fixed,
    stars: g.nodes.filter((n) => n.kind === 'star' && n.lit).map((n) => STARS[n.star].key),
    lamps: g.nodes.filter((n) => n.kind === 'lamp').map((n) => ({
      p: xyz(n.pos), with: g.pieces.filter((p) => p.node === n.id && p.cell).map((p) => [p.kind, ...p.cell]),
    })),
    out: g.pieces.filter((p) => !p.cell).map((p) => [p.kind, ...xyz(p.pos), p.makes]),
    got: g.nodes.filter((n) => n.kind === 'star').map((n) => n.got),
    store: g.store, made: g.made,
    friends: g.creatures.map((c, i) => (c.friend ? i : -1)).filter((i) => i >= 0),
  };
}

function restore(g, s) {
  g.t = s.t; g.won = s.won; g.scrap = s.scrap; g.step = s.step; g.mode = s.mode;
  g.me.pos.fromArray(s.me);
  g.balloon.pos.fromArray(s.balloon);
  g.balloon.fixed = s.fixed;
  g.balloon.puff = s.fixed ? 1 : 0;
  if (!s.fixed) strewScrap(g);
  for (const k of s.relics) { const r = RELICS.find((x) => x.key === k); if (r) { g.relics.push(k); r.apply(g.stats); } }
  Object.assign(g.tally, s.tally);
  for (const k of s.stars) {
    const i = STARS.findIndex((x) => x.key === k);
    if (i < 0) continue;
    const n = starNode(g, i);
    n.lit = n.source = n.want = true;
    STARS[i].apply(g.stats);
    g.lit++;
  }
  g.balloon.helium = Math.min(g.stats.tank, s.helium);
  g.me.pack = Math.min(g.stats.pack, s.pack);
  for (const l of s.lamps) {
    const n = { id: g.ids++, kind: 'lamp', pos: new Vector3().fromArray(l.p), source: false, lit: false, want: false, hop: 0, parent: null, wantAt: 0, litT: -99, born: -99 };
    g.nodes.push(n);
    for (const [kind, x, y, z] of l.with) {
      g.pieces.push({ id: g.ids++, kind, node: n.id, cell: [x, y, z], born: -99, pos: new Vector3(n.pos.x + x * CELL.x, n.pos.y + y * CELL.y, n.pos.z + z * CELL.z), ...newMachine(kind) });
    }
  }
  relight(g, true);
  for (const [kind, x, y, z, makes] of s.out) {
    const pos = new Vector3(x, y, z);
    const n = powerFor(g, pos) || g.nodes[0];
    g.pieces.push({ id: g.ids++, kind, node: n.id, cell: null, born: -99, pos, ...newMachine(kind), makes });
  }
  s.got.forEach((got, i) => { starNode(g, i).got = { ...got }; });
  g.store = s.store; g.made = { ...s.made };
  for (const i of s.friends) {
    const c = g.creatures[i];
    if (c) { c.friend = true; c.bond = 1; c.pos.copy(g.pos).add(new Vector3(20, 5, 20)); }
  }
  // A sky saved before there was a clock: nobody knows its times, so it never counts as a run.
  g.timed = s.timed ?? false; g.clock = s.clock ?? 0; g.marks = { ...s.marks };
}
