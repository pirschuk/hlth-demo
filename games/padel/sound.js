// Все звуки синтезируются, файлов нет.
let ac, out, quiet = false;
export function unlock() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = quiet ? 0 : .5; out.connect(ac.destination);
}
const tone = (f, d, v = .06, type = 'square', to = f, at = 0) => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); };
const noise = (d, v, f, at = 0) => { const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(out); s.start(ac.currentTime + at); };
const S = {
  click: () => { noise(.018, .5, 2600); noise(.014, .3, 1800, .07); }, tick: () => noise(.02, .25, 3200), key: () => noise(.03, .45, 1500 + Math.random() * 700),
  open: () => { for (let i = 0; i < 5; i++) noise(.02, .16, 700 + Math.random() * 500, i * .045); }, close: () => noise(.05, .2, 600),
  boom: () => { noise(.6, .9, 180); tone(160, .5, .12, 'sawtooth', 40); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .16, .05, 'square', f, i * .1)),
  crumple: () => { for (let i = 0; i < 14; i++) noise(.05, .35, 1500 + Math.random() * 3000, i * .06 + Math.random() * .03); },
  pock: () => { tone(420, .07, .22, 'sine', 170); noise(.03, .7, 1300); }, lob: () => { tone(300, .1, .2, 'sine', 140); noise(.03, .4, 900); }, smash: () => { tone(620, .1, .3, 'sine', 110); noise(.08, 1.1, 1900); },
  bounce: () => { tone(190, .06, .16, 'sine', 95); noise(.02, .2, 700); }, glass: () => { noise(.09, .5, 420); tone(880, .1, .05, 'triangle', 640); tone(1330, .07, .03, 'sine', 1100); }, net: () => noise(.14, .5, 380), whiff: () => noise(.12, .25, 900),
  cheer: () => { for (let i = 0; i < 9; i++) noise(.5, .16, 900 + Math.random() * 1300, i * .09); [784, 988, 1175].forEach((f, i) => tone(f, .12, .04, 'square', f, i * .07)); }, aww: () => { for (let i = 0; i < 5; i++) noise(.4, .12, 500 - i * 50, i * .09); tone(330, .18, .04, 'square', 300); tone(262, .3, .04, 'square', 230, .17); },
  start: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .1, .06, 'square', f, i * .06)), fanfare: () => { [[523, 0], [523, .13], [523, .26], [698, .39], [880, .64], [784, .8], [1047, 1]].forEach(([f, t]) => { tone(f, .2, .06, 'square', f, t); tone(f / 2, .2, .05, 'sawtooth', f / 2, t); }); S.cheer(); },
};
/* Музыка матча: своя мелодия на простом FM-синтезе */
let mus = null;
const fm = (f, t, d, v, ratio, idx, dec = d) => { const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(); c.frequency.value = f; m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * idx, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + dec); m.connect(mg).connect(c.frequency); g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.0001, t + d); c.connect(g).connect(mus.g); c.start(t); m.start(t); c.stop(t + d); m.stop(t + d); };
const drum = (t, d, v, f, ty) => { const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = ty; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(mus.g); s.start(t); };
const hz = n => 440 * 2 ** ((n - 69) / 12), ROOT = [45, 45, 41, 43, 45, 45, 38, 40], CHORD = [[0, 3, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7], [0, 3, 7], [0, 3, 7], [0, 4, 7]];
const LEAD = ['76 . 72 . 74 76 . 79 . . 76 . 74 . 72 .', '69 . . 72 . 74 . . 76 . 74 . 72 . 69 .', '72 . 69 . 72 77 . 76 . . 74 . 72 . 74 .', '74 . . 71 . 74 . 79 . . 78 79 . . . .', '81 . 79 . 76 79 . 76 . . 74 . 76 . 72 .', '69 . 72 . 74 . 76 . 79 . 76 . 74 . 72 .', '77 . 74 . 77 81 . 79 . . 77 . 76 . 74 .', '76 . . 80 . 83 . 80 . 76 . . 71 . 68 .'].map(l => l.split(' '));
export function music(on) {
  if (!ac) return; if (!on) { if (mus) { clearInterval(mus.id); mus.g.gain.setTargetAtTime(0, ac.currentTime, .08); mus = null; } return; } if (mus) return;
  const g = ac.createGain(); g.gain.value = .5; g.connect(out); mus = { g, n: 0, t: ac.currentTime + .5 }; const s16 = 60 / 138 / 4;
  mus.id = setInterval(() => { if (mus.t < ac.currentTime - .5) mus.t = ac.currentTime + .05; while (mus.t < ac.currentTime + .25) { const i = mus.n % 128, b = i >> 4, k = i & 15, t = mus.t, r = ROOT[b]; if (k % 2 === 0) fm(hz(r + (k % 8 === 6 ? 12 : k % 8 === 4 ? 7 : 0)), t, s16 * 1.8, .16, 1, 2.6, .12); const l = LEAD[b][k]; if (l !== '.') { fm(hz(+l), t, s16 * 2.6, .075, 2, 1.4, .2); fm(hz(+l) * 1.004, t + .11, s16 * 2.2, .025, 2, 1.2, .2); } if (k % 4 === 2) CHORD[b].forEach(c => fm(hz(r + 24 + c), t, s16, .03, 3, 1.2)); if (k === 0 || k === 7 || k === 10) fm(58, t, .13, .3, .5, 1.6, .05); if (k === 4 || k === 12) drum(t, .13, .3, 1500, 'bandpass'); if (k % 2 === 0) drum(t, .035, .1, 7000, 'highpass'); mus.n++; mus.t += s16; } }, 60);
}
export const play = n => { if (ac) S[n]?.(); };
export const isMuted = () => quiet, mute = () => { quiet = !quiet; if (ac) out.gain.setTargetAtTime(quiet ? 0 : .5, ac.currentTime, .02); };
