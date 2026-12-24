// The balloon: torn cloth on the ground at first, then your home in the air.
import * as THREE from 'three';
import { Builder, S, rod, skin, lin } from '../render/build.js';
import { U } from '../render/uniforms.js';
import { FLAME, SOFT } from '../render/glow.js';
import { STARS } from '../sim/layout.js';

const GORES = 16, R = 9.4, MID = 15.5, TALL = 12.2;

function envelope() {
  const pos = [], flat = [], col = [], par = [], idx = [];
  const A = GORES * 4, B = 26;
  for (let j = 0; j <= B; j++) {
    const v = j / B;                                  // 0 at the mouth, 1 at the crown
    const a = v * Math.PI;
    const low = Math.max(0, 0.42 - v) / 0.42;
    let r = Math.pow(Math.sin(Math.min(a * 0.94 + 0.19, Math.PI)), 0.92) * R;
    r = THREE.MathUtils.lerp(r, 1.9 + v * 17.5, low * low * 0.85);
    if (j === B) r = 0;
    const y = MID - Math.cos(a) * TALL;
    for (let i = 0; i <= A; i++) {
      const u = i / A, th = u * Math.PI * 2;
      const puffed = Math.abs(Math.sin(u * GORES * Math.PI));
      const rr = r * (0.972 + 0.036 * puffed);
      pos.push(Math.cos(th) * rr, y, Math.sin(th) * rr);
      // The same cloth, lying in a heap beside the basket.
      const w = 1.6 + v * 15, side = Math.cos(th) * (2 + Math.sin(v * 3.1) * 6.2);
      const fold = Math.sin(th * 5 + v * 21) * 0.32 + Math.sin(th * 3 - v * 13) * 0.4;
      flat.push(1.4 + w, 0.55 + Math.max(0, Math.sin(th)) * (1.0 + Math.sin(v * Math.PI) * 2.3) + fold - 0.6 + v * 1.4, side + Math.sin(v * 5) * 1.4);
      const c = new THREE.Color(0xffffff);
      col.push(c.r, c.g, c.b); par.push(v, u);
    }
  }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; idx.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFlat', new THREE.Float32BufferAttribute(flat, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aPar', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const u = { uPuff: { value: 0 }, uFire: { value: 0 }, uOpen: { value: 0 }, uLean: { value: new THREE.Vector3() }, uWoke: { value: [0, 0, 0, 0, 0] }, uWokeCol: { value: STARS.map((s) => new THREE.Color(s.color)) } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uTime: U.uTime, uRim: U.uRim, uKeyDir: U.uKeyDir, uKey: U.uKey });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aFlat; attribute vec2 aPar; varying vec2 vPar; varying vec3 vWn; uniform float uPuff, uTime, uFire; uniform vec3 uLean;`)
      .replace('#include <begin_vertex>', `
      vPar = aPar;
      float rise = clamp(uPuff * 1.9 - (1.0 - aPar.x) * 0.25 - 0.2, 0.0, 1.0); rise = rise * rise * (3.0 - 2.0 * rise);
      vec3 full = position; float slack = 1.0 - smoothstep(0.55, 1.0, uPuff);
      full += normal * (sin(position.y * 1.7 + uTime * 5.0 + aPar.y * 50.0) * 0.55 * slack + sin(uTime * 1.6 + position.y * 0.5 + aPar.y * 12.0) * 0.05);
      full.xz *= mix(0.42, 1.0, smoothstep(0.3, 0.95, uPuff)); full.xz += uLean.xz * pow(max(position.y, 0.0) / 27.0, 1.5);
      vec3 heap = aFlat; heap.y += sin(uTime * 1.3 + aFlat.x * 0.7 + aFlat.z) * 0.10 * aPar.x;
      vec3 transformed = mix(heap, full, rise); vWn = normalize(mat3(modelMatrix) * normal);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPar; varying vec3 vWn; uniform float uPuff, uFire, uOpen, uTime, uWoke[5]; uniform vec3 uRim, uWokeCol[5], uKeyDir, uKey;`)
      .replace('#include <emissivemap_fragment>', `
      float gore = vPar.y * ${GORES}.0, gx = abs(fract(gore) - 0.5) * 2.0, gv = vPar.x, aa = fwidth(gv) * 1.2 + 1e-4;
      // Seen from the basket, the panels draw back to their ribs and hoops.
      if (gx < uOpen * 0.955 && min(abs(gv - 0.012), min(abs(gv - 0.415), abs(gv - 0.625))) > mix(0.5, 0.005, uOpen)) discard;
      vec3 coral = vec3(1.0, 0.175, 0.095), gold = vec3(1.0, 0.56, 0.11), cream = vec3(1.0, 0.84, 0.64), deep = vec3(0.095, 0.075, 0.27);
      vec3 cloth = mix(coral, gold, step(0.5, fract(gore * 0.5)));
      cloth = mix(cloth, cream, smoothstep(0.80, 0.84, gx));
      float mid = 0.52, band = smoothstep(0.105 + aa, 0.105, abs(gv - mid));
      vec3 pat = mix(deep, cream, smoothstep(0.02, 0.0, abs(abs(gv - mid) - 0.090) - 0.006));
      float dia = abs(gv - mid) / 0.066 + gx * 0.92;
      pat = mix(pat, gold, smoothstep(1.03, 0.97, dia)); pat = mix(pat, coral, smoothstep(0.62, 0.56, dia)); pat = mix(pat, cream, smoothstep(0.26, 0.20, dia));
      cloth = mix(cloth, pat, band);
      cloth = mix(cloth, deep, smoothstep(0.905 - aa, 0.905, gv)); cloth = mix(cloth, cream, smoothstep(0.12, 0.12 - aa, gv));
      cloth = mix(cloth, deep, smoothstep(0.052, 0.052 - aa, gv));
      diffuseColor.rgb = cloth;
      float seam = smoothstep(0.95, 1.0, gx); diffuseColor.rgb *= 1.0 - seam * 0.35;
      // Firelight soaks up through the cloth from the burner; daylight glows through it too.
      float heat = exp(-vPar.x * 2.3) * 1.25 + 0.10;
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.36) * heat * uFire * uPuff;
      totalEmissiveRadiance += diffuseColor.rgb * uKey * 0.10 * uPuff * max(0.0, dot(-vWn, uKeyDir));
      for (int i = 0; i < 5; i++) {
        float at = 0.665 + float(i) * 0.042, b = smoothstep(0.013, 0.006, abs(vPar.x - at));
        float bead = 0.45 + 0.55 * smoothstep(0.2, 0.9, sin(vPar.y * 200.96 + uTime * (0.6 + float(i) * 0.15)));
        totalEmissiveRadiance += uWokeCol[i] * b * bead * uWoke[i] * 1.7;
      }`)
      .replace('#include <opaque_fragment>', `
      float rimF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.0); outgoingLight += uRim * rimF * 0.8;
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.frustumCulled = false;
  return { mesh, u };
}

function basket() {
  const b = new Builder(), W = 1.72, wick = [0xa8713f, 0x94602f, 0xb88350];
  b.add(S.box(), 0x7a4f2c, { at: [0, -1.02, 0], scale: [W * 2, 0.16, W * 2] });
  for (let k = 0; k < 7; k++) b.add(S.box(), k % 2 ? 0x8f6238 : 0x9d6d40, { at: [-W + 0.27 + k * 0.49, -0.92, 0], scale: [0.45, 0.05, W * 1.96] });
  // Woven sides: slats over and under.
  for (let side = 0; side < 4; side++) for (let row = 0; row < 7; row++) for (let i = 0; i < 9; i++) {
    const t = -W + 0.19 + i * (W * 2 - 0.38) / 8, out = W + ((i + row) % 2 ? 0.045 : 0.02), a = side * Math.PI / 2;
    b.add(S.box(), wick[(i * 3 + row * 5 + side) % 3], { at: [Math.cos(a) * out - Math.sin(a) * t, -0.88 + row * 0.128, Math.sin(a) * out + Math.cos(a) * t], rot: [0, -a, 0], scale: [0.06, 0.12, 0.41] });
  }
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI / 2, c = Math.cos(a), q = Math.sin(a);
    b.add(S.box(), 0x8a5c36, { at: [c * (W - 0.03), -0.5, q * (W - 0.03)], rot: [0, -a, 0], scale: [0.05, 0.92, W * 2] });
    for (let i = 0; i < 12; i++) { const t = -W + 0.14 + i * 0.286; b.add(S.cyl(5), i % 2 ? 0xa8713f : 0x94602f, { at: [c * (W - 0.07) - q * t, -0.5, q * (W - 0.07) + c * t], scale: [0.045, 0.9, 0.045] }); }
    b.add(S.cyl(10), 0xc9a878, { at: [c * W, 0.02, q * W], rot: [Math.PI / 2, 0, a], scale: [0.085, W * 2 + 0.16, 0.085], smooth: true });
    for (let i = 0; i < 5; i++) { const t = -1.4 + i * 0.7; b.add(S.cyl(8), 0x7a4f2c, { at: [c * W - q * t, 0.02, q * W + c * t], rot: [Math.PI / 2, 0, a], scale: [0.095, 0.07, 0.095], smooth: true }); }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    rod(b, [x * W, -1, z * W], [x * W, 0.1, z * W], 0.07, 0x7a4f2c);
    rod(b, [x * W, 0.05, z * W], [x * 0.98, 3.0, z * 0.98], 0.03, 0xd8a24a);
    b.add(S.ball(8), 0xf1c56a, { at: [x * 0.98, 3.05, z * 0.98], scale: 0.1 });
    rod(b, [x * 0.98, 3.0, z * 0.98], [x * 1.7, 4.4, z * 1.7], 0.02, 0xe8d9b8);
    // Sandbags.
    for (const [dx, dz] of [[0.45, 0], [0, 0.45]]) b.add(S.ico(0), 0xc9b48e, { at: [x * (W + (dz ? 0.22 : -dx)), -0.42, z * (W + (dx ? 0.22 : -dz))], scale: [0.21, 0.34, 0.21] });
  }
  b.add(S.ring(0.05, 4, 6), 0xd8a24a, { at: [0, 3.0, 0], rot: [Math.PI / 2, 0, Math.PI / 4], scale: 1.4 });
  rod(b, [-0.98, 3.0, 0], [0.98, 3.0, 0], 0.04, 0xd8a24a); rod(b, [0, 3.0, -0.98], [0, 3.0, 0.98], 0.04, 0xd8a24a);
  b.add(S.cyl(10, 1.25), 0xc98f3a, { at: [0, 3.12, 0], scale: [0.27, 0.34, 0.27] });
  b.add(S.ring(0.16, 16), 0xf1c56a, { at: [0, 3.32, 0], rot: [Math.PI / 2, 0, 0], scale: 0.33 });
  // A tank in the corner, and a small lantern hung where you can see it.
  b.add(S.cyl(10), 0x5f9fc0, { at: [1.28, -0.36, 1.28], scale: [0.25, 1.05, 0.25], smooth: true }); b.add(S.ball(10), 0x74b6d8, { at: [1.28, 0.17, 1.28], scale: [0.25, 0.16, 0.25], smooth: true });
  rod(b, [-0.98, 3.0, -0.98], [-0.98, 2.72, -0.98], 0.012, 0xd8a24a); b.add(S.oct(), 0xffcf7a, { at: [-0.98, 2.56, -0.98], scale: [0.08, 0.14, 0.08], glow: 1.8 });
  const m = b.mesh({ rough: 0.85, double: true }); m.castShadow = false; return m;
}

export function createBalloon(scene) {
  const group = new THREE.Group(), env = envelope(), bas = basket();
  group.add(env.mesh, bas);
  scene.add(group);
  const fire = new THREE.PointLight(0xffa050, 0, 26, 1.6); fire.position.set(0, 3.6, 0); group.add(fire);
  const lean = new THREE.Vector3(), v = new THREE.Vector3(), woke = [0, 0, 0, 0, 0];
  let burn = 0, tilt = 1, spin = 0;
  return {
    group, get burn() { return burn; },
    update(g, dt, glow, yaw = 0, open = 0) {
      env.u.uOpen.value = open;
      const b = g.balloon, on = g.burning && g.mode === 'balloon';
      burn += ((on ? 1 : 0) - burn) * (1 - Math.exp(-(on ? 14 : 5) * dt));
      group.position.copy(b.pos);
      if (b.fixed) group.position.y += Math.sin(g.t * 0.8) * 0.12;
      lean.lerp(v.set(-b.vel.x * 0.05, 0, -b.vel.z * 0.05).clampLength(0, 2.4), 1 - Math.exp(-1.6 * dt));
      tilt += ((b.fixed ? 0 : 1) - tilt) * (1 - Math.exp(-1.5 * dt));
      // The basket turns, lazily, to put a clear side in front of you.
      if (g.mode === 'balloon') { const q = Math.PI / 2, to = yaw + Math.round((spin - yaw) / q) * q; spin += (to - spin) * (1 - Math.exp(-1.1 * dt)); }
      group.rotation.set(lean.z * 0.022 + tilt * 0.12, spin, -lean.x * 0.022 - tilt * 0.34, 'XZY');
      env.u.uLean.value.copy(lean);
      env.u.uPuff.value = b.puff;
      const puffing = b.fixed && b.puff < 1 ? 0.9 : 0;
      env.u.uFire.value = 0.20 + (burn + puffing) * (1.5 + 0.18 * Math.sin(g.t * 31) + 0.12 * Math.sin(g.t * 47));
      g.nodes.forEach((n) => { if (n.kind === 'star') woke[n.star] += ((n.lit ? 1 : 0) - woke[n.star]) * Math.min(1, dt); });
      env.u.uWoke.value = woke;
      const k = Math.max(burn, puffing);
      fire.intensity = (b.fixed ? 5 : 0) + k * 60;
      group.updateMatrixWorld();
      if (b.fixed) {
        const f = 0.85 + 0.15 * Math.sin(g.t * 38);
        group.localToWorld(v.set(0, 3.5, 0)); glow.add(v, 0.16, [0.35, 0.65, 1.6], 1.6, SOFT);
        if (k > 0.02) {
          group.localToWorld(v.set(0, 4.3 + k * 0.5, 0)); glow.add(v, 1.5 * k * f + 0.2, [2.6, 1.1, 0.26], k * 1.25, FLAME);
          group.localToWorld(v.set(0, 3.9, 0)); glow.add(v, 0.8 * k * f + 0.1, [2.4, 1.9, 1.1], k * 1.6, FLAME);
        }
        group.localToWorld(v.set(-0.98, 2.56, -0.98)); glow.add(v, 0.5, [1, 0.66, 0.3], 0.28);
      }
    },
  };
}

// You, as seen from outside.
export function createTraveller(scene) {
  const b = new Builder();
  b.add(S.cyl(6, 0.85), 0x3f5b86, { at: [-0.13, 0.36, 0], scale: [0.12, 0.72, 0.12] }).add(S.cyl(6, 0.85), 0x3f5b86, { at: [0.13, 0.36, 0], scale: [0.12, 0.72, 0.12] });
  b.add(S.box(), 0x6b4630, { at: [-0.13, 0.06, 0.05], scale: [0.2, 0.14, 0.34] }).add(S.box(), 0x6b4630, { at: [0.13, 0.06, 0.05], scale: [0.2, 0.14, 0.34] });
  b.add(S.cyl(7, 0.72), 0xe2683f, { at: [0, 0.98, 0], scale: [0.3, 0.62, 0.24] });
  rod(b, [-0.24, 1.2, 0], [-0.42, 0.82, 0.1], 0.075, 0xe2683f); rod(b, [0.24, 1.2, 0], [0.42, 0.82, 0.1], 0.075, 0xe2683f);
  b.add(S.ico(1), 0xf0c39c, { at: [0, 1.53, 0], scale: 0.23 });
  b.add(S.ico(1), 0x7a4a2c, { at: [0, 1.6, -0.035], scale: [0.26, 0.23, 0.26] });
  b.add(S.cyl(8), 0xd8a24a, { at: [-0.09, 1.65, 0.2], rot: [Math.PI / 2, 0, 0], scale: [0.075, 0.07, 0.075] }).add(S.cyl(8), 0xd8a24a, { at: [0.09, 1.65, 0.2], rot: [Math.PI / 2, 0, 0], scale: [0.075, 0.07, 0.075] });
  b.add(S.ball(10), 0x74b6d8, { at: [0, 1.05, -0.33], scale: [0.21, 0.34, 0.18], glow: 0.35 });
  b.add(S.ring(0.3, 10), 0xf4e3b2, { at: [0, 1.3, 0], rot: [Math.PI / 2, 0, 0], scale: 0.17 });
  for (let i = 0; i < 6; i++) b.add(S.box(), i % 2 ? 0xf4e3b2 : 0xd94f4f, { at: [0.08, 1.3 - i * 0.02, -0.25 - i * 0.17], scale: [0.16, 0.03, 0.18], sway: i * 0.07 });
  const body = b.mesh({ sway: 'leaf' });
  const wings = createWings();
  const group = new THREE.Group(); group.add(body, wings.group); scene.add(group);
  return { group, body, wings };
}

// Glider wings: struts and cloth. Used on the traveller and in front of your eyes.
export function createWings() {
  const group = new THREE.Group();
  const sides = [-1, 1].map((s) => {
    const b = new Builder(), tri = (p, c, g = 0) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); t.computeVertexNormals(); b.add(t, c, { glow: g }); };
    const ribs = [[0, 0, 0.5], [1.3, 0.16, 0.42], [2.5, 0.2, 0.12], [3.5, 0.1, -0.5]], back = [[0, -0.04, -0.75], [1.1, 0.02, -1.0], [2.2, 0.08, -0.98], [3.2, 0.06, -0.95]];
    for (let i = 0; i < 3; i++) { const P = (q) => [q[0] * s, q[1], q[2]], c = [0xff7a59, 0xffd166, 0xff7a59][i]; tri([...P(ribs[i]), ...P(ribs[i + 1]), ...P(back[i])], c, 0.12); tri([...P(ribs[i + 1]), ...P(back[i + 1]), ...P(back[i])], c, 0.12); rod(b, P(ribs[i]), P(ribs[i + 1]), 0.03, 0x8a5a32); rod(b, P(ribs[i + 1]), P(back[i + 1]), 0.018, 0x8a5a32); }
    const m = b.mesh({ double: true }); const h = new THREE.Group(); h.add(m); group.add(h); h.userData.side = s;
    return h;
  });
  let open = 0;
  return {
    group,
    update(on, bank, dt) {
      open += ((on ? 1 : 0) - open) * (1 - Math.exp(-7 * dt));
      group.visible = open > 0.03;
      for (const h of sides) { const s = h.userData.side; h.rotation.set(0, s * (1 - open) * 1.35, s * (0.10 + bank * s * 0.35 - (1 - open) * 0.8)); h.scale.setScalar(0.25 + open * 0.75); }
      return open;
    },
  };
}
