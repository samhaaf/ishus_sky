# Layer 3 — Systems

> The mechanisms that make Features real. Constrains Code.

Y is up, units are metres, and `config.js` holds every tuning number.

## Rules and picture are separate

`src/sim` is the whole game with no graphics: `step(game, input, dt)` in, a list of
`events` out. The page draws and plays sounds from those. This is what lets a bot
play the full game in under a second to check the balance.

## Helium

The one resource that matters moment to moment. Burning to rise and hanging a lamp
spend it; gusts and lit lamps refill it. The very first climb is nearly free, so
nobody's first flight ends in the murk.

## Light

A graph. Sources are the Hearth and every woken star. A lamp is lit if a chain of
lights, each within `reach`, leads back to a source. A lamp placed slightly too far
leans back into reach.

## Goods

Each machine belongs to a lit lamp within 125 m. Finished goods look for the maker
or star that wants them most, and travel the shortest way along the beams. A maker
stops asking when it is stocked, so nothing piles up. Dug-up scrap goes to a store
that any lit lamp hands out.

## Movement

- Balloon: soft acceleration, strong drag, solid islands. Rising into the underside
  of an island slides you out around it, because the balloon hides what is above you.
- Gliding: dive for speed, pull up to spend it. Slow wings stall.
- Wind rivers carry you until you push against them.

## Danger

Gloomeels fear light and take helium and scrap. Storm bolts glow before they
strike. Neither can end the game.

## The picture

HDR scene, then ray-marched clouds at half size reused across frames, then sky,
stars and haze, then glowing things, bloom, sun rays and film colours. The sky's
palette is set by one number, `dawn`, from 0 to 1. Drawing gets coarser by itself
on slower machines.
