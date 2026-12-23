// A small block of tiling noise, made once at load, that the clouds are cut from.
// R: billowy base shape   G: fine wisps   B: soft large-scale weather
import { Data3DTexture, LinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';
import { rng } from '../sim/layout.js';

export function makeNoise(N = 64) {
  const r = rng(9);
  const cells = (n) => { const a = new Float32Array(n * n * n * 3); for (let i = 0; i < a.length; i++) a[i] = r(); return { n, a }; };
  const worley = ({ n, a }, x, y, z) => {
    const px = x * n, py = y * n, pz = z * n;
    const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
    let best = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = ix + i, cy = iy + j, cz = iz + k;
      const o = ((((cz % n) + n) % n) * n * n + (((cy % n) + n) % n) * n + (((cx % n) + n) % n)) * 3;
      const dx = cx + a[o] - px, dy = cy + a[o + 1] - py, dz = cz + a[o + 2] - pz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) best = d;
    }
    return 1 - Math.min(1, Math.sqrt(best));
  };
  const lattice = (n) => { const a = new Float32Array(n * n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return { n, a }; };
  const s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const value = ({ n, a }, x, y, z) => {
    const px = x * n, py = y * n, pz = z * n;
    const x0 = Math.floor(px), y0 = Math.floor(py), z0 = Math.floor(pz);
    const fx = s(px - x0), fy = s(py - y0), fz = s(pz - z0);
    const g = (i, j, k) => a[((z0 + k) % n) * n * n + ((y0 + j) % n) * n + ((x0 + i) % n)];
    const l = (p, q, t) => p + (q - p) * t;
    return l(l(l(g(0, 0, 0), g(1, 0, 0), fx), l(g(0, 1, 0), g(1, 1, 0), fx), fy), l(l(g(0, 0, 1), g(1, 0, 1), fx), l(g(0, 1, 1), g(1, 1, 1), fx), fy), fz);
  };
  const w1 = cells(4), w2 = cells(9), w3 = cells(18), v1 = lattice(4), v2 = lattice(8), v3 = lattice(16), b1 = lattice(3), b2 = lattice(6);
  const data = new Uint8Array(N * N * N * 4);
  let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = z / N;
    const a = worley(w1, u, v, w), b = worley(w2, u, v, w), c = worley(w3, u, v, w);
    const perlin = value(v1, u, v, w) * 0.55 + value(v2, u, v, w) * 0.3 + value(v3, u, v, w) * 0.15;
    const bill = a * 0.62 + b * 0.27 + c * 0.11;
    data[o++] = Math.min(255, 255 * Math.max(0, (bill * 0.68 + perlin * 0.42 - 0.18) * 1.22));
    data[o++] = 255 * (b * 0.6 + c * 0.4);
    data[o++] = 255 * (value(b1, u, v, w) * 0.68 + value(b2, u, v, w) * 0.32);
    data[o++] = 255 * perlin;
  }
  const t = new Data3DTexture(data, N, N, N);
  t.format = RGBAFormat; t.type = UnsignedByteType;
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
