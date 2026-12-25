# Layer 5 — Deployment

> How the game gets from this repo to someone playing it. Constrained by Code.

Pushing to `main` runs the tests, builds, and publishes to GitHub Pages.

| Address | What it is |
| --- | --- |
| `samhaaf.github.io/ishus_sky/` | sends you to the latest version, so its number shows there was one before |
| `samhaaf.github.io/ishus_sky/v2/` | v2, built from `main` |
| `samhaaf.github.io/ishus_sky/v1/` | the original sandbox, built from the `v1` tag |
| `samhaaf.github.io/ishus_sky/v0/` | what v1 was first called; sends you to v1 |

- `vite.config.js` uses relative addresses, so one build works at any of them.
- To start v3: tag the last v2 commit `v2`, build that tag the way v1 is built in
  `.github/workflows/deploy.yml`, add `v3`, and send the base address there.
- samhaaf.com is a separate site. It must never be set as the domain for this repo
  or for `samhaaf.github.io`: that redirects every project page there.
- Needs a desktop browser with WebGL 2, a keyboard and a mouse.
