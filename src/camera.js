// Your eyes. First person by default; V steps outside for a look at yourself.
import { MathUtils, Vector3 } from 'three';
import { FOOT } from './sim/config.js';

export function createCamera(camera) {
  const c = {
    yaw: 0.55, pitch: 0.1, outside: false, look: new Vector3(0, 0, -1),
    roll: 0, bob: 0, fov: 72, shake: 0, zoom: 1, back: 0, steer: null, orbit: null,
  };
  const eye = new Vector3(), v = new Vector3(), at = new Vector3(), smooth = new Vector3(), up = new Vector3();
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
      c.yaw += d * k; c.pitch += (Math.asin(MathUtils.clamp(v.y, -1, 1)) - c.pitch) * k;
      if (q.t > q.time) c.steer = null;
    }
    c.pitch = MathUtils.clamp(c.pitch, -1.5, 1.5);
    c.look.set(-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch));

    const aboard = g.mode === 'balloon', speed = g.vel.length();
    if (aboard) { eye.set(0, 0.98, 0); balloonGroup.localToWorld(eye); }
    else {
      eye.copy(g.me.pos); eye.y += FOOT.eye;
      const flat = Math.hypot(g.me.vel.x, g.me.vel.z);
      if (g.me.grounded) { c.bob += flat * dt * 1.05; eye.y += Math.sin(c.bob * 1.9) * 0.055 * Math.min(1, flat / 6); }
      if (Math.abs(eye.y - smooth.y) < 1.2 && g.me.grounded) eye.y = smooth.y + (eye.y - smooth.y) * (1 - Math.exp(-16 * dt)); // steps, not jolts
      smooth.copy(eye);
    }
    if (last && last !== g.mode) { blend = 0; from.copy(camera.position); }
    last = g.mode;
    blend = Math.min(1, blend + dt * 2.4);
    c.back += ((c.outside || c.orbit ? 1 : 0) - c.back) * (1 - Math.exp(-6 * dt));

    if (c.orbit) {
      const o = c.orbit; o.t += dt;
      const a = o.a + o.t * 0.055, r = aboard ? 58 : 16;
      at.copy(g.pos); at.y += aboard ? 9 : 1;
      camera.position.set(at.x + Math.cos(a) * r, at.y - 5 + o.t * 0.55, at.z + Math.sin(a) * r);
      camera.up.set(0, 1, 0); camera.lookAt(v.copy(at).add(up.set(0, aboard ? -8 : 0, 0)));
    } else {
      const far = (aboard ? 44 : 8) * c.zoom * c.back;
      at.copy(eye); if (aboard) at.y += 9 * c.back; else at.y += 0.5 * c.back;
      camera.position.copy(at).addScaledVector(c.look, -far);
      if (blend < 1) { const k = blend * blend * (3 - 2 * blend); camera.position.lerpVectors(from, camera.position, k); }
      const side = Math.cos(c.yaw) * g.vel.x - Math.sin(c.yaw) * g.vel.z;
      const want = g.me.gliding ? -side * 0.012 : -side * 0.0022;
      c.roll += (MathUtils.clamp(want, -0.5, 0.5) - c.roll) * (1 - Math.exp(-4 * dt));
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
