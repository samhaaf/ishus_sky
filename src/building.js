// Building: toggle build mode, preview a ghost block in front of the balloon,
// and spend helium to place a persistent floating sky-base block.
import * as THREE from 'three';

const BUILD_COST = 10;
const PLACE_DISTANCE = 22;   // how far in front of the balloon the block sits
const BLOCK_SIZE = 8;

export function createBuilding(scene, state) {
  state.mode = 'fly';
  state.builds = [];
  state.buildCost = BUILD_COST;

  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0x8fffc0, transparent: true, opacity: 0.45, roughness: 0.4,
  });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE * 0.5, BLOCK_SIZE), ghostMat);
  ghost.visible = false;
  scene.add(ghost);

  const _ghostState = { ghost, ghostMat };

  return {
    update(dt, onToast) {
      const input = state.input;

      // toggle build mode (edge event)
      if (input.pressedBuildToggle) {
        input.pressedBuildToggle = false;
        state.mode = state.mode === 'build' ? 'fly' : 'build';
        ghost.visible = state.mode === 'build';
      }

      if (state.mode !== 'build') {
        // swallow stray place clicks while flying
        input.pressedPlace = false;
        return;
      }

      // position the ghost in front of and slightly below the balloon,
      // using the camera yaw so it appears where the player is looking.
      const yaw = state.camera.yaw;
      const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const b = state.balloon.position;
      ghost.position.copy(b).addScaledVector(fwd, PLACE_DISTANCE);
      ghost.position.y = b.y - 8;

      const affordable = state.resources.helium >= BUILD_COST;
      ghostMat.color.setHex(affordable ? 0x8fffc0 : 0xff7a7a);

      // place (click or Enter)
      if (input.pressedPlace) {
        input.pressedPlace = false;
        if (affordable) {
          placeBlock(scene, state, ghost.position);
          state.resources.helium -= BUILD_COST;
          onToast?.(`Sky-base block placed · -${BUILD_COST} helium`);
        } else {
          onToast?.(`Need ${BUILD_COST} helium to build`);
        }
      }
    },
  };
}

const BLOCK_COLORS = [0xcdd6e0, 0xb8c4d0, 0xd6c2a8];

function placeBlock(scene, state, pos) {
  const mat = new THREE.MeshStandardMaterial({
    color: BLOCK_COLORS[state.builds.length % BLOCK_COLORS.length],
    roughness: 0.7, metalness: 0.1, flatShading: true,
  });
  const block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE * 0.5, BLOCK_SIZE), mat);
  block.position.copy(pos);

  // a thin support rim so bases read as "platforms"
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(BLOCK_SIZE * 1.08, 0.6, BLOCK_SIZE * 1.08),
    new THREE.MeshStandardMaterial({ color: 0x7f8a99, roughness: 0.6 })
  );
  rim.position.y = BLOCK_SIZE * 0.25;
  block.add(rim);

  // pop-in animation flag
  block.scale.setScalar(0.01);
  block.userData.spawnT = 0;

  scene.add(block);
  state.builds.push(block);
}

export function animateBuilds(state, dt) {
  for (const block of state.builds) {
    if (block.userData.spawnT < 1) {
      block.userData.spawnT = Math.min(1, block.userData.spawnT + dt * 4);
      const e = easeOutBack(block.userData.spawnT);
      block.scale.setScalar(e);
    }
  }
}

function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
