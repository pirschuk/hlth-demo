// Звук тира. Файлов нет: выстрелы, сталь и гильзы считаются при первом запуске, музыка играет на простом FM-синтезе.
let ac, out, wet, dry, muted = false, bank = null;
const SR = 22050, rnd = (a, b) => a + Math.random() * (b - a);

export function unlock() {
  if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = muted ? 0 : .8;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 5; lim.attack.value = .02; lim.release.value = .08; out.connect(lim).connect(ac.destination);
  // бетонный зал: ранние отражения и хвост
  const n = ac.sampleRate * 1.5 | 0, ir = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.65 * Math.exp(-t * 2.2) + .06); a[i] = lp * Math.exp(-t * 4.6) * (t < .012 ? 0 : Math.min(1, t * 9)); } for (const t of [.017, .029, .043, .061, .088]) a[(t + c * .003) * ac.sampleRate | 0] += .3 - t * 2.4; }
  const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .4; wet.connect(cv).connect(out); dry = ac.createGain(); dry.connect(out);
  bank = build();
  document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
}
export const isMuted = () => muted;
export function mute(v = !muted) { muted = v; if (out) out.gain.setTargetAtTime(muted ? 0 : .8, ac.currentTime, .02); return muted; }

/* ---------- сэмплы: 22 кГц, 8 бит, как через ЦАП приставки ---------- */
function make(d, fn) { const n = SR * d | 0, b = ac.createBuffer(1, n, SR), a = b.getChannelData(0); fn(a, n); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) a[i] = Math.round(a[i] / m * 110) / 128; return b; }
function shot(d, crack, body, low, f0, f1, drive) { // щелчок + удар газов + низ
  return make(d, (a, n) => { let l1 = 0, l2 = 0, ph = 0; for (let i = 0; i < n; i++) { const t = i / SR, w = Math.random() * 2 - 1, k = Math.min(.95, (f0 * Math.exp(-t * 26) + f1) / SR * 6.28); l1 += (w - l1) * k; l2 += (l1 - l2) * k; ph += 6.283 * (52 + 150 * Math.exp(-t * 34)) / SR; const v = w * crack * Math.exp(-t * 190) + l2 * body * Math.exp(-t * 19) + l1 * .35 * Math.exp(-t * 7) + Math.sin(ph) * low * Math.exp(-t * 20); a[i] = Math.tanh(v * drive) * Math.min(1, i / 6); } });
}
const metal = (d, fs, dec, nz = .3) => make(d, (a, n) => { const p = fs.map(() => Math.random() * 6); for (let i = 0; i < n; i++) { const t = i / SR; let v = (Math.random() * 2 - 1) * nz * Math.exp(-t * 260); fs.forEach((f, k) => { v += Math.sin(6.283 * f * t + p[k]) * Math.exp(-t * dec * (1 + k * .55)) / (1 + k * .5); }); a[i] = v; } });
const click = (d, f, q, pts) => make(d, (a, n) => { let b1 = 0, b2 = 0; for (let i = 0; i < n; i++) { const t = i / SR; let e = 0; for (const [s, v, k] of pts) if (t >= s) e += v * Math.exp(-(t - s) * k); const x = (Math.random() * 2 - 1) * e, w = 2 * Math.sin(3.1416 * f / SR); b1 += w * b2; const h = x - b1 - q * b2; b2 += w * h; a[i] = b2 + x * .25; } });
function build() {
  return {
    pya: [0, 1, 2].map(i => shot(.5, 1.5, 3.4, 1.0, 5200 + i * 300, 420, 2.1)), cz: [0, 1, 2].map(i => shot(.55, 1.2, 3.2, 1.35, 4200 + i * 250, 330, 2.3)), ar: [0, 1, 2].map(i => shot(.62, 2.2, 4.2, 1.1, 8200 + i * 400, 520, 3)),
    rpk: [0, 1, 2].map(i => shot(.7, 1.8, 4.6, 1.7, 6000 + i * 300, 360, 3)),
    plate: [0, 1, 2].map(i => metal(1.1, [1180 + i * 170, 1963 + i * 240, 3127 + i * 200, 4410], 5)), shell: [0, 1, 2].map(i => metal(.22, [4300 + i * 520, 6900 + i * 300], 26, .1)),
    paper: [click(.09, 2400, .7, [[0, 1, 70]])], thud: [click(.2, 320, .5, [[0, 1, 26]])], rubber: [click(.16, 700, .5, [[0, 1, 34]])],
    magout: [click(.2, 1700, .3, [[0, .8, 120], [.05, 1, 60]])], magin: [click(.2, 1100, .3, [[0, .5, 90], [.06, 1.4, 55]])], slide: [click(.2, 2300, .25, [[0, 1, 90], [.075, 1.6, 60]])], dry: [click(.05, 3000, .3, [[0, 1, 160]])], cloth: [click(.18, 900, .9, [[0, .5, 18]])],
    wood: [make(.25, (a, n) => { for (let i = 0; i < n; i++) { const t = i / SR; a[i] = (Math.sin(6.283 * 310 * t) + Math.sin(6.283 * 540 * t) * .7) * Math.exp(-t * 34) + (Math.random() * 2 - 1) * .9 * Math.exp(-t * 60) * (Math.random() < .5 ? 1 : .2); } })],
    oink: [0, 1].map(i => make(.34, (a, n) => { let ph = 0, l = 0; for (let i2 = 0; i2 < n; i2++) { const t = i2 / SR, k = t / .34; ph += (260 + i * 60 + 190 * Math.sin(k * 3.1) + 30 * Math.sin(t * 190)) / SR; const s = (ph % 1) * 2 - 1; l += (s - l) * .32; a[i2] = l * (.6 + .4 * Math.sin(t * 230)) * Math.sin(k * 3.14) ** .5 + (Math.random() - .5) * .3 * Math.sin(k * 3.14); } })),
    motor: [make(1.1, (a, n) => { let l = 0; for (let i = 0; i < n; i++) { const t = i / SR, k = t / 1.1, f = 60 + 90 * Math.sin(k * 3.14); l += (((t * f) % 1) - .5 + (Math.random() - .5) * .5 - l) * .16; a[i] = l * Math.sin(k * 3.14) ** .6; } })],
  };
}
function smp(n, v = 1, w = 0, rate = 1, pan = 0, at = 0) { const b = bank[n], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b[Math.random() * b.length | 0]; s.playbackRate.value = rate * rnd(.97, 1.03); g.gain.value = v; s.connect(g); let o = g; if (pan && ac.createStereoPanner) { o = ac.createStereoPanner(); o.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(o); } o.connect(dry); if (w) { const q = ac.createGain(); q.gain.value = w; o.connect(q).connect(wet); } s.start(ac.currentTime + at); }
const tone = (f, d, v = .06, type = 'square', to = f, at = 0) => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(dry); o.start(t); o.stop(t + d); };
const S = {
  shot0: () => smp('pya', .85, .6), shot1: () => smp('cz', .85, .65), shot2: () => smp('rpk', 1, .85), shot3: () => smp('ar', .95, .75), plate: p => smp('plate', .5, .35, 1, p), plateS: p => smp('plate', .34, .5, 1.35, p), shell: p => smp('shell', .12, .08, 1, .4), paper: () => smp('paper', .4, .15), thud: () => smp('thud', .5, .3), rubber: () => smp('rubber', .22, .35),
  magout: () => smp('magout', .5, .12), magin: () => smp('magin', .6, .14), slide: () => smp('slide', .6, .16), dry: () => smp('dry', .5, .1), cloth: () => smp('cloth', .2, 0), wood: () => smp('wood', .6, .4), oink: p => smp('oink', .5, .3, 1, p, .03), motor: () => smp('motor', .28, .2), motor2: () => smp('motor', .28, .2, 1.3),
  move: () => tone(660, .05, .05), ok: () => { tone(520, .06, .06); tone(1040, .12, .06, 'square', 1040, .06); }, beep: () => tone(2300, .32, .09), tick: () => tone(1200, .05, .05), up: () => tone(240, .05, .03, 'triangle', 420),
  ten: () => { tone(1318, .07, .045); tone(1760, .16, .045, 'square', 1760, .07); }, combo: () => [784, 988, 1318].forEach((f, i) => tone(f, .08, .045, 'square', f, i * .05)), miss: () => tone(170, .14, .05, 'square', 110), gold: () => [988, 1318, 1568, 1976, 2637].forEach((f, i) => tone(f, .1, .045, 'square', f, i * .055)),
  fanfare: () => [[523, 0], [523, .12], [523, .24], [659, .36], [784, .6], [659, .78], [1047, .96]].forEach(([f, t]) => { tone(f, .2, .055, 'square', f, t); tone(f / 2, .2, .05, 'sawtooth', f / 2, t); }),
};
export const play = (n, a) => { if (ac && !muted) S[n]?.(a); };

/* ---------- музыка: своя тема, ми минор, 124 удара ---------- */
let mus = null;
const hz = n => 440 * 2 ** ((n - 69) / 12);
const fm = (f, t, d, v, ratio, idx, dec = d) => { const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(); c.frequency.value = f; m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * idx, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + dec); m.connect(mg).connect(c.frequency); g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.0001, t + d); c.connect(g).connect(mus.g); c.start(t); m.start(t); c.stop(t + d); m.stop(t + d); };
const drum = (t, d, v, f, ty) => { const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = ty; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(mus.g); s.start(t); };
const BASS = ['40 . . 40 . . 52 . 40 . 43 . 45 . 46 47', '40 . . 40 . . 52 . 40 . 50 . 47 . 45 43', '36 . . 36 . . 48 . 36 . 43 . 45 . 43 38', '38 . . 38 . . 50 . 35 . . 35 47 . 42 39'].map(l => l.split(' '));
const LEAD = ['. . 76 . 79 . 83 . 81 . 79 . 76 . 74 .', '76 . . . . . 71 . 74 . 76 . . . . .', '. . 72 . 76 . 79 . 78 . 76 . 74 . 71 .', '74 . . 78 . . 81 . 83 . . . 82 . . .', '. . 88 . 86 . 83 . 81 . 83 . 79 . 76 .', '79 . . . 81 . 79 . 76 . 74 . 71 . . .', '. . 72 . 74 . 76 . 79 . 84 . 83 . 79 .', '81 . . . 78 . . . 83 . . . . . . .'].map(l => l.split(' '));
const CH = [[64, 67, 71], [64, 67, 71], [60, 64, 67], [62, 66, 69]];
export function music(mode) { // 'menu' | 'game' | false
  if (!ac) return; if (!mode) { if (mus) { clearInterval(mus.id); mus.g.gain.setTargetAtTime(0, ac.currentTime, .1); mus = null; } return; }
  if (mus) { mus.mode = mode; mus.g.gain.setTargetAtTime(mode === 'game' ? .26 : .42, ac.currentTime, .2); return; }
  const g = ac.createGain(); g.gain.value = mode === 'game' ? .26 : .42; g.connect(out); mus = { g, n: 0, t: ac.currentTime + .15, mode }; const s = 60 / 124 / 4;
  mus.id = setInterval(() => { if (mus.t < ac.currentTime - .4) mus.t = ac.currentTime + .05; while (mus.t < ac.currentTime + .25) { const i = mus.n % 128, bar = i >> 4, k = i & 15, t = mus.t + (k % 2 ? s * .12 : 0), b = BASS[bar % 4][k]; if (b !== '.') fm(hz(+b), t, s * 1.5, .3, 1, 3.4, .09); if (mus.mode === 'menu') { const l = LEAD[bar][k]; if (l !== '.') { fm(hz(+l), t, s * 2.4, .085, 2, 1.7, .22); fm(hz(+l) * 1.005, t + s * 3, s * 2, .025, 2, 1.2, .2); } } if (k === 3 || k === 6 || k === 11 || k === 14) CH[bar % 4].forEach(c => fm(hz(c), t, s * .8, .035, 3, 1.4)); if (k === 0 || k === 6 || k === 10) fm(54, t, .14, .42, .5, 1.8, .05); if (k === 4 || k === 12) { drum(t, .15, .42, 1700, 'bandpass'); fm(190, t, .07, .12, 1.4, 1, .04); } drum(t, k % 4 === 2 ? .07 : .03, k % 2 ? .06 : .11, 7600, 'highpass'); mus.n++; mus.t += s; } }, 60);
}
