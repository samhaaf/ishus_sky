// The player: a hot air balloon with buoyant, momentum-based movement.
import * as THREE from 'three';

// --- Tuning (the "feel" lives here) ---
const H_ACCEL = 26;      // horizontal thrust
const H_DRAG = 1.7;      // horizontal drag (higher = coasts less)
const LIFT_ACCEL = 30;   // active up thrust (Space)
const VENT_ACCEL = 26;   // active down thrust (Shift)
const V_DRAG = 1.4;      // vertical drag
const BUOYANCY = 6;      // restoring pull toward rest altitude
const REST_ALT = 130;    // altitude the balloon gently settles toward
const MAX_ALT = 380;
const MIN_ALT = 16;      // don't let the player slam the ground in v1
const WIND = new THREE.Vector3(1.4, 0, 0.8); // constant gentle sky drift

export function createBalloon(scene, state) {
  const group = new THREE.Group();

  // envelope (the balloon canopy)
  const envGeo = new THREE.SphereGeometry(7, 24, 18);
  envGeo.scale(1, 1.25, 1);
  const envMat = new THREE.MeshStandardMaterial({
    color: 0xff7a59,
    roughness: 0.6,
    metalness: 0.05,
    flatShading: false,
  });
  const envelope = new THREE.Mesh(envGeo, envMat);
  envelope.position.y = 11;
  group.add(envelope);

  // colored stripes via thin rings
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7.05, 0.5, 8, 28), stripeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 11 + (i - 1) * 4.4;
    ring.scale.set(1, 1, 1 + (1 - Math.abs(i - 1)) * 0.0);
    // squash rings to follow the egg shape a touch
    const k = 1 - Math.pow((ring.position.y - 11) / 9, 2) * 0.25;
    ring.scale.set(k, k, k);
    group.add(ring);
  }

  // suspension lines
  const lineMat = new THREE.LineBasicMaterial({ color: 0x3a2c22 });
  const basketTop = 1.6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(a) * 1.6, basketTop, Math.sin(a) * 1.6),
      new THREE.Vector3(Math.cos(a) * 4.5, 6, Math.sin(a) * 4.5),
    ];
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
  }

  // basket
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.9 });
  const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 3), basketMat);
  basket.position.y = 0.2;
  group.add(basket);

  // a little burner glow under the envelope
  const burner = new THREE.PointLight(0xffa64d, 0, 26);
  burner.position.y = 6;
  group.add(burner);
  group.userData.burner = burner;

  group.position.set(0, REST_ALT, 0);
  scene.add(group);

  state.balloon = {
    group,
    position: group.position,
    velocity: new THREE.Vector3(),
    yaw: 0,
  };

  return group;
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _accel = new THREE.Vector3();

export function updateBalloon(state, dt) {
  const b = state.balloon;
  const input = state.input;
  const camYaw = state.camera.yaw;

  // camera-relative movement basis (on the horizontal plane)
  _fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));

  _accel.set(0, 0, 0);
  if (input.held('KeyW') || input.held('ArrowUp')) _accel.add(_fwd);
  if (input.held('KeyS') || input.held('ArrowDown')) _accel.sub(_fwd);
  if (input.held('KeyD') || input.held('ArrowRight')) _accel.add(_right);
  if (input.held('KeyA') || input.held('ArrowLeft')) _accel.sub(_right);
  if (_accel.lengthSq() > 0) _accel.normalize().multiplyScalar(H_ACCEL);

  // vertical control
  let vy = 0;
  const lifting = input.held('Space');
  const venting = input.held('ShiftLeft') || input.held('ShiftRight');
  if (lifting) vy += LIFT_ACCEL;
  if (venting) vy -= VENT_ACCEL;
  // gentle buoyancy toward the rest band
  vy += (REST_ALT - b.position.y) * BUOYANCY * 0.02;

  // integrate velocity
  b.velocity.x += (_accel.x + WIND.x) * dt;
  b.velocity.z += (_accel.z + WIND.z) * dt;
  b.velocity.y += vy * dt;

  // drag
  const hDrag = Math.exp(-H_DRAG * dt);
  b.velocity.x *= hDrag;
  b.velocity.z *= hDrag;
  b.velocity.y *= Math.exp(-V_DRAG * dt);

  // integrate position
  b.position.addScaledVector(b.velocity, dt);

  // altitude clamp (soft)
  if (b.position.y > MAX_ALT) { b.position.y = MAX_ALT; b.velocity.y = Math.min(0, b.velocity.y); }
  if (b.position.y < MIN_ALT) { b.position.y = MIN_ALT; b.velocity.y = Math.max(0, b.velocity.y * 0.4); }

  // lean the balloon into its horizontal motion for life
  const lean = 0.05;
  b.group.rotation.z = THREE.MathUtils.lerp(b.group.rotation.z, -b.velocity.x * lean * 0.06, 0.08);
  b.group.rotation.x = THREE.MathUtils.lerp(b.group.rotation.x, b.velocity.z * lean * 0.06, 0.08);
  // a slow idle bob
  b.group.position.y += Math.sin(performance.now() * 0.001) * 0.012;

  // burner glow when lifting
  const burner = b.group.userData.burner;
  burner.intensity = THREE.MathUtils.lerp(burner.intensity, lifting ? 3.2 : 0.0, 0.15);
}
