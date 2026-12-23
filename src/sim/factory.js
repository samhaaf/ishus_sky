// Machines, and the little balloons that carry their goods along the light.
//
// Three raw things:    sand (dug from the ground), dew (caught in the clouds),
//                      puffs (bottled from helium gusts)
// Three delights:      bubbles = dew + puff, chimes = sand + dew,
//                      fireworks = sand + puff
// Stars wake for delights. Anything left over is set off just for fun.
import { Vector3 } from 'three';
import { MACHINES, PARCEL_SPEED, STORE_CAP } from './config.js';
import { STARS } from './layout.js';

const emit = (g, type, data = {}) => g.events.push({ type, ...data });

// Which lit lamps are joined by a beam. Two lights join when they are in reach
// and no third light sits between them, which keeps the web tidy and connected.
export function relink(g) {
  const on = g.nodes.filter((n) => n.lit || (n.kind === 'star' && n.want));
  const old = new Map(g.links.map((l) => [l.key, l]));
  g.links = [];
  for (let i = 0; i < on.length; i++) {
    for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j], d = a.pos.distanceTo(b.pos);
      if (d > g.stats.reach) continue;
      let between = false;
      for (const c of on) {
        if (c === a || c === b) continue;
        if (Math.max(c.pos.distanceTo(a.pos), c.pos.distanceTo(b.pos)) < d) { between = true; break; }
      }
      if (between) continue;
      const key = `${a.id}-${b.id}`;
      // Light runs from the older light to the newer one.
      const flip = a.litT > b.litT;
      g.links.push(old.get(key) || { key, a: flip ? b : a, b: flip ? a : b, d, born: g.t });
    }
  }
  g.webs++;
}

function neighbours(g, n) {
  const out = [];
  for (const l of g.links) { if (l.a === n) out.push([l.b, l.d]); else if (l.b === n) out.push([l.a, l.d]); }
  return out;
}

// Shortest way along the beams from one light to every other.
function routes(g, from) {
  if (g.routeWeb !== g.webs) { g.routes = new Map(); g.routeWeb = g.webs; }
  let r = g.routes.get(from);
  if (r) return r;
  r = { dist: new Map([[from, 0]]), prev: new Map() };
  const open = [from];
  while (open.length) {
    open.sort((a, b) => r.dist.get(b) - r.dist.get(a));
    const n = open.pop();
    for (const [m, d] of neighbours(g, n)) {
      const c = r.dist.get(n) + d;
      if (r.dist.has(m) && r.dist.get(m) <= c) continue;
      r.dist.set(m, c); r.prev.set(m, n);
      if (!open.includes(m)) open.push(m);
    }
  }
  g.routes.set(from, r);
  return r;
}

const hub = (g, m) => g.nodes.find((n) => n.id === m.node);
export const starWants = (n) => (n.star === undefined ? {} : STARS[n.star].wants);
export const wantsLeft = (n, kind) => (starWants(n)[kind] || 0) - (n.got[kind] || 0);
export const satisfied = (n) => Object.keys(starWants(n)).every((k) => wantsLeft(n, k) <= 0);

// Who could use one of these, best first: a star, then the emptiest machine.
function findHome(g, from, kind) {
  const r = routes(g, from);
  let best = null, score = Infinity;
  for (const n of g.nodes) {
    if (!r.dist.has(n)) continue;
    if (n.kind === 'star' && n.want && !n.lit && wantsLeft(n, kind) - (n.coming[kind] || 0) > 0) {
      const s = -1e6 + r.dist.get(n);
      if (s < score) { score = s; best = { node: n, star: n }; }
    }
    if (n.kind === 'hearth' && kind === 'scrap' && g.store + g.storeComing < STORE_CAP) {
      best = { node: n, hearth: true }; score = 0;
    }
  }
  if (best) return best;
  for (const m of g.pieces) {
    const spec = MACHINES[m.kind];
    if (!spec || !spec.takes || !spec.takes.includes(kind)) continue;
    const n = hub(g, m);
    if (!n || !n.lit || !r.dist.has(n)) continue;
    const have = m.has[kind] + m.coming[kind];
    if (have >= 3) continue;
    const s = have * 2000 + r.dist.get(n);
    if (s < score) { score = s; best = { node: n, machine: m }; }
  }
  return best;
}

function send(g, m, kind) {
  const from = hub(g, m);
  if (!from || !from.lit) return false;
  const home = findHome(g, from, kind);
  if (!home) return false;
  const r = routes(g, from);
  const path = [];
  for (let n = home.node; n; n = r.prev.get(n)) path.push(n.pos.clone());
  path.push(m.pos.clone());
  path.reverse();
  if (home.machine) path.push(home.machine.pos.clone());
  if (home.machine) home.machine.coming[kind]++;
  else if (home.star) home.star.coming[kind] = (home.star.coming[kind] || 0) + 1;
  else g.storeComing++;
  g.parcels.push({ id: g.ids++, kind, path, leg: 0, d: 0, pos: m.pos.clone(), ...home });
  return true;
}

export function newMachine(kind) {
  const spec = MACHINES[kind];
  if (!spec) return {};
  const m = { timer: spec.every, out: 0, makes: spec.makes, busy: 0, state: 'start', show: 3 };
  if (spec.takes) {
    m.has = {}; m.coming = {};
    for (const k of spec.takes) { m.has[k] = 0; m.coming[k] = 0; }
  }
  return m;
}

export function factoryStep(g, dt) {
  for (const m of g.pieces) {
    const spec = MACHINES[m.kind];
    if (!spec) continue;
    const n = hub(g, m);
    m.powered = !!(n && n.lit);
    if (!m.powered) { m.state = 'dark'; m.busy = 0; continue; }

    if (m.out > 0) {
      m.sendT = (m.sendT || 0) - dt;
      if (m.sendT <= 0) { m.sendT = 0.7; if (send(g, m, m.makes)) m.out--; }
    }
    const hold = spec.takes ? 4 : 5;
    if (m.out >= hold) {
      m.state = 'full'; m.busy = 0;
      // Nobody needs it? Then let it go, for the joy of it.
      if (spec.delight) {
        m.show -= dt;
        if (m.show <= 0) { m.show = 4.5; m.out--; emit(g, 'delight', { kind: m.makes, pos: m.pos, machine: m }); }
      }
      continue;
    }
    if (spec.takes) {
      const short = spec.takes.find((k) => m.has[k] < 1);
      if (!m.working && short) { m.state = short; m.busy = 0; continue; }
      if (!m.working) { for (const k of spec.takes) m.has[k]--; m.working = true; m.timer = spec.every; }
    }
    m.state = 'work';
    m.busy = 1;
    m.timer -= dt;
    if (m.timer <= 0) {
      m.timer = spec.every;
      m.working = false;
      m.out++;
      g.made[m.makes] = (g.made[m.makes] || 0) + 1;
      emit(g, 'made', { kind: m.makes, machine: m, first: g.made[m.makes] === 1 });
    }
  }

  for (let i = g.parcels.length - 1; i >= 0; i--) {
    const p = g.parcels[i];
    let go = PARCEL_SPEED * dt;
    while (go > 0 && p.leg < p.path.length - 1) {
      const a = p.path[p.leg], b = p.path[p.leg + 1], len = a.distanceTo(b) || 0.01;
      const left = len - p.d;
      if (go < left) { p.d += go; go = 0; } else { go -= left; p.leg++; p.d = 0; }
    }
    if (p.leg >= p.path.length - 1) {
      g.parcels.splice(i, 1);
      arrive(g, p);
    } else {
      const a = p.path[p.leg], b = p.path[p.leg + 1];
      p.pos.lerpVectors(a, b, p.d / (a.distanceTo(b) || 0.01));
    }
  }
}

function arrive(g, p) {
  if (p.star) {
    p.star.coming[p.kind]--;
    p.star.got[p.kind] = (p.star.got[p.kind] || 0) + 1;
    emit(g, 'gift', { node: p.star, kind: p.kind });
  } else if (p.machine) {
    p.machine.coming[p.kind]--;
    p.machine.has[p.kind]++;
  } else {
    g.storeComing--;
    g.store = Math.min(STORE_CAP, g.store + 1);
  }
}

// If something is taken down, forget the parcels that were heading for it.
export function forgetMachine(g, m) {
  g.parcels = g.parcels.filter((p) => p.machine !== m);
}

// The words that appear when you look at a machine.
export const GOODS = {
  sand: 'glow sand', dew: 'dew', puff: 'puffs', scrap: 'scrap',
  bubbles: 'bubbles', chimes: 'chimes', fireworks: 'fireworks',
};
export function describe(m) {
  const spec = MACHINES[m.kind];
  if (!spec) return '';
  if (m.state === 'dark') return 'No light. It needs a lit lamp in reach';
  if (m.state === 'full') return spec.delight ? 'Plenty made. Letting some go for fun' : `Full. Nothing needs ${GOODS[m.makes]} yet`;
  if (m.state === 'work' || m.state === 'start') return `Making ${GOODS[m.makes]}`;
  return `Waiting for ${GOODS[m.state]}`;
}

export const parcelStart = () => ({ v: new Vector3() });
