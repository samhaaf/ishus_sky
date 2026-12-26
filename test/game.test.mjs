// The rules, checked without a picture. `npm test`
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createGame, step, build, unbuild, planPiece, openCells, spotAt, friendsOf, snapshot, usable, starNode, MILESTONES, floorUnder, nearestOnRiver } from '../src/sim/game.js';
import { ISLANDS, RELICS, RIVERS, STARS, GUSTS, SEAMS, groundHeight } from '../src/sim/layout.js';
import { BASE, CELL, FOOT, FRIEND, MACHINES, PIECES } from '../src/sim/config.js';
import { play } from './bot.mjs';

const run = (g, input, seconds, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) step(g, typeof input === 'function' ? input(g) : input, dt); };
const still = { x: 0, z: 0, look: { x: 0, y: 0, z: -1 } };
const heard = (g, type) => g.events.some((e) => e.type === type);
// A game already in the air, at a chosen spot.
function flying(at = [40, 235, 40]) {
  const g = createGame();
  g.balloon.fixed = true; g.balloon.puff = 1; g.balloon.helium = 90; g.mode = 'balloon'; g.scrap = 20;
  g.balloon.pos.set(...at);
  return g;
}
const lampAt = (g, x, y, z) => { g.scrap = 20; g.balloon.helium = 100; return build(g, 'lamp', new Vector3(x, y, z)); };

test('you wake on foot, and the balloon needs patching before it will fly', () => {
  const g = createGame();
  assert.equal(g.mode, 'foot');
  g.me.pos.copy(g.balloon.pos).x += 4;
  assert.equal(usable(g), 'torn');
  step(g, { ...still, use: true }, 1 / 60);
  assert.equal(g.mode, 'foot');
  g.scrap = 4;
  step(g, { ...still, use: true }, 1 / 60);
  assert.ok(g.balloon.fixed); assert.equal(g.scrap, 0);
  run(g, still, 5);
  step(g, { ...still, use: true }, 1 / 60);
  assert.equal(g.mode, 'balloon');
});

test('the first climb reaches the Hearth, even with a lot of dawdling', () => {
  const g = createGame();
  g.me.pos.copy(g.balloon.pos).x += 4; g.scrap = 4;
  step(g, { ...still, use: true }, 1 / 60); run(g, still, 5); step(g, { ...still, use: true }, 1 / 60);
  // Up a while, stop and stare a while, never steering toward it until the end.
  run(g, { ...still, up: true }, 10); run(g, still, 25); run(g, { ...still, down: true }, 4); run(g, { ...still, up: true }, 18);
  assert.ok(g.balloon.helium > 25, `helium ${g.balloon.helium}`); assert.ok(g.balloon.pos.y > 215, `height ${g.balloon.pos.y}`);
});

test('rising into the bottom of an island never wedges the balloon', () => {
  for (const isle of ISLANDS) for (const [ox, oz] of [[0, 0], [6, -3], [-isle.size * 0.6, 4]]) {
    const g = flying([isle.pos.x + ox, isle.pos.y - isle.size * 1.6 - 40, isle.pos.z + oz]);
    // Holding Space and pushing at its middle the whole time, as anyone would.
    run(g, (q) => { q.balloon.helium = 90; const dx = isle.pos.x - q.pos.x, dz = isle.pos.z - q.pos.z, f = Math.hypot(dx, dz) || 1; return { x: f > 3 ? dx / f : 0, z: f > 3 ? dz / f : 0, up: true }; }, 16);
    assert.ok(g.pos.y > isle.pos.y, `stuck at ${g.pos.y} under an island at ${isle.pos.y}`);
  }
});

test('there is always enough scrap by the wreck to patch it', () => {
  for (let seed = 1; seed < 30; seed++) {
    const g = createGame(null, seed);
    assert.ok(g.scraps.filter((s) => s.pos.distanceTo(g.balloon.pos) < 80).length >= FOOT.magnet - 3, `seed ${seed}`);
  }
});

test('light runs lamp to lamp to Ember, and stops when a lamp is taken away', () => {
  const g = flying();
  assert.ok(lampAt(g, 105, 232, -108)); assert.ok(lampAt(g, 195, 250, -205));
  run(g, still, 6);
  assert.ok(starNode(g, 0).lit, 'Ember is awake');
  assert.ok(g.stats.wings); assert.equal(g.stats.tank, 150);
  g.balloon.pos.set(105, 240, -108);
  unbuild(g, new Vector3(105, 232, -108)); // the first link
  run(g, still, 4);
  assert.ok(starNode(g, 0).lit, 'a star once woken stays awake');
});

test('a lamp hung just out of reach leans back into reach; far out it stays dark', () => {
  const g = flying();
  const near = planPiece(g, 'lamp', new Vector3(BASE.reach * 1.1, 215, 0));
  assert.ok(near.ok && near.linked);
  assert.ok(near.pos.distanceTo(g.nodes[0].pos) <= BASE.reach);
  assert.ok(!planPiece(g, 'lamp', new Vector3(BASE.reach * 1.5, 215, 0)).linked);
});

test('machines make bubbles, and the light carries them to a star', () => {
  const g = flying();
  g.lit = 1;
  const u = [...GUSTS].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  const at = new Vector3(u.x, 215, u.z).multiplyScalar(0.72).setY(215);
  const lamp = lampAt(g, at.x, at.y, at.z);
  assert.ok(lamp, 'a lamp near the gust');
  run(g, still, 3);
  for (const [k, p] of [['tap', new Vector3(u.x, 215, u.z)], ['net', lamp.pos.clone().add(new Vector3(9, 0, 0))], ['organ', lamp.pos.clone().add(new Vector3(0, 0, 9))]]) { g.scrap = 20; assert.ok(build(g, k, p), k + ': ' + planPiece(g, k, p).why); }
  run(g, still, 60);
  assert.ok((g.made.bubbles || 0) >= 3, `made ${g.made.bubbles}`);
});

test('stepping out, floating down and calling the balloon back', () => {
  const g = flying([300, 400, 300]);
  step(g, { ...still, use: true }, 1 / 60);
  assert.equal(g.mode, 'foot');
  run(g, still, 4);
  assert.ok(g.me.vel.y > -9, 'helium keeps the fall gentle');
  run(g, { ...still, x: 1, look: { x: 1, y: 0, z: 0 } }, 5);
  assert.ok(g.me.pos.distanceTo(g.balloon.pos) > 25);
  step(g, { ...still, call: true }, 1 / 60);
  run(g, still, 12);
  assert.equal(usable(g), 'board');
  step(g, { ...still, use: true }, 1 / 60);
  assert.equal(g.mode, 'balloon');
});

test('wings trade height for speed', () => {
  const g = flying([600, 500, 100]); g.stats.wings = true;
  step(g, { ...still, use: true }, 1 / 60);
  const dive = new Vector3(0, -0.6, -0.8), y0 = g.me.pos.y, z0 = g.me.pos.z;
  run(g, { x: 0, z: -1, look: dive }, 5);
  assert.ok(g.me.gliding); assert.ok(g.me.vel.length() > 25, `speed ${g.me.vel.length()}`);
  const v = g.me.vel.length(), y1 = g.me.pos.y;
  run(g, { x: 0, z: -1, look: new Vector3(0, 0.6, -0.8) }, 1.5);
  assert.ok(g.me.pos.y > y1, 'pulling up climbs'); assert.ok(g.me.vel.length() < v);
  assert.ok(y0 - g.me.pos.y > 0 && z0 - g.me.pos.z > 60);
  assert.equal(g.me.pack, BASE.pack, 'gliding is free');
  const top = g.me.pos.y + g.me.vel.lengthSq() / (2 * 9);
  let high = 0; for (let i = 0; i < 60; i++) { run(g, { x: 0, z: -1, look: new Vector3(0, 0.6, -0.8) }, 0.5); high = Math.max(high, g.me.pos.y); }
  assert.ok(high < top && g.me.pos.y < high - 10, `no free climbing: ${high} from ${top}, now ${g.me.pos.y}`);
});

test('you can stand on every island and pick up every relic', () => {
  for (const isle of ISLANDS) {
    const g = flying([isle.pos.x + 3, isle.pos.y + 40, isle.pos.z + 3]);
    g.mode = 'foot'; g.me.pos.copy(g.balloon.pos); g.me.grounded = false;
    run(g, still, 12);
    assert.ok(g.me.grounded, 'landed'); assert.ok(g.me.pos.y > isle.pos.y - 4, `on top, not through: ${g.me.pos.y} vs ${isle.pos.y}`);
  }
  for (const r of RELICS) {
    const g = flying([0, 300, 0]); g.mode = 'foot'; g.me.pos.copy(r.pos);
    run(g, still, 0.5);
    assert.ok(g.relics.includes(r.key), r.name);
    assert.ok(Math.abs(floorUnder(g, r.pos) - r.pos.y) < 3, `${r.name} sits on something`);
  }
});

test('running dry never ends the game: you sink, land, and helium comes back at a light', () => {
  const g = flying([700, 200, 700]); g.balloon.helium = 0.5;
  run(g, still, 60);
  assert.ok(heard(g, 'empty'));
  assert.ok(g.balloon.pos.y < 60);
  g.balloon.pos.copy(g.nodes[0].pos).y += 10;
  run(g, still, 6);
  assert.ok(g.balloon.helium > 60);
});

test('a saved sky comes back the same', () => {
  const a = play({ seed: 2, limit: 420 }).g;
  assert.ok(a.pieces.length > 1);
  const s = JSON.parse(JSON.stringify(snapshot(a))), b = createGame(s);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot(b))), s);
  assert.deepEqual(b.stats, a.stats); assert.equal(b.lit, a.lit);
  assert.equal(b.nodes.filter((n) => n.lit).length, a.nodes.filter((n) => n.lit).length);
  assert.equal(b.events.length, 0);
  const made = b.made.bubbles || 0; run(b, still, 40); assert.ok((b.made.bubbles || 0) > made, 'machines pick up where they left off');
});

test('the balloon you called stays beside you while you fall', () => {
  const g = flying([300, 400, 300]);
  step(g, { ...still, use: true }, 1 / 60);
  run(g, { ...still, x: 1, look: { x: 1, y: 0, z: 0 } }, 6);
  step(g, { ...still, call: true }, 1 / 60);
  run(g, still, 8);
  for (let i = 0; i < 20; i++) { run(g, still, 0.5); assert.equal(usable(g), 'board'); }
});

test('nothing can be built underneath something else, however you point', () => {
  const g = flying(); g.lit = 3;
  const lamp = lampAt(g, 105, 232, -108);
  const eye = new Vector3(), dir = new Vector3(), kinds = ['deck', 'deck', 'deck', 'net', 'organ', 'loom', 'press'];
  // Build a big, untidy base while looking at it from every side, below included.
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, up = Math.sin(i * 1.7) * 1.3;
    eye.set(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)).multiplyScalar(45).add(lamp.pos);
    dir.copy(lamp.pos).add(new Vector3(Math.sin(i * 5) * 16, Math.sin(i * 3) * 14, Math.cos(i * 7) * 16)).sub(eye).normalize();
    g.balloon.pos.copy(eye); g.scrap = 20;
    const spot = spotAt(g, eye, dir), at = eye.clone().addScaledVector(dir, 26);
    assert.ok(spot, 'there is always somewhere to put it');
    const made = build(g, kinds[i % kinds.length], at, null, i % 3 ? spot : null);
    if (!made) continue;
    for (const p of [lamp, ...g.pieces]) if (p !== made && p.pos.x === made.pos.x && p.pos.z === made.pos.z) {
      const over = Math.round((made.pos.y - p.pos.y) / CELL.y);
      assert.ok(over > 0, `${made.kind} went under a ${p.kind}`);
      if (p === lamp || MACHINES[p.kind]) assert.ok(over > 2, `${made.kind} went through a ${p.kind}`);
    }
  }
  assert.ok(g.pieces.length > 55, `built ${g.pieces.length}`);
  assert.ok(g.pieces.some((p) => p.cell[1] > 0), 'decks can still go on top');
});

test('a piece goes where you point', () => {
  const g = flying([105, 262, -70]); g.lit = 3;
  const lamp = lampAt(g, 105, 232, -108), eye = g.pos.clone();
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const dir = new Vector3(lamp.pos.x + x * CELL.x, lamp.pos.y + 2, lamp.pos.z + z * CELL.z).sub(eye).normalize();
    assert.deepEqual(spotAt(g, eye, dir).cell, [x, 0, z]);
  }
  assert.equal(spotAt(g, eye, new Vector3(0, 1, 0)), null, 'nothing up there to build on');
});

test('two bases side by side do not grow into each other', () => {
  const g = flying(); g.lit = 3;
  const a = lampAt(g, 100, 232, -100); run(g, still, 3); const b = lampAt(g, 141, 232, -100);
  for (let i = 0; i < 12; i++) { g.scrap = 20; g.balloon.pos.set(120, 240, -100); build(g, 'deck', new Vector3(120, 232, -100 + (i % 2) * 3)); }
  const all = [a, b, ...g.pieces];
  for (const p of all) for (const q of all) if (p !== q) assert.ok(Math.abs(p.pos.x - q.pos.x) > 8 || Math.abs(p.pos.z - q.pos.z) > 8 || Math.abs(p.pos.y - q.pos.y) > 4, 'overlap');
  assert.ok(openCells(g, a).length > 0);
});

test('friends keep out of the way when you look on from outside', () => {
  const g = flying([0, 300, 0]);
  for (const c of g.creatures.slice(0, 5)) { c.friend = true; c.pos.copy(g.pos).x += 25; }
  const aside = new Vector3(1, 0, 0);
  run(g, { ...still, aside }, 8);
  for (let i = 0; i < 40; i++) { run(g, { ...still, aside }, 0.5); for (const c of friendsOf(g)) assert.ok(c.pos.x - g.pos.x < 4, `a friend drifted into view: ${c.pos.x - g.pos.x}`); }
});

test('every friend carries more scrap for you, and it is saved', () => {
  const g = flying(); g.scrap = 0;
  assert.equal(g.cargo, BASE.cargo);
  const pals = g.creatures.slice(0, 3); for (const c of pals) c.friend = true;
  assert.equal(friendsOf(g).length, 3); assert.equal(g.cargo, BASE.cargo + 3 * FRIEND.cargo);
  g.store = 60; g.balloon.pos.copy(g.nodes[0].pos).y += 10;
  run(g, still, 20);
  assert.equal(g.scrap, g.cargo, 'filled right up');
  const b = createGame(JSON.parse(JSON.stringify(snapshot(g))));
  assert.equal(b.cargo, g.cargo); assert.equal(b.scrap, g.scrap);
});

test('nothing sits inside something else', () => {
  for (const i of ISLANDS) {
    for (const r of RIVERS) assert.ok(nearestOnRiver(r, i.pos).d > i.size + 12, `${r.name} runs into the island at ${i.pos.toArray()}: ${nearestOnRiver(r, i.pos).d}`);
    for (const u of GUSTS) assert.ok(u.top < i.pos.y - i.size * 1.2 || Math.hypot(u.x - i.pos.x, u.z - i.pos.z) > i.size + 12, `a gust and the island at ${i.pos.toArray()}`);
    for (const j of ISLANDS) assert.ok(i === j || i.pos.distanceTo(j.pos) > i.size + j.size + 20);
  }
  for (const s of STARS) for (const i of ISLANDS) assert.ok(s.pos.distanceTo(i.pos) > i.size + 14, `${s.name} and an island`);
  for (const q of SEAMS) assert.ok(Math.abs(q.pos.y - groundHeight(q.pos.x, q.pos.z)) < 4);
  for (const k in PIECES) assert.ok(PIECES[k].scrap <= BASE.cargo);
});

test('the clock only counts playing, and keeps when each milestone came', () => {
  const g = createGame();
  g.t += 500;                          // the title screen passes the time, but not on the clock
  run(g, still, 2);
  assert.ok(Math.abs(g.clock - 2) < 0.1, `${g.clock}`); assert.deepEqual(g.marks, {});
  g.scrap = 4; g.me.pos.copy(g.balloon.pos).x += 4;
  step(g, { ...still, use: true }, 1 / 60);
  assert.equal(g.marks.patched, g.clock); assert.ok(heard(g, 'mark'));
  const s = JSON.parse(JSON.stringify(snapshot(g))), b = createGame(s);
  run(b, still, 1);
  assert.equal(b.marks.patched, g.marks.patched); assert.ok(b.clock > g.clock);
  assert.ok(!heard(b, 'mark'), 'a milestone comes once');
  // A sky from before there was a clock is never timed.
  delete s.clock; delete s.timed; delete s.marks;
  const o = createGame(s); run(o, still, 1);
  assert.equal(o.timed, false); assert.deepEqual(o.marks, {}); assert.equal(createGame(JSON.parse(JSON.stringify(snapshot(o)))).timed, false);
});

test('the whole game can be finished', () => {
  const r = play({ seed: 1, care: 0.6 });
  assert.ok(r.won, JSON.stringify(r.tries));
  assert.ok(r.t > 8 * 60 && r.t < 30 * 60, `took ${r.t}`);
  const marks = MILESTONES.map((m) => r.g.marks[m.key]);
  assert.ok(marks.every((t, i) => t > 0 && t >= (marks[i - 1] || 0)), `every milestone, in the order the panel lists them: ${marks}`);
  assert.equal(r.g.marks.morning, r.g.clock);
  step(r.g, still, 1); assert.equal(r.g.marks.morning, r.g.clock, 'the clock stops at morning');
});
