// Plays the whole game with a simple bot, to check it can be finished and to
// show how long each star takes. `npm run balance`
import { Vector3 } from 'three';
import { createGame, step, build, gapToLight, starNode } from '../src/sim/game.js';
import { PIECES } from '../src/sim/config.js';
import { GUSTS, ISLANDS, STARS } from '../src/sim/layout.js';

// care: 1 = plays perfectly; lower = dawdles, overshoots and stops to look around.
export function play({ seed = 1, care = 1, order = null, limit = 5400 } = {}) {
  const g = createGame(null, seed);
  const dt = 1 / 30;
  const log = [];
  let last = 0, lamps = 0, minHelium = 999, idle = 0, mode = 'go';
  const time = { gather: 0, refuel: 0, haul: 0, idle: 0 };
  const want = new Vector3(), input = { x: 0, z: 0, up: false, down: false };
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
    step(g, { x: (dx / f) * lazy, z: (dz / f) * lazy, use: (g.scrap >= 4 || g.balloon.fixed) && f < 10, look: { x: dx / f, y: 0, z: dz / f } }, dt);
  }
  const aboard = g.t;
  last = g.t;
  while (!g.won && g.t < limit) {
    const s = pickStar();
    const star = starNode(g, s).pos;
    const { gap, node } = gapToLight(g, star);
    const spot = gap <= g.stats.reach ? star.clone() : node.pos.clone().lerp(star, (g.stats.reach * (0.8 + 0.14 * care)) / gap);
    const left = Math.max(1, Math.ceil(gap / g.stats.reach) - 1);
    const fill = Math.min(g.stats.cargo, left * PIECES.lamp.scrap);
    const high = spot.y > 480;
    if (mode === 'go' && g.scrap < 5) mode = 'gather';
    if (mode === 'gather' && g.scrap >= (high ? fill : Math.min(fill, 10))) mode = 'go';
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

    step(g, input, dt);
    time[idle > 0 ? 'idle' : act] += dt;
    minHelium = Math.min(minHelium, g.helium);
    if (mode === 'go' && g.scrap >= 5 && g.pos.distanceTo(spot) < 13 && gap > g.stats.reach) { if (build(g, 'lamp', g.pos)) lamps++; }
    for (const e of g.events) if (e.type === 'star') {
      log.push({ star: STARS[e.star].name, took: g.t - last, at: g.t, lamps, minHelium: Math.round(minHelium) });
      last = g.t; lamps = 0; minHelium = 999;
    }
    g.events.length = 0;
  }
  return { won: g.won, t: g.t, aboard, log, time, tally: g.tally, g };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  for (const [who, care] of [['perfect', 1], ['steady', 0.6], ['dawdling', 0.2]]) {
    for (const seed of [1, 2, 3]) {
      const r = play({ seed, care });
      const per = r.log.map((l) => `${l.star} ${mmss(l.took)} (${l.lamps} lamps, low ${l.minHelium})`).join(' | ');
      const tot = Object.entries(r.time).map(([k, v]) => `${k} ${Math.round((v / r.t) * 100)}%`).join(' ');
      console.log(`${who.padEnd(9)} seed ${seed} ${r.won ? 'WON' : 'STUCK'} ${mmss(r.t)}  aboard ${mmss(r.aboard)} | ${per}\n          ${tot} | ran dry ${r.tally.empties}x, struck ${r.tally.strikes}x, bitten ${r.tally.bites}x, scrap ${r.tally.scrap}`);
    }
  }
}
