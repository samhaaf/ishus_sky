// Third-person follow + orbit camera. Smoothly trails the balloon.
import * as THREE from 'three';

const DIST = 34;
const HEIGHT = 14;
const FOLLOW_LERP = 0.06;
const ORBIT_SPEED = 1.8;        // keyboard orbit (Q/E)
const DRAG_SENS = 0.005;        // mouse drag → yaw/pitch
const MIN_PITCH = -0.25;
const MAX_PITCH = 0.9;

export function createCameraController(camera, state) {
  state.camera = { yaw: 0, pitch: 0.12, distance: DIST };

  const _ideal = new THREE.Vector3();
  const _look = new THREE.Vector3();

  return {
    update(dt) {
      const c = state.camera;
      const input = state.input;

      // orbit from mouse drag (consumed) ...
      c.yaw -= input.dragDX * DRAG_SENS;
      c.pitch -= input.dragDY * DRAG_SENS;
      input.dragDX = 0; input.dragDY = 0;

      // ... and keyboard fallback
      if (input.held('KeyQ')) c.yaw += ORBIT_SPEED * dt;
      if (input.held('KeyE')) c.yaw -= ORBIT_SPEED * dt;

      c.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, c.pitch));

      const target = state.balloon.position;
      const cp = Math.cos(c.pitch);
      _ideal.set(
        target.x + Math.sin(c.yaw) * cp * c.distance,
        target.y + HEIGHT + Math.sin(c.pitch) * c.distance,
        target.z + Math.cos(c.yaw) * cp * c.distance
      );

      camera.position.lerp(_ideal, 1 - Math.pow(1 - FOLLOW_LERP, dt * 60));
      _look.copy(target).add(new THREE.Vector3(0, 6, 0));
      camera.lookAt(_look);
    },
  };
}
