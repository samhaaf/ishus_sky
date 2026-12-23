// How a frame is put together:
//   solid things -> clouds -> sky + haze over both -> glowing things -> bloom -> screen
import * as THREE from 'three';
import { U } from './uniforms.js';
import { AIR, HASH, FULL_VERT } from './glsl.js';
import { CLOUD_FRAG, CLOUD_BLEND } from './clouds.glsl.js';
import { makeNoise } from './noise3d.js';

const COMPOSITE = /* glsl */`
precision highp float; precision highp sampler3D;
in vec2 vUv;
layout(location = 0) out vec4 o;
${AIR}${HASH}
uniform sampler2D tScene, tDepth, tCloud, tCloudDist;
uniform sampler3D tNoise;
uniform mat4 uInvVP;
uniform vec2 uCloudRes;

vec3 starField(vec3 d) {
  vec3 c = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float s = k == 0 ? 95.0 : 210.0;
    vec3 p = d * s, i = floor(p), r = hash33(i + float(k) * 17.0);
    float on = step(k == 0 ? 0.965 : 0.955, r.x);
    vec3 f = fract(p) - 0.5 - (r.yzx - 0.5) * 0.5;
    float tw = 0.72 + 0.28 * sin(uTime * (1.0 + r.y * 2.5) + r.z * 40.0);
    float b = exp(-dot(f, f) * (k == 0 ? 95.0 : 60.0)) * on * tw * (0.3 + 2.4 * pow(r.y, 5.0));
    c += b * mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.86, 0.68), r.z) * (k == 0 ? 2.4 : 0.8);
  }
  // A river of faint stars across the top of the sky.
  vec3 ax = normalize(vec3(0.55, 0.28, 0.78));
  float band = exp(-pow(dot(d, ax) * 3.1, 2.0));
  float n = texture(tNoise, d * 0.42).a * 0.65 + texture(tNoise, d * 1.3).r * 0.35;
  c += band * smoothstep(0.30, 0.85, n) * vec3(0.105, 0.115, 0.21);
  return c;
}
vec3 aurora(vec3 d) {
  if (d.y < 0.06 || uAurora < 0.01) return vec3(0.0);
  vec3 c = vec3(0.0);
  float j = ign(gl_FragCoord.xy);
  for (int i = 0; i < 14; i++) {
    float h = 0.85 + (float(i) + j) * 0.055;
    vec2 p = d.xz / d.y * h;
    float n = texture(tNoise, vec3(p * 0.075 + vec2(uTime * 0.0021, 0.0), 0.4 + uTime * 0.0012)).a;
    float fold = texture(tNoise, vec3(p.x * 0.031 + n * 0.24, 0.2, p.y * 0.05 + uTime * 0.0016)).a;
    float ray = smoothstep(0.045, 0.0, abs(fold - 0.5)) * (0.55 + 0.45 * texture(tNoise, vec3(p * 0.6, 0.7)).a);
    float k = float(i) / 14.0;
    c += ray * mix(vec3(0.10, 0.95, 0.55), vec3(0.62, 0.22, 0.95), k * k + 0.1) * (1.0 - k) * exp(-k * 1.2);
  }
  return c * 0.105 * uAurora * smoothstep(0.06, 0.30, d.y) * (1.0 - 0.6 * smoothstep(0.7, 1.0, d.y));
}
void main() {
  float z = texture(tDepth, vUv).x;
  // How much of this pixel something solid covers. Edges are shared with the sky.
  vec4 solid = texture(tScene, vUv);
  float cov = clamp(solid.a, 0.0, 1.0);
  if (cov > 0.004 && z >= 1.0) {
    vec2 px = 1.0 / vec2(textureSize(tDepth, 0));
    z = min(min(texture(tDepth, vUv + vec2(px.x, 0)).x, texture(tDepth, vUv - vec2(px.x, 0)).x), min(texture(tDepth, vUv + vec2(0, px.y)).x, texture(tDepth, vUv - vec2(0, px.y)).x));
  }
  vec4 w = uInvVP * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0);
  vec3 p = w.xyz / w.w, rd = normalize(p - uCam);
  vec3 c = vec3(0.0);
  if (cov < 0.996) {
    c = skyBase(rd);
    float clear = smoothstep(-0.02, 0.22, rd.y);
    c += starField(rd) * uStars * clear;
    c += aurora(rd);
    float mu = dot(rd, uSun);
    c += uGlow * 5.0 * smoothstep(0.99935, 0.99972, mu) * smoothstep(-0.012, 0.004, rd.y);
    vec4 h = haze(uCam, rd, 4200.0);
    float murk = 1.0 - exp(-max(0.0, -log(max(1.0 - h.a, 1e-6)) - 4200.0 * 0.00036));
    c = mix(c, h.rgb, murk);
  }
  if (cov > 0.004) {
    vec4 h = haze(uCam, rd, distance(p, uCam));
    c = mix(c, mix(solid.rgb / cov, h.rgb, h.a), cov);
  }
  vec4 cl = texture(tCloud, vUv);
  c = c * cl.a + cl.rgb;
  o = vec4(c, 1.0);
}
`;

const DOWN = /* glsl */`
precision highp float; in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 d) { vec3 c = min(texture(tSrc, vUv + d * uTexel).rgb, vec3(24.0));
  if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.55, 1.9, l) / (1.0 + l * 0.12); } return c; }
void main() {
  vec3 c = s(vec2(0)) * 0.125;
  c += (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * 0.125;
  c += (s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2))) * 0.0625;
  c += (s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2))) * 0.03125;
  o = vec4(c, 1.0);
}`;
const UP = /* glsl */`
precision highp float; in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain;
void main() {
  vec3 c = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
    c += texture(tSrc, vUv + vec2(x, y) * uTexel).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);
  o = vec4(c / 16.0 * uGain, 1.0);
}`;
const RAYS = /* glsl */`
precision highp float; in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D tSrc, tDepth, tCloud; uniform vec2 uSunUv; uniform float uPower;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  if (uPower < 0.01) { o = vec4(0); return; }
  vec2 d = (uSunUv - vUv) / 26.0; vec2 p = vUv + d * ign(gl_FragCoord.xy); vec3 c = vec3(0.0); float k = 1.0;
  for (int i = 0; i < 26; i++) {
    vec2 q = clamp(p, 0.001, 0.999);
    float open = step(1.0, texture(tDepth, q).x) * texture(tCloud, q).a;
    c += min(texture(tSrc, q).rgb, vec3(4.0)) * open * k; k *= 0.95; p += d;
  }
  o = vec4(c / 26.0 * uPower, 1.0);
}`;
const FINAL = /* glsl */`
precision highp float; in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D tSrc, tBloom, tRays; uniform float uTime, uExposure, uFade, uHurt, uWhite, uSpeed; uniform vec2 uRes;
vec3 aces(vec3 v) {
  v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v;
  vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0);
}
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
void main() {
  vec2 q = vUv - 0.5; float r = dot(q, q);
  vec3 c = texture(tSrc, vUv).rgb;
  if (uSpeed > 0.01) {
    // A little pull at the edges when you are really moving.
    vec3 s = c; float j = h(gl_FragCoord.xy); for (int i = 0; i < 9; i++) s += texture(tSrc, vUv - q * r * uSpeed * 0.036 * (float(i) + j)).rgb;
    c = mix(c, s / 10.0, smoothstep(0.03, 0.28, r));
  }
  c += texture(tBloom, vUv).rgb * 0.5 + texture(tRays, vUv).rgb;
  c = aces(c * uExposure);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.10);
  c *= 1.0 - r * 0.62;
  c = mix(c, c * vec3(1.0, 0.45, 0.5), uHurt * smoothstep(0.05, 0.45, r));
  c = mix(c, vec3(1.0, 0.95, 0.86), uWhite);
  c = pow(c, vec3(1.0 / 2.2)) * uFade;
  o = vec4(c + (h(gl_FragCoord.xy) - 0.5) / 170.0, 1.0);
}`;

export function createPipeline(renderer) {
  const H = THREE.HalfFloatType;
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  depth.minFilter = depth.magFilter = THREE.NearestFilter;
  const scene = rt({ depthBuffer: true, depthTexture: depth, samples: 4 });
  const cloudNow = rt({ count: 2 });
  let cloudA = rt({ count: 2 }), cloudB = rt({ count: 2 });
  const comp = rt(), rays = rt();
  const mips = Array.from({ length: 6 }, () => rt());
  const ups = Array.from({ length: 5 }, () => rt());

  U.tNoise.value = makeNoise();
  U.tDepth.value = depth;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(tri); quad.frustumCulled = false;
  const stage = new THREE.Scene(); stage.add(quad);
  const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FULL_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra,
  });
  const own = {
    uFrame: { value: 0 }, uSteps: { value: 72 }, uPrevVP: { value: new THREE.Matrix4() }, uCloudRes: { value: new THREE.Vector2() },
    uKeep: { value: 0.88 }, uExposure: { value: 1 }, uFade: { value: 0 }, uHurt: { value: 0 }, uWhite: { value: 0 }, uSpeed: { value: 0 },
  };
  const mClouds = mat(CLOUD_FRAG, { ...U, uFrame: own.uFrame, uSteps: own.uSteps });
  const mBlend = mat(CLOUD_BLEND, { tNow: { value: null }, tNowDist: { value: null }, tOld: { value: null }, tOldDist: { value: null }, uInvVP: U.uInvVP, uCam: U.uCam, uPrevVP: own.uPrevVP, uCloudRes: own.uCloudRes, uKeep: own.uKeep });
  const mComp = mat(COMPOSITE, { ...U, tScene: { value: scene.texture }, uCloudRes: own.uCloudRes });
  const mDown = mat(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  const mUp = mat(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
  const mRays = mat(RAYS, { tSrc: { value: null }, tDepth: U.tDepth, tCloud: U.tCloud, uSunUv: { value: new THREE.Vector2() }, uPower: { value: 0 } });
  const mFinal = mat(FINAL, { tSrc: { value: comp.texture }, tBloom: { value: null }, tRays: { value: rays.texture }, uTime: U.uTime, uRes: U.uRes, uExposure: own.uExposure, uFade: own.uFade, uHurt: own.uHurt, uWhite: own.uWhite, uSpeed: own.uSpeed });

  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(stage, cam); };
  let level = 1, cut = true;
  const LEVELS = [ // sharpness of the picture, sharpness of the clouds, cloud samples
    { px: 0.6, cl: 0.28, steps: 44 }, { px: 0.8, cl: 0.34, steps: 56 }, { px: 1.0, cl: 0.42, steps: 70 }, { px: 1.35, cl: 0.42, steps: 80 },
  ];
  function resize() {
    const L = LEVELS[level];
    const w = window.innerWidth, h = window.innerHeight, px = Math.min(L.px, window.devicePixelRatio || 1);
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(2, Math.round(w * px)), Math.max(2, Math.round(h * px)), false);
    const W = Math.max(8, Math.round(w * px)), G = Math.max(8, Math.round(h * px));
    scene.setSize(W, G); comp.setSize(W, G);
    const cw = Math.max(8, Math.round(w * L.cl)), ch = Math.max(8, Math.round(h * L.cl));
    for (const r of [cloudNow, cloudA, cloudB]) r.setSize(cw, ch);
    own.uCloudRes.value.set(cw, ch);
    own.uSteps.value = L.steps;
    U.uRes.value.set(W, G);
    rays.setSize(W >> 2, G >> 2);
    mips.forEach((m, i) => m.setSize(Math.max(2, W >> (i + 1)), Math.max(2, G >> (i + 1))));
    ups.forEach((m, i) => m.setSize(Math.max(2, W >> (i + 1)), Math.max(2, G >> (i + 1))));
    cut = true;
  }

  const vp = new THREE.Matrix4(), v3 = new THREE.Vector3();
  return {
    own, resize,
    get level() { return level; },
    setLevel(l) { level = Math.max(0, Math.min(LEVELS.length - 1, l)); resize(); },
    levels: LEVELS.length,
    cut() { cut = true; },
    render(world, glow, camera) {
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      U.uInvVP.value.copy(vp).invert();
      U.uCam.value.setFromMatrixPosition(camera.matrixWorld);
      U.uNearFar.value.set(camera.near, camera.far);
      own.uFrame.value = (own.uFrame.value + 1) % 1024;
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(scene);
      renderer.render(world, camera);
      renderer.autoClear = false;

      pass(mClouds, cloudNow);
      mBlend.uniforms.tNow.value = cloudNow.textures[0]; mBlend.uniforms.tNowDist.value = cloudNow.textures[1];
      mBlend.uniforms.tOld.value = cloudA.textures[0]; mBlend.uniforms.tOldDist.value = cloudA.textures[1];
      own.uKeep.value = cut ? 0 : 0.88;
      if (cut) own.uPrevVP.value.copy(vp);
      pass(mBlend, cloudB);
      [cloudA, cloudB] = [cloudB, cloudA];
      U.tCloud.value = cloudA.textures[0]; U.tCloudDist.value = cloudA.textures[1];
      own.uPrevVP.value.copy(vp);
      cut = false;

      pass(mComp, comp);
      renderer.setRenderTarget(comp);
      renderer.render(glow, camera);

      let src = comp;
      mips.forEach((m, i) => {
        mDown.uniforms.tSrc.value = src.texture; mDown.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); mDown.uniforms.uFirst.value = i ? 0 : 1;
        pass(mDown, m); src = m;
      });
      for (let i = mips.length - 2; i >= 0; i--) {
        mUp.uniforms.tSrc.value = mips[i + 1].texture; mUp.uniforms.uTexel.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); mUp.uniforms.uGain.value = 0.82;
        pass(mUp, mips[i]);
      }
      mFinal.uniforms.tBloom.value = mips[0].texture;

      v3.copy(U.uSun.value).multiplyScalar(1000).add(U.uCam.value).project(camera);
      const facing = camera.getWorldDirection(new THREE.Vector3()).dot(U.uSun.value);
      const near = Math.max(0, 1 - Math.max(0, Math.hypot(v3.x, v3.y) - 0.7) / 1.1);
      mRays.uniforms.uPower.value = facing > 0 ? near * 0.15 * Math.min(1, Math.max(0, U.uSun.value.y * 4 + 0.5)) : 0;
      mRays.uniforms.uSunUv.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5);
      mRays.uniforms.tSrc.value = mips[1].texture;
      pass(mRays, rays);
      pass(mFinal, null);
    },
  };
}
