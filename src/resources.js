// Helium gusts: columns of rising particles that the player flies into to
// harvest helium. Each gust has a trigger radius; overlap accrues helium.
import * as THREE from 'three';

const GUST_COUNT = 9;
const SPAWN_RADIUS = 700;
const GUST_HEIGHT = 240;
const TRIGGER_RADIUS = 26;
const HARVEST_RATE = 14;       // helium per second while inside a gust
const PARTICLES_PER_GUST = 90;

export function createResources(scene, state) {
  const gusts = [];
  for (let i = 0; i < GUST_COUNT; i++) {
    gusts.push(makeGust(scene));
  }
  state.gusts = gusts;
  return gusts;
}

function makeGust(scene) {
  const r = 140 + Math.random() * SPAWN_RADIUS;
  const a = Math.random() * Math.PI * 2;
  const base = new THREE.Vector3(Math.cos(a) * r, -50, Math.sin(a) * r);

  const n = PARTICLES_PER_GUST;
  const positions = new Float32Array(n * 3);
  const speeds = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * TRIGGER_RADIUS * 1.2;
    positions[i * 3 + 1] = Math.random() * GUST_HEIGHT;
    positions[i * 3 + 2] = (Math.random() - 0.5) * TRIGGER_RADIUS * 1.2;
    speeds[i] = 30 + Math.random() * 40;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const tex = makeDotTexture();
  const mat = new THREE.PointsMaterial({
    size: 5,
    map: tex,
    color: 0x9fe8ff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.position.copy(base);
  scene.add(points);

  // a faint ground glow marking the gust source
  const marker = new THREE.Mesh(
    new THREE.CircleGeometry(TRIGGER_RADIUS, 24),
    new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.copy(base);
  marker.position.y = -56;
  scene.add(marker);

  return { base, points, speeds, geo, triggerRadius: TRIGGER_RADIUS, height: GUST_HEIGHT };
}

const _flat = new THREE.Vector2();

export function updateResources(state, dt) {
  const b = state.balloon.position;
  state.harvestingNow = false;

  for (const gust of state.gusts) {
    // animate particles rising and wrapping
    const arr = gust.geo.attributes.position.array;
    for (let i = 0; i < gust.speeds.length; i++) {
      let y = arr[i * 3 + 1] + gust.speeds[i] * dt;
      if (y > gust.height) {
        y -= gust.height;
        arr[i * 3 + 0] = (Math.random() - 0.5) * gust.triggerRadius * 1.2;
        arr[i * 3 + 2] = (Math.random() - 0.5) * gust.triggerRadius * 1.2;
      }
      arr[i * 3 + 1] = y;
    }
    gust.geo.attributes.position.needsUpdate = true;

    // harvest if the balloon is within the gust column
    _flat.set(b.x - gust.base.x, b.z - gust.base.z);
    const within = _flat.length() < gust.triggerRadius &&
      b.y > gust.base.y && b.y < gust.base.y + gust.height + 20;
    if (within) {
      state.resources.helium += HARVEST_RATE * dt;
      state.harvestingNow = true;
    }
  }
}

function makeDotTexture() {
  const s = 64;
  const cnv = document.createElement('canvas');
  cnv.width = cnv.height = s;
  const ctx = cnv.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(180,235,255,0.8)');
  g.addColorStop(1, 'rgba(120,200,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(cnv);
  return tex;
}
