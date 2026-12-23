// Keyboard and mouse. Click to look around with the mouse; Esc lets go.
export function createInput(el) {
  const keys = new Set(), once = new Set();
  const s = { dx: 0, dy: 0, wheel: 0, clicks: 0, locked: false, onKey: null, onLock: null };
  const typing = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  addEventListener('keydown', (e) => {
    if (typing.has(e.code)) e.preventDefault();
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    keys.add(e.code); once.add(e.code);
    s.onKey?.(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  let dragging = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.button === 2) { once.add('KeyF'); return; }
    if (s.locked) s.clicks++;
    else { dragging = true; s.lock(); }
  });
  addEventListener('pointerup', () => { dragging = false; });
  addEventListener('mousemove', (e) => {
    if (!s.locked && !dragging) return;
    // Browsers sometimes report one wild jump; ignore it.
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
    s.dx += e.movementX; s.dy += e.movementY;
  });
  addEventListener('wheel', (e) => { s.wheel += Math.sign(e.deltaY); }, { passive: true });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { s.locked = document.pointerLockElement === el; if (!s.locked) keys.clear(); s.onLock?.(s.locked); });
  s.lock = () => { try { const p = el.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* dragging still works */ } };
  s.unlock = () => document.exitPointerLock?.();
  s.held = (...c) => c.some((k) => keys.has(k));
  s.pressed = (c) => once.delete(c);
  s.clear = () => { once.clear(); s.dx = s.dy = s.wheel = s.clicks = 0; };
  return s;
}
