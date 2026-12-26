// How fast you are going: the clock, each milestone, and your best time at it. P shows it.
import { MILESTONES } from '../sim/game.js';

const BOOK = 'ishus-sky-times';        // apart from the sky itself, so a new sky keeps your bests
const tenths = (s) => Math.floor(s * 10 + 1e-6);
const show = (n) => { const h = Math.floor(n / 36000), m = Math.floor(n / 600) % 60, s = (n % 600) / 10; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + s.toFixed(1).padStart(4, '0'); };
export const clock = (s) => show(tenths(s));

export function createTimes(el) {
  // best: the soonest you have ever got there. was: the same, as it stood when this sky
  // began, so a new best is still measured against the one it beat.
  const book = { best: {}, was: {}, open: false };
  try { Object.assign(book, JSON.parse(localStorage.getItem(BOOK))); } catch { /* start a new book */ }
  const keep = () => { try { localStorage.setItem(BOOK, JSON.stringify(book)); } catch { /* private windows cannot save */ } };

  const cell = (row, c) => { const d = document.createElement('td'); d.className = c; row.appendChild(d); return d; };
  const rows = MILESTONES.map((m) => { const r = document.createElement('tr'), name = cell(r, 'name'); name.textContent = m.name; el.trows.appendChild(r); return { m, r, now: cell(r, 'now'), best: cell(r, 'best'), gap: cell(r, 'gap') }; });
  // Every digit gets the same room, or the whole panel would shiver as the clock runs.
  const last = new Map(), put = (e, v) => { if (last.get(e) !== v) { last.set(e, v); e.innerHTML = v.replace(/\d/g, '<i>$&</i>'); } };
  let box = null, look = 0;
  el.times.classList.toggle('on', book.open);

  return {
    get was() { return book.was; },
    get box() { return book.open ? box : null; },   // where it is on the screen, so the marker can keep off it
    toggle() { book.open = !book.open; look = 0; el.times.classList.toggle('on', book.open); keep(); },
    fresh() { book.was = { ...book.best }; keep(); },
    reached(key, at) { book.best[key] = Math.min(at, book.best[key] ?? Infinity); keep(); },
    update(g) {
      if (!book.open) return;
      put(el.tnow, g.timed ? clock(g.clock) : 'Not timed');
      el.tnote.hidden = g.timed; el.times.classList.toggle('untimed', !g.timed);
      el.trows.parentNode.hidden = !g.timed && !Object.keys(book.best).length;
      const next = g.timed && rows.find(({ m }) => !(m.key in g.marks));
      for (const q of rows) {
        const at = g.timed ? g.marks[q.m.key] : null, was = (g.timed ? book.was : book.best)[q.m.key], here = q === next;
        const d = was !== undefined && (at != null || here) ? tenths(at ?? g.clock) - tenths(was) : null;
        put(q.now, at != null ? clock(at) : '');
        put(q.best, was !== undefined ? clock(was) : '–');
        put(q.gap, d === null ? '' : (d > 0 ? '+' : '−') + show(Math.abs(d)));
        q.r.className = (at != null ? 'done' : here ? 'next' : '') + (d === null ? '' : d > 0 ? ' behind' : ' ahead');
      }
      if (look-- <= 0) { look = 30; box = el.times.getBoundingClientRect(); }
    },
  };
}
