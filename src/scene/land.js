// The ground far below, and the islands that float above it.
import * as THREE from 'three';
import { Builder, S, skin, rod, lin } from '../render/build.js';
import { SOFT } from '../render/glow.js';
import { GUSTS, ISLANDS, SEAMS, RELICS, START, WRECK, groundHeight, isleEdge, isleSurface, rng } from '../sim/layout.js';

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

export function createGround(scene) {
  const size = 3800, seg = 270;
  let g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
  g = g.toNonIndexed(); g.computeVertexNormals();
  const q = g.attributes.position, n = g.attributes.normal, col = [], fx = [];
  const c = new THREE.Color();
  for (let i = 0; i < q.count; i += 3) {
    const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, x = q.getX(i), z = q.getZ(i);
    const patch = Math.sin(x * 0.013 + 2) * Math.cos(z * 0.011) * 0.5 + 0.5;
    c.set(0x2c5250).lerp(new THREE.Color(0x6c6a60), patch * 0.7).lerp(new THREE.Color(0x3f3a63), Math.max(0, Math.sin(x * 0.0071 - z * 0.0093 + 1)) * 0.45).lerp(new THREE.Color(0x2a3040), 1 - n.getY(i) * 0.98).lerp(new THREE.Color(0x8a7f6a), Math.max(0, (y + 50) / 60) * 0.5);
    for (let k = 0; k < 3; k++) { col.push(c.r, c.g, c.b); fx.push(0, 0); }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 2));
  const ground = new THREE.Mesh(g, skin({ rough: 1, rim: 0.4 }));
  ground.receiveShadow = true;
  scene.add(ground);

  const r = rng(31);
  const scatter = (geo, mat, count, place) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
    for (let i = 0; i < count; i++) { place(i, P, E, Sc); m.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), Sc)); }
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  // The first stretch of ground gets more to look at than the rest.
  const spot = (P, spread = 1000) => {
    const near = r() < 0.4, a = r() * 6.283, d = near ? 14 + r() * 130 : Math.sqrt(r()) * spread;
    P.set((near ? WRECK.x : 0) + Math.cos(a) * d, 0, (near ? WRECK.z : 0) + Math.sin(a) * d);
    P.y = groundHeight(P.x, P.z);
  };
  scatter(new Builder().add(S.ico(0), 0x565a58, { scale: [1, 0.8, 1], jag: 3 }).geometry(), skin({ rough: 1 }), 420, (i, P, E, s) => {
    let k = 0; do { spot(P); k = 0.5 + Math.pow(r(), 3) * 9; } while (Math.min(Math.hypot(P.x - START.x, P.z - START.z), Math.hypot(P.x - WRECK.x - 6, P.z - WRECK.z)) < 11 + k * 2.2); s.set(k, k * (0.6 + r() * 0.8), k); E.set(r(), r() * 6, r()); P.y -= k * 0.25;
  });
  // Stone fingers reaching for the clouds.
  const spire = new Builder();
  [[0, 0, 1, 26], [1.9, 0.6, 0.62, 16], [-1.4, 1.5, 0.5, 11]].forEach(([x, z, w, h], i) => spire.add(S.cone(6), i ? 0x4d5560 : 0x444c58, { at: [x * 2, h / 2 - 1, z * 2], scale: [w * 3.4, h, w * 3.4], rot: [0.05 * i, i, 0.09 * (i - 1)], jag: i + 1 }));
  scatter(spire.geometry(), skin({ rough: 1 }), 70, (i, P, E, s) => {
    const a = r() * 6.283, d = 130 + Math.sqrt(r()) * 900; P.set(Math.cos(a) * d, 0, Math.sin(a) * d); P.y = groundHeight(P.x, P.z) - 1;
    const k = 0.7 + r() * 1.9; s.set(k, k * (0.8 + r() * 0.9), k); E.set((r() - 0.5) * 0.16, r() * 6, (r() - 0.5) * 0.16);
  });
  // Lantern reeds: the only things that grow down here.
  const reed = (tip) => {
    const b = new Builder();
    [[0, 0, 2.6, 0], [0.5, 0.25, 1.9, 0.18], [-0.4, 0.35, 1.5, -0.2]].forEach(([x, z, h, t]) => {
      b.add(S.cyl(4, 0.5), 0x2f5a52, { at: [x + t * h * 0.5, h / 2, z], scale: [0.045, h, 0.045], rot: [0, 0, -t], sway: (v) => Math.pow(v.y / 2.6, 2) * 0.5 });
      b.add(S.oct(), tip, { at: [x + t * h, h + 0.12, z], scale: [0.13, 0.27, 0.13], glow: 1.9, sway: 0.5 });
    });
    return b.geometry();
  };
  const reedSpots = [];
  [0x5ff2d0, 0xff9bd2, 0x7fb8ff].forEach((tip) => scatter(reed(tip), skin({ sway: 'leaf' }), 420, (i, P, E, s) => {
    if (i % 7 === 0 || !reedSpots.length) { spot(P, 800); reedSpots.push(P.clone()); }
    const c0 = reedSpots[reedSpots.length - 1];
    P.set(c0.x + (r() - 0.5) * 11, 0, c0.z + (r() - 0.5) * 11); P.y = groundHeight(P.x, P.z) - 0.05;
    const k = 0.6 + r() * 1.1; s.set(k, k * (0.8 + r() * 0.6), k); E.set(0, r() * 6, 0);
  }));

  // Parasol trees: soft lit caps on tall stems, thick around where you wake.
  const parasol = (cap, under) => {
    const b = new Builder(), sw = (v) => Math.pow(Math.max(0, v.y) / 7, 2) * 0.5;
    b.add(S.cyl(6, 0.45), 0x3a4a5e, { at: [0, 3.2, 0], scale: [0.36, 6.6, 0.36], sway: sw });
    b.add(new THREE.SphereGeometry(1, 11, 4, 0, 6.283, 0, 1.32), cap, { at: [0, 5.6, 0], scale: [3.1, 1.75, 3.1], glow: 0.22, sway: sw });
    b.add(S.cone(11), under, { at: [0, 5.75, 0], scale: [2.9, 0.75, 2.9], glow: 0.95, sway: sw });
    for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add(S.oct(), 0xfff2d0, { at: [Math.cos(a) * (1.1 + (i % 3) * 0.6), 7.15 - (i % 3) * 0.32, Math.sin(a) * (1.1 + (i % 3) * 0.6)], scale: [0.22, 0.12, 0.22], glow: 1.2, sway: sw }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.add(S.oct(), under, { at: [Math.cos(a) * 2.7, 4.85 - (i % 3) * 0.3, Math.sin(a) * 2.7], scale: [0.05, 0.5 + (i % 3) * 0.25, 0.05], glow: 1.8, sway: 0.6 }); }
    return b.geometry();
  };
  [[0x6a4f9c, 0xff8fd0], [0x2f7c8c, 0x7dffe0], [0xb0563f, 0xffc27a]].forEach(([a, b], q) => scatter(parasol(a, b), skin({ sway: 'leaf', double: true }), 85, (i, P, E, s) => {
    do { if (i < 26) { const t = r() * 6.283, d = 15 + r() * 75; P.set(WRECK.x + Math.cos(t) * d, 0, WRECK.z + Math.sin(t) * d); } else spot(P, 900); } while (Math.min(Math.hypot(P.x - START.x, P.z - START.z), Math.hypot(P.x - WRECK.x - 8, P.z - WRECK.z)) < 13);
    P.y = groundHeight(P.x, P.z) - 0.2; const k = 0.35 + Math.pow(r(), 1.6) * 1.75; s.set(k, k * (0.85 + r() * 0.5), k); E.set((r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2);
  }));
  // Low tufts, so the ground is not bare underfoot.
  const tuft = new Builder(); for (let i = 0; i < 6; i++) { const a = i * 1.05; tuft.add(S.cone(3), i % 2 ? 0x3f8478 : 0x5b9c86, { at: [Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16], scale: [0.07, 0.7 + (i % 3) * 0.22, 0.07], rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45], sway: (v) => v.y * 0.25 }); }
  scatter(tuft.geometry(), skin({ sway: 'leaf' }), 1500, (i, P, E, s) => { const t = r() * 6.283, d = Math.pow(r(), 0.7) * 120; P.set(WRECK.x + Math.cos(t) * d, 0, WRECK.z + Math.sin(t) * d); P.y = groundHeight(P.x, P.z) - 0.06; const k = 0.7 + r() * 1.3; s.set(k, k, k); E.set(0, r() * 6, 0); });

  // Seams: green ones hold glow sand, amber ones hold scrap.
  const seams = SEAMS.map((m, i) => {
    const b = new Builder(), color = m.kind === 'sand' ? 0x7dffb0 : 0xffb45e;
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4, d = 1.5 + Math.sqrt(k) * 1.9, h = 1.1 + ((k * 37 + i * 11) % 10) * 0.24;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      b.add(S.oct(), color, { at: [x, groundHeight(m.pos.x + x, m.pos.z + z) - m.pos.y + h * 0.35, z], scale: [0.42, h, 0.42], rot: [Math.cos(a) * 0.35, a, Math.sin(a) * 0.35], glow: 1.5 });
    }
    const mesh = b.mesh(); mesh.position.copy(m.pos); scene.add(mesh);
    return { ...m, color: lin(color) };
  });

  // What is left of an older camp, near the spring boots.
  const ruin = new Builder(), at = RELICS[0].pos;
  for (let i = 0; i < 7; i++) { const a = i * 0.9, h = [5, 3.4, 6.4, 1.6, 4.2, 6, 2.4][i]; ruin.add(S.cyl(6, 0.86), 0x8d8a86, { at: [Math.cos(a) * 9, h / 2 - 1.6, Math.sin(a) * 9], scale: [0.95, h, 0.95], rot: [0.03 * i, a, 0.05 * (i % 3 - 1)], jag: 0.2 + i }); }
  ruin.add(S.box(), 0x8d8a86, { at: [9, 4.7, 3.6], scale: [2, 1, 8.8], rot: [0, 0.42, 0.04] });
  const rm = ruin.mesh(); rm.position.copy(at); scene.add(rm);

  const V = new THREE.Vector3();
  return {
    update(g2, glow) {
      for (const m of seams) {
        const pulse = 0.75 + 0.25 * Math.sin(g2.t * 1.4 + m.pos.x);
        glow.add(V.copy(m.pos).setY(m.pos.y + 1.5), 13, m.color, 0.32 * pulse);
      }
      for (const u of GUSTS) glow.add(V.set(u.x, u.base + 2, u.z), 26, [0.25, 0.7, 1], 0.42);
    },
  };
}

const LEAVES = [[0xff8f6b, 0xffc06b], [0x4fc3a1, 0x9be8b0], [0xb78cff, 0xffa3d7], [0xffd36b, 0xff9f5a], [0x5aa7e8, 0x9fe0ff], [0xff7f9c, 0xffc2b0]];
const GRASS = [0x5fa884, 0x74a86a, 0x6f86b8, 0x9aa35c, 0x4e9c9a, 0xb08a72];

export function createIslands(scene) {
  for (const isle of ISLANDS) {
    const r = rng(isle.seed + 1), kind = isle.home ? 3 : Math.floor(r() * LEAVES.length), grass = isle.home ? 0x6fae7d : GRASS[kind];
    const b = new Builder(), R = isle.size;
    // The body: rings of the same surface your feet use, top and underside.
    const A = 34, ks = [0, 0.16, 0.34, 0.52, 0.68, 0.8, 0.9, 0.97, 1.0];
    const V = (k, i, low) => {
      const a = (i / A) * Math.PI * 2, e = isleEdge(isle, a) * Math.min(k, 0.999);
      const x = Math.cos(a) * e, z = Math.sin(a) * e, s = isleSurface(isle, isle.pos.x + x, isle.pos.z + z);
      let y = (low ? s.bottom : s.top) - isle.pos.y;
      if (low) y -= Math.abs(Math.sin(a * 5 + isle.seed) * Math.cos(k * 9 + isle.seed)) * R * 0.17 * (1 - k * 0.6);
      return [x, y, z];
    };
    const pos = [];
    const face = (p, q, s) => pos.push(...p, ...q, ...s);
    for (let j = 0; j < ks.length - 1; j++) for (let i = 0; i < A; i++) {
      const a0 = V(ks[j], i, 0), a1 = V(ks[j], i + 1, 0), b0 = V(ks[j + 1], i, 0), b1 = V(ks[j + 1], i + 1, 0);
      if (j) face(a0, a1, b0); face(a1, b1, b0);
      const c0 = V(ks[j], i, 1), c1 = V(ks[j], i + 1, 1), d0 = V(ks[j + 1], i, 1), d1 = V(ks[j + 1], i + 1, 1);
      if (j) face(c0, d0, c1); face(c1, d0, d1);
      if (j === ks.length - 2) { face(b0, b1, d0); face(b1, d1, d0); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    b.add(geo, 0x7a6d78, { tint: (v, n) => (n.y > 0.55 && v.y > -4 ? mix(grass, 0xe8d9a0, (Math.sin(v.x * 0.31) * Math.cos(v.z * 0.27) + 0.4) * 0.3) : mix(0x8d7a78, 0x4a4560, -v.y / (R * 1.1) + Math.sin(v.y * 1.3) * 0.12)) });
    const put = (min, max) => { const a = r() * 6.283, d = R * (min + r() * (max - min)), x = Math.cos(a) * d, z = Math.sin(a) * d; const s = isleSurface(isle, isle.pos.x + x, isle.pos.z + z); return s ? [x, s.top - isle.pos.y, z] : [0, 0, 0]; };
    const trees = Math.round(R * (isle.home ? 0.32 : 0.42));
    for (let t = 0; t < trees; t++) {
      const [x, y, z] = put(isle.home ? 0.5 : 0.25, 0.8), h = 3 + r() * 5.5, lean = (r() - 0.5) * 0.3, pal = LEAVES[kind];
      b.add(S.cyl(5, 0.55), 0x6b5148, { at: [x + lean * h * 0.4, y + h * 0.42, z], scale: [0.34, h, 0.34], rot: [0, r() * 6, -lean] });
      const top = (v) => 0.25 + 0.5 * Math.max(0, (v.y - y) / 11);
      if (t % 3 === 2) for (let k = 0; k < 3; k++) b.add(S.cone(6), mix(pal[0], pal[1], k / 2), { at: [x + lean * h, y + h * (0.75 + k * 0.3), z], scale: [2.2 - k * 0.55, h * 0.55, 2.2 - k * 0.55], rot: [0, k + t, 0], sway: top });
      else for (let k = 0; k < 3; k++) b.add(S.ico(0), mix(pal[0], pal[1], r()), { at: [x + lean * h + (r() - 0.5) * 2, y + h + k * 0.9 + (r() - 0.5), z + (r() - 0.5) * 2], scale: [1.7 + r(), 1.2 + r() * 0.7, 1.7 + r()], rot: [r() * 3, r() * 3, 0], sway: top });
    }
    for (let t = 0; t < R * 1.8; t++) { const [x, y, z] = put(0.1, 0.92), h = 0.5 + r() * 0.8; b.add(S.cone(3), mix(grass, 0xf2f0b0, r() * 0.6), { at: [x, y + h / 2 - 0.05, z], scale: [0.16, h, 0.16], rot: [(r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5], sway: 0.22 }); }
    for (let t = 0; t < R * 0.5; t++) { const [x, y, z] = put(0.15, 0.88); b.add(S.oct(), LEAVES[(kind + 2) % 6][t % 2], { at: [x, y + 0.5, z], scale: [0.16, 0.22, 0.16], glow: 1.1, sway: 0.2 }); }
    for (let t = 0; t < R * 0.22; t++) { const [x, y, z] = put(0.2, 0.95), k = 0.5 + r() * 1.5; b.add(S.ico(0), 0x8a8088, { at: [x, y, z], scale: [k, k * 0.7, k], rot: [r(), r() * 6, r()], jag: t + 1 }); }
    // Crystals hang where the rock is thinnest, and glow a little.
    const gem = LEAVES[(kind + 3) % 6][0];
    for (let t = 0; t < 4 + R * 0.2; t++) {
      const a = r() * 6.283, k = 0.2 + r() * 0.6, e = isleEdge(isle, a) * k, x = Math.cos(a) * e, z = Math.sin(a) * e;
      const y = isleSurface(isle, isle.pos.x + x, isle.pos.z + z).bottom - isle.pos.y, h = 1.6 + r() * 3.6;
      b.add(S.oct(), gem, { at: [x, y - h * 0.35, z], scale: [0.5, h, 0.5], rot: [(r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6], glow: 1.4 });
    }
    // Some have an arch left by whoever lived here before.
    if (!isle.home && r() < 0.42 && R > 15) {
      const a0 = r() * 6;
      for (let k = 0; k <= 9; k++) { if (k === 7) continue; const a = (k / 9) * Math.PI; b.add(S.box(), 0xb9ada6, { at: [Math.cos(a) * 5.2 * Math.cos(a0), Math.sin(a) * 7.2 + 0.4, Math.cos(a) * 5.2 * Math.sin(a0)], scale: [1.5, 2.1, 1.7], rot: [0, -a0, 0], jag: 0 }); }
    }
    const m = b.mesh({ sway: 'leaf' }); m.position.copy(isle.pos); scene.add(m);
  }
}

// The Hearth: the last light. A brazier on a tall stone, on the home island.
export function createHearth(scene, pos) {
  const b = new Builder(), base = -12;
  b.add(S.cyl(8, 0.9), 0x9b9098, { at: [0, base + 0.5, 0], scale: [4.6, 1.2, 4.6] });
  b.add(S.cyl(8, 0.9), 0xb3a8a8, { at: [0, base + 1.5, 0], scale: [3.5, 1, 3.5] });
  b.add(S.cyl(6, 0.62), 0xa79ca2, { at: [0, base + 5.6, 0], scale: [1.7, 7.4, 1.7] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; rod(b, [Math.cos(a) * 1.0, base + 9, Math.sin(a) * 1.0], [Math.cos(a) * 2.5, base + 12.6, Math.sin(a) * 2.5], 0.16, 0xd8a24a, {}); b.add(S.oct(), 0xffd890, { at: [Math.cos(a) * 2.55, base + 12.9, Math.sin(a) * 2.55], scale: [0.2, 0.42, 0.2], glow: 2 }); }
  b.add(S.ring(0.09, 24), 0xd8a24a, { at: [0, base + 11, 0], rot: [Math.PI / 2, 0, 0], scale: 1.95 });
  b.add(S.ico(1), 0xffc46b, { at: [0, base + 11.6, 0], scale: [1.35, 1.6, 1.35], glow: 5 });
  const m = b.mesh({ rough: 0.6 }); m.position.copy(pos); scene.add(m);
  const v = new THREE.Vector3();
  return { update(g, glow) { const f = 0.92 + 0.08 * Math.sin(g.t * 7) * Math.sin(g.t * 4.3); glow.add(v.copy(pos).setY(pos.y - 0.2), 26, [1, 0.56, 0.22], 1.0 * f, SOFT); glow.add(v, 5, [1, 0.8, 0.5], 1.9 * f, SOFT); } };
}
