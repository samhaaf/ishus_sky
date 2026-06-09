# Layer 5 — Deployment

> How the game gets from this repo to someone playing it. Constrained by Code.

## v1 target: local play, today

The only deployment requirement for v1 is **"npm install && npm run dev" and a
browser tab.**

```bash
npm install      # one-time, pulls three + vite
npm run dev      # starts Vite dev server with HMR
# open the printed http://localhost:5173
```

- No accounts, no backend, no build step required to play locally.
- Works offline after install (all deps local; assets are procedural).

## Production build (when we want to share a link)

Vite produces a static bundle — deployable to any static host.

```bash
npm run build    # outputs dist/
npm run preview  # serve dist/ locally to sanity-check
```

Hosting options (all static, $0–cheap), in rough order of friction:

1. **GitHub Pages** — push `dist/` (or build via Action). Good for a shareable
   demo link.
2. **Netlify / Vercel / Cloudflare Pages** — drag-drop `dist/` or connect repo;
   automatic builds on push.
3. **itch.io** — zip the `dist/` and upload as an HTML5 game; great for getting
   it in front of players and feedback.

## Recommended path

- Today: local `npm run dev`.
- First share: GitHub repo + GitHub Pages (or Netlify) building `dist/` on push
  to `main`.
- For playtesting audiences later: itch.io HTML5 upload.

## CI / automation (🔜, not v1)

- GitHub Action: on push to `main`, `npm ci && npm run build`, deploy `dist/`.
- Add a simple smoke check (page loads, canvas present) before deeper tests.

## Versioning & branches (lightweight)

- `main` = always-playable. Feature work on short-lived branches.
- Tag milestones (`v0.1-drift`, `v0.2-build`, …) matching the Features layer.

## Operational notes

- Keep bundle small: Three.js is the heavy dep; import only what we use.
- Procedural assets mean no CDN/asset-hosting concerns for now.
- Browser support target: latest Chrome/Firefox/Safari with WebGL2.
