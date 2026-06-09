# Layer 4 — Code

> How the Systems are organized in the repo. Constrains Deployment.

## Stack

- **Three.js** for rendering/scene graph.
- **Vite** for dev server, HMR, and production bundling.
- Plain **ES modules**, no framework. Vanilla JS for v1 (TS is a 🔜 option).

## Project layout

```
ishus_game/
├── .memory/                # design docs (this folder) — the source of intent
├── index.html              # canvas host + HUD DOM + module entry
├── package.json
├── vite.config.js
├── src/
│   ├── main.js             # bootstrap: renderer, scene, game state, loop
│   ├── world.js           # sky background, lighting, ground, clouds
│   ├── balloon.js         # balloon mesh + buoyancy/drift physics
│   ├── camera.js          # follow/orbit camera controller
│   ├── creatures.js       # geometric sky creatures + wander behavior
│   ├── resources.js       # helium gusts: particles, trigger volumes, harvest
│   ├── building.js        # build mode, ghost preview, place blocks
│   ├── input.js           # keyboard/mouse state
│   └── hud.js             # DOM HUD sync
└── README.md
```

## Conventions

- Each module exports a small factory/`create*` or `update*` that takes the
  shared `THREE` scene and a `state` object. Keep modules side-effect-light;
  `main.js` owns the loop and wiring.
- Single shared `state` object (see Systems data model) passed where needed —
  no global mutable singletons beyond the scene/renderer.
- Tuning constants live near the top of their module, clearly named
  (e.g. `LIFT_ACCEL`, `H_DRAG`, `WIND`). Feel is tuned by editing these.
- Units/axes follow Systems: Y-up, meters, ground at y=0.
- No build step for assets in v1 — everything is procedural geometry.

## Update loop contract (`main.js`)

```
function tick(now):
  dt = clamp(now - last, 0, 0.05)            # guard against tab-stalls
  input.read()
  balloon.update(state, dt)
  camera.update(state, dt)
  creatures.update(state, dt)
  resources.update(state, dt)                # harvest accrual
  building.update(state, dt)                 # ghost preview / placement
  renderer.render(scene, cam)
  hud.update(state)
  requestAnimationFrame(tick)
```

## Controls (v1)

- **W/S** — drift forward/back (camera-relative)
- **A/D** — drift left/right
- **Space** — gain altitude (lift) · **Shift** — descend (vent)
- **Mouse drag** — orbit camera · **Q/E** — orbit left/right (keyboard fallback)
- **B** — toggle build mode · **Left click / Enter** — place block (in build mode)

## Quality / dev ergonomics

- `npm run dev` → Vite on localhost with HMR.
- Keep functions small and readable; the code *is* documentation of the systems.
- Defer tests for v1 (sandbox toy); add when systems stabilize.

## Known v1 simplifications (intentional debt)

- Building has no structural/snapping logic — blocks float where placed.
- Creatures share one species and one behavior.
- No persistence; reload resets the world.
- Collision is trigger-sphere only (gusts); no solid collisions.
