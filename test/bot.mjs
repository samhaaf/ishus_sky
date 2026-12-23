// Plays the whole game with a simple bot, to check it can be finished and to
// show how long each star takes. Used by balance.mjs and game.test.mjs.
import { Vector3 } from 'three';
import { createGame, step, build, planPiece, gapToLight, starNode } from '../src/sim/game.js';
import { PIECES } from '../src/sim/config.js';
import { satisfied } from '../src/sim/factory.js';
import { GUSTS, ISLANDS, SEAMS, STARS } from '../src/sim/layout.js';

// What to build next for this star, and where to stand to build it.
function nextJob(g, s, care) {
  const reach = g.stats.reach;
  const chain = (target, stop) => {
    const { gap, node } = gapToLight(g, target);
    if (gap <= stop) return null;
    const at = node.pos.clone().lerp(target, Math.min(1, (reach * (0.8 + 0.14 * care)) / gap));
    for (const n of g.nodes) if (n.pos.distanceTo(at) < 46) at.addScaledVector(at.clone().sub(n.pos).setLength(1), 46 - n.pos.distanceTo(at) + 4);
    const left = Math.max(1, Math.ceil(gap / reach) - 1);
    return { kind: 'lamp', at, haul: at.y > 480 || at.y < 60 ? left * 5 : Math.min(10, left * 5) };
  };
  const count = (k, makes) => g.pieces.filter((p) => p.kind === k && (!makes || p.makes === makes)).length;
  const lamps = g.nodes.filter((n) => n.kind === 'lamp' && n.lit);
  const low = lamps.filter((n) => n.pos.y < 250).sort((a, b) => a.pos.lengthSq() - b.pos.lengthSq())[0] || lamps[0];
  const beside = (kind) => ({ kind, at: low.pos.clone().add(new Vector3(14, 10, 14)), near: 16 });
  const tap = (skip) => {
    const u = GUSTS.filter((q) => !g.pieces.some((p) => p.kind === 'tap' && Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < 5))
      .map((q) => { const at = new Vector3(q.x, Math.min(q.top - 40, 215), q.z); return { at, gap: gapToLight(g, at).gap }; })
      .sort((a, b) => a.gap - b.gap)[skip || 0];
    return chain(u.at, 115) || { kind: 'tap', at: u.at };
  };
  const dig = (kind) => {
    const q = SEAMS.filter((w) => w.kind === kind && !g.pieces.some((p) => p.kind === 'digger' && p.pos.distanceTo(w.pos) < 9))
      .map((w) => ({ w, gap: gapToLight(g, w.pos).gap })).sort((a, b) => a.gap - b.gap)[0].w;
    const over = q.pos.clone(); over.y += 45;
    return chain(over, 70) || { kind: 'digger', at: over, aim: q.pos, near: 40 };
  };
  if (s >= 1 && lamps.length) {
    if (!count('tap')) return tap();
    if (!count('net')) return beside('net');
    if (!count('organ')) return beside('organ');
  }
  if (s >= 2) {
    if (!count('digger', 'sand')) return dig('sand');
    if (!count('digger', 'scrap')) return dig('scrap');
    if (!count('loom')) return beside('loom');
  }
  if (s >= 3 && !count('press')) return beside('press');
  const star = starNode(g, s);
  const c = chain(star.pos, reach);
  if (c) return c;
  return { wait: true, at: (star.parent || star).pos.clone().add(new Vector3(0, 14, 0)) };
}

// game and tick let the same bot play the real page, picture and all.
// care: 1 = plays perfectly; lower = dawdles, overshoots and stops to look around.
export function play({ seed = 1, care = 1, order = null, limit = 5400, game = null, tick = step } = {}) {
  const g = game || createGame(null, seed);
  const dt = 1 / 30;
  const log = [];
  let last = 0, lamps = 0, minHelium = 999, idle = 0, mode = 'go';
  const time = { gather: 0, refuel: 0, haul: 0, idle: 0, wait: 0 };
  const want = new Vector3(), input = { x: 0, z: 0, up: false, down: false };
  const tries = {};
  const pickStar = () => {
    if (order) { const k = order.find((i) => !starNode(g, i).lit); if (k !== undefined) return k; }
    return g.tracked;
  };
  // On foot first: find scrap, patch the balloon, climb in.
  while (g.mode === 'foot' && g.t < 600) {
    let best = Infinity;
    if (g.scrap >= 4 || g.balloon.fixed) want.copy(g.balloon.pos);
    else for (const c of g.scraps) { const d = c.pos.distanceTo(g.pos); if (c.still && d < best) { best = d; want.copy(c.pos); } }
    const dx = want.x - g.pos.x, dz = want.z - g.pos.z, f = Math.hypot(dx, dz) || 1;
    const lazy = 0.45 + care * 0.55;
    tick(g, { x: (dx / f) * lazy, z: (dz / f) * lazy, use: (g.scrap >= 4 || g.balloon.fixed) && f < 10, look: { x: dx / f, y: 0, z: dz / f } }, dt);
  }
  const aboard = g.t;
  last = g.t;
  while (!g.won && g.t < limit) {
    const s = pickStar();
    const node0 = starNode(g, s);
    const job = nextJob(g, s, care, tries);
    const spot = job.at;
    const cost = PIECES[job.kind]?.scrap || 0;
    const fill = Math.min(g.stats.cargo, Math.max(cost, job.haul || cost));
    if (mode === 'go' && g.scrap < cost) mode = 'gather';
    if (mode === 'gather' && g.scrap >= fill) mode = 'go';
    if (g.helium < 28 && mode !== 'refuel') mode = 'refuel';
    if (mode === 'refuel' && g.helium > g.stats.tank * 0.9) mode = 'go';

    let act = 'haul';
    if (mode === 'refuel') {
      act = 'refuel';
      let best = Infinity;
      for (const n of g.nodes) if (n.lit) { const d = n.pos.distanceTo(g.pos); if (d < best) { best = d; want.copy(n.pos); want.y += 14; } }
      for (const u of GUSTS) {
        const y = Math.min(u.top - 20, g.pos.y);
        const d = Math.hypot(u.x - g.pos.x, u.z - g.pos.z) + Math.abs(y - g.pos.y);
        if (d < best) { best = d; want.set(u.x, y, u.z); }
      }
    } else if (mode === 'gather') {
      act = 'gather';
      let best = Infinity;
      for (const c of g.scraps) { const d = c.pos.distanceTo(g.pos) + Math.max(0, c.pos.y - g.pos.y); if (d < best) { best = d; want.copy(c.pos); } }
      if (best === Infinity) want.set(g.pos.x, 420, g.pos.z);
      if (g.store >= fill - g.scrap) for (const n of g.nodes) if (n.lit) { const d = n.pos.distanceTo(g.pos); if (d < best) { best = d; want.copy(n.pos); want.y += 14; } }
    } else want.copy(spot);

    if (idle > 0) idle -= dt;
    else if (g.rand() < (1 - care) * dt * 0.25) idle = 2 + g.rand() * 5;
    const dx = want.x - g.pos.x, dy = want.y - g.pos.y, dz = want.z - g.pos.z;
    const flat = Math.hypot(dx, dz) || 1;
    const push = idle > 0 ? 0 : Math.min(1, flat / 14);
    const wob = (1 - care) * Math.sin(g.t * 0.6) * 0.9;
    input.x = (dx * Math.cos(wob) - dz * Math.sin(wob)) / flat * push;
    input.z = (dz * Math.cos(wob) + dx * Math.sin(wob)) / flat * push;
    input.up = idle <= 0 && dy > 5; input.down = idle <= 0 && dy < -5;
    // Steer around islands in the way.
    for (const isle of ISLANDS) {
      const ox = g.pos.x - isle.pos.x, oz = g.pos.z - isle.pos.z, oy = g.pos.y - (isle.pos.y - isle.size * 0.4);
      const o = Math.hypot(ox, oz) || 1, r = isle.size + 22;
      if (o > r || Math.abs(oy) > r || Math.hypot(want.x - isle.pos.x, want.z - isle.pos.z) > r * 3 && o > r) continue;
      const side = ox * dz - oz * dx > 0 ? 1 : -1;
      input.x += (ox / o) * 0.7 - (oz / o) * side * 0.9; input.z += (oz / o) * 0.7 + (ox / o) * side * 0.9;
    }
    // Step aside from lightning, if paying attention.
    const b = g.bolts.find((q) => !q.fired && q.pos.distanceTo(g.pos) < 24);
    if (b && care > 0.6) { input.x = g.pos.x > b.pos.x ? 1 : -1; input.z = g.pos.z > b.pos.z ? 1 : -1; }

    tick(g, input, dt);
    time[idle > 0 ? 'idle' : act] += dt;
    minHelium = Math.min(minHelium, g.helium);
    if (job.wait) time.wait += dt;
    if (mode === 'go' && !job.wait && g.pos.distanceTo(spot) < (job.near || 13)) {
      const plan = planPiece(g, job.kind, job.aim || g.pos, job.aim || null);
      if (plan.ok && (job.kind !== 'lamp' || plan.linked)) { if (build(g, job.kind, job.aim || g.pos, job.aim || null) && job.kind === 'lamp') lamps++; }
      else { const w = `${job.kind}: ${plan.why || 'not linked'}`; tries[w] = (tries[w] || 0) + 1; }
    }
    for (const e of g.events) if (e.type === 'star') {
      log.push({ star: STARS[e.star].name, took: g.t - last, at: g.t, lamps, minHelium: Math.round(minHelium) });
      last = g.t; lamps = 0; minHelium = 999;
    }
    g.events.length = 0;
  }
  return { won: g.won, t: g.t, aboard, tries, log, time, tally: g.tally, g };
}

