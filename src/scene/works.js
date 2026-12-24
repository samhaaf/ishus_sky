// Everything you build, everything it makes, and the five stars.
import * as THREE from 'three';
import { Builder, S, rod, skin, lin } from '../render/build.js';
import { BUBBLE, RING, SOFT, SPARK } from '../render/glow.js';
import { U } from '../render/uniforms.js';
import { AIR, VEIL } from '../render/glsl.js';
import { STARS } from '../sim/layout.js';
import { MACHINES } from '../sim/config.js';
import { starWants } from '../sim/factory.js';

export const GOOD_COLOR = {
  sand: [0.42, 1.0, 0.62], dew: [0.45, 0.78, 1.0], puff: [0.72, 0.9, 1.0], scrap: [1.0, 0.66, 0.28],
  bubbles: [0.62, 0.92, 1.0], chimes: [0.86, 0.62, 1.0], fireworks: [1.0, 0.46, 0.38],
};
const WARM = [1.0, 0.60, 0.27];
const BRASS = 0xd8a24a, WOOD = 0xb07c48, WOOD2 = 0x9a693a, CREAM = 0xf3e2c0;

function platform(b, { floats = true, top = WOOD, y = 0 } = {}) {
  for (let k = 0; k < 7; k++) b.add(S.box(), k % 2 ? top : WOOD2, { at: [-3.6 + k * 1.2, y + 2.1, 0], scale: [1.12, 0.36, 8.2] });
  for (const s of [-1, 1]) { b.add(S.box(), 0x7d8b9c, { at: [s * 4.12, y + 2.02, 0], scale: [0.34, 0.62, 8.6] }); b.add(S.box(), 0x7d8b9c, { at: [0, y + 2.02, s * 4.12], scale: [8.6, 0.62, 0.34] }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(S.oct(), BRASS, { at: [x * 4.12, y + 2.5, z * 4.12], scale: [0.24, 0.34, 0.24] });
  if (!floats) return b;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.add(S.ico(1), (x * z > 0) ? 0xff7a59 : 0xffd166, { at: [x * 2.2, y + 0.1, z * 2.2], scale: [1.55, 1.35, 1.55] });
    rod(b, [x * 2.2, y + 1.2, z * 2.2], [x * 2.9, y + 1.95, z * 2.9], 0.07, BRASS);
  }
  return b;
}

const MODELS = {
  lamp(b) {
    platform(b);
    b.add(S.cyl(8, 0.8), 0x8d99a8, { at: [0, 2.7, 0], scale: [1.25, 0.8, 1.25] });
    rod(b, [0, 2.8, 0], [0, 8.2, 0], 0.17, 0x6f7f92, { sides: 8 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; rod(b, [Math.cos(a) * 1.0, 2.4, Math.sin(a) * 1.0], [0, 4.6, 0], 0.06, BRASS); }
    b.add(S.ring(0.08, 6), BRASS, { at: [0, 8.2, 0], rot: [Math.PI / 2, 0, 0], scale: 0.95 }); b.add(S.ring(0.08, 6), BRASS, { at: [0, 10.4, 0], rot: [Math.PI / 2, 0, 0], scale: 0.95 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; rod(b, [Math.cos(a) * 0.95, 8.2, Math.sin(a) * 0.95], [Math.cos(a) * 0.95, 10.4, Math.sin(a) * 0.95], 0.045, BRASS); }
    b.add(S.cone(6), 0xd9644a, { at: [0, 11.1, 0], scale: [1.35, 1.3, 1.35] }); b.add(S.ball(8), BRASS, { at: [0, 11.85, 0], scale: 0.17 });
    b.add(S.ico(0), 0xffc878, { at: [0, 9.3, 0], scale: [0.66, 0.86, 0.66], glow: 3.6 });
  },
  deck(b) { platform(b, { top: 0xc08c56 }); for (const x of [-1, 1]) rod(b, [x * 4.1, 2.2, -4.1], [x * 4.1, 3.3, -4.1], 0.08, BRASS); },
  tap(b) {
    b.add(S.ring(0.05, 28, 6), 0x7d8b9c, { rot: [Math.PI / 2, 0, 0], scale: 9 }); b.add(S.ring(0.04, 28, 6), BRASS, { at: [0, 1.2, 0], rot: [Math.PI / 2, 0, 0], scale: 8.7 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a); rod(b, [x * 8.8, 0.4, z * 8.8], [x * 1.4, 0.4, z * 1.4], 0.13, 0x7d8b9c); b.add(S.ball(10), 0x9fdcff, { at: [x * 9.4, 0.2, z * 9.4], scale: [1.15, 1.5, 1.15], glow: 0.5, smooth: true }); b.add(S.cyl(8), BRASS, { at: [x * 9.4, 1.7, z * 9.4], scale: [0.4, 0.4, 0.4] }); b.add(S.ico(1), i % 2 ? 0xff7a59 : 0xffd166, { at: [x * 9.6, -2.6, z * 9.6], scale: 1.4 }); }
    b.add(S.cyl(10), 0x7d8b9c, { scale: [1.5, 1.6, 1.5] });
  },
  net(b) {
    platform(b);
    for (const x of [-1, 1]) { rod(b, [x * 3.7, 2.2, 0], [x * 3.7, 10.6, 0], 0.13, 0x6f7f92); b.add(S.oct(), BRASS, { at: [x * 3.7, 10.9, 0], scale: [0.24, 0.42, 0.24] }); }
    for (let i = 0; i <= 8; i++) { const y = 3.3 + i * 0.85, bow = Math.sin(i / 8 * Math.PI) * 0.7; b.add(S.box(), CREAM, { at: [0, y, bow], scale: [7.3, 0.05, 0.05], glow: 0.12 }); }
    for (let i = 0; i <= 9; i++) b.add(S.box(), CREAM, { at: [-3.6 + i * 0.8, 6.7, 0.42], scale: [0.05, 6.8, 0.05], glow: 0.12 });
    for (let i = 0; i < 26; i++) b.add(S.oct(), 0x8fd8ff, { at: [-3.4 + (i * 2.63) % 6.8, 3.4 + (i * 1.71) % 6.6, 0.55], scale: 0.13, glow: 2.4 });
    b.add(S.box(), 0x5f9fc0, { at: [0, 2.75, 0.8], scale: [7, 0.7, 1.3] });
  },
  digger(b) {
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; rod(b, [Math.cos(a) * 4.4, -2.4, Math.sin(a) * 4.4], [Math.cos(a) * 0.9, 6, Math.sin(a) * 0.9], 0.19, 0x6f7f92); b.add(S.cyl(6), 0x8d99a8, { at: [Math.cos(a) * 4.4, -2.2, Math.sin(a) * 4.4], scale: [0.75, 0.3, 0.75] }); }
    b.add(S.cyl(8), 0xd9644a, { at: [0, 6.4, 0], scale: [1.35, 1.7, 1.35] }); b.add(S.ring(0.1, 8), BRASS, { at: [0, 5.7, 0], rot: [Math.PI / 2, 0, 0], scale: 1.42 });
    b.add(S.cyl(8, 1.6), 0x7d8b9c, { at: [2.6, 1.4, 0], scale: [0.8, 1.6, 0.8] }); rod(b, [0.8, 5.4, 0], [2.5, 2.2, 0], 0.22, BRASS);
    b.add(S.oct(), 0x9dffc4, { at: [0, 7.7, 0], scale: [0.3, 0.5, 0.3], glow: 3 });
  },
  organ(b) {
    platform(b);
    b.add(S.box(), 0x8c4a5a, { at: [0, 3.3, 0], scale: [6.4, 1.9, 3.4] }); b.add(S.box(), BRASS, { at: [0, 4.35, 0], scale: [6.7, 0.24, 3.7] });
    [2.6, 3.6, 4.8, 6.0, 4.9, 3.7, 2.7].forEach((h, i) => { const x = -2.7 + i * 0.9; b.add(S.cyl(10), i % 2 ? 0xe9b95c : 0xf6d58a, { at: [x, 4.4 + h / 2, -0.4], scale: [0.36, h, 0.36], smooth: true }); b.add(S.ring(0.22, 12), 0xfff0c8, { at: [x, 4.4 + h, -0.4], rot: [Math.PI / 2, 0, 0], scale: 0.4 }); });
    for (let i = 0; i < 11; i++) b.add(S.box(), i % 3 ? 0xfff6e4 : 0x3a3346, { at: [-2.5 + i * 0.5, 3.9, 1.9], scale: [0.4, 0.14, 0.8], glow: 0.15 });
  },
  loom(b) {
    platform(b);
    for (const x of [-1, 1]) { rod(b, [x * 3.4, 2.2, 0], [x * 2.7, 10.2, 0], 0.17, WOOD2); }
    rod(b, [-3.3, 10.1, 0], [3.3, 10.1, 0], 0.2, WOOD); b.add(S.ring(0.06, 20), BRASS, { at: [0, 10.4, 0], scale: 1.1 });
    for (let i = 0; i < 9; i++) { const x = -2.4 + i * 0.6, h = 1.6 + Math.abs(i - 4) * 0.45; rod(b, [x, 10, 0], [x, 10 - (5.2 - h) * 0.5, 0], 0.02, CREAM); b.add(S.oct(), [0xc79bff, 0x9fd6ff, 0xffb3e2][i % 3], { at: [x, 8.6 - (5.2 - h) * 0.72, 0], scale: [0.24, 1.35, 0.24], glow: 1.1, sway: 0.5 }); }
    b.add(S.cyl(8, 0.7), 0x6d5a8c, { at: [0, 2.9, 0], scale: [2.2, 1.2, 1.5] });
  },
  press(b) {
    platform(b);
    b.add(S.cyl(10, 0.92), 0x46406a, { at: [0, 3.5, 0], scale: [2.6, 2.4, 2.6] }); b.add(S.ring(0.07, 20), BRASS, { at: [0, 4.6, 0], rot: [Math.PI / 2, 0, 0], scale: 2.5 });
    [[0, 0], [1.5, 0.35], [-1.5, 0.35], [0, 0.4, 1.4], [0, 0.4, -1.4]].forEach(([x, l, z = 0], i) => { b.add(S.cyl(8), [0xe8504a, 0xffc24a, 0x55b8ff, 0xff8ad0, 0x7fe08a][i], { at: [x, 6, z], scale: [0.5, 3.4, 0.5], rot: [z ? Math.sign(z) * l : 0, 0, x ? -Math.sign(x) * l : 0] }); });
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(S.oct(), 0xffe28a, { at: [Math.cos(a) * 2.62, 3.5, Math.sin(a) * 2.62], scale: [0.2, 0.42, 0.2], glow: 1.6 }); }
  },
};
const geos = {};
export const models = () => { for (const k in MODELS) model(k); return geos; };
const model = (k) => (geos[k] ||= (() => { const b = new Builder(); MODELS[k](b); return b.geometry(); })());

// Moving parts, turned by hand each frame.
function moving(kind) {
  if (kind === 'tap') { const b = new Builder(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(S.box(), CREAM, { at: [Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6], rot: [0.55, -a, 0], scale: [4.6, 0.12, 1.5] }); } const m = b.mesh({ double: true }); m.position.y = 1.4; return m; }
  if (kind === 'digger') { const b = new Builder(); b.add(S.cone(8), 0x9aa6b4, { at: [0, -1, 0], scale: [0.95, 2.6, 0.95], rot: [Math.PI, 0, 0] }); for (let i = 0; i < 5; i++) b.add(S.ring(0.12, 8), BRASS, { at: [0, -0.2 - i * 0.42, 0], rot: [Math.PI / 2 + 0.2, 0, i], scale: 0.9 - i * 0.15 }); rod(b, [0, 0, 0], [0, 5, 0], 0.2, 0x7d8b9c); return b.mesh(); }
  return null;
}
function parachute() {
  const b = new Builder(); b.add(new THREE.SphereGeometry(4.2, 10, 5, 0, 6.283, 0, 1.35), 0xff7a59, { at: [0, 11, 0], tint: (v) => (Math.floor(Math.atan2(v.z, v.x) * 5 / Math.PI + 10) % 2 ? 0xff7a59 : 0xfff0d8) });
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; rod(b, [Math.cos(a) * 4, 12, Math.sin(a) * 4], [0, 7.5, 0], 0.03, CREAM); }
  return b.mesh({ double: true });
}

export function createWorks(scene, sparks) {
  const shown = new Map(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const pop = (x) => { const c = 1.70158; return x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  // The little balloons that carry goods along the light.
  const bb = new Builder(); bb.add(S.ico(1), 0xffffff, { at: [0, 1.5, 0], scale: [0.95, 1.15, 0.95], glow: 0.55 }); const parcelBalloon = new THREE.InstancedMesh(bb.geometry(), skin(), 260);
  const bc = new Builder(); bc.add(S.box(), WOOD, { at: [0, -0.5, 0], scale: [0.75, 0.65, 0.75] }).add(S.box(), BRASS, { at: [0, -0.5, 0], scale: [0.79, 0.12, 0.79] }); for (const x of [-1, 1]) rod(bc, [x * 0.33, -0.2, 0], [x * 0.5, 0.7, 0], 0.03, CREAM); const parcelBox = new THREE.InstancedMesh(bc.geometry(), skin(), 260);
  parcelBalloon.setColorAt(0, new THREE.Color(1, 1, 1));
  for (const m of [parcelBalloon, parcelBox]) { m.frustumCulled = false; m.castShadow = true; scene.add(m); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), C = new THREE.Color();

  // Stars: a dark gem inside turning rings.
  const stars = STARS.map((s, i) => {
    const group = new THREE.Group(); group.position.copy(s.pos);
    const core = new Builder().add(S.ico(0), s.color, { scale: 6.4, glow: 1 }).add(S.ico(0), s.color, { scale: [3.2, 9.4, 3.2], glow: 1 }).add(S.ico(0), s.color, { scale: [9.4, 3.2, 3.2], glow: 1 }).add(S.ico(0), s.color, { scale: [3.2, 3.2, 9.4], glow: 1 }).mesh({ rough: 0.25, metal: 0.3, glow: 0 });
    group.add(core);
    const rings = [13.5, 17, 20.5].map((r, k) => {
      const b = new Builder(); b.add(S.ring(0.028, 72, 4), 0xd8a24a, { scale: r });
      for (let q = 0; q < 8 + k * 4; q++) { const a = q / (8 + k * 4) * 6.283; b.add(S.oct(), q % 4 ? BRASS : s.color, { at: [Math.cos(a) * r, Math.sin(a) * r, 0], scale: q % 4 ? 0.42 : 0.95, glow: q % 4 ? 0 : 1.6 }); }
      const m = b.mesh({ rough: 0.35, metal: 0.5, glow: 0.25 }); group.add(m); return m;
    });
    scene.add(group);
    return { s, group, core, rings, on: 0, color: lin(s.color), i };
  });

  return {
    stars,
    update(g, dt, glow, beams) {
      // Pieces and lamps, popping in and out as they are built and taken back.
      const live = new Set();
      const all = [...g.nodes.filter((n) => n.kind === 'lamp'), ...g.pieces];
      for (const p of all) {
        live.add(p);
        let o = shown.get(p);
        if (!o) {
          const mesh = new THREE.Mesh(model(p.kind), skin({ sway: p.kind === 'loom' ? 'leaf' : 'none', glow: 0 }));
          mesh.castShadow = mesh.receiveShadow = true; mesh.position.copy(p.pos);
          const part = moving(p.kind); if (part) mesh.add(part);
          const chute = p.kind === 'digger' && g.t - p.born < 5 ? parachute() : null; if (chute) mesh.add(chute);
          mesh.rotation.y = p.kind === 'digger' ? p.id : 0;
          scene.add(mesh); shown.set(p, o = { mesh, part, chute, lit: 0, spin: 0 });
        }
        const age = g.t - p.born;
        o.mesh.scale.setScalar(pop(Math.min(1, age * 1.9)));
        const bob = p.kind === 'digger' ? 0 : Math.sin(g.t * 0.55 + p.id) * 0.16;
        o.mesh.position.y = p.pos.y + bob;
        if (o.chute) { const k = Math.min(1, age / 3.2); o.mesh.position.y += (1 - k) * 60; if (k >= 1) { o.chute.scale.multiplyScalar(Math.exp(-3 * dt)); if (o.chute.scale.x < 0.05) { o.mesh.remove(o.chute); o.chute = null; } } }
        const on = p.kind === 'lamp' ? p.lit : p.powered || p.kind === 'deck';
        o.lit += ((on ? 1 : 0) - o.lit) * (1 - Math.exp(-4 * dt));
        o.mesh.material.userData.u.uLit.value = o.lit;
        const work = p.busy ? 1 : 0.06;
        o.spin += (work * o.lit - o.spin) * (1 - Math.exp(-2 * dt));
        if (p.kind === 'tap') { o.part.rotation.y += o.spin * 5 * dt; if (Math.random() < dt * 5 * o.spin) sparks.puff(w.copy(p.pos).setY(p.pos.y + 2), { n: 1, speed: 1, up: 6, size: 0.8, life: 1.4, color: GOOD_COLOR.puff, spread: 4, gain: 0.5 }); }
        if (p.kind === 'digger') { o.part.rotation.y += o.spin * 9 * dt; o.part.position.y = 0.6 + Math.sin(g.t * 5) * 0.4 * o.spin; if (Math.random() < dt * 9 * o.spin) sparks.puff(w.copy(p.pos).setY(p.pos.y - 1.4), { n: 1, speed: 5, up: 4, size: 0.35, life: 0.8, gravity: 11, color: GOOD_COLOR[p.makes], spread: 1, gain: 0.8 }); }
        if (p.kind === 'lamp') {
          v.copy(p.pos); v.y += 9.3 + bob;
          const f = o.lit * (0.95 + 0.05 * Math.sin(g.t * 5 + p.id));
          glow.add(v, 12, WARM, 0.26 * f); glow.add(v, 2.6, [1, 0.74, 0.42], 0.85 * f);
          if (!p.lit) glow.add(v, 1.2, [0.35, 0.45, 0.8], 0.25);
        } else if (MACHINES[p.kind]) {
          const c = GOOD_COLOR[p.makes];
          v.copy(p.pos); v.y += p.kind === 'tap' ? 0 : 7;
          glow.add(v, 9, c, 0.16 * o.lit * (0.4 + 0.6 * (p.busy ? 0.75 + 0.25 * Math.sin(g.t * 6) : 0.2)));
          // Finished goods wait on top, where you can count them.
          for (let k = 0; k < p.out; k++) { const a = g.t * 0.7 + k * 1.4, up = p.kind === 'tap' ? 4 : p.kind === 'digger' ? 9 : 12.5; glow.add(w.set(p.pos.x + Math.cos(a) * 1.9, p.pos.y + up, p.pos.z + Math.sin(a) * 1.9), 0.62, c, 1.0, p.makes === 'bubbles' ? BUBBLE : SOFT); }
          if (p.kind === 'organ' && p.busy && Math.random() < dt * 3) sparks.puff(w.set(p.pos.x + (Math.random() - 0.5) * 5, p.pos.y + 9.5, p.pos.z), { n: 1, speed: 0.6, up: 1.8, drag: 0.3, size: 0.35, life: 3, kind: BUBBLE, color: GOOD_COLOR.bubbles });
        }
      }
      for (const [p, o] of shown) if (!live.has(p)) { scene.remove(o.mesh); sparks.puff(p.pos, { n: 18, speed: 9, size: 0.6, color: [1, 0.8, 0.5] }); shown.delete(p); }

      // Beams between lights.
      for (const l of g.links) {
        const lampY = (n) => (n.kind === 'lamp' ? 9.3 : 0);
        v.copy(l.a.pos); v.y += lampY(l.a); w.copy(l.b.pos); w.y += lampY(l.b);
        const grow = Math.min(1, (g.t - l.born) / 0.7);
        beams.add(v, w, 1.4, [1.0, 0.60, 0.28], 0.8, grow, 0);
      }

      let n = 0;
      for (const p of g.parcels) {
        if (n >= 260) break;
        E.set(Math.sin(g.t * 2 + p.id) * 0.12, p.id, Math.cos(g.t * 1.7 + p.id) * 0.12);
        v.copy(p.pos); v.y += 7.6 + Math.sin(g.t * 2.2 + p.id) * 0.4;
        M.compose(v, Q.setFromEuler(E), one);
        parcelBalloon.setMatrixAt(n, M); parcelBox.setMatrixAt(n, M);
        const c = GOOD_COLOR[p.kind]; parcelBalloon.setColorAt(n, C.setRGB(c[0], c[1], c[2])); n++;
        w.copy(v); w.y += 1.5; glow.add(w, 2.6, c, 0.4);
      }
      parcelBalloon.count = parcelBox.count = n;
      parcelBalloon.instanceMatrix.needsUpdate = parcelBox.instanceMatrix.needsUpdate = true;
      if (parcelBalloon.instanceColor) parcelBalloon.instanceColor.needsUpdate = true;

      for (const s of stars) {
        const node = g.nodes.find((q) => q.star === s.i);
        s.on += ((node.lit ? 1 : 0) - s.on) * (1 - Math.exp(-1.1 * dt));
        const beat = 0.5 + 0.5 * Math.sin(g.t * 1.1 + s.i), wait = node.asked && !node.lit ? 1 : 0;
        s.core.material.userData.u.uLit.value = 0.05 + 0.10 * beat + wait * (0.18 + 0.12 * beat) + s.on * 3.2;
        s.core.rotation.y += dt * (0.12 + s.on * 0.5); s.core.rotation.x += dt * 0.05;
        s.rings.forEach((r, k) => { const q = 0.07 + s.on * 0.34 + wait * 0.1; r.rotation.x += dt * q * (k === 0 ? 1 : 0.3); r.rotation.y += dt * q * (k === 1 ? 1.2 : 0.4); r.rotation.z += dt * q * 0.2; r.material.userData.u.uLit.value = 0.25 + wait * 0.8 + s.on * 2.2; });
        const p = s.group.position;
        glow.add(p, 40, s.color, 0.10 + 0.07 * beat + wait * 0.14 + s.on * 0.9); glow.add(p, 13 + s.on * 8, s.color, 0.12 + wait * 0.2 + s.on * 1.5, s.on > 0.3 ? SPARK : SOFT);
        if (s.on > 0.02) { glow.add(p, 150, s.color, 0.20 * s.on); v.copy(p); v.y += 420 * s.on; w.copy(p); beams.add(w, v, 5, s.color, 0.34 * s.on, 1, 2); }
        // What it is asking for: a ring of empty lanterns that fill as gifts come.
        if (!node.lit && node.asked) {
          const wants = starWants(node), total = Object.values(wants).reduce((x, y) => x + y, 0); let q = 0;
          for (const k of Object.keys(wants)) for (let j = 0; j < wants[k]; j++, q++) {
            const a = q / total * 6.283 + g.t * 0.16, full = j < (node.got[k] || 0);
            v.set(p.x + Math.cos(a) * 26, p.y + Math.sin(g.t + q) * 0.8, p.z + Math.sin(a) * 26);
            glow.add(v, full ? 3.6 : 1.5, GOOD_COLOR[k], full ? 1.3 : 0.26, full ? SOFT : RING);
          }
        }
      }
    },
    remove(p) { shown.delete(p); },
  };
}

// The ghost of what you are about to build. It shows through everything, and
// stands out against bright cloud as well as dark sky.
export function createGhost(glowScene) {
  const mats = {}, group = new THREE.Group(); glowScene.add(group);
  const mk = (k) => (mats[k] ||= (() => {
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { ...U, uCol: { value: new THREE.Color() } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'out vec3 vW, vN; out float vZ; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: `precision highp float; in vec3 vW, vN; in float vZ; layout(location = 0) out vec4 o; uniform vec3 uCol; ${AIR}${VEIL}
        void main() { vec3 d = normalize(vW - uCam); float rim = pow(1.0 - abs(dot(d, normalize(vN))), 2.0); float scan = 0.9 + 0.1 * sin(vW.y * 5.0 - uTime * 5.0), top = 0.5 + 0.5 * vN.y;
          vec3 deep = uCol * uCol * uCol;
          o = vec4(mix(deep * (0.10 + 0.30 * top), uCol * 1.5, rim) * scan, (0.74 + 0.26 * rim) * (0.8 + 0.2 * veil(vW, vZ, 0.3))); }`,
    });
    const m = new THREE.Mesh(model(k), mat); m.frustumCulled = false; group.add(m); return m;
  })());
  return {
    update(plan, glow, beams, t) {
      for (const k in mats) mats[k].visible = false;
      if (!plan) return;
      const m = mk(plan.kind), good = plan.ok && (plan.kind !== 'lamp' || plan.linked), c = !plan.ok ? [1, 0.3, 0.3] : good ? [0.45, 1, 0.7] : [1, 0.75, 0.35];
      m.visible = true; m.position.copy(plan.pos); m.material.uniforms.uCol.value.setRGB(...c);
      const a = plan.pos.clone(); if (plan.kind === 'lamp') a.y += 9.3;
      const to = (n, col) => { const b = n.pos.clone(); if (n.kind === 'lamp') b.y += 9.3; beams.add(b, a, 0.9, col, 0.8, 1, 0); };
      if (plan.link && (plan.kind !== 'lamp' || plan.linked || plan.gap < 420)) to(plan.link, plan.kind === 'lamp' && !plan.linked ? [1, 0.3, 0.25] : [0.45, 1, 0.7]);
      for (const n of plan.reaches) to(n, [0.55, 0.85, 1]);
      glow.add(a, 5, c, plan.kind === 'lamp' ? 0.35 : 0);
    },
  };
}
