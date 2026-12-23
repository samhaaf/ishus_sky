import { AIR, HASH } from './glsl.js';
import { MAX_LIGHTS } from './uniforms.js';

export const CLOUD_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
in vec2 vUv;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oDist;
${AIR}${HASH}
uniform sampler3D tNoise;
uniform sampler2D tDepth;
uniform mat4 uInvVP;
uniform vec4 uStorm;
uniform vec4 uLightPos[${MAX_LIGHTS}];
uniform vec3 uLightCol[${MAX_LIGHTS}];
uniform float uFrame, uSteps;

const float LOW = 34.0, HIGH = 760.0, FAR = 2700.0;
float storm(vec3 p) { return uStorm.w * smoothstep(265.0, 130.0, length((p - uStorm.xyz) * vec3(1.0, 1.25, 1.0))); }

// The cloud sea: a rolling floor with holes in it.
// Above that, scattered islands of cloud. Above that, almost nothing.
float cover(vec3 p, out float seaTop) {
  vec3 w = vec3(p.x + uTime * 2.2, 0.0, p.z + uTime * 1.1);
  float roll = texture(tNoise, vec3(w.x * 0.00052, 0.21, w.z * 0.00052)).b;
  float roll2 = texture(tNoise, vec3(w.x * 0.0019, 0.63, w.z * 0.0019)).b;
  seaTop = 92.0 + 120.0 * smoothstep(0.32, 0.78, roll) + 46.0 * (roll2 - 0.5);
  float sea = smoothstep(LOW, 74.0, p.y) * (1.0 - smoothstep(seaTop - 46.0, seaTop, p.y));
  float holes = smoothstep(0.30, 0.44, texture(tNoise, vec3(w.x * 0.00085, 0.87, w.z * 0.00085)).b);
  float c = sea * mix(0.34, 0.80, holes);
  float field = texture(tNoise, vec3(w.x * 0.00072 + 0.3, p.y * 0.0011, w.z * 0.00072)).b;
  float mid = smoothstep(190.0, 270.0, p.y) * (1.0 - smoothstep(430.0, 720.0, p.y));
  c = max(c, mid * smoothstep(0.56, 0.74, field) * 0.62);
  c = max(c, storm(p) * 0.80);
  return c;
}
float dens(vec3 p, bool fine) {
  if (p.y < LOW || p.y > HIGH + 60.0) return 0.0;
  float top; float c = cover(p, top);
  if (c < 0.03) return 0.0;
  vec3 w = p + vec3(uTime * 2.6, uTime * -0.5, uTime * 1.3);
  float b = texture(tNoise, w * vec3(0.0034, 0.0046, 0.0034)).r;
  float d = smoothstep(1.0 - c, 1.0 - c + 0.36, b);
  if (d <= 0.0) return 0.0;
  if (fine) {
    vec4 n = texture(tNoise, w * 0.0152 + 0.31);
    float edge = 1.0 - d;
    d -= (1.0 - n.g) * 0.62 * edge + (1.0 - texture(tNoise, w * 0.047).g) * 0.20 * edge;
  }
  return max(d, 0.0);
}
float hg(float mu, float g) { return (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * mu, 1.5)); }

void main() {
  vec4 a = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(a.xyz / a.w - uCam), ro = uCam;
  float z = texture(tDepth, vUv).x;
  float end = FAR;
  if (z < 1.0) { vec4 w = uInvVP * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); end = min(end, distance(w.xyz / w.w, ro)); }
  float t0 = 0.0, t1 = end;
  if (abs(rd.y) > 1e-4) {
    float ta = (LOW - ro.y) / rd.y, tb = (HIGH - ro.y) / rd.y;
    t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb));
  } else if (ro.y < LOW || ro.y > HIGH) t1 = -1.0;
  if (t1 <= t0) { oCol = vec4(0, 0, 0, 1); oDist = vec4(FAR); return; }

  float mu = dot(rd, uKeyDir);
  float phase = min(mix(hg(mu, 0.55), hg(mu, -0.22), 0.45) * 7.0 + 0.2, 1.75);
  float jit = fract(ign(gl_FragCoord.xy) + uFrame * 0.61803);
  float t = t0, T = 1.0, sumT = 0.0, sumD = 0.0;
  vec3 L = vec3(0.0);
  float stepLen = 0.0;
  bool first = true;
  int n = int(uSteps);
  for (int i = 0; i < n; i++) {
    stepLen = 4.5 + t * 0.0165 + float(i) * 0.06;
    if (first) { t += stepLen * jit; first = false; }
    if (t > t1 || T < 0.015) break;
    vec3 p = ro + rd * t;
    float d = dens(p, true);
    d *= smoothstep(FAR, FAR * 0.62, t) * smoothstep(0.0, 9.0, t);
    if (d > 0.004) {
      float sig = d * 0.046;
      // How much sun gets here through the cloud around it.
      float od = 0.0, s = 9.0;
      vec3 q = p;
      for (int j = 0; j < 4; j++) { q += uKeyDir * s; od += dens(q, j < 2) * s; s *= 2.1; }
      float sun = exp(-od * 0.034) * 0.72 + exp(-od * 0.0085) * 0.28;
      float powder = 1.0 - exp(-d * 5.0 - 0.35);
      float up = clamp((p.y - LOW) / 190.0, 0.0, 1.0);
      float st = storm(p);
      vec3 amb = mix(uAmb * vec3(0.42, 0.40, 0.52), mix(uAmb, uMid * 1.2 + uHor * 0.22, 0.5), up) * (0.55 + 0.45 * exp(-dens(p + vec3(0, 22, 0), false) * 1.5));
      vec3 e = uKey * sun * powder * phase * 1.25 + amb * 0.62;
      e *= 1.0 - st * 0.66;
      e = mix(e, e * vec3(0.72, 0.70, 1.05), st);
      for (int k = 0; k < ${MAX_LIGHTS}; k++) {
        vec4 lp = uLightPos[k];
        if (lp.w <= 0.0) continue;
        vec3 v = lp.xyz - p;
        float r2 = dot(v, v), R = lp.w;
        e += uLightCol[k] * (R * R / (r2 * 6.0 + R * 18.0)) * exp(-sqrt(r2) / R * 1.4);
      }
      float dT = exp(-sig * stepLen * 1.55);
      L += T * (1.0 - dT) * e;
      sumD += t * T * (1.0 - dT); sumT += T * (1.0 - dT);
      T *= dT;
      t += stepLen;
    } else t += stepLen * 1.9;
  }
  float dist = sumT > 0.001 ? sumD / sumT : FAR;
  if (T < 0.02) T = 0.0;
  // Haze in front of the cloud, laid over just the part the cloud covers.
  vec4 h = haze(ro, rd, dist);
  L = mix(L, h.rgb * (1.0 - T), h.a);
  oCol = vec4(L, T);
  oDist = vec4(dist);
}
`;

// Blend with the last frame, moved to where it belongs now. This is what turns
// a noisy handful of samples into smooth cloud.
export const CLOUD_BLEND = /* glsl */`
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oDist;
uniform sampler2D tNow, tNowDist, tOld, tOldDist;
uniform mat4 uInvVP, uPrevVP;
uniform vec3 uCam;
uniform vec2 uCloudRes;
uniform float uKeep;
void main() {
  vec4 now = texture(tNow, vUv);
  float dist = texture(tNowDist, vUv).r;
  vec4 a = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(a.xyz / a.w - uCam);
  vec4 p = uPrevVP * vec4(uCam + rd * min(dist, 2000.0), 1.0);
  vec2 uv = p.xy / p.w * 0.5 + 0.5;
  vec4 lo = now, hi = now, mean = now;
  float dn = dist;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    if (x == 0 && y == 0) continue;
    vec2 q = vUv + vec2(x, y) / uCloudRes;
    vec4 c = texture(tNow, q);
    lo = min(lo, c); hi = max(hi, c); mean += c;
    dn = min(dn, texture(tNowDist, q).r);
  }
  mean /= 9.0;
  vec4 pad = (hi - lo) * 0.12;
  bool ok = p.w > 0.0 && all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)));
  vec4 old = clamp(texture(tOld, uv), lo - pad, hi + pad);
  oCol = ok ? mix(now, old, uKeep) : mean;
  oDist = vec4(ok ? mix(dist, texture(tOldDist, uv).r, uKeep * 0.8) : dist);
}
`;
