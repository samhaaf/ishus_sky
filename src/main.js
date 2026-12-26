// Ishu's Sky: puts the game, the picture and the sound together.
import * as THREE from 'three';
import { createGame, step, build, unbuild, planPiece, spotAt, trackAnother, snapshot, stormAlive, unlocked } from './sim/game.js';
import { PIECE_KEYS, MACHINES, FRIEND } from './sim/config.js';
import { GUSTS, HEARTH, STARS, STORM_POS, groundHeight } from './sim/layout.js';
import { U, MAX_LIGHTS, setAir } from './render/uniforms.js';
import { createPipeline } from './render/pipeline.js';
import { createGlow, createBeams, createSparks, BUBBLE, RING, SPARK, SOFT } from './render/glow.js';
import { lin } from './render/build.js';
import { createGround, createIslands, createHearth } from './scene/land.js';
import { createBalloon, createTraveller, createWings } from './scene/balloon.js';
import { createWorks, createGhost, GOOD_COLOR, models } from './scene/works.js';
import { createCreatures, createEels, createWhale, createFish, createLoose } from './scene/life.js';
import { createInput } from './input.js';
import { createCamera } from './camera.js';
import { createAudio } from './audio.js';
import { createHud } from './ui/hud.js';
import { clock, createTimes } from './ui/times.js';
import { makeIcons } from './ui/icons.js';

const SAVE = 'ishus-sky-v1';           // keep this name, or everyone loses their sky
const canvas = document.getElementById('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) {
  document.body.className = 'titled stuck'; document.getElementById('play').hidden = true;
  document.querySelector('.note.gl').textContent = 'This browser could not start 3D graphics (WebGL 2). Try Chrome, Edge, Firefox or Safari on a computer.';
  throw e;
}
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the last pass does this itself
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const world = new THREE.Scene(), glowScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.2, 5200);
world.add(camera);
const pipe = createPipeline(renderer);
const glow = createGlow(glowScene), beams = createBeams(glowScene), sparks = createSparks(glow);

// Light: one low sun, the sky's own glow, and the nearest few lamps.
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 1, far: 620 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35;
const sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
const lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffa050, 0, 95, 1.7); world.add(l); return l; });
world.add(sun, sun.target, sky);

const ground = createGround(world);
createIslands(world);
const hearth = createHearth(world, HEARTH);
const balloon = createBalloon(world);
const me = createTraveller(world);
const eyeWings = createWings(); camera.add(eyeWings.group); eyeWings.group.position.set(0, -0.98, -0.62); eyeWings.group.scale.setScalar(0.6);
const works = createWorks(world, sparks), ghost = createGhost(glowScene);
const creatures = createCreatures(world), eels = createEels(world), whale = createWhale(world), fish = createFish(world), loose = createLoose(world, glowScene);
const input = createInput(canvas), cam = createCamera(camera), audio = createAudio();
const hud = createHud(makeIcons(renderer, models())), times = createTimes(hud.el);

const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(snapshot(g))); } catch { /* private windows cannot save */ } };
let old = load(); if (old?.v !== 2) old = null;
let g = createGame(old);

const DAWN = [0, 0.17, 0.35, 0.53, 0.72, 1];
const ui = { playing: false, building: false, piece: 'lamp', plan: null, dawn: DAWN[g.lit], cinema: null, looking: null, takes: null, panel: null, reachOut: 26 };
let saveT = 0, flash = 0, stormK = stormAlive(g) ? 1 : 0, flashPos = new THREE.Vector3(), fade = 0;
const jobs = [];                       // small things to do a moment from now
const later = (t, f) => jobs.push({ t, f });

// ------------------------------------------------------------- title, pause
const body = document.body, playB = document.getElementById('play'), freshB = document.getElementById('fresh'), dayBox = document.getElementById('morning');
function showTitle(paused) {
  ui.playing = false; body.classList.add('titled'); audio.hush(true);
  playB.textContent = paused || old ? 'Keep flying' : 'Begin'; freshB.hidden = !(paused || old); freshB.textContent = 'Start a new sky'; freshB.dataset.sure = '';
}
// Before a new sky begins, the title shows where it is going: up above the clouds.
let teaser = false;
function tease() { if (old || teaser) return; teaser = true; const b = g.balloon; b.fixed = true; b.puff = 1; b.helium = 80; b.pos.set(38, 238, -8); }
function play() {
  if (teaser) { teaser = false; g = createGame(); times.fresh(); cam.yaw = 0.62; cam.pitch = 0.02; fade = 0; pipe.cut(); }
   audio.start(); audio.hush(false); body.classList.remove('titled'); ui.playing = true; input.clear(); input.lock(); }
playB.onclick = play;
freshB.onclick = () => {
  if (!freshB.dataset.sure) { freshB.dataset.sure = '1'; freshB.textContent = 'Sure? This lets go of your sky'; return; }
  old = null; g = createGame(); times.fresh(); ui.dawn = 0; stormK = 1; cam.yaw = 0.55; cam.pitch = 0.1; pipe.cut(); save(); play();
};
input.onLock = (on) => { if (!on && ui.playing && !ui.cinema) { save(); showTitle(true); } };
dayBox.querySelector('button').onclick = () => { dayBox.className = ''; ui.cinema = null; cam.orbit = null; input.lock(); };
addEventListener('beforeunload', () => { if (ui.playing) save(); });

// ------------------------------------------------------------- aiming
// Always from the eye through the ring in the middle, whichever view you are in.
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _aim = new THREE.Vector3(), _hit = new THREE.Vector3(), _right = new THREE.Vector3();
function aim(kind) {
  const from = camera.position, d = cam.look, far = cam.far, out = { at: _aim, ground: null, spot: null };
  _aim.copy(from).addScaledVector(d, far + ui.reachOut);
  if (kind === 'lamp') { _aim.y -= 5; return out; }
  if (kind === 'digger') {
    for (let t = 2; t < 420 + far; t += 3) { _hit.copy(from).addScaledVector(d, t); if (_hit.y < groundHeight(_hit.x, _hit.z)) { out.ground = _hit; break; } }
    if (!out.ground) _aim.copy(from).addScaledVector(d, 9999); return out;
  }
  if (kind !== 'tap') { out.spot = spotAt(g, from, d); return out; }
  // Slide along the line of sight to whichever gust it passes closest to.
  let best = Infinity, bt = 20;
  for (let t = 5; t < 170 + far; t += 2) {
    _v.copy(from).addScaledVector(d, t);
    for (const u of GUSTS) { const q = Math.hypot(u.x - _v.x, u.z - _v.z); if (_v.y < u.top && q < best) { best = q; bt = t; } }
  }
  _aim.copy(from).addScaledVector(d, Math.max(6, bt));
  return out;
}
// The thing of yours in the ring, which X would take back.
function pointedAt() {
  let best = Infinity, pick = null;
  const look = (p, up) => {
    if (p.pos.distanceTo(g.pos) > 90) return;
    _v.copy(p.pos).sub(camera.position); _v.y += up; const t = _v.dot(cam.look); if (t < 2) return;
    const off = Math.sqrt(Math.max(0, _v.lengthSq() - t * t)), score = off + t * 0.02; if (off < 8 + t * 0.04 && score < best) { best = score; pick = p; }
  };
  for (const p of g.pieces) look(p, p.kind === 'tap' ? 0 : 3);
  for (const n of g.nodes) if (n.kind === 'lamp' && !g.pieces.some((p) => p.node === n.id && p.cell)) look(n, 4);
  return pick;
}
function lookingAt() {
  let best = 0.955, pick = null;
  for (const p of g.pieces) { if (!MACHINES[p.kind]) continue; _v.copy(p.pos).sub(camera.position); _v.y += 3; const d = _v.length(); if (d > 75 + cam.far) continue; const k = _v.dot(cam.look) / d + 3 / d * 0.05; if (k > best) { best = k; pick = p; } }
  return pick;
}

// ------------------------------------------------------------- things that happen
function boom(pos, color) {
  const p = pos.clone(); p.x += (Math.random() - 0.5) * 34; p.z += (Math.random() - 0.5) * 34; p.y += 44 + Math.random() * 30;
  for (let i = 0; i < 9; i++) later(i * 0.1, () => { _v.lerpVectors(pos, p, i / 9); _v.y += 8; sparks.puff(_v, { n: 3, speed: 1, size: 0.9, life: 0.6, color: [1, 0.8, 0.5] }); });
  later(1.0, () => {
    const c = color || [[1, 0.42, 0.36], [1, 0.8, 0.35], [0.4, 0.85, 1], [1, 0.5, 0.85], [0.55, 1, 0.6]][Math.floor(Math.random() * 5)];
    sparks.puff(p, { n: 120, speed: 30, shell: true, size: 1.5, life: 2.1, drag: 1.5, gravity: 5, color: c, gain: 2.4 });
    sparks.puff(p, { n: 46, speed: 17, shell: true, size: 1.2, life: 1.7, drag: 1.5, gravity: 4, color: [1, 0.95, 0.8], kind: SPARK, gain: 1.6 });
    flash = Math.max(flash, 0.5); flashPos.copy(p);
  });
}
const shown = {};
const once = (k, f) => { if (!shown[k]) { shown[k] = true; f(); } };
const ON = {
  scrap: (e) => { sparks.puff(e.pos, { n: 7, speed: 5, size: 0.5, life: 0.5, color: [1, 0.75, 0.35] }); if (e.full) once('full', () => hud.toast('Your hands are full. Time to build something')); },
  built: (e) => { sparks.puff(e.made.pos, { n: 34, speed: 13, size: 0.9, life: 0.9, color: [1, 0.86, 0.6] }); if (e.dark) hud.toast('This lamp is dark. Join it to the light with another one'); save(); },
  nope: (e) => hud.toast(e.why),
  lit: (e) => { _v.copy(e.node.pos); _v.y += 9; sparks.puff(_v, { n: 40, speed: 16, size: 1, life: 1.3, color: [1, 0.7, 0.35] }); },
  asks: (e) => { const s = STARS[e.star]; cam.turnTo(s.pos); hud.card(s.name + ' is stirring', { 1: 'It wants bubbles', 2: 'It wants chimes', 3: 'It wants fireworks', 4: 'It wants all of it' }[e.star], 'The light has reached it. Your machines will send what it needs along the beams', '#' + s.color.toString(16)); },
  gift: (e) => { sparks.puff(e.node.pos, { n: 26, speed: 26, size: 1.6, life: 1.1, color: GOOD_COLOR[e.kind], kind: e.kind === 'bubbles' ? BUBBLE : SPARK, spread: 9 }); e.n = e.node.got[e.kind]; },
  made: (e) => { if (e.first && MACHINES[e.machine.kind].delight) hud.toast({ bubbles: 'Your first bubbles!', chimes: 'Your first chimes!', fireworks: 'Your first fireworks!' }[e.kind]); },
  delight: (e) => {
    e.far = Math.max(0, 1 - e.pos.distanceTo(g.pos) / 420);
    if (e.kind === 'fireworks') boom(e.pos);
    else if (e.kind === 'bubbles') sparks.puff(_v.copy(e.pos).setY(e.pos.y + 10), { n: 22, speed: 3.5, up: 3, drag: 0.35, size: 1.1, life: 7, spread: 3, kind: BUBBLE, color: GOOD_COLOR.bubbles });
    else for (let i = 0; i < 6; i++) later(i * 0.16, () => sparks.puff(_v.copy(e.pos).setY(e.pos.y + 8), { n: 9, speed: 9, up: 3, size: 0.8, life: 1.8, kind: SPARK, color: GOOD_COLOR.chimes }));
  },
  star: (e) => {
    const s = STARS[e.star], c = lin(s.color); flash = 2.2; flashPos.copy(s.pos); pipe.own.uWhite.value = 0.32;
    for (let i = 0; i < 4; i++) later(i * 0.35, () => sparks.puff(s.pos, { n: 150, speed: 95 - i * 12, shell: true, size: 4, life: 2.8, drag: 1.1, color: i % 2 ? [1, 0.95, 0.85] : c, kind: i % 2 ? SPARK : SOFT, gain: 2 }));
    if (e.star < 4) { cam.turnTo(s.pos, 3.4); hud.card(s.name + ' is awake', s.gift, s.giftText, '#' + s.color.toString(16)); const n = { 0: 'the Gust tap, Dew net, Digger and Bubble organ', 1: 'the Chime loom', 2: 'the Firework press' }[e.star]; if (n) hud.card('You also remember how to build', n[0].toUpperCase() + n.slice(1), 'Press B to see them', '#ffd890'); }
    save();
  },
  morning: () => {
    ui.cinema = 'morning'; ui.building = false; const goods = ['bubbles', 'chimes', 'fireworks'].map((k) => `${g.made[k] || 0} ${k}`);
    cam.orbit = { t: 0, a: Math.atan2(-U.uSun.value.z, -U.uSun.value.x) - 0.42 };
    const was = times.was.morning, took = !g.timed ? '' : ` in ${clock(g.clock)}` + (was === undefined ? '' : g.clock < was ? `, your fastest yet. Your best was ${clock(was)}` : `. Your best is ${clock(was)}`);
    dayBox.querySelector('p').textContent = `You carried the light the whole way up${took}. ${g.tally.lamps} lamps, ${goods[0]}, ${goods[1]}, ${goods[2]}, and ${g.tally.friends} ${g.tally.friends === 1 ? 'friend' : 'friends'}.`;
    later(7, () => dayBox.classList.add('on')); later(15, () => { dayBox.classList.add('done'); input.unlock(); });
    for (let i = 0; i < 14; i++) later(5 + i * 1.3, () => boom(_w.copy(g.pos).add(_v.set((Math.random() - 0.5) * 130, 4, (Math.random() - 0.5) * 130)).clone()));
    save();
  },
  mark: (e) => { times.reached(e.key, e.at); save(); },
  bolt: (e) => { flash = 3; flashPos.copy(e.pos); jobs.push({ t: 0, bolt: e.pos.clone(), life: 0.28 }); sparks.puff(e.pos, { n: 50, speed: 30, size: 1, life: 0.6, color: [0.8, 0.7, 1] }); if (e.hit) { cam.shake = 1.4; hud.hurt(); hud.toast('Lightning! It knocked the helium right out of you'); } else cam.shake = Math.max(cam.shake, 0.5); },
  eel: () => { cam.shake = 0.5; hud.toast('Something is coming. It hates the light: get to a lamp'); }, bite: () => { cam.shake = 1.6; hud.hurt(); hud.toast('The Gloomeel took some helium and scrap'); },
  empty: () => hud.toast(g.mode === 'balloon' ? 'Out of helium. You will sink until you find a gust or a lamp' : 'Your pack is empty. Press R to call the balloon'),
  low: () => hud.toast('Helium is running low'), river: () => once('river', () => hud.toast('A wind river. Let go and it will carry you')),
  friend: (e) => { sparks.puff(e.creature.pos, { n: 30, speed: 10, size: 1, life: 1.4, color: [1, 0.55, 0.7], kind: SPARK }); hud.toast(`A new friend! It will carry ${FRIEND.cargo} scrap for you, and ${e.creature.kind === 'ray' ? 'make you quicker' : 'help you catch more'}`, true); },
  relic: (e) => { sparks.puff(e.relic.pos, { n: 60, speed: 14, size: 1, life: 1.4, color: [1, 0.8, 0.4], kind: SPARK }); hud.card('Something an earlier traveller left', e.relic.name, e.relic.text); save(); },
  patched: () => { hud.toast('Up she goes'); save(); }, board: () => { ui.building = false; }, leave: () => { ui.building = false; once('leave', () => hud.toast('Hold Space to float on your pack. Press R and the balloon will come to you', true)); }, call: () => hud.toast('Here it comes'),
  dash: () => sparks.puff(_v.copy(g.pos).setY(g.pos.y + 1), { n: 24, speed: 7, size: 0.8, life: 0.7, color: [0.75, 0.92, 1] }), land: (e) => { if (e.speed > 9) { cam.shake = Math.min(0.9, e.speed * 0.03); sparks.puff(g.me.pos, { n: 14, speed: 4, up: 1, size: 0.5, life: 0.7, color: [0.5, 0.48, 0.42], gain: 0.5 }); } },
};

// ------------------------------------------------------------- one frame
const move = { x: 0, z: 0, up: false, down: false, use: false, call: false, dash: false, look: cam.look };
let robot = null, loose4 = 0;             // a test can hold the controls
function control() {
  const f = (input.held('KeyW', 'ArrowUp') ? 1 : 0) - (input.held('KeyS', 'ArrowDown') ? 1 : 0), r = (input.held('KeyD', 'ArrowRight') ? 1 : 0) - (input.held('KeyA', 'ArrowLeft') ? 1 : 0), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  move.x = -s * f + c * r; move.z = -c * f - s * r; move.up = input.held('Space'); move.down = input.held('ShiftLeft', 'ShiftRight');
  move.use = input.pressed('KeyE'); move.call = input.pressed('KeyR'); move.dash = input.pressed('KeyF');
  _right.set(c, 0, -s); move.aside = cam.back > 0.3 || ui.building ? _right : null;
  if (robot) Object.assign(move, robot);
  if (input.pressed('KeyV')) cam.outside = !cam.outside;
  if (input.pressed('Tab')) { trackAnother(g); if (g.tracked >= 0) hud.toast(`${STARS[g.tracked].name}: ${STARS[g.tracked].where}`); }
  if (input.pressed('KeyB')) ui.building = !ui.building;
  if (input.pressed('KeyP')) times.toggle();
  PIECE_KEYS.forEach((k, i) => { if (input.pressed('Digit' + (i + 1))) { if (ui.building && ui.piece === k) ui.building = false; else { ui.building = true; ui.piece = k; } } });
  cam.building = ui.building;
  if (ui.building) {
    if (input.wheel) { let i = PIECE_KEYS.indexOf(ui.piece); for (let n = 0; n < PIECE_KEYS.length; n++) { i = (i + Math.sign(input.wheel) + PIECE_KEYS.length) % PIECE_KEYS.length; if (unlocked(g, PIECE_KEYS[i])) break; } ui.piece = PIECE_KEYS[i]; }
    const a = aim(ui.piece); ui.plan = planPiece(g, ui.piece, a.at, a.ground, a.spot); ui.takes = pointedAt();
    if (input.clicks || input.pressed('Enter')) build(g, ui.piece, a.at, a.ground, a.spot);
    if (input.pressed('KeyX')) unbuild(g, ui.takes ? ui.takes.pos : _v.set(0, -9999, 0));
  } else { ui.plan = ui.takes = null; if (input.wheel) cam.zoom = Math.max(0.5, Math.min(2.2, cam.zoom * (1 + input.wheel * 0.08))); }
  input.wheel = 0; input.clicks = 0;
}
function lights(dt) {
  // The brightest things nearby light the clouds; the closest few light solid things.
  const list = [], add = (p, dy, R, c, k, near = 1) => { const d = Math.hypot(p.x - camera.position.x, p.y + dy - camera.position.y, p.z - camera.position.z); list.push({ x: p.x, y: p.y + dy, z: p.z, R, c, k, d, near, s: d / R }); };
  for (const n of g.nodes) { if (n.kind === 'star') { const on = works.stars[n.star].on; if (on > 0.02) add(n.pos, 0, 90, works.stars[n.star].color, 1.5 * on); } else if (n.lit) add(n.pos, n.kind === 'lamp' ? 9 : 0, n.kind === 'lamp' ? 36 : 48, [1, 0.56, 0.24], 0.85 * Math.min(1, (g.t - n.litT) * 1.5)); }
  if (balloon.burn > 0.05) add(g.balloon.pos, 5, 24, [1, 0.5, 0.2], balloon.burn * 0.9, 0.1);
  if (flash > 0.02) add(flashPos, 0, 150, [0.8, 0.78, 1], flash * 1.6);
  list.sort((a, b) => a.s - b.s);
  for (let i = 0; i < MAX_LIGHTS; i++) { const l = list[i]; if (l && l.d < 2600) { U.uLightPos.value[i].set(l.x, l.y, l.z, l.R); U.uLightCol.value[i].set(l.c[0] * l.k, l.c[1] * l.k, l.c[2] * l.k); } else U.uLightPos.value[i].w = 0; }
  list.sort((a, b) => a.d - b.d);
  lamps.forEach((q, i) => { const l = list[i]; if (l && l.d < 240) { q.position.set(l.x, l.y, l.z); q.color.setRGB(...l.c); q.intensity = l.near * l.k * l.R * 11 * Math.min(1, (240 - l.d) / 60); q.distance = l.R * 3.2; } else q.intensity = 0; });
}

let settled = false, last = performance.now(), slow = 0, frames = 0, warm = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  tick(Math.min(raw, 0.05));
  // Keep it smooth on slower machines by drawing a little less finely.
  if (document.hidden || ++warm < 90 || raw > 0.4) return;
  slow += raw;
  if (++frames < 70) return;
  const avg = slow / frames; slow = 0; frames = 0;
  if (avg > 0.0235 && pipe.level > 0) { pipe.setLevel(pipe.level - 1); settled = true; }
  else if (avg < 0.0098 && !settled && pipe.level < pipe.levels - 1 && devicePixelRatio > 1) { pipe.setLevel(pipe.level + 1); settled = true; }
}
function tick(dt) {
  if (ui.playing) {
    control();
    // A browser can refuse to hold the mouse. Say what to do about it.
    loose4 = input.locked || ui.cinema || robot ? 0 : loose4 + dt; if (loose4 > 1.2) { loose4 = -6; hud.toast('Click to look around with the mouse'); }
    if (ui.cinema) { move.x = move.z = 0; move.up = move.down = move.use = move.call = move.dash = false; }
    const n = Math.max(1, Math.ceil(dt / 0.021));
    for (let i = 0; i < n; i++) { step(g, move, dt / n); move.use = move.call = move.dash = false; }
    if (ui.cinema) g.balloon.helium = Math.max(g.balloon.helium, 40);
  } else g.t += dt;
  const events = g.events.splice(0);
  for (const e of events) { ON[e.type]?.(e); audio.play(e); }
  for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; if (j.bolt) { j.life -= dt; if (j.life <= 0) jobs.splice(i, 1); else { _v.copy(j.bolt); _v.y += 190; let a = _v.clone(); for (let k = 1; k <= 9; k++) { const b = new THREE.Vector3().lerpVectors(_v, j.bolt, k / 9); if (k < 9) { b.x += (Math.random() - 0.5) * 20; b.z += (Math.random() - 0.5) * 20; } beams.add(a, b, 2.6, [0.85, 0.78, 1], 5 * j.life / 0.28, 1, 1); a = b; } } continue; } j.t -= dt; if (j.t <= 0) { jobs.splice(i, 1); j.f(); } }

  const goal = DAWN[g.lit]; ui.dawn += Math.sign(goal - ui.dawn) * Math.min(Math.abs(goal - ui.dawn), dt * (g.won ? 0.034 : 0.045));
  balloon.update(g, dt, glow, cam.yaw, cam.open); balloon.group.updateMatrixWorld();
  if (!teaser) cam.update(g, balloon.group, input, dt);
  else {
    const a = 2.35 + Math.sin(g.t * 0.05) * 0.22; g.balloon.pos.y = 236 + Math.sin(g.t * 0.3) * 2.5;
    camera.position.set(Math.cos(a) * 84, 226 + Math.sin(g.t * 0.07) * 4, Math.sin(a) * 84); camera.lookAt(_v.set(-14, 233, -52));
  }
  input.dx = input.dy = 0;
  U.uTime.value = g.t;
  const air = setAir(ui.dawn, camera.position.y);
  stormK += ((stormAlive(g) ? 1 : 0) - stormK) * Math.min(1, dt * 0.35); U.uStorm.value.set(STORM_POS.x, STORM_POS.y, STORM_POS.z, stormK);
  flash *= Math.exp(-3.4 * dt); pipe.own.uWhite.value *= Math.exp(-1.6 * dt);

  const shade = 1 - air.murk * 0.72;
  sun.color.copy(U.uKey.value); sun.intensity = 2.9 * shade; sky.color.copy(U.uAmb.value).lerp(U.uMurk.value, air.murk * 0.4); sky.groundColor.copy(U.uLow.value).multiplyScalar(0.8).add(_c.copy(U.uMurk.value).multiplyScalar(0.8)); sky.intensity = 3.3 * (1 - air.murk * 0.25);
  sun.target.position.copy(g.pos).divideScalar(4).round().multiplyScalar(4); sun.position.copy(sun.target.position).addScaledVector(U.uKeyDir.value, 300);

  ground.update(g, glow); hearth.update(g, glow); works.update(g, dt, glow, beams); creatures.update(g, dt, glow); eels.update(g, dt, glow); whale.update(g, dt, glow, camera); fish.update(g); loose.update(g, dt, glow, beams);
  ui.looking = ui.playing ? lookingAt() : null; ghost.update(ui.building ? ui.plan : null, glow, beams, g.t);
  // You, from outside; and your wings, from inside.
  const seen = cam.back > 0.12 || !!cam.orbit, aboard = g.mode === 'balloon'; me.group.visible = seen;
  if (aboard) { me.group.position.set(0, -0.9, 0); balloon.group.localToWorld(me.group.position); } else me.group.position.copy(g.me.pos);
  me.group.rotation.set(g.me.gliding ? -1.15 - cam.pitch : 0, cam.yaw + Math.PI, 0, 'YXZ'); if (g.me.gliding) me.group.position.y += 1;
  me.wings.update(g.me.gliding && !aboard, cam.roll, dt); me.wings.group.position.set(0, 1.15, -0.25); me.wings.group.rotation.x = Math.PI / 2 * (g.me.gliding ? 1 : 0.2);
  eyeWings.update(g.me.gliding && !aboard && !seen, cam.roll * 0.6, dt); if (seen) eyeWings.group.visible = false;
  if (g.burning && !aboard) sparks.puff(_v.copy(g.me.pos).setY(g.me.pos.y + 0.3), { n: 1, speed: 1.4, up: -5, size: 0.4, life: 0.6, color: [0.55, 0.85, 1], gain: 0.7 });
  sparks.update(dt); lights(dt); glow.flush(); beams.flush();

  pipe.own.uHurt.value = Math.max(hud.flash, g.balloon.fixed && g.helium < g.tank * 0.12 && ui.playing ? 0.3 + 0.15 * Math.sin(g.t * 5) : 0); pipe.own.uSpeed.value = Math.max(0, Math.min(1, (g.vel.length() - 24) / 30)) * (ui.cinema ? 0 : 1);
  fade = Math.min(1, fade + dt * 0.8); pipe.own.uFade.value = fade * fade; pipe.own.uExposure.value = 1.18 + air.murk * 0.85 * (1 - ui.dawn * 0.4) - ui.dawn * 0.10;
  pipe.render(world, glowScene, camera);
  if (ui.playing) { times.update(g); ui.panel = times.box; hud.update(g, cam, camera, ui, dt); } audio.update(g, air.murk);
  if (ui.playing && (saveT += dt) > 12) { saveT = 0; save(); }
}
const _c = new THREE.Color();

input.onKey = (k) => { if (k === 'KeyM') { const m = audio.mute(); if (ui.playing) hud.toast(m ? 'Sound off' : 'Sound on'); } if (!ui.playing && k === 'Enter' && document.activeElement === document.body) play(); };
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); pipe.resize(); });
pipe.setLevel(2);
tease(); body.classList.remove('loading'); showTitle(false);
if (new URLSearchParams(location.search).has('debug')) window.sky = { get g() { return g; }, times, get whale() { return whale.pos; }, ui, cam, camera, pipe, tick, play, THREE, build, input, stop() { frame = () => {}; }, set(f) { f(g); }, HEARTH, STARS, renderer, drive(m) { robot = m; }, startQuiet() { input.lock = () => {}; play(); } };
requestAnimationFrame(frame);
