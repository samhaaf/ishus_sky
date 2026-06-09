// DOM HUD sync. Reads from game state each frame; never mutates state.

export function createHud(state) {
  const els = {
    helium: document.querySelector('[data-helium]'),
    altitude: document.querySelector('[data-altitude]'),
    bases: document.querySelector('[data-bases]'),
    buildcost: document.querySelector('[data-buildcost]'),
    buildbar: document.getElementById('buildbar'),
    crosshair: document.getElementById('crosshair'),
    resources: document.getElementById('resources'),
    toast: document.getElementById('toast'),
  };

  els.buildcost.textContent = String(state.buildCost);

  let toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1800);
  }

  return {
    toast,
    update() {
      els.helium.textContent = Math.floor(state.resources.helium);
      els.altitude.textContent = Math.round(state.balloon.position.y);
      els.bases.textContent = String(state.builds.length);

      const building = state.mode === 'build';
      els.buildbar.classList.toggle('on', building);
      els.crosshair.classList.toggle('on', building);

      // subtle harvest feedback: pulse the cargo panel border
      els.resources.style.borderColor = state.harvestingNow
        ? 'rgba(183,255,207,0.6)'
        : 'rgba(143,224,255,0.18)';
    },
  };
}
