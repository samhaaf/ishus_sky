# Ishu's Sky

Drift the open sky in a hot air balloon, harvest the resources that rise from a
hostile ground, and build floating bases among geometric sky creatures.
**Subnautica, inverted skyward.**

## Play it in the browser

| Version | Address |
| --- | --- |
| Latest | <https://samhaaf.github.io/ishus_sky/> |
| v0, the original sandbox | <https://samhaaf.github.io/ishus_sky/v0/> |

These pages are the game itself, hosted on GitHub Pages: nothing to install,
just open one in a desktop browser with a keyboard and mouse. The first address
always shows the latest version, which today is v0.

This is the **first rough build** — a playable sandbox to validate the feel.
See [`.memory/`](.memory) for the project philosophy and the five-layer plan
(purpose → features → systems → code → deployment).

## Play it locally

```bash
npm install
npm run dev
```

Then open the printed `http://localhost:5173`.

## Controls

| Action | Keys |
| --- | --- |
| Drift (camera-relative) | `W` `A` `S` `D` (or arrows) |
| Gain altitude / descend | `Space` / `Shift` |
| Look around | drag mouse, or `Q` / `E` |
| Toggle build mode | `B` |
| Place sky-base block | left click or `Enter` (in build mode) |

## The loop (v1)

1. **Drift** around the sky in your balloon.
2. **Harvest** helium by flying into the glowing blue rising gusts.
3. **Build** — press `B`, aim, and click to spend helium on a floating
   sky-base block.

Clouds drift, geometric "sky octopuses" wander, and the barren ground sits far
below as a resource layer, not a home.

## Tech

- [Three.js](https://threejs.org/) for rendering (procedural low-poly geometry).
- [Vite](https://vitejs.dev/) for the dev server and production build.

## Build for sharing

```bash
npm run build     # -> dist/ (static, deploy anywhere)
npm run preview   # sanity-check the build locally
```

## Status & roadmap

v1 is intentionally a toy: one creature species, no persistence, no fail state.
Next steps and the long-term vision live in [`.memory/02-features.md`](.memory/02-features.md).
