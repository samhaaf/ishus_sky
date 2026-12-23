// Shared shader code: the sky, the haze, and how both hide things.
export const AIR = /* glsl */`
uniform float uTime, uStars, uAurora, uThin;
uniform vec3 uCam, uSun, uKeyDir, uZen, uMid, uHor, uGlow, uLow, uKey, uAmb, uMurk;

vec3 skyBase(vec3 d) {
  float h = d.y;
  vec3 c = mix(uHor, uMid, smoothstep(-0.02, 0.20, h));
  c = mix(c, uZen, smoothstep(0.08, 0.72, h));
  c = mix(c, uLow, smoothstep(0.0, -0.16, h) * 0.85);
  float mu = max(dot(d, uSun), 0.0);
  vec2 az = normalize(d.xz + 1e-5), saz = normalize(uSun.xz);
  float side = max(dot(az, saz), 0.0);
  float band = exp(-abs(h - 0.015) * 8.5);
  // The far side of the sky keeps the night a little longer.
  c *= mix(vec3(0.62, 0.70, 0.95), vec3(1.0), 0.25 + 0.75 * smoothstep(-0.6, 0.9, dot(az, saz) + h * 0.6));
  c += uGlow * (band * (0.20 * pow(side, 2.0) + 0.34 * pow(side, 9.0)) + 0.10 * pow(mu, 9.0) + 0.26 * pow(mu, 90.0));
  return c;
}

// Haze between the eye and a point. rgb = its colour, a = how much of it.
// Thin everywhere, and thick down in the murk.
vec4 haze(vec3 ro, vec3 rd, float dist) {
  const float H = 34.0;
  float a = dist * 0.00036;
  float k = rd.y / H;
  float q = abs(k * dist) < 0.001 ? dist : (1.0 - exp(-clamp(dist * k, -30.0, 60.0))) / k;
  float m = 0.0068 * exp(-(max(ro.y, -70.0) + 45.0) / H) * q;
  // Seen from above, the murk closes over like deep water.
  float above = smoothstep(70.0, 210.0, ro.y);
  m = clamp(m * (1.0 + above * 2.6), 0.0, 40.0);
  vec3 far = skyBase(normalize(vec3(rd.x, max(rd.y, -0.02) * 0.6 + 0.015, rd.z)));
  // Light sifting down from above, and none from below.
  vec3 murk = uMurk * (1.0 + 1.6 * smoothstep(-0.2, 0.9, rd.y)) + uGlow * 0.012 * pow(max(dot(rd, uKeyDir), 0.0), 3.0);
  murk *= 1.0 + above * vec3(0.7, 1.5, 1.7);
  float f = 1.0 - exp(-(a + m));
  return vec4(mix(far, murk, m / (a + m + 1e-6)), f);
}
`;

export const HASH = /* glsl */`
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

// For glowing things, drawn after the clouds: fade behind solid things,
// behind cloud, and into the haze.
export const VEIL = /* glsl */`
uniform sampler2D tDepth, tCloud, tCloudDist;
uniform vec2 uRes, uNearFar;
float veil(vec3 world, float viewZ, float soft) {
  vec2 uv = gl_FragCoord.xy / uRes;
  float z = texture(tDepth, uv).x;
  float solid = uNearFar.x * uNearFar.y / (uNearFar.y - z * (uNearFar.y - uNearFar.x));
  float v = z >= 1.0 ? 1.0 : clamp((solid - viewZ) / soft, 0.0, 1.0);
  float dist = distance(world, uCam);
  float thru = texture(tCloud, uv).a, cd = texture(tCloudDist, uv).r;
  v *= mix(1.0, thru, smoothstep(cd * 0.72, cd * 1.15 + 10.0, dist));
  return v * (1.0 - haze(uCam, (world - uCam) / max(dist, 0.01), dist).a);
}
`;

export const FULL_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
