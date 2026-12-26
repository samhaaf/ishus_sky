# Layer 4 — Code

> How the Systems are organized in the repo. Constrains Deployment.

Three.js, Vite and plain ES modules. No framework, no image, model or sound files.

```
index.html            the page, the HUD's elements, the title
src/main.js           ties it together: controls, aiming, events, lights, one frame
src/camera.js         first person, outside view, the ending's orbit
src/input.js          keyboard and mouse
src/audio.js          every sound, made on the fly
src/sim/config.js     every number that decides how the game plays
src/sim/layout.js     the map: stars, islands, gusts, seams, rivers, relics
src/sim/game.js       the rules: moving, light, building, creatures, tutorial, saving
src/sim/factory.js    machines and the goods they send along the light
src/render/           clouds, sky, glow, and the helpers that build low-poly shapes
src/scene/            what things look like: land, balloon, machines, creatures
src/ui/               compass, helium, goals, build bar, your times
test/bot.mjs          plays the whole game
test/balance.mjs      runs the bot as a sharp, a steady and a dawdling player
test/game.test.mjs    checks the rules
```

## Habits

- A rule goes in `src/sim` and gets a test. A look goes in `src/scene` or `src/render`.
- After changing a number or the map, run `npm test` and `npm run balance`.
- A bot steers perfectly, so also play the first five minutes by hand. Every early
  trap found so far was invisible to the bot.
- Open the game with `?debug` to get `window.sky` in the console.
- Saves carry a version number (`v: 2`). Change it if old saves would break.
