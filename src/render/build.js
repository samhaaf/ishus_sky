// Making things out of simple shapes: every object is a handful of coloured
// solids melted into one mesh, all drawn with one kind of material.
import * as THREE from 'three';
import { U } from './uniforms.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();

export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = []; }

  // o: at [x,y,z], rot [x,y,z], scale n|[x,y,z], glow (0..n), sway (0..1 weight), smooth, tint(v, n) -> colour
  add(geo, color, o = {}) {
    const { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, glow = 0, sway = 0, smooth = false, tint = null, jag = 0 } = o;
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    _m.compose(_p.set(...at), _q.setFromEuler(_e.set(...rot)), _s.set(...s));
    let g = geo;
    if (jag) {
      g = geo.clone();
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
        const k = 1 + (Math.sin(x * 12.7 + y * 7.1 + z * 19.3 + jag * 91) * 0.5) * 0.36;
        a.setXYZ(i, x * k, y * k, z * k);
      }
    }
    if (!smooth) { g = g.index ? g.toNonIndexed() : g.clone(); g.computeVertexNormals(); } else if (g.index) g = g.toNonIndexed();
    const P = g.attributes.position, N = g.attributes.normal;
    _nm.getNormalMatrix(_m);
    _c.set(color);
    const c = [_c.r, _c.g, _c.b];
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m);
      _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize();
      this.pos.push(_v.x, _v.y, _v.z); this.nor.push(_n.x, _n.y, _n.z);
      let q = c;
      if (tint) { const t = tint(_v, _n); if (t) { _c.set(t); q = [_c.r, _c.g, _c.b]; } }
      this.col.push(...q);
      this.fx.push(glow, typeof sway === 'function' ? sway(_v) : sway);
    }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 2));
    return g;
  }
  mesh(o) { const m = new THREE.Mesh(this.geometry(), skin(o)); m.castShadow = m.receiveShadow = true; return m; }
}

const SWAY = {
  none: '',
  // leaves and grass in the wind
  leaf: `float a = aFx.y; vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
    transformed.x += sin(uTime * 1.1 + wp.x * 0.13 + wp.z * 0.09) * a * 0.55; transformed.z += cos(uTime * 0.9 + wp.x * 0.11) * a * 0.42;`,
  // tentacles: the further down, the more they swing
  trail: `float a = aFx.y; float ph = uPhase + atan(position.z, position.x) * 1.5;
    transformed.x += sin(uTime * 1.7 + ph - a * 2.4) * a * a * 1.7; transformed.z += cos(uTime * 1.4 + ph - a * 2.1) * a * a * 1.7;
    transformed.y += sin(uTime * 1.7 + uPhase) * a * 0.35; transformed.xz *= 1.0 + 0.09 * sin(uTime * 1.7 + uPhase) * (1.0 - a);`,
  // wings
  flap: `float a = aFx.y; transformed.y += sin(uTime * uBeat + uPhase - position.z * 0.32) * a * a * 2.7; transformed.x *= 1.0 - 0.08 * a * abs(sin(uTime * uBeat + uPhase));`,
  // a very large tail
  swim: `float k = clamp((position.z + 20.0) / -70.0, 0.0, 1.0); transformed.y += sin(uTime * 0.75 + position.z * 0.045 + uPhase) * (1.2 + k * k * 11.0);
    transformed.y += sin(uTime * 0.75 + 1.2 + uPhase) * aFx.y * 7.0;`,
};

// o: glow (multiplies glowing parts), sway (a name above), rough, metal, double, rim
export function skin(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.78, metalness: o.metal ?? 0.04, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  const u = m.userData.u = { uLit: { value: o.glow ?? 1 }, uPhase: { value: o.phase ?? 0 }, uBeat: { value: o.beat ?? 1.6 }, uRimK: { value: o.rim ?? 1 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uTime: U.uTime, uRim: U.uRim });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aFx; varying vec2 vFx; uniform float uTime, uPhase, uBeat;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFx = aFx; { ${SWAY[o.sway || 'none']} }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFx; uniform float uLit, uRimK; uniform vec3 uRim, uTint;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vFx.x * uLit * uTint;')
      .replace('#include <opaque_fragment>', `
        float rimF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.2);
        outgoingLight += uRim * rimF * uRimK * (0.55 + 0.45 * normal.y);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'skin-' + (o.sway || 'none');
  return m;
}

const cache = {};
const memo = (k, f) => (cache[k] ||= f());
export const S = {
  box: () => memo('box', () => new THREE.BoxGeometry(1, 1, 1)),
  ico: (d = 0) => memo('ico' + d, () => new THREE.IcosahedronGeometry(1, d)),
  oct: () => memo('oct', () => new THREE.OctahedronGeometry(1, 0)),
  dod: () => memo('dod', () => new THREE.DodecahedronGeometry(1, 0)),
  tet: () => memo('tet', () => new THREE.TetrahedronGeometry(1, 0)),
  cyl: (n = 8, top = 1) => memo(`cyl${n}-${top}`, () => new THREE.CylinderGeometry(top, 1, 1, n, 1)),
  tube: (n = 8) => memo('tube' + n, () => new THREE.CylinderGeometry(1, 1, 1, n, 1, true)),
  cone: (n = 6) => memo('cone' + n, () => new THREE.ConeGeometry(1, 1, n, 1)),
  ball: (n = 14) => memo('ball' + n, () => new THREE.SphereGeometry(1, n, Math.round(n * 0.7))),
  ring: (t = 0.06, n = 40, k = 6) => memo(`ring${t}-${n}-${k}`, () => new THREE.TorusGeometry(1, t, k, n)),
};
// A rod from a to b.
export function rod(b, a, c, r, color, o = {}) {
  const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const e = new THREE.Euler().setFromQuaternion(q), m = A.add(C).multiplyScalar(0.5);
  return b.add(S.cyl(o.sides || 6), color, { at: m.toArray(), rot: [e.x, e.y, e.z], scale: [r, len, r], ...o });
}
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
