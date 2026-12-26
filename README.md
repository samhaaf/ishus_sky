# Ishu's Sky

(Say it "E-Shoes Sky".)

The sun is stuck under the horizon and five stars have gone out. Patch up a hot
air balloon, rise through the clouds, build a road of light from star to star,
and bring back the morning. **Subnautica, inverted skyward.**

![The balloon above the Hearth, the last light left](docs/sky.jpg)

## Play it in the browser

| Version | Address |
| --- | --- |
| Latest | <https://samhaaf.github.io/ishus_sky/> |
| v2, Morning | <https://samhaaf.github.io/ishus_sky/v2/> |
| v1, the original sandbox | <https://samhaaf.github.io/ishus_sky/v1/> |

These pages are the game itself, hosted on GitHub Pages: nothing to install,
just open one in a desktop browser with a keyboard and mouse. The first address
always sends you to the latest version, which today is v2. Your sky saves itself in
the browser you play in.

## How it goes

1. You wake on the ground beside a torn balloon. Find 4 scrap, patch it, climb in.
2. Rise through the clouds to the **Hearth**, the last light left.
3. Hang **lamps**. Each one must be in reach of the last light. They carry the
   light onward, fill your helium, and power machines.
4. When the light reaches a star, the star asks for something. Build **machines**
   to make it. Little balloons carry the goods along the beams for you.
5. Every star you wake lifts the sun a little and gives you something new. Wake
   all five and the morning comes.

| Star | Wants | Gives you |
| --- | --- | --- |
| Ember | only the light | Glider wings, a bigger tank |
| Tide | 8 bubbles | A faster balloon |
| Root | 10 chimes | Lamps that reach further |
| Thunder | 12 fireworks | Slower leaks, more room for scrap |
| Crown | 8 of each | Morning |

| Machine | Goes | Makes |
| --- | --- | --- |
| Gust tap | on a blue gust | puffs |
| Dew net | on a lamp down in the clouds | dew |
| Digger | on a glowing seam in the ground | glow sand, or scrap |
| Bubble organ | on a lamp | dew + puffs = bubbles |
| Chime loom | on a lamp | sand + dew = chimes |
| Firework press | on a lamp | sand + puffs = fireworks |

Whatever the stars do not need, the machines set off for fun. There is no way to
lose: run out of helium and you sink until you find a gust or a lamp. Four things
an earlier traveller left behind are hidden on the ground and the islands, and
each one changes how you move.

Drift gently beside a sky octopus or a ray and it becomes your friend. You can
have six. Each one carries 5 more scrap for you, octopuses help you catch it, and
rays make you quicker.

## Controls

| Action | Keys |
| --- | --- |
| Look | mouse |
| Move, walk, glide | `W` `A` `S` `D` |
| Rise, jump, float on your pack | `Space` |
| Sink | `Shift` |
| In and out of the balloon, patch it | `E` |
| Whistle for the balloon | `R` |
| Build | `B`, then `1`–`8` or the wheel, then click. `X` takes a piece back |
| Dash, once you find the puff cannon | `F` or right click |
| Point the compass at another star | `Tab` |
| See from outside, or from the basket | `V` |
| Your times | `P` |
| Sound | `M` |
| Pause | `Esc` |

Building works from either view, and you always face straight ahead. In the basket
you lean out over the rim; from outside you are right behind the balloon, and it
rides above the ring. The piece goes where the ring points, and
a green shape shows you the spot first. Pieces go side by side or on top of a deck,
never underneath.

## Racing yourself

`P` shows the clock for this sky and eleven milestones, from patching the balloon to
Morning. Beside each is your best time at it from earlier skies, and how far ahead
(green) or behind (red) you are. The row in gold is the one you are heading for, and
its gap runs live. The clock stops while the game is paused. Your bests stay when you
start a new sky, in the browser you play in.

## Work on it

```bash
npm install
npm run dev       # play it at http://localhost:5173
npm test          # check the rules, and that the game can be finished
npm run balance   # a bot plays the whole game and prints how long each star took
npm run build     # -> dist/, works at any address
```

Every number that decides how the game plays is in `src/sim/config.js`, and the
map is in `src/sim/layout.js`. Change one, then run `npm run balance`.

Pushing to `main` publishes the site. Built with [Three.js](https://threejs.org/)
and [Vite](https://vitejs.dev/); every shape, cloud and sound is made by code. The
thinking behind the game is in [`.memory/`](.memory).
