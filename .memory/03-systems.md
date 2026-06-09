# Layer 3 — Systems

> The mechanisms that make Features real. Engine-agnostic design. Constrains Code.

## Engine choice & rationale

- **Three.js (WebGL) + Vite.** Rationale: runs in any browser with zero install
  for the player, instant hot-reload dev loop, trivial to share a link later,
  and Three.js is ideal for the low-poly geometric aesthetic. This directly
  serves the "playable today, locally" purpose.

## Coordinate & scale conventions

- Right-handed, **Y = up**. Units ≈ meters.
- Ground plane at `y = 0`. Playable sky band roughly `y = 20 .. 400`.
- Balloon "rest" altitude around `y = 60`. World extent a few thousand units to
  feel vast; gameplay clustered near origin for v1.

## Simulation loop

- Fixed-feeling update driven by `requestAnimationFrame` with `delta` time.
- Order each frame: input → balloon physics → camera → creatures → resources →
  building checks → render → HUD sync.

## Systems

### 1. Player / Balloon physics (buoyancy + drift)

- State: `position`, `velocity`.
- Vertical: a buoyancy force pulls toward a target altitude band; player input
  adds lift (up) or vents (down). Gravity-ish restoring force + heavy damping →
  floaty, slow, momentum-y.
- Horizontal: input applies gentle acceleration in camera-facing direction;
  strong drag so the balloon coasts to a stop. A constant subtle "wind" vector
  nudges drift to make the sky feel alive.
- Tuning targets the *feel*: nothing snappy; everything eases.

### 2. Camera

- Third-person follow that trails behind/above the balloon and smoothly lerps
  toward an ideal offset. Mouse drag (or A/D + Q/E) orbits yaw; the balloon
  moves relative to camera yaw.

### 3. Creatures (ambient autonomous agents)

- Each creature: a small state machine / steering blob. v1 behavior =
  wander: pick drift targets, bob sinusoidally, slowly rotate. Built from
  primitive meshes grouped into a recognizable silhouette (sky octopus).
- Pooled/instanced enough to have a dozen+ without perf worry.

### 4. Resources (helium gusts)

- A gust = a fixed world position with a rising particle column + a trigger
  volume (radius). While the balloon overlaps the volume, helium accrues over
  time (rate-limited). Gusts can deplete and refill on a timer (v1: infinite,
  but structured to deplete later).
- Player resource ledger: `{ helium: number, ... }`.

### 5. Building

- Build mode: a translucent "ghost" block previews placement at a point in
  front of the balloon (raycast/offset). Confirm spends helium and spawns a
  persistent static mesh registered in the world. Blocks simply float (no
  structural sim in v1).

### 6. HUD / UI

- DOM overlay (HTML/CSS) layered over the canvas: resource readout, control
  hint, build-mode indicator + cost. Reads from game state each frame.

## Data model (v1)

```
GameState {
  balloon: { position: Vec3, velocity: Vec3, yaw: number }
  camera:  { yaw, pitch, distance }
  resources: { helium: number }
  gusts:   Gust[]            // { position, radius, particles }
  creatures: Creature[]      // { group, wanderTarget, phase }
  builds:  Mesh[]            // placed base blocks
  mode:    'fly' | 'build'
  input:   { ...key/mouse state }
}
```

## Performance budget (v1)

- Target 60fps on a laptop. Keep draw calls modest: low-poly meshes, simple
  materials (MeshStandard/MeshLambert), particle counts in the hundreds, no
  shadows except optionally one directional shadow if cheap.

## Open systems questions (tracked, not blocking v1)

- Wind as a real vector field vs. global constant? (v1: global + noise.)
- Save/load format. (Deferred.)
- How resources gate building variety. (Deferred to features 🔜.)
