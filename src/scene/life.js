// Everything alive or loose in the sky.
import * as THREE from 'three';
import { Builder, S, rod, skin, lin } from '../render/build.js';
import { RING, SOFT, SPARK } from '../render/glow.js';
import { U } from '../render/uniforms.js';
import { AIR, VEIL } from '../render/glsl.js';
import { GUSTS, RIVERS, RELICS } from '../sim/layout.js';
import { GUST, EEL, FRIEND } from '../sim/config.js';

const TINTS = [0x9b8cff, 0xff9bd2, 0x7fe3c0, 0xffd089, 0x8fcbff];

function octopus(color) {
  const b = new Builder(), dark = new THREE.Color(color).multiplyScalar(0.7);
  b.add(S.ico(1), color, { scale: [6, 4.5, 6], glow: 0.32, tint: (v) => (v.y < -0.8 ? dark : null) });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 2 + (i % 3) * 1.3; b.add(S.ico(0), 0xffffff, { at: [Math.cos(a) * r, 4.4 - r * r * 0.095, Math.sin(a) * r * 0.9 - 0.6], scale: [0.42, 0.2, 0.42], glow: 1.1 }); }
  for (const s of [-1, 1]) {
    b.add(S.ball(12), 0x10131a, { at: [s * 2.5, 0.5, 5.0], scale: [1.15, 1.4, 0.7], smooth: true }); b.add(S.ball(6), 0xffffff, { at: [s * 2.5 + 0.35, 1.05, 5.6], scale: 0.32, glow: 2 });
  }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.283; const len = 8 + (i * 37 % 10) * 0.35;
    for (let k = 0; k < 6; k++) { const r = 1.0 * (1 - k / 6.6); b.add(S.cyl(6, 0.86), k % 2 ? color : dark, { at: [Math.cos(a) * (3.3 - k * 0.12), -2.3 - (k + 0.5) * len / 6, Math.sin(a) * (3.3 - k * 0.12)], scale: [r, len / 5.6, r], glow: 0.25 + k * 0.16, sway: (v) => Math.max(0, (-1.9 - v.y) / 10) }); }
  }
  return b.geometry();
}
function ray(color) {
  const b = new Builder(), pale = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45);
  const tri = (p, c, g) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); t.computeVertexNormals(); b.add(t, c, { glow: g, sway: (v) => Math.min(1, Math.abs(v.x) / 7) }); };
  for (const s of [-1, 1]) {
    const P = [[0, 0.7, 3.2], [2.6, 0.35, 1.9], [5, 0.1, 0.2], [7.4, 0, -1.6], [4.2, 0, -1.9], [1.7, 0.2, -2.7], [0, 0.5, -3]].map(([x, y, z]) => [x * s, y, z]);
    const f = (a, c, d, col, g = 0.22) => (s > 0 ? tri([...P[a], ...P[d], ...P[c]], col, g) : tri([...P[a], ...P[c], ...P[d]], col, g));
    f(0, 1, 5, color); f(0, 5, 6, color); f(1, 2, 4, color); f(1, 4, 5, color); f(2, 3, 4, pale, 0.7);
    b.add(S.oct(), 0x10131a, { at: [s * 1.1, 0.75, 2.3], scale: 0.24 });
  }
  b.add(S.cone(4), pale, { at: [0, 0.4, -6.2], rot: [-Math.PI / 2, 0, 0], scale: [0.3, 6.6, 0.3], glow: 0.5 });
  return b.geometry();
}

// The bag of scrap a friend carries once your own hands are full.
function bag() {
  const b = new Builder(), gold = [0xffc26b, 0xd8a24a, 0x9aa6b4];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.85 : 0; b.add(i % 2 ? S.box() : S.oct(), gold[i % 3], { at: [Math.cos(a) * r, (i % 3) * 0.55 - 0.5, Math.sin(a) * r], rot: [a, a * 2, 0], scale: 0.72, glow: 0.55 }); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, c = Math.cos(a), s = Math.sin(a); rod(b, [0, -1.7, 0], [c * 1.7, -0.3, s * 1.7], 0.06, 0xf3e2c0); rod(b, [c * 1.7, -0.3, s * 1.7], [c * 0.9, 1.5, s * 0.9], 0.06, 0xf3e2c0); rod(b, [c * 0.9, 1.5, s * 0.9], [0, 3.4, 0], 0.05, 0xf3e2c0); }
  b.add(S.ring(0.07, 14), 0xd9644a, { at: [0, 1.5, 0], rot: [Math.PI / 2, 0, 0], scale: 0.95 });
  return b.geometry();
}

export function createCreatures(scene) {
  const shown = new Map(), v = new THREE.Vector3(), geo = {}, sack = bag();
  return {
    update(g, dt, glow) {
      let extra = g.scrap - g.stats.cargo;
      for (const c of g.creatures) {
        let m = shown.get(c);
        if (!m) {
          const k = c.kind + c.tint, col = TINTS[(c.tint + (c.kind === 'ray' ? 2 : 0)) % 5];
          geo[k] ||= c.kind === 'ray' ? ray(col) : octopus(col);
          m = new THREE.Mesh(geo[k], skin({ sway: c.kind === 'ray' ? 'flap' : 'trail', phase: c.seed, beat: 1.8 + (c.seed % 1) * 0.6, double: c.kind === 'ray', rough: 0.5 }));
          m.castShadow = true; m.userData.color = lin(col); m.scale.setScalar(c.kind === 'ray' ? 0.8 : 0.55 + (c.seed % 1) * 0.4); shown.set(c, m); scene.add(m);
        }
        m.position.copy(c.pos); m.position.y += Math.sin(g.t * 0.8 + c.seed) * 0.9;
        const flat = Math.hypot(c.vel.x, c.vel.z);
        m.rotation.set(c.kind === 'ray' ? -Math.atan2(c.vel.y, flat + 2) : Math.min(0.5, flat * 0.03), c.yaw, c.kind === 'ray' ? -(c.turn || 0) * 0.6 : 0, 'YXZ');
        m.material.userData.u.uLit.value = 1 + (c.friend ? 0.25 : 0) + c.bond * 0.45;
        if (c.friend) {
          const load = Math.max(0, Math.min(1, extra / FRIEND.cargo)); extra -= FRIEND.cargo;
          let s = m.userData.sack; if (!s) { s = m.userData.sack = new THREE.Mesh(sack, skin({ rough: 0.6 })); s.position.y = c.kind === 'ray' ? -4.4 : -11.5; s.scale.setScalar(0.001); m.add(s); }
          const want = load ? (0.75 + 0.55 * load) / m.scale.x : 0.001; s.scale.setScalar(s.scale.x + (want - s.scale.x) * (1 - Math.exp(-6 * dt)));
          s.visible = s.scale.x > 0.05; s.rotation.set(Math.sin(g.t * 1.1 + c.seed) * 0.16, 0, Math.cos(g.t * 0.9 + c.seed) * 0.16);
        }
        glow.add(m.position, 11 * m.scale.x + 3, m.userData.color, (c.friend ? 0.16 : 0.13) + c.bond * 0.10);
        if (!c.friend && c.bond > 0.03) glow.add(v.copy(m.position).setY(m.position.y + 7), 1.1 + c.bond * 1.8, [1, 0.55, 0.7], 0.5 + c.bond, SPARK);
      }
    },
  };
}

// The Gloomeels: long, plated, and shy of the light.
export function createEels(scene) {
  const N = 26, eels = [], v = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = new THREE.Vector3(), C = new THREE.Color();
  const plate = new Builder().add(S.dod(), 0x39405c, { scale: [1, 1, 0.8], glow: 0.05 }).add(S.cone(4), 0x59628a, { at: [0, 1.25, -0.2], scale: [0.22, 1.3, 0.75], rot: [-0.5, 0, 0], glow: 0.25 }).add(S.oct(), 0xffffff, { at: [0.98, 0, 0], scale: 0.13, glow: 1.6 }).add(S.oct(), 0xffffff, { at: [-0.98, 0, 0], scale: 0.13, glow: 1.6 }).geometry();
  const head = new Builder().add(S.ico(1), 0x39405c, { scale: [2.7, 2.1, 4.2] }).add(S.cone(5), 0x4a5278, { at: [0, -0.9, 2.6], scale: [1.9, 4, 0.9], rot: [Math.PI / 2 + 0.12, 0, 0] });
  for (const s of [-1, 1]) { head.add(S.ball(10), 0xffffff, { at: [s * 1.75, 0.75, 1.9], scale: 0.62, glow: 3.4, smooth: true }); head.add(S.cone(4), 0x59628a, { at: [s * 1.5, 2.1, -1.6], scale: [0.35, 3.2, 0.5], rot: [-0.9, 0, -s * 0.35], glow: 0.3 }); for (let i = 0; i < 4; i++) head.add(S.cone(4), 0xe8ecff, { at: [s * (0.5 + i * 0.32), -0.9, 4 - i * 0.7], scale: [0.13, 0.85, 0.13], rot: [Math.PI, 0, 0] }); }
  const hg = head.geometry();
  return {
    update(g, dt, glow) {
      g.eels.forEach((e, i) => {
        let o = eels[i];
        if (!o || o.e !== e) { if (o) scene.remove(o.body, o.head); o = eels[i] = { e, body: new THREE.InstancedMesh(plate, skin({ rough: 0.4 }), N), head: new THREE.Mesh(hg, skin({ rough: 0.4 })), trail: Array.from({ length: N }, (_, k) => e.pos.clone().add(new THREE.Vector3(0, 0, -k * 2.8))), soft: 0 }; o.body.frustumCulled = false; o.head.castShadow = o.body.castShadow = true; scene.add(o.body, o.head); }
        o.soft += ((e.gentle ? 1 : 0) - o.soft) * Math.min(1, dt * 0.6);
        const mad = e.mood === 'hunt';
        C.setRGB(1, mad ? 0.18 : 0.42, mad ? 0.12 : 0.2).lerp(new THREE.Color(0.3, 1, 0.8), o.soft);
        for (const m of [o.head, o.body]) { m.material.userData.u.uTint.value.copy(C); m.material.userData.u.uLit.value = 1 + o.soft * 1.3 + (mad ? 0.8 : 0); }
        o.head.position.copy(e.pos); o.head.position.y += Math.sin(g.t * 1.4) * 0.8;
        if (e.vel.lengthSq() > 0.1) o.head.lookAt(v.copy(o.head.position).add(e.vel));
        let prev = o.head.position;
        o.trail.forEach((p, k) => {
          const gap = k ? 2.3 : 3.6; v.copy(p).sub(prev); const d = v.length() || 1; if (d > gap) p.copy(prev).addScaledVector(v, gap / d);
          const s = 2.05 * Math.sin(Math.min(1, (k + 3) / 8) * 1.57) * (1 - Math.pow(k / N, 2.2) * 0.86), wig = Math.sin(g.t * 2.6 - k * 0.42) * 0.5;
          Q.setFromUnitVectors(v.set(0, 0, 1), one.copy(prev).sub(p).normalize()); one.set(s * 1.12, s * 1.06, 1.95);
          v.copy(p); v.x += wig * Math.cos(k * 0.2); v.y += wig * 0.5; M.compose(v, Q, one); o.body.setMatrixAt(k, M);
          if (k % 4 === 0) glow.add(v, 5, [C.r, C.g, C.b], 0.10 + o.soft * 0.2);
          prev = p;
        });
        o.body.instanceMatrix.needsUpdate = true;
        glow.add(o.head.position, 10, [C.r, C.g, C.b], 0.3 + (mad ? 0.35 : 0) + o.soft * 0.2);
      });
    },
  };
}

// Something very large lives under the clouds. She surfaces when she likes,
// and comes all the way up when it is morning.
export function createWhale(scene) {
  const b = new Builder(), L = 96, seg = 20, A = 12, pos = [], ring = (k) => { const z = 34 - k * L * 0.86, w = Math.pow(Math.sin(Math.min(1, k * 1.05 + 0.06) * Math.PI), 0.62) * 15 * (1 - k * 0.42) + 0.5; return [z, w]; };
  const P = (i, j) => { const [z, w] = ring(i / seg), a = j / A * 6.283; const y = Math.sin(a) * w * (Math.sin(a) < 0 ? 0.72 : 0.82); return [Math.cos(a) * w, y, z]; };
  for (let i = 0; i < seg; i++) for (let j = 0; j < A; j++) pos.push(...P(i, j), ...P(i, j + 1), ...P(i + 1, j), ...P(i, j + 1), ...P(i + 1, j + 1), ...P(i + 1, j));
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.computeVertexNormals();
  b.add(body, 0x4a6fa8, { tint: (v, n) => (n.y < -0.25 ? new THREE.Color(0xdfe9f5).lerp(new THREE.Color(0x8fb0d8), (Math.sin(v.x * 1.5) + 1) * 0.35) : new THREE.Color(0x3f5f9c).lerp(new THREE.Color(0x6f8fd0), Math.max(0, n.y) * 0.5)), glow: 0.10 });
  for (let i = 0; i < 90; i++) { const k = 0.08 + (i * 0.618 % 1) * 0.72, a = 0.25 + (i * 0.381 % 1) * 2.6, [z, w] = ring(k); b.add(S.oct(), i % 3 ? 0xbfe6ff : 0xffe6b0, { at: [Math.cos(a) * w * 1.0, Math.sin(a) * w * 0.82, z], scale: 0.32 + (i % 5) * 0.09, glow: 3 }); }
  for (const s of [-1, 1]) {
    const tri = (p, sw) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? p : [p[0], p[1], p[2], p[6], p[7], p[8], p[3], p[4], p[5]].map((x, i) => (i % 3 ? x : -x)), 3)); t.computeVertexNormals(); b.add(t, 0x4f74b4, { glow: 0.12, sway: sw }); };
    tri([11, -4, 16, 34, -10, -2, 10, -4, 4], (v) => (Math.abs(v.x) - 10) / 24); tri([10, -4, 4, 34, -10, -2, 22, -8, -6], (v) => (Math.abs(v.x) - 10) / 24);
    tri([0, 0.5, -44, 22, 2, -62, 3, 0.5, -54], 0.2);
    b.add(S.ball(10), 0x0c1018, { at: [s * 13.1, -1.5, 20], scale: [0.9, 1.3, 1.6], smooth: true }); b.add(S.ball(6), 0xffffff, { at: [s * 13.8, -0.9, 20.7], scale: 0.4, glow: 3 });
  }
  const m = b.mesh({ sway: 'swim', double: true, rough: 0.5 }); m.frustumCulled = false; scene.add(m);
  const at = new THREE.Vector3(), next = new THREE.Vector3(), v = new THREE.Vector3(), mid = new THREE.Vector3(); let rise = 0;
  const path = (t, y, out) => { const a = t * 0.021 + 2.2, r = 520 + Math.sin(t * 0.013) * 170; out.set(Math.cos(a) * r, 60 + Math.max(-20, Math.sin(t * 0.075) * 130), Math.sin(a) * r); return out; };
  return {
    get pos() { return m.position; },
    update(g, dt, glow, cam) {
      rise += ((g.won ? 1 : 0) - rise) * Math.min(1, dt * 0.12);
      path(g.t, 0, at); path(g.t + 0.5, 0, next);
      if (rise > 0.001) { mid.lerp(g.pos, mid.lengthSq() ? 1 - Math.exp(-0.4 * dt) : 1); const a = g.t * 0.06, f = (q, o) => o.lerp(v.set(mid.x + Math.cos(q) * 150, mid.y - 18 + Math.sin(q * 1.7) * 26, mid.z + Math.sin(q) * 150), rise); f(a, at); f(a + 0.03, next); }
      m.position.copy(at); m.lookAt(next);
      glow.add(m.position, 60, [0.35, 0.6, 1], 0.10 + rise * 0.16);
    },
  };
}

// Tiny bright fish that turn together.
export function createFish(scene) {
  const N = 210, b = new Builder().add(S.oct(), 0xffffff, { scale: [0.12, 0.34, 0.8], glow: 0.7 }).add(S.cone(3), 0xffffff, { at: [0, 0, -1.0], rot: [Math.PI / 2, 0, 0], scale: [0.06, 0.6, 0.34], glow: 0.5 }).geometry();
  const m = new THREE.InstancedMesh(b, skin(), N), M = new THREE.Matrix4(), d = new THREE.Object3D(), a = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < N; i++) m.setColorAt(i, c.setHSL([0.5, 0.95, 0.11][i % 3], 0.8, 0.68)); m.frustumCulled = false; scene.add(m);
  const mids = [[60, 268, -90], [320, 330, -220], [-200, 330, 120]];
  const at = (i, t, o) => { const s = i % 3, h = mids[s], q = t * 0.34 + (i / N) * 2.2 + s * 2, r = 30 + Math.sin(i * 12.9) * 7; return o.set(h[0] + Math.cos(q) * r + Math.sin(t * 0.09 + s) * 70, h[1] + Math.sin(q * 2.1 + i) * 5 + Math.cos(i * 7.7) * 6, h[2] + Math.sin(q) * r + Math.cos(t * 0.07 + s) * 70); };
  return { update(g) { for (let i = 0; i < N; i++) { at(i, g.t, d.position); d.lookAt(at(i, g.t + 0.12, a)); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; } };
}

export function createLoose(scene, glowScene) {
  // Scrap: four kinds of bright broken thing.
  const G = 0xf0b04c, shapes = [
    (b) => { b.add(S.ring(0.3, 8, 5), G, { scale: 0.62, glow: 0.5 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(S.box(), G, { at: [Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0], rot: [0, 0, a], scale: [0.3, 0.24, 0.3], glow: 0.5 }); } },
    (b) => { b.add(S.box(), 0xc98a4a, { scale: [1.7, 0.16, 0.42], glow: 0.25 }).add(S.box(), G, { at: [0.5, 0.1, 0], scale: [0.16, 0.12, 0.5], glow: 0.7 }); },
    (b) => { b.add(S.cyl(7), 0xd9945a, { scale: [0.4, 1.1, 0.4], rot: [0.5, 0, 0.6], glow: 0.35 }).add(S.ring(0.2, 9), G, { rot: [0.5, 1.2, 0.6], scale: 0.46, glow: 0.8 }); },
    (b) => { b.add(S.dod(), 0xf6c86a, { scale: 0.62, glow: 0.4, jag: 2 }); },
  ].map((f) => { const b = new Builder(); f(b); const m = new THREE.InstancedMesh(b.geometry(), skin({ metal: 0.45, rough: 0.35 }), 90); m.frustumCulled = false; scene.add(m); return m; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Z = new THREE.Vector3();

  const relics = RELICS.map((r) => {
    const b = new Builder().add(S.oct(), 0xffe2a0, { scale: [0.75, 1.1, 0.75], glow: 2.2 }).add(S.ring(0.07, 24), 0xd8a24a, { scale: 1.5 }).add(S.ring(0.07, 24), 0xd8a24a, { scale: 1.25, rot: [0, Math.PI / 2, 0] });
    const m = b.mesh({ metal: 0.4, rough: 0.3 }); m.position.copy(r.pos); scene.add(m); return { r, m };
  });

  // Gusts: thousands of motes climbing in a loose spiral.
  const n = 420, at = new Float32Array(GUSTS.length * n * 4), base = new Float32Array(GUSTS.length * n * 3);
  GUSTS.forEach((u, i) => { for (let k = 0; k < n; k++) { const o = i * n + k; base.set([u.x, u.base, u.z], o * 3); at.set([Math.random(), Math.random() * 6.283, Math.random(), u.top - u.base], o * 4); } });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(base, 3)); gg.setAttribute('aS', new THREE.BufferAttribute(at, 4));
  const pointMat = (vs, fs) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uSize: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: `precision highp float; layout(location = 0) out vec4 o; in vec3 vW; in float vZ; in vec4 vC; ${AIR}${VEIL} ${fs}` });
  const gust = new THREE.Points(gg, pointMat(/* glsl */`
    in vec4 aS; out vec3 vW; out float vZ; out vec4 vC; uniform float uTime; uniform vec2 uRes;
    void main() { float h = fract(aS.x + uTime * (0.055 + aS.z * 0.05)); float a = aS.y + uTime * (0.5 + aS.z) + h * 9.0; float r = ${GUST.radius.toFixed(1)} * (0.16 + 0.78 * sqrt(aS.z)) * (0.55 + 0.45 * h);
      vec3 p = position + vec3(cos(a) * r, h * aS.w, sin(a) * r); vW = p; vec4 v = viewMatrix * vec4(p, 1.0); vZ = -v.z;
      vC = vec4(mix(vec3(0.20, 0.62, 1.0), vec3(0.72, 0.95, 1.0), aS.z), smoothstep(0.0, 0.04, h) * (1.0 - smoothstep(0.72, 1.0, h)));
      gl_Position = projectionMatrix * v; gl_PointSize = clamp(uRes.y * (0.30 + aS.z * 0.42) / max(-v.z, 0.5), 1.5, 13.0); vC.a *= smoothstep(1.0, 16.0, -v.z) * (0.5 + 0.5 * aS.z); }`,
  `void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float f = exp(-dot(q, q) * 4.0); o = vec4(vC.rgb * vC.a * f * 1.15 * veil(vW, vZ, 1.5), 1.0); }`));
  gust.frustumCulled = false; glowScene.add(gust);

  // Rivers: streaks of wind running along each course.
  const per = 260, tex = new Float32Array(256 * RIVERS.length * 4);
  RIVERS.forEach((rv, j) => { for (let i = 0; i < 256; i++) { const q = rv.closed ? (i / 256) * rv.pts.length : (i / 255) * (rv.pts.length - 1), a = Math.floor(q) % rv.pts.length, b = rv.closed ? (a + 1) % rv.pts.length : Math.min(a + 1, rv.pts.length - 1), f = q - Math.floor(q); P.lerpVectors(rv.pts[a], rv.pts[b], f); tex.set([P.x, P.y, P.z, 1], (j * 256 + i) * 4); } });
  const curve = new THREE.DataTexture(tex, 256, RIVERS.length, THREE.RGBAFormat, THREE.FloatType); curve.needsUpdate = true;
  const rg = new THREE.InstancedBufferGeometry(), strip = [], si = [], K = 7; for (let i = 0; i <= K; i++) strip.push(i / K, -1, 0, i / K, 1, 0); for (let i = 0; i < K; i++) si.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  rg.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3)); rg.setIndex(si);
  const sd = new Float32Array(per * RIVERS.length * 4), sl = new Float32Array(per * RIVERS.length * 2); RIVERS.forEach((rv, j) => { for (let k = 0; k < per; k++) { sd.set([Math.random(), Math.random() * 6.283, Math.sqrt(Math.random()), j], (j * per + k) * 4); sl.set([rv.length, rv.closed ? 1 : 0], (j * per + k) * 2); } });
  rg.setAttribute('aS', new THREE.InstancedBufferAttribute(sd, 4)); rg.setAttribute('aL', new THREE.InstancedBufferAttribute(sl, 2)); rg.instanceCount = per * RIVERS.length;
  const rm = pointMat(/* glsl */`
    in vec4 aS; in vec2 aL; out vec3 vW; out float vZ; out vec4 vC; uniform float uTime; uniform vec3 uCam; uniform sampler2D tCurve;
    vec3 at(float u) { float x = aL.y > 0.5 ? fract(u) * 256.0 : clamp(u, 0.0, 1.0) * 255.0; int i = int(x), n = aL.y > 0.5 ? (i + 1) % 256 : min(i + 1, 255); return mix(texelFetch(tCurve, ivec2(i, int(aS.w)), 0).xyz, texelFetch(tCurve, ivec2(n, int(aS.w)), 0).xyz, fract(x)); }
    void main() { float len = 26.0 + aS.z * 34.0, u0 = fract(aS.x + uTime * (46.0 + 22.0 * fract(aS.x * 77.0)) / aL.x), u = u0 + position.x * len / aL.x;
      vec3 c = at(u), d = normalize(at(u + 0.004) - at(u - 0.004) + 1e-5), sx = normalize(cross(d, vec3(0, 1, 0))), sy = cross(sx, d);
      float a = aS.y + u * 26.0; vec3 p = c + (sx * cos(a) + sy * sin(a)) * aS.z * 24.0; vec3 side = normalize(cross(d, uCam - p));
      float dist = distance(p, uCam); p += side * position.y * max(0.13, dist * 0.0009); vW = p; vec4 v = viewMatrix * vec4(p, 1.0); vZ = -v.z;
      vC = vec4(vec3(0.62, 0.86, 1.0), sin(position.x * 3.1416) * (1.0 - smoothstep(500.0, 1100.0, dist)) * smoothstep(1.0, 9.0, dist) * (aL.y > 0.5 ? 1.0 : smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.95, u))); gl_Position = projectionMatrix * v; }`,
  `void main() { o = vec4(vC.rgb * vC.a * 0.42 * veil(vW, vZ, 1.5), 1.0); }`);
  rm.uniforms.tCurve = { value: curve }; rm.side = THREE.DoubleSide;
  const riv = new THREE.Mesh(rg, rm); riv.frustumCulled = false; glowScene.add(riv);

  // Dust close by, so you can feel yourself move.
  const D = 900, dg = new THREE.BufferGeometry(), dp = new Float32Array(D * 3); for (let i = 0; i < D * 3; i++) dp[i] = Math.random() * 90; dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, pointMat(/* glsl */`
    out vec3 vW; out float vZ; out vec4 vC; uniform float uTime; uniform vec3 uCam; uniform vec2 uRes;
    void main() { vec3 p = position + vec3(uTime * 0.7, sin(uTime * 0.3 + position.x) * 1.5 + uTime * 0.25, uTime * 0.4); p = mod(p - uCam + 45.0, 90.0) - 45.0 + uCam; vW = p; vec4 v = viewMatrix * vec4(p, 1.0); vZ = -v.z; float d = length(p - uCam);
      vC = vec4(vec3(1.0), smoothstep(45.0, 24.0, d) * smoothstep(0.6, 4.0, d) * (0.45 + 0.55 * sin(uTime * 1.3 + position.z * 3.0))); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uRes.y * 0.085 / max(-v.z, 0.4), 1.0, 5.0); }`,
  `void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; o = vec4((uHor * 0.8 + uAmb * 0.7 + 0.05) * vC.a * exp(-dot(q, q) * 3.0) * 0.55 * veil(vW, vZ, 0.6), 1.0); }`));
  dust.frustumCulled = false; glowScene.add(dust);

  return {
    update(g, dt, glow, beams) {
      const count = [0, 0, 0, 0];
      for (const s of g.scraps) {
        const k = s.shape; if (count[k] >= 90) continue;
        E.set(g.t * 0.5 + s.seed, g.t * 0.7 + s.seed * 2, 0); P.copy(s.pos); P.y += Math.sin(g.t * 1.2 + s.seed) * 0.25;
        const z = s.pulled ? Math.max(0.35, 1 - (s.pull || 0) * 0.6) : 1; shapes[k].setMatrixAt(count[k]++, M.compose(P, Q.setFromEuler(E), Z.set(z, z, z)));
        const tw = Math.pow(Math.max(0, Math.sin(g.t * 1.7 + s.seed * 9)), 10);
        glow.add(P, 3.2, [1, 0.62, 0.22], 0.36); glow.add(P, 1.6 + tw * 2, [1, 0.86, 0.5], 0.22 + tw * 1.1, SPARK);
      }
      shapes.forEach((m, k) => { m.count = count[k]; m.instanceMatrix.needsUpdate = true; });
      for (const { r, m } of relics) {
        m.visible = !g.relics.includes(r.key); if (!m.visible) continue;
        m.rotation.y = g.t * 0.8; m.position.y = r.pos.y + Math.sin(g.t * 1.3) * 0.3;
        glow.add(m.position, 9, [1, 0.8, 0.4], 0.5); P.copy(r.pos); P.y += 46; beams.add(r.pos, P, 1.3, [1, 0.8, 0.42], 0.34, 1, 2);
      }
      for (const b of g.bolts) {
        if (b.fired) continue; const k = b.t / 1.45;
        glow.add(b.pos, 17, [0.75, 0.6, 1], 0.35 + k * 0.9); glow.add(b.pos, 17 * (1.25 - k * 0.4), [0.85, 0.75, 1], 0.5 + k, RING);
      }
    },
  };
}
