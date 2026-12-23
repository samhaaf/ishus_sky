// Little portraits of each thing you can build, drawn once at load.
import * as THREE from 'three';
export function makeIcons(renderer, geos, size = 128) {
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 200), out = {};
  const key = new THREE.DirectionalLight(0xfff0dd, 4.2), fill = new THREE.HemisphereLight(0xaecbff, 0x6a5a70, 3); key.position.set(4, 8, 6); scene.add(key, fill);
  const px = new Uint8Array(size * size * 4), c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  for (const k in geos) {
    const m = new THREE.Mesh(geos[k], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); scene.add(m); geos[k].computeBoundingSphere(); const s = geos[k].boundingSphere, d = s.radius * 4.3;
    cam.position.set(s.center.x + d * 0.62, s.center.y + d * 0.36, s.center.z + d * 0.7); cam.lookAt(s.center); cam.updateMatrixWorld();
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    const im = x.createImageData(size, size); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const a = ((size - 1 - j) * size + i) * 4, b = (j * size + i) * 4; for (let q = 0; q < 3; q++) im.data[b + q] = 255 * Math.pow(px[a + q] / 255, 1 / 2.2); im.data[b + 3] = px[a + 3]; }
    x.putImageData(im, 0, 0); out[k] = c.toDataURL(); scene.remove(m); m.material.dispose();
  }
  renderer.setRenderTarget(null); rt.dispose(); return out;
}
