// All sound is made here, from nothing: wind, burner, bells, and a slow piece of
// music that gains a voice with every star you wake.
export function createAudio() {
  let ctx = null, out, wet, wind, windF, fire, fireF, murk, muted = false, next = 0, bar = 0, level = 0;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const noise = (sec) => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  const loop = (buf, type, f, q) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(); return [g, fl]; };
  function start() {
    if (ctx) { ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A();
    const comp = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(comp).connect(ctx.destination);
    const ir = ctx.createBuffer(2, ctx.sampleRate * 4.5, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.8); }
    wet = ctx.createConvolver(); wet.buffer = ir; const wg = ctx.createGain(); wg.gain.value = 0.5; wet.connect(wg).connect(out);
    const n = noise(4); [wind, windF] = loop(n, 'bandpass', 320, 0.7); [fire, fireF] = loop(n, 'lowpass', 520, 0.4); [murk] = loop(n, 'lowpass', 90, 2);
    next = ctx.currentTime + 0.3;
  }
  const tone = (f, t, o = {}) => {
    if (!ctx) return; const { type = 'sine', gain = 0.12, a = 0.005, d = 1.2, to = null, pan = 0, dry = 0.6 } = o;
    const s = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.type = type; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + a + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); p.pan.value = pan;
    const dg = ctx.createGain(); dg.gain.value = dry; s.connect(g).connect(p); p.connect(dg).connect(out); p.connect(wet); s.start(t); s.stop(t + a + d + 0.05);
  };
  const bell = (m, t, gain = 0.1, pan = 0) => { tone(hz(m), t, { gain, d: 1.9, pan }); tone(hz(m) * 2.756, t, { gain: gain * 0.3, d: 0.7, pan }); tone(hz(m) * 5.4, t, { gain: gain * 0.1, d: 0.25, pan }); };
  const burst = (t, f, d, gain, type = 'lowpass') => { if (!ctx) return; const s = ctx.createBufferSource(); s.buffer = burst.b ||= noise(2); const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.15), t + d); const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl).connect(g); g.connect(out); g.connect(wet); s.start(t, Math.random()); s.stop(t + d + 0.05); };
  const SCALE = [0, 2, 4, 7, 9]; let run = 0, runT = 0;
  const penta = (k) => 69 + SCALE[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5);
  // D major-ish: open and unhurried.
  const CHORDS = [[50, 57, 62, 66], [47, 54, 62, 69], [43, 55, 59, 66], [45, 57, 61, 64], [50, 57, 64, 66], [43, 50, 59, 62], [40, 55, 59, 66], [45, 52, 62, 64]];
  function music() {
    while (ctx && next < ctx.currentTime + 1.5) {
      const ch = CHORDS[bar % CHORDS.length], t = next, len = 7.2;
      ch.slice(0, 2 + Math.min(2, level)).forEach((m, i) => { for (const det of [-3, 3]) { const s = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.type = i ? 'triangle' : 'sine'; s.frequency.value = hz(m); s.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(620 + level * 190, t + len * 0.5); f.frequency.linearRampToValueAtTime(300, t + len + 2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.028, t + 2.6); g.gain.linearRampToValueAtTime(0, t + len + 2.4); s.connect(f).connect(g); g.connect(out); g.connect(wet); s.start(t); s.stop(t + len + 2.6); } });
      const n = 1 + level; for (let i = 0; i < n; i++) if (Math.random() < 0.8) bell(ch[Math.floor(Math.random() * 4)] + 12 + (Math.random() < 0.4 ? 12 : 0), t + Math.floor(Math.random() * 12) * 0.6, 0.022 + level * 0.003, Math.random() * 1.4 - 0.7);
      if (level >= 3) for (let i = 0; i < 12; i++) if (i % 2 === 0 || level > 4) tone(hz(ch[i % 4] + 24), t + i * 0.6, { gain: 0.010, d: 0.5, pan: Math.sin(i) * 0.6 });
      next += len; bar++;
    }
  }
  const E = {
    scrap: () => { const t = ctx.currentTime; run = t - runT < 1.6 ? run + 1 : 0; runT = t; bell(penta(run), t, 0.11); },
    built: () => { const t = ctx.currentTime; burst(t, 700, 0.18, 0.4); bell(57, t + 0.02, 0.14); bell(64, t + 0.10, 0.10); },
    unbuilt: () => { const t = ctx.currentTime; bell(64, t, 0.09); bell(57, t + 0.1, 0.09); },
    lit: () => { const t = ctx.currentTime; [66, 69, 74].forEach((m, i) => bell(m, t + i * 0.09, 0.11)); },
    gift: (e) => bell(penta(5 + (e.n || 0) % 8), ctx.currentTime, 0.13),
    made: (e) => { if (e.first) [69, 73, 76, 81].forEach((m, i) => bell(m, ctx.currentTime + i * 0.08, 0.1)); },
    asks: () => { const t = ctx.currentTime; [62, 66, 69].forEach((m, i) => bell(m, t + i * 0.24, 0.12)); },
    star: () => { const t = ctx.currentTime; burst(t, 5000, 2.6, 0.14, 'highpass'); [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((m, i) => bell(m, t + i * 0.13, 0.13)); [38, 50, 57].forEach((m) => tone(hz(m), t, { type: 'triangle', gain: 0.2, a: 0.5, d: 5 })); },
    morning: () => { const t = ctx.currentTime + 1; [38, 45, 50, 57, 62, 66, 69, 74].forEach((m, i) => tone(hz(m), t + i * 0.35, { type: 'triangle', gain: 0.11, a: 2.4, d: 11 })); for (let i = 0; i < 26; i++) bell(penta(i % 13), t + 3 + i * 0.3, 0.07, Math.sin(i)); setTimeout(() => ctx && E.whale(), 6500); },
    whale: () => { const t = ctx.currentTime; tone(110, t, { gain: 0.28, a: 0.8, d: 3.6, to: 196 }); tone(165, t + 0.1, { gain: 0.1, a: 0.8, d: 3.4, to: 294 }); tone(196, t + 3.4, { gain: 0.2, a: 0.6, d: 3.8, to: 87 }); },
    charge: () => tone(180, ctx.currentTime, { type: 'sawtooth', gain: 0.035, a: 1.2, d: 0.25, to: 900 }),
    bolt: (e) => { const t = ctx.currentTime; burst(t, 7000, 0.35, e.hit ? 0.8 : 0.45); burst(t + 0.05, 260, 2.4, e.hit ? 0.9 : 0.55); },
    eel: () => { const t = ctx.currentTime; tone(82, t, { type: 'sawtooth', gain: 0.12, a: 0.25, d: 1.7, to: 41 }); tone(87, t, { type: 'sawtooth', gain: 0.1, a: 0.3, d: 1.8, to: 39 }); burst(t, 420, 1.6, 0.4); },
    bite: () => { const t = ctx.currentTime; burst(t, 1800, 0.35, 0.8); tone(98, t, { type: 'square', gain: 0.12, d: 0.5, to: 40 }); },
    empty: () => tone(392, ctx.currentTime, { gain: 0.12, d: 1.2, to: 130 }),
    low: () => { const t = ctx.currentTime; bell(69, t, 0.08); bell(65, t + 0.22, 0.08); },
    friend: () => { const t = ctx.currentTime; [74, 78, 81, 86].forEach((m, i) => tone(hz(m), t + i * 0.13, { gain: 0.1, d: 0.4, to: hz(m + 2) })); },
    relic: () => { const t = ctx.currentTime; [62, 66, 69, 74, 78].forEach((m, i) => bell(m, t + i * 0.1, 0.13)); },
    patched: () => { const t = ctx.currentTime; burst(t, 380, 4.6, 0.5); [50, 57, 62, 66, 69].forEach((m, i) => bell(m, t + 1.2 + i * 0.55, 0.12)); },
    board: () => { burst(ctx.currentTime, 500, 0.2, 0.3); bell(62, ctx.currentTime, 0.08); }, leave: () => burst(ctx.currentTime, 900, 0.4, 0.25),
    jump: () => burst(ctx.currentTime, 600, 0.12, 0.16), land: (e) => burst(ctx.currentTime, 300, 0.2, Math.min(0.5, 0.1 + e.speed * 0.02)), dash: () => burst(ctx.currentTime, 2600, 0.5, 0.42),
    call: () => { const t = ctx.currentTime; tone(1480, t, { gain: 0.08, a: 0.03, d: 0.22, to: 1970 }); tone(1970, t + 0.28, { gain: 0.08, a: 0.03, d: 0.45, to: 1480 }); },
    nope: () => tone(196, ctx.currentTime, { type: 'triangle', gain: 0.1, d: 0.2, to: 165 }), river: () => burst(ctx.currentTime, 1700, 1.6, 0.25, 'bandpass'),
    delight: (e) => { const t = ctx.currentTime, k = e.far; if (k <= 0) return; if (e.kind === 'fireworks') { tone(500, t, { gain: 0.03 * k, d: 0.9, to: 1700 }); burst(t + 1.1, 1500, 0.9, 0.42 * k); for (let i = 0; i < 6; i++) burst(t + 1.4 + Math.random() * 0.8, 6000, 0.06, 0.12 * k, 'highpass'); } else if (e.kind === 'bubbles') for (let i = 0; i < 6; i++) tone(500 + Math.random() * 700, t + i * 0.09, { gain: 0.045 * k, d: 0.09, to: 1500 }); else for (let i = 0; i < 6; i++) bell(penta(4 + Math.floor(Math.random() * 9)), t + i * 0.16, 0.07 * k, Math.random() - 0.5); },
  };
  return {
    start, get muted() { return muted; },
    mute() { muted = !muted; if (ctx) out.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.1); return muted; },
    hush(on) { if (ctx && !muted) out.gain.setTargetAtTime(on ? 0.18 : 0.8, ctx.currentTime, 0.3); },
    play(e) { if (ctx && ctx.state === 'running' && E[e.type]) E[e.type](e); },
    update(g, murkiness) {
      if (!ctx) return; level = g.lit; const v = g.vel.length(), t = ctx.currentTime;
      wind.gain.setTargetAtTime((0.02 + Math.min(0.24, v * v * 0.00012 + v * 0.0015)) * (g.me.grounded && g.mode === 'foot' ? 0.5 : 1), t, 0.25); windF.frequency.setTargetAtTime(260 + v * 17, t, 0.3);
      fire.gain.setTargetAtTime(g.burning ? (g.mode === 'balloon' ? 0.42 : 0.13) : 0, t, g.burning ? 0.05 : 0.14); fireF.frequency.setTargetAtTime(g.mode === 'balloon' ? 620 : 1700, t, 0.05); murk.gain.setTargetAtTime(murkiness * 0.55, t, 0.8);
      music();
    },
  };
}
