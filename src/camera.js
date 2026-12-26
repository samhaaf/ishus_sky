// Your eyes. First person by default; V steps outside for a look at yourself.
// You always face straight ahead. In the basket you lean out over the rim; from outside
// you are right behind the balloon and a little below it, so it rides above the ring.
import { MathUtils, Vector3 } from 'three';
import { FOOT } from './sim/config.js';
import { ISLANDS, groundHeight, isleSurface } from './sim/layout.js';

const WALL = 1.72, RIM = 0.96;   // the basket: middle to wall, and rim to eye
const { clamp, smoothstep } = MathUtils;
const inRock = (p, low = 2.5) => p.y < groundHeight(p.x, p.z) + low || ISLANDS.some((i) => {
  if (Math.abs(p.x - i.pos.x) > i.size * 1.2 || Math.abs(p.z - i.pos.z) > i.size * 1.2) return false;
  const s = isleSurface(i, p.x, p.z); return s && p.y < s.top + 2 && p.y > s.bottom - 2;
});

export function createCamera(camera) {
  const c = {
    yaw: 0.55, pitch: 0.1, outside: false, look: new Vector3(0, 0, -1),
    roll: 0, bob: 0, fov: 72, shake: 0, zoom: 1, back: 0, steer: null, orbit: null,
    building: false, crane: 0,          // crane: how far you have moved in close, to build
    far: 0, lean: 0, tuck: 1, open: 0,  // far: how much further things are from here than from the basket
  };
  const eye = new Vector3(), v = new Vector3(), at = new Vector3(), step = new Vector3(), up = new Vector3(), off = new Vector3();
  let blend = 1, last = '';
  const from = new Vector3();
  c.turnTo = (p, time = 2.6) => { c.steer = { p: p.clone(), t: 0, time }; };
  c.update = (g, balloonGroup, input, dt) => {
    const s = 0.0021 * (camera.fov / 72);
    if (Math.abs(input.dx) + Math.abs(input.dy) > 60) c.steer = null;
    c.yaw -= input.dx * s; c.pitch -= input.dy * s;
    c.yaw += ((input.held('KeyQ') ? 1 : 0) - (input.held('KeyC') ? 1 : 0)) * 1.6 * dt;
    if (c.steer) {
      const q = c.steer; q.t += dt;
      v.copy(q.p).sub(camera.position).normalize();
      const k = 1 - Math.exp(-2.4 * dt);
      let d = (Math.atan2(-v.x, -v.z) - c.yaw) % (Math.PI * 2); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      c.yaw += d * k; c.pitch += (Math.asin(clamp(v.y, -1, 1)) - c.pitch) * k;
      if (q.t > q.time) c.steer = null;
    }
    c.pitch = clamp(c.pitch, -1.5, 1.5);
    c.look.set(-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch));

    const aboard = g.mode === 'balloon', speed = g.vel.length();
    if (aboard) {
      eye.set(0, 0.98, 0); balloonGroup.localToWorld(eye);
      // Lean over the rim to look down, and out past the cloth to look up.
      const turn = c.yaw - balloonGroup.rotation.y, wall = WALL / Math.max(Math.abs(Math.sin(turn)), Math.abs(Math.cos(turn)));
      const edge = MathUtils.degToRad(camera.fov / 2 + (c.building ? 9 : -3)) + Math.max(0, -c.pitch);
      const low = clamp(wall - RIM / Math.tan(edge), 0, wall + 0.6), lean = MathUtils.lerp(low, wall - 0.25, smoothstep(c.pitch, 0.05, 0.5));
      c.lean += (lean - c.lean) * (1 - Math.exp(-9 * dt));
      eye.x -= Math.sin(c.yaw) * c.lean; eye.z -= Math.cos(c.yaw) * c.lean;
    }
    else {
      eye.copy(g.me.pos); eye.y += FOOT.eye;
      const flat = Math.hypot(g.me.vel.x, g.me.vel.z);
      if (g.me.grounded) { c.bob += flat * dt * 1.05; eye.y += Math.sin(c.bob * 1.9) * 0.055 * Math.min(1, flat / 6); }
      if (Math.abs(eye.y - step.y) < 1.2 && g.me.grounded) eye.y = step.y + (eye.y - step.y) * (1 - Math.exp(-16 * dt)); // steps, not jolts
      step.copy(eye);
    }
    if (last && last !== g.mode) { blend = 0; from.copy(camera.position); }
    last = g.mode;
    blend = Math.min(1, blend + dt * 2.4);
    c.back += ((c.outside || c.orbit ? 1 : 0) - c.back) * (1 - Math.exp(-6 * dt));
    c.crane += ((c.building && aboard ? 1 : 0) - c.crane) * (1 - Math.exp(-5 * dt));
    // Looking up opens the cloth so you can see the sky through it. From outside that is only needed near the top.
    c.open = aboard ? MathUtils.lerp(smoothstep(c.pitch, 0.08, 0.4), smoothstep(c.pitch, 0.9, 1.15), smoothstep(c.back, 0.02, 0.2)) : 0;

    if (c.orbit) {
      const o = c.orbit; o.t += dt;
      const a = o.a + o.t * 0.055, r = aboard ? 58 : 16;
      at.copy(g.pos); at.y += aboard ? 9 : 1;
      camera.position.set(at.x + Math.cos(a) * r, at.y - 5 + o.t * 0.55, at.z + Math.sin(a) * r);
      camera.up.set(0, 1, 0); camera.lookAt(v.copy(at).add(up.set(0, aboard ? -8 : 0, 0)));
    } else {
      // Straight behind. It swings down as you look up, which keeps the basket above the ring, and up as you look
      // down, though not while you build: then it stays low and close, and the balloon slides off the top instead.
      const swing = aboard ? Math.max(c.pitch, MathUtils.lerp(-0.6, 0, c.crane)) : c.pitch;
      const full = aboard ? MathUtils.lerp(50 * c.zoom, 20, c.crane) : 8 * c.zoom, rise = aboard ? MathUtils.lerp(-5 * c.zoom, -6, c.crane) : 1.1 * c.zoom;
      const flat = Math.cos(swing) * full + Math.sin(swing) * rise;
      off.set(Math.sin(c.yaw) * flat, Math.cos(swing) * rise - Math.sin(swing) * full, Math.cos(c.yaw) * flat).multiplyScalar(c.back);
      const low = aboard ? 1 : 2.5; // the balloon's view skims over the ground; your own draws in
      const reach = (k) => { const p = camera.position.copy(eye).addScaledVector(off, k); if (aboard && c.back > 0.05) p.y = Math.max(p.y, groundHeight(p.x, p.z) + 2.5); return p; };
      let tuck = 1; if (c.back > 0.05) while (tuck > 0.2 && inRock(reach(tuck), low)) tuck -= 0.1; // stay out of the rock
      c.tuck += (tuck - c.tuck) * (1 - Math.exp(-(tuck < c.tuck ? 14 : 3) * dt));
      reach(c.tuck); c.far = Math.max(0, v.copy(eye).sub(camera.position).dot(c.look));
      if (blend < 1) { const k = blend * blend * (3 - 2 * blend); camera.position.lerpVectors(from, camera.position, k); }
      const side = Math.cos(c.yaw) * g.vel.x - Math.sin(c.yaw) * g.vel.z;
      const want = g.me.gliding ? -side * 0.012 : -side * 0.0022;
      c.roll += (clamp(want, -0.5, 0.5) - c.roll) * (1 - Math.exp(-4 * dt));
      c.shake = Math.max(0, c.shake - dt * 1.5);
      const j = c.shake * c.shake * 0.05;
      camera.rotation.set(c.pitch + Math.sin(g.t * 61) * j, c.yaw + Math.sin(g.t * 53) * j, c.roll + Math.sin(g.t * 47) * j, 'YXZ');
    }
    const fov = 72 + Math.min(18, Math.max(0, speed - 16) * 0.42);
    c.fov += (fov - c.fov) * (1 - Math.exp(-3 * dt));
    if (Math.abs(camera.fov - c.fov) > 0.01) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
  };
  return c;
}
