// Everything that glows. Modules call glow.add(...) and beam.add(...) each frame;
// nothing has to be kept in step or cleaned up.
import * as THREE from 'three';
import { U } from './uniforms.js';
import { AIR, VEIL } from './glsl.js';

export const SOFT = 0, BUBBLE = 1, SPARK = 2, RING = 3, FLAME = 4;

const additive = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

export function createGlow(scene, max = 2600) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  const col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  at.setUsage(THREE.DynamicDrawUsage); col.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aAt', at); g.setAttribute('aCol', col);
  const m = new THREE.ShaderMaterial({
    ...additive, glslVersion: THREE.GLSL3, uniforms: U,
    vertexShader: /* glsl */`
      in vec4 aAt, aCol; out vec2 vP; out vec4 vC; out vec3 vW; out float vZ;
      void main() {
        vec4 v = viewMatrix * vec4(aAt.xyz, 1.0);
        vP = position.xy; vC = aCol; vW = aAt.xyz; vZ = -v.z;
        float px = max(aAt.w, -v.z * 0.0022);          // never smaller than a couple of pixels
        vC.rgb *= pow(aAt.w / px, 1.4);
        v.xy += position.xy * px;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`
      precision highp float; in vec2 vP; in vec4 vC; in vec3 vW; in float vZ; layout(location = 0) out vec4 o;
      ${AIR}${VEIL}
      void main() {
        float r = length(vP); if (r > 1.0) discard;
        float k = vC.a, f;
        if (k < 0.5) { f = exp(-r * r * 5.5) * 0.55 + 0.45 * pow(1.0 - r, 5.0); f *= 1.0 - smoothstep(0.8, 1.0, r); }
        else if (k < 1.5) { f = smoothstep(0.72, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r)) * 0.9 + 0.07 + 0.9 * smoothstep(0.26, 0.0, length(vP - vec2(-0.38, 0.42))); }
        else if (k < 2.5) { vec2 a = abs(vP); f = exp(-r * 6.0) + exp(-a.x * 34.0) * exp(-a.y * 3.6) + exp(-a.y * 34.0) * exp(-a.x * 3.6); f *= 1.0 - r; }
        else if (k < 3.5) f = smoothstep(0.86, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
        else { vec2 q = vP; q.x *= 1.0 + 1.3 * smoothstep(-0.6, 1.0, q.y); f = exp(-dot(q, q) * 4.2) * (1.0 - smoothstep(0.7, 1.0, r)); }
        vec3 c = vC.rgb;
        if (k > 0.5 && k < 1.5) c *= 0.7 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + vP.x * 3.0 + vP.y * 4.0 + uTime);
        o = vec4(c * f * veil(vW, vZ, max(0.4, 1.2)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  scene.add(mesh);
  let n = 0;
  return {
    // pos, radius in metres, colour [r,g,b] (may be brighter than 1), strength, kind
    add(p, size, c, k = 1, kind = SOFT) {
      if (n >= max) return;
      const i = n++ * 4;
      at.array[i] = p.x; at.array[i + 1] = p.y; at.array[i + 2] = p.z; at.array[i + 3] = size;
      col.array[i] = c[0] * k; col.array[i + 1] = c[1] * k; col.array[i + 2] = c[2] * k; col.array[i + 3] = kind;
    },
    flush() {
      g.instanceCount = n;
      at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true;
      col.clearUpdateRanges(); col.addUpdateRange(0, n * 4); col.needsUpdate = true;
      n = 0;
    },
  };
}

export function createBeams(scene, max = 360) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const A = mk(4), B = mk(4), C = mk(4);
  g.setAttribute('aA', A); g.setAttribute('aB', B); g.setAttribute('aCol', C);
  const m = new THREE.ShaderMaterial({
    ...additive, glslVersion: THREE.GLSL3, uniforms: U,
    vertexShader: /* glsl */`
      in vec4 aA, aB, aCol; out vec2 vP; out vec4 vC; out vec3 vW; out float vZ, vLen, vGrow;
      uniform vec3 uCam;
      void main() {
        vec3 d = aB.xyz - aA.xyz; float len = length(d); d /= max(len, 0.001);
        vec3 w = mix(aA.xyz, aB.xyz, position.x);
        vec3 side = normalize(cross(d, uCam - w));
        float wide = max(aA.w, distance(w, uCam) * 0.0011);
        vC = aCol; vC.rgb *= pow(aA.w / wide, 0.7);
        w += side * position.y * wide;
        vW = w; vP = position.xy; vLen = len; vGrow = aB.w;
        vec4 v = viewMatrix * vec4(w, 1.0); vZ = -v.z;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`
      precision highp float; in vec2 vP; in vec4 vC; in vec3 vW; in float vZ, vLen, vGrow; layout(location = 0) out vec4 o;
      ${AIR}${VEIL}
      void main() {
        if (vP.x > vGrow) discard;
        float y = abs(vP.y), m = vP.x * vLen;
        float core = exp(-y * y * 60.0), halo = exp(-y * y * 5.0) * (1.0 - y);
        float flow = 0.62 + 0.38 * sin(m * 0.16 - uTime * 3.4);
        float pulse = smoothstep(0.90, 1.0, sin(m * 0.032 - uTime * 1.5));
        float tip = vGrow < 1.0 ? smoothstep(12.0, 0.0, (vGrow - vP.x) * vLen) * 3.0 : 0.0;
        float f = vC.a < 0.5 ? core * (1.0 + pulse * 2.2 + tip) + halo * 0.24 * (flow + pulse + tip)
                             : (core * 1.6 + halo * 0.5) * (vC.a > 1.5 ? 1.0 - vP.x : 1.0);
        o = vec4(vC.rgb * f * veil(vW, vZ, 1.6), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  let n = 0;
  return {
    // kind 0 = a link of light, 1 = plain, 2 = fades out toward b
    add(a, b, width, c, k = 1, grow = 1, kind = 0) {
      if (n >= max) return;
      const i = n++ * 4;
      A.array[i] = a.x; A.array[i + 1] = a.y; A.array[i + 2] = a.z; A.array[i + 3] = width;
      B.array[i] = b.x; B.array[i + 1] = b.y; B.array[i + 2] = b.z; B.array[i + 3] = grow;
      C.array[i] = c[0] * k; C.array[i + 1] = c[1] * k; C.array[i + 2] = c[2] * k; C.array[i + 3] = kind;
    },
    flush() { g.instanceCount = n; for (const a of [A, B, C]) a.needsUpdate = true; n = 0; },
  };
}

// Sparks, bubbles and fireworks: small things with a short life.
export function createSparks(glow, max = 1400) {
  const list = [];
  const p = new THREE.Vector3();
  return {
    puff(pos, o = {}) {
      const { n = 10, speed = 6, size = 0.5, life = 1, color = [1, 1, 1], kind = SOFT, gravity = 0, drag = 1.5, up = 0, spread = 0.4, gain = 1 } = o;
      for (let i = 0; i < n && list.length < max; i++) {
        const z = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - z * z);
        const v = speed * (o.shell ? 0.92 + Math.random() * 0.16 : 0.3 + Math.random() * 0.9);
        list.push({
          x: pos.x + r * Math.cos(a) * spread, y: pos.y + z * spread, z: pos.z + r * Math.sin(a) * spread,
          vx: r * Math.cos(a) * v, vy: z * v + up, vz: r * Math.sin(a) * v,
          t: 0, life: life * (0.65 + Math.random() * 0.7), size: size * (0.6 + Math.random() * 0.8), color, kind, gravity, drag, gain,
        });
      }
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        s.t += dt;
        if (s.t >= s.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
        const k = Math.exp(-s.drag * dt);
        s.vx *= k; s.vy = s.vy * k - s.gravity * dt; s.vz *= k;
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        const q = s.t / s.life;
        const f = s.kind === BUBBLE ? Math.min(1, q * 8) * (q > 0.93 ? (1 - q) / 0.07 : 1) : (1 - q) * (1 - q);
        glow.add(p.set(s.x, s.y, s.z), s.size * (s.kind === BUBBLE ? 1 : 0.5 + f * 0.6), s.color, f * s.gain, s.kind);
      }
    },
  };
}
