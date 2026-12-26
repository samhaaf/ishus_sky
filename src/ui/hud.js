// Everything written on the glass: compass, helium, what to do next.
import { Vector3 } from 'three';
import { bandAt, HEARTH, STARS, GUSTS, SEAMS } from '../sim/layout.js';
import { PIECES, PIECE_KEYS, PATCH } from '../sim/config.js';
import { STEPS, unlocked, usable } from '../sim/game.js';
import { GOODS, describe, starWants } from '../sim/factory.js';

const $ = (q) => document.querySelector(q);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

export function createHud(icons) {
  const el = {}; document.querySelectorAll('[data-id]').forEach((e) => { el[e.dataset.id] = e; });
  const memo = new Map();
  const text = (k, v) => { if (memo.get(k) !== v) { memo.set(k, v); el[k].textContent = v; } };
  const cls = (e, c, on) => { const k = e.dataset.id + c; if (memo.get(k) !== on) { memo.set(k, on); e.classList.toggle(c, on); } };
  const ring = el.ring, R = 2 * Math.PI * 46; ring.style.strokeDasharray = R; const ring2 = el.ring2, R2 = 2 * Math.PI * 38; ring2.style.strokeDasharray = R2;

  // Compass: a strip that slides, and a mark for each thing worth finding.
  const marks = [];
  const addMark = (cl, color, label = '') => { const m = document.createElement('i'); m.className = 'mark ' + cl; if (color) m.style.setProperty('--c', color); m.innerHTML = label ? `<b>${label}</b>` : ''; el.compass.appendChild(m); marks.push(m); return m; };
  const card = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map((n, i) => ({ m: addMark(n.length > 1 ? 'dir small' : 'dir', '', n), a: i * Math.PI / 4 }));
  const starM = STARS.map((s) => addMark('star', hex(s.color))), hearthM = addMark('hearth', '#ffb35c'), ballM = addMark('ball', '#ff7a59');

  const slots = PIECE_KEYS.map((k, i) => { const d = document.createElement('div'); d.className = 'slot'; d.innerHTML = `<kbd>${i + 1}</kbd><img alt="" src="${icons[k] || ''}"><span>${PIECES[k].name}</span><em>${PIECES[k].scrap}</em>`; el.slots.appendChild(d); return d; });
  const pips = STARS.map((s, i) => { const d = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); const a = Math.PI * (0.86 - i * 0.18); d.setAttribute('cx', 60 + Math.cos(a) * 46); d.setAttribute('cy', 56 - Math.sin(a) * 40); d.setAttribute('r', 3.2); d.style.setProperty('--c', hex(s.color)); el.pips.appendChild(d); return d; });

  const v = new Vector3(), w = new Vector3();
  let toastT = 0, cardT = 0, objective = '', flash = 0; const queue = [];
  const place = (e, p, camera, off) => { v.copy(p).project(camera); const back = v.z > 1; let x = v.x, y = v.y; if (back) { x = -x; y = -y; } const edge = back || Math.abs(x) > 0.9 || y > 0.74 || y < -0.52; if (edge) { const k = Math.max(Math.abs(x) / 0.9, y > 0 ? y / 0.74 : -y / 0.52, 0.001); x /= k; y /= k; } let px = (x + 1) / 2 * innerWidth; const py = (1 - y) / 2 * innerHeight, hid = off && px < off.right + 80 && py < off.bottom + 14; if (hid) px = off.right + 80; e.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; return edge || !!hid; };

  const hud = {
    el,
    toast(m, long = false) { text('toast', m); el.toast.classList.add('on'); toastT = long ? 6 : 3.2; },
    card(kicker, title, body, color) { queue.push({ kicker, title, body, color }); },
    hurt() { flash = 1; }, get flash() { return flash; },
    target(g) {
      const step = STEPS[g.step], at = step?.at;
      const near = (list, f = (q) => q) => { let b = null, bd = Infinity; for (const q of list) { const p = f(q), d = p.distanceTo(g.pos); if (d < bd) { bd = d; b = p; } } return b; };
      if (g.helium < g.tank * 0.25 && g.balloon.fixed && !g.atNode) { const pts = [...g.nodes.filter((n) => n.lit).map((n) => n.pos), ...GUSTS.map((u) => w.clone().set(u.x, Math.min(g.pos.y, u.top - 20), u.z))]; return { p: near(pts), name: 'Helium', color: '#8fd8ff' }; }
      if (at === 'scrap') return { p: near(g.scraps, (s) => s.pos), name: 'Scrap', color: '#ffc26b' };
      if (at === 'balloon') return { p: w.copy(g.balloon.pos).setY(g.balloon.pos.y + 2).clone(), name: 'Your balloon', color: '#ff8a6b' };
      if (at === 'hearth') return { p: HEARTH, name: 'The Hearth', color: '#ffb35c' };
      if (at === 'gust') { const u = [...GUSTS].sort((a, b) => Math.hypot(a.x - HEARTH.x, a.z - HEARTH.z) - Math.hypot(b.x - HEARTH.x, b.z - HEARTH.z))[0]; return { p: w.clone().set(u.x, 215, u.z), name: 'Blue gust', color: '#8fd8ff' }; }
      if (at === 'lamp') { const p = near(g.nodes.filter((n) => n.kind === 'lamp' && n.pos.y < 255), (n) => n.pos); if (p) return { p, name: 'Your lamp', color: '#ffb35c' }; }
      if (at === 'sand') return { p: near(SEAMS.filter((s) => s.kind === 'sand'), (s) => s.pos), name: 'Green seam', color: '#8dffb8' };
      if (g.tracked < 0) return null;
      const s = STARS[g.tracked]; return { p: s.pos, name: s.name, color: hex(s.color) };
    },
    update(g, cam, camera, ui, dt) {
      flash = Math.max(0, flash - dt * 1.4);
      const aboard = g.mode === 'balloon', full = g.helium / g.tank;
      text('helium', String(Math.ceil(g.helium))); ring.style.strokeDashoffset = R * (1 - full); cls(el.gauge, 'low', full < 0.25);
      cls(el.gauge, 'fill', !!(g.inGust || g.atNode) && full < 0.995);
      text('tankname', aboard ? 'balloon' : 'pack'); ring2.style.strokeDashoffset = R2 * (1 - (aboard ? g.me.pack / g.stats.pack : g.balloon.fixed ? g.balloon.helium / g.stats.tank : 0));
      text('scrap', String(g.scrap)); text('cargo', '/ ' + g.cargo); cls(el.scrapbox, 'full', g.scrap >= g.cargo);
      cls(el.store, 'on', g.store > 0); text('storen', String(Math.floor(g.store)));
      const y = Math.round(g.pos.y + 66); text('alt', y + ' m'); text('band', bandAt(g.pos.y).name);
      // compass
      const W = 230, put = (m, a, d = 0) => { let q = (a - (-cam.yaw)) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; const x = q * 150; m.style.transform = `translateX(${x.toFixed(1)}px)`; m.style.opacity = Math.max(0, 1 - Math.pow(Math.abs(x) / W, 3)).toFixed(2); };
      const bear = (p) => Math.atan2(p.x - g.pos.x, -(p.z - g.pos.z));
      for (const c of card) put(c.m, c.a);
      STARS.forEach((s, i) => { put(starM[i], bear(s.pos)); const lit = g.nodes.find((n) => n.star === i).lit; starM[i].classList.toggle('lit', lit); starM[i].classList.toggle('now', g.tracked === i); pips[i].classList.toggle('lit', lit); });
      put(hearthM, bear(HEARTH)); put(ballM, bear(g.balloon.pos)); ballM.style.display = aboard ? 'none' : '';
      el.sun.setAttribute('cy', 62 - ui.dawn * 26); el.sun.style.opacity = 0.55 + ui.dawn * 0.45;
      // target marker
      const t = ui.cinema ? null : hud.target(g);
      el.marker.style.display = t?.p ? '' : 'none';
      if (t?.p) { const d = t.p.distanceTo(g.pos), edge = place(el.marker, t.p, camera, ui.panel); el.marker.style.setProperty('--c', t.color); cls(el.marker, 'edge', edge); text('mname', t.name); text('mdist', d > 999 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'); el.marker.style.opacity = d < 14 ? 0 : 1; }
      // what to do
      const step = STEPS[g.step]; let say = step ? step.say : '';
      const asking = g.tracked >= 0 && g.nodes.find((n) => n.star === g.tracked);
      if (asking && asking.asked && !asking.lit) { const need = starWants(asking); say = `${STARS[g.tracked].name} is listening. Send it ` + Object.keys(need).map((k) => `${Math.min(need[k], asking.got[k] || 0)} of ${need[k]} ${GOODS[k]}`).join(', '); }
      else if (!step && g.tracked >= 0) say = `Carry the light to ${STARS[g.tracked].name}`;
      if (say !== objective) { objective = say; el.goal.classList.remove('in'); void el.goal.offsetWidth; el.goal.innerHTML = say.replace(/\b(W A S D|Space|Shift|(?<=press )[EB](?=[ ,])|(?<=Press )[EB](?=[ ,]))\b/g, '<kbd>$1</kbd>'); el.goal.classList.add('in'); }
      cls(el.goal, 'off', !say || ui.cinema || ui.building);
      // hands
      const use = usable(g); const P = { patch: `Patch the balloon with ${PATCH} scrap`, torn: `Torn. Needs ${PATCH} scrap (you have ${g.scrap})`, board: 'Climb in', leave: '' }[use] || '';
      const near = ui.looking; cls(el.use, 'on', !!P && !ui.building && !ui.cinema); text('usetext', P); cls(el.usekey, 'off', use === 'torn');
      cls(el.info, 'on', !!near && !P && !ui.building && !ui.cinema); if (near) { text('iname', PIECES[near.kind].name); text('istate', describe(near) || PIECES[near.kind].does); }
      // building
      cls(el.build, 'on', ui.building); cls(el.dot, 'big', ui.building);
      if (ui.building) {
        PIECE_KEYS.forEach((k, i) => { slots[i].classList.toggle('sel', k === ui.piece); slots[i].classList.toggle('lock', !unlocked(g, k)); slots[i].classList.toggle('poor', g.scrap < PIECES[k].scrap); });
        const p = ui.plan, pc = PIECES[ui.piece]; text('bname', pc.name); text('bdoes', pc.does + (pc.helium ? `. Also takes ${pc.helium} helium` : ''));
        let why = 'Click to build', bad = false; if (p && !p.ok) { why = p.why; bad = true; } else if (p && p.kind === 'lamp') { why = p.linked ? `In reach of the light: ${Math.round(p.gap)} of ${g.stats.reach} m. Click to build` : `Too far from the last light: ${Math.round(p.gap)} m, and light jumps ${g.stats.reach} m`; bad = !p.linked; }
        text('bwhy', why); cls(el.bwhy, 'bad', bad);
        text('btake', ui.takes ? 'take back the ' + PIECES[ui.takes.kind].name.toLowerCase() : 'take back'); cls(el.bview, 'off', !aboard); text('bviewt', cam.outside ? 'see from the basket' : 'see from outside');
      }
      if (toastT > 0) { toastT -= dt; if (toastT <= 0) el.toast.classList.remove('on'); }
      if (cardT > 0) { cardT -= dt; if (cardT <= 0) el.card.classList.remove('on'); } else if (cardT <= -0.7 && queue.length && !ui.cinema) { const c = queue.shift(); text('ckick', c.kicker); text('ctitle', c.title); text('cbody', c.body); el.card.style.setProperty('--c', c.color || '#ffd890'); el.card.classList.add('on'); cardT = 6.5; } else cardT -= dt;
      document.body.classList.toggle('cinema', !!ui.cinema);
    },
  };
  return hud;
}
