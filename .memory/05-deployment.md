# Layer 5 — Deployment

> How the game gets from this repo to someone playing it. Constrained by Code.

Pushing to `main` runs the tests, builds, and publishes to GitHub Pages.

| Address | What it is |
| --- | --- |
| `samhaaf.github.io/ishus_sky/` | always the latest version |
| `samhaaf.github.io/ishus_sky/v1/` | v1, built from `main` |
| `samhaaf.github.io/ishus_sky/v0/` | the original sandbox, built from the `v0` tag |

- `vite.config.js` uses relative addresses, so one build works at any of them.
- To start v2: tag the last v1 commit `v1`, build that tag the way v0 is built in
  `.github/workflows/deploy.yml`, and rename the latest folder to `v2`.
- samhaaf.com is a separate site. It must never be set as the domain for this repo
  or for `samhaaf.github.io`: that redirects every project page there.
- Needs a desktop browser with WebGL 2, a keyboard and a mouse.
