// Ishu's Sky — bootstrap: renderer, scene, shared state, and the update loop.
import * as THREE from 'three';

import { createInput } from './input.js';
import { createWorld } from './world.js';
import { createBalloon, updateBalloon } from './balloon.js';
import { createCameraController } from './camera.js';
import { createCreatures, updateCreatures } from './creatures.js';
import { createResources, updateResources } from './resources.js';
import { createBuilding, animateBuilds } from './building.js';
import { createHud } from './hud.js';

// --- Renderer ---
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

// --- Scene & camera ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 4000);
camera.position.set(0, 90, 50);

// --- Shared game state ---
const state = {
  resources: { helium: 0 },
  harvestingNow: false,
};

// --- Systems ---
state.input = createInput(renderer.domElement);
const world = createWorld(scene);
const cameraCtl = createCameraController(camera, state);
createBalloon(scene, state);
createCreatures(scene, state);
createResources(scene, state);
const building = createBuilding(scene, state);
const hud = createHud(state);

hud.toast('Welcome to the sky. Find a glowing gust to harvest helium.');

// --- Loop ---
let last = performance.now();
function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.05); // guard against tab stalls
  last = now;
  const t = now / 1000;

  updateBalloon(state, dt);
  cameraCtl.update(dt);
  world.update(dt, t);
  updateCreatures(state, dt, t);
  updateResources(state, dt);
  building.update(dt, hud.toast);
  animateBuilds(state, dt);

  renderer.render(scene, camera);
  hud.update();

  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// --- Resize ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
