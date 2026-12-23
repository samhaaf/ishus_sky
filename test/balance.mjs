// `npm run balance`: how the game plays for a sharp, a steady and a dawdling player.
import { play } from './bot.mjs';
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const only = process.argv[2];
for (const [who, care] of [['sharp', 1], ['steady', 0.6], ['dawdling', 0.3]]) {
  if (only && only !== who) continue;
  for (const seed of [1, 2, 3]) {
    const r = play({ seed, care, limit: 3600 });
    const t = r.tally;
    console.log(`${who} ${seed}: ${r.won ? 'finished' : 'STUCK'} in ${mmss(r.t)}, flying by ${mmss(r.aboard)}`);
    console.log('  ' + r.log.map((l) => `${l.star} ${mmss(l.took)} (${l.lamps} lamps, helium low ${l.minHelium})`).join(' | '));
    console.log('  ' + Object.entries(r.time).map(([k, v]) => `${k} ${mmss(v)}`).join(', ') + ` | ran dry ${t.empties}, struck ${t.strikes}, bitten ${t.bites}`);
    if (!r.won) console.log('  blocked:', r.tries, r.g.pos.toArray().map(Math.round), 'scrap', r.g.scrap);
  }
}
