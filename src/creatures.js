// Geometric sky creatures. v1 species: the "sky octopus" — a domed body with
// dangling tentacles that drifts, bobs, and wanders harmlessly.
import * as THREE from 'three';

const COUNT = 14;
const SPAWN_RADIUS = 900;
const MIN_Y = 50;
const MAX_Y = 320;
const WANDER_SPEED = 7;

const PALETTE = [0x9b8cff, 0xff9bd2, 0x7fe3c0, 0xffd089, 0x8fcbff];

export function createCreatures(scene, state) {
  const creatures = [];
  for (let i = 0; i < COUNT; i++) {
    const c = makeOctopus(PALETTE[i % PALETTE.length]);
    placeRandom(c.group);
    c.wanderTarget = randomTarget();
    c.phase = Math.random() * Math.PI * 2;
    c.bobAmp = 1.5 + Math.random() * 2.5;
    c.spin = (Math.random() - 0.5) * 0.3;
    scene.add(c.group);
    creatures.push(c);
  }
  state.creatures = creatures;
  return creatures;
}

function makeOctopus(color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.45, metalness: 0.1, flatShading: true,
    emissive: new THREE.Color(color).multiplyScalar(0.12),
  });

  // body: a squashed icosahedron dome
  const bodyGeo = new THREE.IcosahedronGeometry(6, 1);
  bodyGeo.scale(1, 0.7, 1);
  const body = new THREE.Mesh(bodyGeo, mat);
  group.add(body);

  // two eye-like spheres for character
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: 0.3 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), eyeMat);
    eye.position.set(sx * 2.6, 1.2, 4.4);
    group.add(eye);
  }

  // tentacles: tapered cones hanging below
  const tentacles = [];
  const tentN = 7;
  for (let i = 0; i < tentN; i++) {
    const a = (i / tentN) * Math.PI * 2;
    const seg = new THREE.Group();
    const len = 7 + Math.random() * 3;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, len, 7),
      mat
    );
    cone.position.y = -len / 2;
    cone.rotation.x = Math.PI; // point downward
    seg.add(cone);
    seg.position.set(Math.cos(a) * 3.2, -2.4, Math.sin(a) * 3.2);
    seg.userData.baseRot = a;
    group.add(seg);
    tentacles.push(seg);
  }

  return { group, tentacles, wanderTarget: null, phase: 0, bobAmp: 2, spin: 0 };
}

function placeRandom(group) {
  const r = 120 + Math.random() * SPAWN_RADIUS;
  const a = Math.random() * Math.PI * 2;
  group.position.set(Math.cos(a) * r, MIN_Y + Math.random() * (MAX_Y - MIN_Y), Math.sin(a) * r);
}

function randomTarget() {
  const r = Math.random() * SPAWN_RADIUS;
  const a = Math.random() * Math.PI * 2;
  return new THREE.Vector3(Math.cos(a) * r, MIN_Y + Math.random() * (MAX_Y - MIN_Y), Math.sin(a) * r);
}

const _dir = new THREE.Vector3();

export function updateCreatures(state, dt, t) {
  for (const c of state.creatures) {
    const g = c.group;

    // steer toward wander target
    _dir.copy(c.wanderTarget).sub(g.position);
    const dist = _dir.length();
    if (dist < 24) {
      c.wanderTarget = randomTarget();
    } else {
      _dir.multiplyScalar(1 / dist);
      g.position.addScaledVector(_dir, WANDER_SPEED * dt);
      // face direction of travel (yaw only)
      const targetYaw = Math.atan2(_dir.x, _dir.z);
      g.rotation.y = lerpAngle(g.rotation.y, targetYaw, 0.02);
    }

    // gentle bob
    g.position.y += Math.sin(t * 0.8 + c.phase) * c.bobAmp * dt;
    g.rotation.y += c.spin * dt;

    // undulate tentacles
    for (let i = 0; i < c.tentacles.length; i++) {
      const seg = c.tentacles[i];
      const sway = Math.sin(t * 2 + i * 0.7 + c.phase) * 0.35;
      seg.rotation.x = sway;
      seg.rotation.z = Math.cos(t * 1.6 + i) * 0.2;
    }
  }
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}
