// Keyboard + mouse state. Pure data; systems read from this each frame.

export function createInput(domElement) {
  const keys = new Set();
  const state = {
    keys,
    // mouse-drag orbit deltas, consumed by the camera each frame
    dragDX: 0,
    dragDY: 0,
    dragging: false,
    // one-shot edge events, consumed (cleared) by systems each frame
    pressedBuildToggle: false,
    pressedPlace: false,
  };

  const code = (e) => e.code;

  window.addEventListener('keydown', (e) => {
    // avoid the page scrolling when flying
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(code(e));
    if (e.code === 'KeyB') state.pressedBuildToggle = true;
    if (e.code === 'Enter') state.pressedPlace = true;
  });

  window.addEventListener('keyup', (e) => keys.delete(code(e)));

  // pointer drag to orbit
  let lastX = 0, lastY = 0;
  domElement.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    lastX = e.clientX; lastY = e.clientY;
    domElement.setPointerCapture?.(e.pointerId);
  });
  window.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    state.dragDX += e.clientX - lastX;
    state.dragDY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('pointerup', () => { state.dragging = false; });

  // left-click places (when in build mode); ignore clicks that were drags
  domElement.addEventListener('click', () => { state.pressedPlace = true; });

  // lose focus → drop held keys so the balloon doesn't run away
  window.addEventListener('blur', () => keys.clear());

  state.held = (c) => keys.has(c);
  return state;
}
