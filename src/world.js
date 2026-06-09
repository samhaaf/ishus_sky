// World: atmosphere/sky background, lighting, distant ground, drifting clouds.
import * as THREE from 'three';

const GROUND_Y = 0;
const WORLD_RADIUS = 2600;

export function createWorld(scene) {
  // --- Atmosphere: vertical gradient via a large inverted sphere ---
  const skyGeo = new THREE.SphereGeometry(WORLD_RADIUS, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2b5c9c) },
      midColor: { value: new THREE.Color(0x8fc1e8) },
      botColor: { value: new THREE.Color(0xdfe9ef) },
      offset: { value: 380.0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      uniform vec3 topColor; uniform vec3 midColor; uniform vec3 botColor;
      uniform float offset;
      void main() {
        float h = normalize(vWorldPos + vec3(0.0, offset, 0.0)).y;
        vec3 col;
        if (h > 0.0) col = mix(midColor, topColor, pow(clamp(h,0.0,1.0), 0.7));
        else col = mix(midColor, botColor, pow(clamp(-h,0.0,1.0), 0.5));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // distance haze so the ground fades and the sky feels deep
  scene.fog = new THREE.Fog(0xa9cbe4, 700, 2400);

  // --- Lighting ---
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.1);
  sun.position.set(-400, 600, 300);
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xbfe0ff, 0x6b7b66, 0.9);
  scene.add(hemi);
  scene.add(new THREE.AmbientLight(0x33414f, 0.4));

  // --- Ground: low, barren, far below. A resource layer, not a home. ---
  const ground = createGround();
  scene.add(ground);

  // --- Clouds ---
  const clouds = createClouds(scene);

  return {
    sky,
    ground,
    clouds,
    update(dt, t) {
      // slow drift of clouds across the sky
      for (const c of clouds) {
        c.position.x += c.userData.driftX * dt;
        c.position.z += c.userData.driftZ * dt;
        c.position.y += Math.sin(t * 0.2 + c.userData.phase) * 0.4 * dt;
        // wrap clouds around the play area so the sky never empties
        if (c.position.x > WORLD_RADIUS * 0.5) c.position.x -= WORLD_RADIUS;
        if (c.position.x < -WORLD_RADIUS * 0.5) c.position.x += WORLD_RADIUS;
        if (c.position.z > WORLD_RADIUS * 0.5) c.position.z -= WORLD_RADIUS;
        if (c.position.z < -WORLD_RADIUS * 0.5) c.position.z += WORLD_RADIUS;
      }
    },
  };
}

function createGround() {
  const size = WORLD_RADIUS * 1.6;
  const seg = 110;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);

  // gentle barren undulation
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h =
      Math.sin(x * 0.0016) * Math.cos(z * 0.0014) * 26 +
      Math.sin(x * 0.006 + z * 0.004) * 8 +
      (Math.random() - 0.5) * 3;
    pos.setY(i, h - 60); // sit the ground well below the play band
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0x6f6a57,
    roughness: 1.0,
    metalness: 0.0,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = GROUND_Y;

  // scatter a few dark rocks to read as "inhospitable"
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x4a4636, roughness: 1, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 240);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < rocks.count; i++) {
    const r = 200 + Math.random() * (WORLD_RADIUS * 0.55);
    const a = Math.random() * Math.PI * 2;
    p.set(Math.cos(a) * r, -58 + Math.random() * 6, Math.sin(a) * r);
    const sc = 4 + Math.random() * 16;
    s.set(sc, sc * (0.5 + Math.random()), sc);
    q.setFromEuler(new THREE.Euler(Math.random(), Math.random() * 6, Math.random()));
    m.compose(p, q, s);
    rocks.setMatrixAt(i, m);
  }
  mesh.add(rocks);
  return mesh;
}

function createClouds(scene) {
  const clouds = [];
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.9,
    flatShading: true,
  });

  for (let i = 0; i < 26; i++) {
    const group = new THREE.Group();
    const puffs = 4 + Math.floor(Math.random() * 5);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      const sc = 14 + Math.random() * 26;
      puff.scale.set(sc * (1 + Math.random()), sc * (0.6 + Math.random() * 0.3), sc * (1 + Math.random()));
      puff.position.set(
        (Math.random() - 0.5) * 70,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 70
      );
      group.add(puff);
    }
    group.position.set(
      (Math.random() - 0.5) * WORLD_RADIUS,
      40 + Math.random() * 260,
      (Math.random() - 0.5) * WORLD_RADIUS
    );
    group.userData.driftX = (Math.random() - 0.5) * 6;
    group.userData.driftZ = (Math.random() - 0.5) * 6;
    group.userData.phase = Math.random() * Math.PI * 2;
    scene.add(group);
    clouds.push(group);
  }
  return clouds;
}
