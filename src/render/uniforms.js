// The look of the air, shared by every shader. The sun is stuck under the
// horizon; `dawn` (0..1) is how far your stars have lifted it.
import { Color, Matrix4, Vector2, Vector3, Vector4 } from 'three';

export const MAX_LIGHTS = 10;

export const U = {
  uTime: { value: 0 },
  uCam: { value: new Vector3() },
  uInvVP: { value: new Matrix4() },
  uSun: { value: new Vector3(0.5, 0, -0.86).normalize() },
  uKeyDir: { value: new Vector3(0.5, 0.2, -0.86).normalize() },
  uZen: { value: new Color() }, uMid: { value: new Color() }, uHor: { value: new Color() },
  uGlow: { value: new Color() }, uLow: { value: new Color() }, uKey: { value: new Color() },
  uAmb: { value: new Color() }, uMurk: { value: new Color() }, uRim: { value: new Color() },
  uStars: { value: 1 }, uAurora: { value: 0 }, uThin: { value: 0 },
  uRes: { value: new Vector2(1, 1) },
  uNearFar: { value: new Vector2(0.2, 5200) },
  uStorm: { value: new Vector4(0, 0, 0, 0) },
  uLightPos: { value: Array.from({ length: MAX_LIGHTS }, () => new Vector4()) },
  uLightCol: { value: Array.from({ length: MAX_LIGHTS }, () => new Vector3()) },
  tNoise: { value: null },
  tDepth: { value: null },
  tCloud: { value: null }, tCloudDist: { value: null },
};

const K = [
  { at: 0.0, el: -5.5, zen: [0.010, 0.020, 0.072], mid: [0.050, 0.062, 0.190], hor: [0.40, 0.185, 0.245], glow: [1.55, 0.56, 0.24], low: [0.085, 0.080, 0.165], key: [0.80, 0.46, 0.52], amb: [0.150, 0.190, 0.400], murk: [0.014, 0.040, 0.052], stars: 1 },
  { at: 0.35, el: -2.6, zen: [0.022, 0.048, 0.170], mid: [0.135, 0.130, 0.350], hor: [0.80, 0.37, 0.36], glow: [2.5, 1.02, 0.42], low: [0.190, 0.145, 0.260], key: [1.55, 0.82, 0.66], amb: [0.240, 0.270, 0.500], murk: [0.022, 0.060, 0.072], stars: 0.75 },
  { at: 0.7, el: 0.4, zen: [0.036, 0.092, 0.300], mid: [0.205, 0.200, 0.450], hor: [0.80, 0.385, 0.315], glow: [1.95, 0.80, 0.33], low: [0.215, 0.165, 0.285], key: [1.55, 0.78, 0.53], amb: [0.225, 0.255, 0.470], murk: [0.030, 0.074, 0.086], stars: 0.4 },
  { at: 1.0, el: 9, zen: [0.045, 0.165, 0.500], mid: [0.150, 0.310, 0.620], hor: [0.78, 0.450, 0.285], glow: [1.70, 0.86, 0.33], low: [0.215, 0.225, 0.370], key: [1.80, 1.12, 0.60], amb: [0.170, 0.250, 0.460], murk: [0.042, 0.105, 0.120], stars: 0.03 },
];
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const sunAzimuth = Math.atan2(-0.86, 0.5);

export function setAir(dawn, y, out = {}) {
  let i = 0;
  while (i < K.length - 2 && dawn > K[i + 1].at) i++;
  const a = K[i], b = K[i + 1], t = step(0, 1, (dawn - a.at) / (b.at - a.at));
  const thin = step(480, 1250, y);
  const c = (k, m = 1) => [0, 1, 2].map((j) => mix(a[k][j], b[k][j], t) * m);
  U.uZen.value.setRGB(...c('zen', 1 - thin * 0.62));
  U.uMid.value.setRGB(...c('mid', 1 - thin * 0.35));
  U.uHor.value.setRGB(...c('hor'));
  U.uGlow.value.setRGB(...c('glow'));
  U.uLow.value.setRGB(...c('low'));
  U.uKey.value.setRGB(...c('key'));
  U.uAmb.value.setRGB(...c('amb'));
  U.uMurk.value.setRGB(...c('murk'));
  U.uRim.value.setRGB(...c('hor', 0.42));
  U.uThin.value = thin;
  U.uStars.value = Math.min(1, mix(a.stars, b.stars, t) + thin * 0.75);
  U.uAurora.value = (1 - dawn * 0.75) * step(260, 900, y);
  const el = mix(a.el, b.el, t) * Math.PI / 180;
  const set = (v, e) => v.set(Math.cos(e) * Math.cos(sunAzimuth), Math.sin(e), Math.cos(e) * Math.sin(sunAzimuth));
  set(U.uSun.value, el);
  set(U.uKeyDir.value, Math.max(el, 0.21));
  out.murk = 1 - step(20, 120, y);
  return out;
}
