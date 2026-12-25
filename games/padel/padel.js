// ПАДЕЛ: парный мини-матч на экране 320×240, как на 16-битной приставке.
// Корт в метрах: x −5…5, y −10 (мы) … 10 (соперники), z — высота. Правила: сначала пол, потом стекло; два отскока — очко.
import CFG from './config.js';

export const GW = 320, GH = 240;
const F = 580, CAM = 30, HZ = -50, CH = 9.3, G = 10.5;                   // проекция
const P = (x, y, z = 0) => { const k = F / (y + CAM); return [160 + x * k, HZ + (CH - z) * k, k]; };
const unP = (sx, sy) => { const k = Math.max(4, (sy - HZ) / CH); return [(sx - 160) / k, F / k - CAM]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), hash = n => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };
const hyp = Math.hypot;

/* ================= спрайты: 16-битные человечки из объёмных «капсул» ================= */
const INK = [18, 14, 40];
const SKIN = [[150, 78, 58], [222, 148, 104], [255, 206, 158]], WHITE = [[136, 142, 178], [220, 224, 240], [255, 255, 255]];
const KITS = [
  { top: [[176, 52, 16], [250, 116, 24], [255, 186, 76]], bot: [[24, 28, 72], [46, 54, 124], [86, 100, 182]], hair: [[44, 24, 20], [86, 48, 32], [138, 82, 48]], band: [255, 255, 255], bat: [[150, 24, 32], [232, 50, 48], [255, 132, 104]] },
  { top: [[150, 152, 176], [236, 238, 250], [255, 255, 255]], bot: [[176, 52, 16], [250, 116, 24], [255, 186, 76]], hair: [[120, 74, 20], [206, 146, 44], [250, 212, 104]], band: [250, 116, 24], bat: [[24, 28, 72], [46, 54, 124], [86, 100, 182]] },
  { top: [[96, 20, 104], [188, 44, 164], [244, 116, 214]], bot: [[18, 18, 40], [48, 46, 82], [92, 90, 138]], hair: [[20, 18, 30], [44, 40, 58], [92, 86, 114]], band: [120, 255, 190], bat: [[16, 100, 72], [36, 186, 116], [140, 250, 180]] },
  { top: [[16, 100, 72], [36, 186, 116], [140, 250, 180]], bot: [[18, 18, 40], [48, 46, 82], [92, 90, 138]], hair: [[110, 34, 18], [190, 70, 30], [244, 138, 62]], band: [244, 116, 214], bat: [[96, 20, 104], [188, 44, 164], [244, 116, 214]] },
];
const SW = 88, SH = 92, OX = 44, OZ = 78; const cache = new Map();
// поза: точки в метрах относительно ступней
function pose(st, f) {
  const s = Math.sin(f * Math.PI * 2), c = Math.cos(f * Math.PI * 2), q = { hip: [0, .82], chest: [0, 1.28], head: [0, 1.6], fl: [-.2, .05], fr: [.2, .05], kl: [-.2, .44], kr: [.2, .44], el: [-.36, 1.02], hl: [-.16, .92], er: [.38, 1.02], hr: [.24, .9], a: 1.9 };
  if (st === 'idle') { const b = s * .025; q.er = [.42, 1.04]; q.hr = [.44, .98]; q.a = 1.05; for (const k of ['hip', 'chest', 'head', 'el', 'er', 'hl', 'hr']) q[k][1] += b - .03; q.fl[0] = -.26; q.fr[0] = .26; }
  if (st === 'run') { const l = Math.max(0, s), r = Math.max(0, -s), b = Math.abs(c) * .05; q.fl = [-.13 - c * .2, .05 + l * .3]; q.fr = [.13 + c * .2, .05 + r * .3]; q.kl = [-.16 - c * .06, .46 + l * .14]; q.kr = [.16 + c * .06, .46 + r * .14]; for (const k of ['hip', 'chest', 'head']) q[k][1] += b; q.el = [-.36, 1.06 + s * .05]; q.hl = [-.28 + s * .14, .92 + s * .1]; q.er = [.38, 1.06 - s * .05]; q.hr = [.42, .92 - s * .1]; q.a = 1.2; }
  if (st === 'swing') { const t = f, e = t < .3 ? t / .3 : 1, k = t < .3 ? 0 : (t - .3) / .7; const A = -.5 + 3.3 * Math.min(1, k * 1.5) - .3 * (1 - e); q.fl = [-.34, .05]; q.fr = [.3, .05]; q.kl = [-.28, .42]; q.kr = [.3, .4]; q.hip[1] = .76; q.chest = [.08 - k * .14, 1.2]; q.head = [.04 - k * .08, 1.52]; q.er = [.46 - k * .3, 1.12]; q.hr = [.82 * Math.cos(A * .75) + .02, 1.0 + .34 * Math.sin(A * .75)]; q.a = A * .85; q.el = [-.4, 1.12]; q.hl = [-.5 + k * .2, 1.24]; }
  if (st === 'smash') { const k = f; const A = 2.5 - 2.9 * Math.min(1, k * 1.5), j = Math.sin(Math.min(1, k * 1.3) * Math.PI) * .22; for (const n of ['hip', 'chest', 'head', 'fl', 'fr', 'kl', 'kr', 'el']) q[n][1] += j; q.fl = [-.2, .1 + j]; q.fr = [.24, .22 + j]; q.er = [.34, 1.5 + j]; q.hr = [.2 + .42 * Math.cos(A), 1.55 + j + .34 * Math.sin(A)]; q.a = A; q.el = [-.36, 1.42 + j]; q.hl = [-.44, 1.72 + j - k * .6]; }
  if (st === 'serve') { const k = f; q.er = [.44, 1.0]; const A = -2.1 + 2.6 * k; q.hr = [.44 + .16 * Math.cos(A), .84 + .2 * k]; q.a = A; q.hl = [.1, .96 - k * .1]; q.fr = [.3, .05]; q.fl = [-.24, .05]; }
  if (st === 'joy') { const j = Math.abs(s) * .24; for (const n of Object.keys(q)) if (n !== 'a') q[n][1] += j; q.el = [-.42, 1.5 + j]; q.hl = [-.34, 1.86 + j]; q.er = [.42, 1.5 + j]; q.hr = [.36, 1.84 + j]; q.a = 1.4; }
  if (st === 'sad') { q.head = [.05, 1.5]; q.chest = [.03, 1.22]; q.hl = [-.28, .72]; q.hr = [.32, .74]; q.el = [-.32, .98]; q.er = [.35, .98]; q.a = -1.3; }
  return q;
}
function sprite(kit, st, f, back, flip, k) {
  k = Math.round(k * 2) / 2; const N = { idle: 6, run: 8, swing: 8, smash: 8, serve: 6, joy: 8, sad: 1 }[st], fi = Math.min(N - 1, Math.floor(f * N)); const id = [kit, st, fi, back, flip, k].join(); let c = cache.get(id); if (c) return c;
  const K = KITS[kit], q = pose(st, st === 'idle' || st === 'run' || st === 'joy' ? fi / N : N > 1 ? fi / (N - 1) : 0), buf = new Uint8ClampedArray(SW * SH * 4);
  const put = (x, y, col) => { if (flip) x = 2 * OX - x; x |= 0; y |= 0; if (x < 0 || y < 0 || x >= SW || y >= SH) return; const i = (y * SW + x) * 4; buf[i] = col[0]; buf[i + 1] = col[1]; buf[i + 2] = col[2]; buf[i + 3] = 255; };
  const X = a => OX + a * k, Y = b => OZ - b * k;
  const cap = (a, b, r0, r1, pal, fn) => { const x0 = X(a[0]), y0 = Y(a[1]), x1 = X(b[0]), y1 = Y(b[1]), R0 = Math.max(.8, r0 * k), R1 = Math.max(.8, r1 * k), m = Math.max(R0, R1) + 1, dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - m); y <= Math.max(y0, y1) + m; y++) for (let x = Math.floor(Math.min(x0, x1) - m); x <= Math.max(x0, x1) + m; x++) { const t = clamp(((x - x0) * dx + (y - y0) * dy) / L, 0, 1), r = R0 + (R1 - R0) * t, ex = x - x0 - dx * t, ey = y - y0 - dy * t, d = hyp(ex, ey); if (d > r) continue; const l = ((flip ? ex : -ex) * .55 - ey * .75) / r; put(x, y, fn?.(x, y, t, ex / r, ey / r) || pal[l > .38 ? 2 : l < -.32 ? 0 : 1]); } };
  const bat = () => { const [hx, hy] = q.hr, ca = Math.cos(q.a), sa = Math.sin(q.a), c0 = [hx + ca * .13, hy + sa * .13], c1 = [hx + ca * .34, hy + sa * .34]; cap(q.hr, c0, .035, .035, [INK, INK, [70, 70, 100]]); cap(c0, c1, .1, .165, K.bat); const n = Math.max(1, Math.round(k * .055)); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (k > 17 || (a + b) % 2) put(Math.round(X(c1[0] - .02)) + a * (n + 1), Math.round(Y(c1[1] - .01)) + b * (n + 1), K.bat[0]); };
  const arm = (s, e, h, w) => { cap(s, e, .1, .085, K.top); cap(e, h, .065, .055, SKIN); if (w) cap(h, h, .068, .068, [K.band, K.band, K.band]); };
  const leg = (h, kn, ft) => { cap(kn, ft, .075, .06, SKIN); cap(h, kn, .135, .115, K.bot); cap([ft[0], ft[1] + .1], ft, .065, .07, WHITE); cap([ft[0] - .03, ft[1] - .01], [ft[0] + .05, ft[1] - .01], .06, .06, WHITE); };
  const sl = [q.chest[0] - .2, q.chest[1] + .06], sr = [q.chest[0] + .2, q.chest[1] + .06];
  if (back) { arm(sl, q.el, q.hl, 1); bat(); arm(sr, q.er, q.hr, 1); }
  leg([q.hip[0] - .1, q.hip[1]], q.kl, q.fl); leg([q.hip[0] + .1, q.hip[1]], q.kr, q.fr);
  cap(q.chest, q.hip, .235, .19, K.top, (x, y, t, ex) => t > .9 ? K.bot[1] : back && t > .12 && t < .5 && Math.abs(ex) < .28 && k > 20 ? (kit % 2 ? K.bat[1] : WHITE[2]) : Math.abs(ex) > .74 && t > .25 ? K.bot[1] : 0);
  cap([q.chest[0], q.chest[1] + .2], [q.head[0], q.head[1] - .1], .07, .07, SKIN);
  cap([q.head[0], q.head[1] + .02], [q.head[0], q.head[1] - .03], .155, .135, SKIN, (x, y, t, ex, ey) => { const v = (Y(q.head[1]) - y) / k; if (v > .03 && v < .085) return K.band; if (v >= .085) return K.hair[ex < 0 && v > .1 ? 2 : 1]; if (back) return v > -.09 ? K.hair[ex > .3 ? 0 : 1] : 0; return Math.abs(ex) > .84 && v > -.03 ? K.hair[0] : 0; });
  if (!back) { const ey = Math.round(Y(q.head[1] - .025)), hx = Math.round(X(q.head[0])), e = Math.max(1, Math.round(k * .055)); put(hx - e, ey, INK); put(hx + e, ey, INK); if (k > 17) put(hx, ey + 2, SKIN[0]); }
  if (!back) { arm(sl, q.el, q.hl, 1); bat(); arm(sr, q.er, q.hr, 1); }
  const o = new Uint8ClampedArray(buf); for (let y = 1; y < SH - 1; y++) for (let x = 1; x < SW - 1; x++) { const i = (y * SW + x) * 4; if (!buf[i + 3] && (buf[i - 1] || buf[i + 7] || buf[i + 3 - SW * 4] || buf[i + 3 + SW * 4])) { o[i] = INK[0]; o[i + 1] = INK[1]; o[i + 2] = INK[2]; o[i + 3] = 255; } }
  c = document.createElement('canvas'); c.width = SW; c.height = SH; c.getContext('2d').putImageData(new ImageData(o, SW, SH), 0, 0); if (cache.size > 900) cache.clear(); cache.set(id, c); return c;
}

/* ================= фон ================= */
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let bgC = null;
function background(text) {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH; const x = c.getContext('2d'), im = x.createImageData(GW, GH), d = im.data;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), FAR = P(0, 10)[1];
  const SKY = [[36, 20, 92], [98, 34, 132], [206, 64, 128], [255, 128, 92], [255, 204, 112]];
  const lineAt = (a, b, w) => Math.abs(a - b) < w;
  for (let sy = 0; sy < GH; sy++) for (let sx = 0; sx < GW; sx++) {
    const k = (sy - HZ) / CH, wy = F / k - CAM, wx = (sx - 160) / k; let col;
    if (sy < FAR) { // небо, солнце, город, трибуна
      const t = clamp(sy / 62, 0, .999) * 4, i = t | 0; col = mix(SKY[i], SKY[Math.min(4, i + 1)], t - i);
      const sd = hyp(sx - 226, (sy - 40) * 1.02); if (sd < 21 && !(sy > 38 && (sy - 38) % 5 < (sy - 36) / 9)) col = mix([255, 240, 150], [255, 110, 110], clamp((sy - 20) / 40, 0, 1));
      const b = Math.floor(sx / 11), bh = 47 - hash(b) * 19 - (b % 5 === 2 ? 8 : 0); if (sy > bh) { col = [58, 26, 96]; if (sx % 11 > 1 && sx % 3 === 0 && sy % 4 < 2 && hash(b * 17 + sx * 3 + (sy >> 2)) > .55) col = [255, 206, 110]; if (sx % 11 === 0) col = [36, 16, 70]; }
      if (sy > 55) { const row = Math.floor((sy - 55) / 8), ry = (sy - 55) % 8, off = row * 4, cx = Math.floor((sx + off) / 8), rx = (sx + off) % 8, h = hash(cx * 7 + row * 31); // зрители
        col = [44 - row * 5, 24, 74]; if (h > .12) { const sh = [[232, 60, 70], [250, 190, 50], [60, 150, 240], [240, 240, 250], [80, 200, 130], [240, 120, 200]][Math.floor(hash(cx + row * 9) * 6)], dk = 1 - row * .06; const hd = Math.floor(h * 97) % 4, hair = [[52, 28, 30], [120, 66, 34], [226, 170, 70], [28, 26, 44]][hd]; if (ry < 5 && rx > 1 && rx < 6) col = ry < 2 || (rx === 2 && ry < 3) ? hair : [246, 178, 130]; else if (ry >= 5 && rx > 0 && rx < 7) col = sh.map(v => v * dk * (rx < 3 ? 1 : .78)); } }
    } else if (Math.abs(wx) <= 5 && Math.abs(wy) <= 10) { // корт
      const st = Math.floor((wy + 10) / 2.5) % 2; col = st ? [30, 92, 214] : [24, 80, 196]; if (hash(Math.floor(wx * 9) * 13 + Math.floor(wy * 7) * 57) > .82) col = mix(col, [70, 140, 250], .45);
      const lw = Math.max(.05, .55 / k); if (lineAt(Math.abs(wy), 6.95, lw * 1.7) || (Math.abs(wy) < 6.95 && lineAt(wx, 0, lw))) col = [236, 246, 255];
      if (Math.abs(wx) > 4.6) col = mix(col, [10, 26, 96], .35);
      if (wy > 9.3) col = mix(col, [10, 26, 96], .4);
    } else { const t = (Math.floor(wx * 1.0 + 40) + Math.floor(wy + 40)) % 2; col = t ? [92, 38, 84] : [80, 32, 78]; if (Math.abs(wx) > 5 && Math.abs(wx) < 5.35) col = [40, 16, 52]; }
    // боковые стенки: стекло у задних углов, сетка посередине
    const s = Math.abs(sx - 160); if (s > 60) { const q = s / 5, yy = F / q - CAM, z = CH - (sy - HZ) / q; if (yy >= -10 && yy <= 10 && z >= 0) { const a = Math.abs(yy), top = a > 8 ? 4 : a > 6 ? 3.5 : 3, glass = a > 6 && z < (a > 8 ? 3 : 2), post = Math.abs(yy / 2 - Math.round(yy / 2)) * 2 < .75 / q * 1.6; if (z <= top) { if (a < .9 && z < 2.1) { /* проход */ } else if (post || Math.abs(z - top) < .8 / q) col = [22, 26, 58]; else if (glass) { col = mix(col, [150, 226, 255], .24); if ((sx + sy * 2) % 46 < 5) col = mix(col, [255, 255, 255], .28); } else if ((sx + sy) % 4 === 0 || (sx - sy + 400) % 4 === 0) col = mix(col, [20, 24, 60], .62); } } }
    // дальняя стенка
    if (sy < FAR) { const q = F / 40, X = (sx - 160) / q, z = CH - (sy - HZ) / q; if (Math.abs(X) <= 5 && z <= 4 && z >= 0) { const p = Math.abs((X + 5) / 2 - Math.round((X + 5) / 2)) * 2 * q; if (p < .8 || Math.abs(z - 4) * q < .8 || Math.abs(z - 3) * q < .6) col = [22, 26, 58]; else if (z < 3) { col = mix(col, [120, 214, 255], .3); if ((sx + sy * 1.5) % 58 < 7) col = mix(col, [255, 255, 255], .3); } else if ((sx + sy) % 3 === 0) col = mix(col, [20, 24, 60], .6); } }
    // палитра приставки: по 8 уровней на канал, с дизерингом
    const th = (BAY[(sy % 4) * 4 + sx % 4] + .5) / 16 - .5, i = (sy * GW + sx) * 4; for (let n = 0; n < 3; n++) d[i + n] = Math.round(clamp(col[n] / 36.43 + th * .8, 0, 7)) * 36.43; d[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  // баннер на дальнем стекле, скамейки с сумкой и водой
  R('#12123a', 112, FAR - 11, 96, 11); R('#ffd84a', 113, FAR - 10, 94, 9); text(x, CFG.banner, 160, FAR - 10, '#241048', 'a', .5);
  for (const sd of [-1, 1]) { const [bx, by] = P(sd * 6.9, 1.5); R('#12123a', bx - 13, by - 9, 27, 3); R('#e8a050', bx - 12, by - 9, 25, 2); R('#12123a', bx - 10, by - 6, 2, 6); R('#12123a', bx + 9, by - 6, 2, 6); R(sd < 0 ? '#ff7a2a' : '#c832b0', bx - 9, by - 15, 10, 6); R('#fff', bx - 7, by - 13, 6, 1); R('#8af0ff', bx + 5, by - 15, 3, 6); R('#fff', bx + 5, by - 16, 3, 1); }
  return c;
}

/* ================= игра ================= */
export function createPadel({ text, tw, sound, music, close }) {
  const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH; const g = cv.getContext('2d');
  const N = CFG.padel, HOME = [2.5, -2.5, -2.5, 2.5];
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  let pl, ball, mode = 'title', T = 0, mt = 0, pts, games, server, side, plan, rally, msg, fx = [], shake = 0, best = 0, serveT = 0, demo = true, trail = [], cheer = 0, glassHits = 0;
  const keys = {}; let mouse = null, useMouse = false, press = 0, lob = false, won = false;
  const team = i => i < 2 ? 0 : 1, dir = t => t ? -1 : 1; // dir — куда бьёт команда

  const newMatch = d => { demo = d; pts = [0, 0]; games = [0, 0]; server = 0; side = 0; best = 0; glassHits = 0; pl = HOME.map((x, i) => ({ i, x, y: i < 2 ? -7 : 7, vx: 0, vy: 0, st: 'idle', t: Math.random(), swing: 0, hold: 0, face: 1 })); setServe(); };
  const setAnim = (p, st) => { p.st = st; p.t = 0; };
  function setServe() {
    mode = demo ? 'title' : 'serve'; serveT = 0; rally = 0; plan = null; msg = null; trail = []; press = 0;
    const s = team(server), sg = (side ? -1 : 1) * dir(s); // подача по диагонали, начиная справа
    pl.forEach(p => { const own = team(p.i) === s; let x, y; if (p.i === server) { x = 2.6 * sg; y = -8 * dir(s); } else if (own) { x = -2.6 * sg; y = -3 * dir(s); } else { const m = pl.filter(q => team(q.i) !== s).indexOf(p); x = (m ? 1 : -1) * 2.6 * sg; y = 7.4 * dir(s); } p.hx = x; p.hy = y; p.x = p.x + (x - p.x) * 1; p.y = y; p.st = 'idle'; p.vx = p.vy = 0; p.swing = 0; });
    const sv = pl[server]; ball = { x: sv.x + .4, y: sv.y + .3 * dir(s), z: .9, vx: 0, vy: 0, vz: 0, bn: 0, last: s, live: false, held: true };
  }
  /* физика мяча; возвращает событие */
  function step(b, dt) {
    const y0 = b.y, z0 = b.z; b.vz -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; let ev = null;
    if (y0 * b.y < 0 && !b.dead) { const k = y0 / (y0 - b.y), z = z0 + (b.z - z0) * k; if (z < .9) { b.y = y0 > 0 ? .12 : -.12; b.vy *= -.1; b.vx *= .3; b.vz = Math.min(b.vz, 0); ev = 'net'; } }
    if (b.z < .07) { b.z = .07; if (b.vz < 0) { b.vz *= -.74; b.vx *= .84; b.vy *= .84; if (b.vz < .7) b.vz = 0; } b.bn++; ev = 'floor'; }
    if (!b.gone && Math.abs(b.x) > 4.93) { if (b.z < (Math.abs(b.y) > 6 ? 3.5 : 3)) { b.x = 4.93 * Math.sign(b.x); b.vx *= -.74; ev = 'side'; } else { b.gone = true; ev = 'out'; } }
    if (!b.gone && Math.abs(b.y) > 9.93) { if (b.z < 4) { b.y = 9.93 * Math.sign(b.y); b.vy *= -.72; b.vx *= .94; ev = 'back'; } else { b.gone = true; ev = 'out'; } }
    return ev;
  }
  /* где и когда команда t сможет принять мяч */
  function makePlan(t, only = -1) {
    const b = { ...ball }, dt = 1 / 60, sg = -dir(t); let bestP = null; const mem = pl.filter(p => team(p.i) === t && (only < 0 || p.i === only)); let hitWall = false;
    for (let i = 1; i < 260; i++) {
      const e = step(b, dt); if (e === 'back' || e === 'side') { if (!b.bn) return null; hitWall = true; } if (e === 'net' || e === 'out' || b.bn > 1) break;
      if (b.y * sg < .5 || b.z > 2.35) continue; if (!b.bn && (serveT || b.z < .5 || Math.abs(b.y) > 5.5)) continue; if (b.bn && (b.z < .35 || b.z > 1.75)) continue;
      const tm = i * dt; for (const p of mem) { const sd = b.x > p.x ? 1 : -1, tx = clamp(b.x - sd * .55, -4.6, 4.6), ty = clamp(b.y + .1 * sg, sg > 0 ? .7 : -9.6, sg > 0 ? 9.6 : -.7), d = hyp(tx - p.x, ty - p.y), slack = tm - d / 4.6 - .12;
        let sc = Math.min(slack, .35) * 4 - Math.abs(b.z - 1) * .5 - tm * .25 + (hitWall ? .15 : 0); if (mem.length > 1) sc += (b.x * p.hx > 0 ? .8 : 0) + (p.i === 0 && !demo ? .5 : 0);
        if (!bestP || sc > bestP.sc) bestP = { sc, who: p.i, t: tm, x: tx, y: ty, bx: b.x, z: b.z, sd, slack, wall: hitWall }; }
    }
    return bestP;
  }
  function shoot(p, kind, aim, err) {
    const t = team(p.i), d = dir(t), b = ball; const spin = p.i === 0 && !demo ? .4 : .7; b.held = false; b.live = true;
    let tx = aim ? aim * rnd(2.7, 4) : rnd(-3.6, 3.6), ty = d * rnd(5.2, 8), sp = 12.5; if (kind === 'lob') { ty = d * rnd(8, 9); } if (kind === 'smash') { ty = d * rnd(4.5, 7.5); sp = 20; } if (kind === 'serve') { ty = d * rnd(4.6, 6.2); tx = -Math.sign(p.x) * rnd(1.6, 3.6); sp = 11; }
    tx += rnd(-spin, spin); if (err === 'long') ty = d * 12.5; const dist = hyp(tx - b.x, ty - b.y); let tt = kind === 'lob' ? 1.75 : clamp(dist / sp, .5, 1.5);
    for (let i = 0; i < 40; i++) { b.vz = (.07 - b.z + .5 * G * tt * tt) / tt; const tn = tt * Math.abs(b.y) / Math.abs(ty - b.y), zn = b.z + b.vz * tn - .5 * G * tn * tn; if (zn > 1.12 || err === 'net') break; tt += .04; }
    b.vx = (tx - b.x) / tt; b.vy = (ty - b.y) / tt; if (err === 'net') b.vz *= .45; b.bn = 0; b.last = t; b.dead = false; b.gone = false; rally++; best = Math.max(best, rally); trail = [];
    p.face = b.x >= p.x ? 1 : -1; if (kind !== 'serve') setAnim(p, kind === 'smash' ? 'smash' : 'swing'); p.hold = .34;
    fx.push({ k: 'hit', x: b.x, y: b.y, z: b.z, t: 0 }); if (kind === 'smash') { shake = .22; sound('smash'); } else sound(kind === 'lob' ? 'lob' : 'pock');
    if (p.i === 0 && !demo && kind !== 'serve') { if (b.wall) { say('ОТ СТЕКЛА!', 1, 1); glassHits++; } else if (kind === 'smash') say('СМЭШ!', 1, 1); } b.wall = false;
    serveT = kind === 'serve' ? 1 : 0; plan = makePlan(1 - t, kind === 'serve' ? recv() : -1); serveT = 0;
    pl.forEach(q => { const own = team(q.i) === t, s = -dir(team(q.i)); q.hx = HOME[q.i] * (demo || q.i ? 1 : 1); q.hy = s * (own && kind !== 'serve' ? (kind === 'lob' ? 3.2 : 4.2) : 6.9); });
  }
  const recv = () => { const s = team(server), sx = pl[server].x; return pl.filter(p => team(p.i) !== s).sort((a, b) => a.x * Math.sign(sx) - b.x * Math.sign(sx))[0].i; };
  const say = (s, d = 1.4, small = 0) => { msg = { s, t: 0, d, small }; };
  function point(t, why) {
    if (mode === 'point') return; ball.dead = true; mt = 0; mode = 'point'; plan = null; const us = t === 0; let head = why;
    const gold = pts[0] === 3 && pts[1] === 3; pts[t]++; const gm = pts[t] === 4; if (gm) games[t]++; // 15, 30, 40, 60; при 40:40 решает один мяч
    pl.forEach(p => { if (team(p.i) === t) setAnim(p, 'joy'); else setAnim(p, 'sad'); }); cheer = us || gm ? 1 : .5;
    if (gm) head = gold ? 'ЗОЛОТОЙ МЯЧ!' : us ? 'ГЕЙМ НАШ!' : 'ГЕЙМ ИХ'; if (!demo) { say(head, 1.7); sound(us ? 'cheer' : 'aww'); }
    side = (pts[0] + pts[1]) % 2; won = gm ? (us ? 'us' : 'them') : false;
  }
  function judge(e) {
    const b = ball, o = 1 - b.last, on = b.y * dir(b.last) > 0; if (b.dead) return;
    if (e === 'floor') { if (b.bn === 1 && !on) point(o, 'СЕТКА'); else if (b.bn === 2) point(b.last, b.last ? 'ДВА ОТСКОКА' : ['ОЧКО!', 'КРАСИВО!', 'ВАМОС!'][Math.random() * 3 | 0]); }
    if (e === 'net') point(o, 'СЕТКА'); if ((e === 'back' || e === 'side') && !b.bn) point(o, 'В СТЕНКУ!'); if (e === 'out') point(b.bn ? b.last : o, b.bn ? 'ВЫЛЕТ ЗА КОРТ!' : 'АУТ');
  }
  const near = p => { const b = ball; return hyp(b.x - p.x, (b.y - p.y) * .85) < (N.easy && p.i === 0 ? 1.95 : 1.55) && b.z < 2.6; };
  const start = () => { sound('start'); server = 0; newMatch(false); say(N.intro || 'ПОЕХАЛИ!', 1.4); music(true); };

  function tick(dt) {
    T += dt; shake = Math.max(0, shake - dt); cheer = Math.max(0, cheer - dt * .5); if (msg && (msg.t += dt) > msg.d) msg = null; fx = fx.filter(f => (f.t += dt) < .4);
    dt *= N.easy && !demo ? .82 : .9; const b = ball; mt += dt; press = Math.max(0, press - dt);
    if (mode === 'over') { pl.forEach(p => { p.t = (p.t + dt * 1.4) % 1; }); return; }
    // подача
    if (b.held) { serveT += dt; const s = pl[server], d = dir(team(server)), me = server === 0 && !demo; const go = me ? press > 0 && serveT > .3 : serveT > (demo ? .8 : 1.3); s.face = 1;
      if (s.st === 'serve') { b.x = s.x + .45; b.y = s.y + .35 * d; b.z = Math.max(.1, Math.abs(.9 * Math.cos(Math.min(1, s.t) * Math.PI))) * .85; if (s.t >= .82) { b.z = .72; press = 0; shoot(s, 'serve'); if (mode === 'serve') mode = 'rally'; } }
      else { b.x = s.x + .12; b.y = s.y + .3 * d; b.z = .95; if (go) { setAnim(s, 'serve'); press = 0; sound('bounce'); } } }
    else {
      const e = step(b, dt); if (e) { const [sx] = P(b.x, b.y, b.z); if (e === 'floor' && Math.abs(b.vz) > .9) { sound('bounce'); fx.push({ k: 'dust', x: b.x, y: b.y, z: 0, t: 0 }); } if (e === 'back' || e === 'side') { sound('glass'); fx.push({ k: 'glass', x: b.x, y: b.y, z: b.z, t: 0, e }); if (b.bn) b.wall = true; } if (e === 'net') { sound('net'); fx.push({ k: 'net', x: b.x, y: 0, z: .5, t: 0 }); } judge(e); }
      trail.unshift([b.x, b.y, b.z]); trail.length = Math.min(trail.length, 7); if (plan) plan.t -= dt;
    }
    // люди
    for (const p of pl) {
      p.t += dt * ({ idle: 1.1, run: 2.1, swing: 3.1, smash: 2.6, serve: 1.7, joy: 1.6, sad: .5 }[p.st] || 1); if (p.st === 'idle' || p.st === 'run' || p.st === 'joy') p.t %= 1; else if (p.t > 1) { p.t = 1; if (p.st === 'swing' || p.st === 'smash') setAnim(p, 'idle'); if (p.st === 'serve' && !b.held) setAnim(p, 'idle'); }
      p.hold = Math.max(0, p.hold - dt); if (mode === 'point' || (b.held && p.st === 'serve')) { p.vx = p.vy = 0; continue; }
      const me = p.i === 0 && !demo; let tx = p.hx, ty = p.hy, sp = 4.6, mx = 0, my = 0;
      if (me && b.held && server === 0) continue;
      if (me) { sp = 5.6; mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); my = (keys.u ? 1 : 0) - (keys.d ? 1 : 0); if (mx || my) { tx = p.x + mx; ty = p.y + my; } else if (useMouse && mouse) { [tx, ty] = unP(mouse[0], mouse[1]); if (plan?.who === 0) { tx += (plan.x - tx) * .55; ty += (plan.y - ty) * .75; } } else if (plan?.who === 0) { tx = plan.x; ty = plan.y; sp = 3.4; } else sp = 3; } // без рук игра слегка помогает
      else if (plan?.who === p.i) { tx = plan.x; ty = plan.y; sp = p.i < 2 ? 4.8 : 4.7; }
      const sg = p.i < 2 ? -1 : 1; tx = clamp(tx, -4.65, 4.65); ty = sg < 0 ? clamp(ty, -9.6, -.7) : clamp(ty, .7, 9.6); const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy), v = p.hold ? 1 : sp; if (d > .06) { const q = Math.min(1, v * dt / d); p.vx = dx / d * v; p.vy = dy / d * v; p.x += dx * q; p.y += dy * q; } else p.vx = p.vy = 0;
      const mv = hyp(p.vx, p.vy) > .8 && d > .1; if (p.st === 'idle' && mv) setAnim(p, 'run'); else if (p.st === 'run' && !mv) setAnim(p, 'idle'); if (p.st === 'run' && Math.abs(p.vx) > .6) p.face = Math.sign(p.vx);
      if (b.held || b.dead || team(p.i) === b.last) continue;
      if (me) { if (press > 0 && b.y < 0 && near(p) && (b.bn || rally > 1)) { press = 0; const c = lob ? 'lob' : b.z > 1.55 && p.y > -6.5 ? 'smash' : 'drive'; let a = mx; if (!a && useMouse && mouse) { const s = mouse[0] - P(p.x, p.y)[0]; a = Math.abs(s) > 16 ? Math.sign(s) : 0; } if (!a) { const m = (pl[2].x + pl[3].x) / 2; a = Math.random() < .7 ? -Math.sign(m || 1) : Math.sign(m || 1); } shoot(p, c, a); } }
      else if (plan?.who === p.i && plan.t <= 0) { if (near(p)) { const far = plan.slack < .05, pe = p.i < 2 ? (N.easy ? .02 : .05) : Math.min(.6, N.easy ? .1 + rally * .05 + (far ? .2 : 0) : .04 + rally * .018 + (far ? .16 : 0)); const er = Math.random() < pe && rally > 1 ? (Math.random() < .55 ? 'net' : 'long') : null, op = pl.filter(q => team(q.i) !== team(p.i)), nt = Math.abs(op[0].y) < 5 && Math.abs(op[1].y) < 5; const c = b.z > 1.6 && Math.abs(p.y) < 6 ? 'smash' : Math.random() < (nt ? .38 : .14) ? 'lob' : 'drive'; shoot(p, c, Math.random() < .5 ? 1 : -1, er); } else { setAnim(p, 'swing'); plan = null; } }
    }
    if (press > 0 && press < .06 && !demo && mode === 'rally' && pl[0].st !== 'swing') { setAnim(pl[0], 'swing'); press = 0; sound('whiff'); }
    if (mode === 'point' && mt > 1.4) { if (won && !demo) { mode = 'over'; mt = 0; pl.forEach(p => { setAnim(p, (team(p.i) === 0) ? 'joy' : 'idle'); }); sound('fanfare'); } else if (demo) { if (won) newMatch(true); else setServe(); } else setServe(); }
  }

  /* ---------- отрисовка ---------- */
  const tmp = document.createElement('canvas'); tmp.width = 320; tmp.height = 64; const tg = tmp.getContext('2d');
  function fancy(s, x, y, f, h, bands, ol = '#14082e', sc = 1) { // градиентные буквы с обводкой
    const w = tw(s, f), x0 = Math.round(x - w / 2); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 2], [0, 2], [1, 2], [2, 2], [2, 1], [2, 3], [1, 3], [0, 3]]) text(g, s, x0 + a * sc, y + b * sc, ol, f);
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 320, 64); text(tg, s, 0, 2, '#fff', f); tg.globalCompositeOperation = 'source-in'; const n = bands.length, gr = tg.createLinearGradient(0, 2, 0, 2 + h); bands.forEach((c, i) => { gr.addColorStop(i / n, c); gr.addColorStop((i + .999) / n, c); }); tg.fillStyle = gr; tg.fillRect(0, 0, 320, 64); g.drawImage(tmp, x0, y - 2);
  }
  const GOLD = ['#fffbd0', '#fff06a', '#ffd22e', '#ff9d1e', '#f2581c', '#c42a26'], ICE = ['#ffffff', '#d4fbff', '#8fe9ff', '#4fbdf8', '#3a80ee', '#3a4fd0'];
  const shT = (s, x, y, c, f = 'a', al = 0) => { text(g, s, x + 1, y + 1, '#14082e', f, al); text(g, s, x, y, c, f, al); };
  function net() { const a = P(-5, 0, 0), b = P(5, 0, 0), t = P(0, 0, .92)[1]; g.fillStyle = 'rgba(16,14,44,.62)'; for (let y = Math.round(t) + 3; y < a[1]; y++) for (let x = Math.round(a[0]); x < b[0]; x++) if (x % 3 === 0 || y % 3 === 0) g.fillRect(x, y, 1, 1); R('#aab4d8', a[0], t + 2, b[0] - a[0], 1); R('#fff', a[0], t, b[0] - a[0], 2); R('#dfe6ff', 159, t, 2, a[1] - t); for (const x of [a[0] - 2, b[0]]) { R('#14143c', x - 1, t - 2, 4, a[1] - t + 3); R('#8890b8', x, t - 1, 1, a[1] - t); } }
  function drawP(p) {
    const [sx, sy, k] = P(p.x, p.y), back = p.i < 2 ? 1 : 0; g.fillStyle = 'rgba(8,10,50,.45)'; const w = k * .42; for (let j = -2; j <= 2; j++) { const q = Math.round(w * Math.sqrt(1 - (j / 2.6) ** 2)); g.fillRect(Math.round(sx) - q, Math.round(sy) + j, q * 2, 1); }
    if (p.i === 0 && !demo && mode !== 'over') { const c = Math.sin(T * 6) > 0 ? '#ffe14a' : '#fff'; const top = Math.round(sy - k * 2.12 + Math.sin(T * 6)); for (let i = 0; i < 4; i++) R(c, sx - 3 + i, top + i, 7 - 2 * i, 1); }
    g.drawImage(sprite(p.i, p.st, p.t, back, p.face < 0 ? 1 : 0, k), Math.round(sx) - OX, Math.round(sy) - OZ);
  }
  function drawBall() {
    const b = ball; const [gx, gy, k] = P(b.x, b.y, 0); g.fillStyle = 'rgba(8,10,50,.55)'; const w = Math.max(2, Math.round(k * .11)); g.fillRect(Math.round(gx) - w, Math.round(gy) - 1, w * 2, 2);
    if (b.live) trail.forEach((q, i) => { if (!i) return; const [x, y] = P(...q), r = i < 3 ? 2 : 1; g.fillStyle = i < 3 ? 'rgba(236,255,110,.6)' : 'rgba(236,255,160,.32)'; g.fillRect(Math.round(x) - r / 2, Math.round(y) - r / 2, r, r); });
    const [x, y] = P(b.x, b.y, b.z).map(Math.round), r = k > 22 ? 3 : 2; R('#14082e', x - r, y - r + 1, r * 2 + 1, r * 2 - 1); R('#14082e', x - r + 1, y - r, r * 2 - 1, r * 2 + 1); R('#c4e022', x - r + 1, y - r + 1, r * 2 - 1, r * 2 - 1); R('#f4ff6a', x - r + 1, y - r + 1, r, r); R('#fff', x - r + 1, y - r + 1, 1, 1);
  }
  const PT = ['0', '15', '30', '40', '60'];
  function hud() {
    const row = (i, y, n, c) => { R('#14082e', 13, y, 104, 11); R(c, 14, y + 1, 4, 9); shT(n, 22, y + 2, '#fff'); if (team(server) === i && (T * 3 | 0) % 2 === 0) { R('#f4ff6a', 76, y + 4, 3, 3); } text(g, PT[pts[i]], 114, y + 2, '#ffd22e', 'a', 1); };
    R('#ffffff', 12, 11, 106, 25); row(0, 12, N.us, '#fa7418'); row(1, 24, N.them, '#bc2ca4');
    if (pts[0] === 3 && pts[1] === 3 && mode === 'serve' && (T * 4 | 0) % 2) shT('ЗОЛОТОЙ МЯЧ', 160, 62, '#ffd22e', 'a', .5);
    if (rally > 3) { shT('РОЗЫГРЫШ', 306, 14, '#8fe9ff', 'a', 1); shT(String(rally), 306, 25, '#fff06a', 'a', 1); }
  }
  function draw() {
    bgC ||= background(text); const q = shake > 0 ? Math.round(Math.sin(T * 90) * 2 * shake * 5) : 0; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bgC, 0, 0); g.translate(0, q);
    if (cheer > 0) for (let i = 0; i < 40; i++) { const h = hash(i + 3), x = i * 8 + 2, y = 53 + (i % 4) * 8 - Math.abs(Math.sin(T * 9 + h * 9)) * 4 * cheer; R(h > .5 ? '#ffd0a0' : '#f0b088', x, y, 2, 3); }
    // куда бежать
    if (plan?.who === 0 && !demo && mode === 'rally') { const [x, y, k] = P(plan.x, plan.y), r = k * (.5 + clamp(plan.t, 0, 1.2) * .7), hot = plan.t < .3; g.fillStyle = hot ? '#fff06a' : '#ffffff'; for (let a = 0; a < 28; a++) { const t = a / 28 * 6.283 + T * 2; if (a % 4 < 2 || hot) g.fillRect(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * .42), 2, 1); } }
    const it = pl.map(p => [p.y, () => drawP(p)]); it.push([0, net], [ball.y - .05, drawBall]); it.sort((a, b) => b[0] - a[0]).forEach(i => i[1]());
    for (const f of fx) { const [x, y, k] = P(f.x, f.y, f.z), t = f.t / .4; if (f.k === 'hit') for (let i = 0; i < 8; i++) { const a = i * .785, r = 4 + t * 11; R(i % 2 ? '#fff' : '#fff06a', x + Math.cos(a) * r, y + Math.sin(a) * r, 2, 2); } if (f.k === 'dust') for (let i = 0; i < 5; i++) R('#bcd8ff', x + (i - 2) * (2 + t * 5), y - Math.sin(t * 3.1) * (3 + i % 2 * 2), 1, 1); if (f.k === 'glass') { g.strokeStyle = t < .4 ? '#fff' : '#8fe9ff'; g.lineWidth = 1; const r = k * (.25 + t * 1); g.beginPath(); g.ellipse(x, y, f.e === 'side' ? r * .4 : r, r, 0, 0, 7); g.stroke(); } if (f.k === 'net') for (let i = 0; i < 6; i++) R('#fff', x + (i - 3) * 4, y + Math.sin(t * 9 + i) * 3, 2, 1); }
    // передняя стенка — почти невидимое стекло
    g.fillStyle = 'rgba(190,240,255,.07)'; for (let i = 0; i < 3; i++) for (let y = 120; y < 236; y++) g.fillRect(60 + i * 90 - (y - 120) * .5, y, 14 - i * 3, 1); R('#16183c', 13, 235, 294, 2); R('#5660a0', 13, 235, 294, 1);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (mode === 'title') {
      g.fillStyle = 'rgba(16,6,44,.58)'; g.fillRect(0, 0, GW, GH); const b = Math.round(Math.sin(T * 2) * 1.5); fancy('ПАДЕЛ', 160, 44 + b, 'x', 40, GOLD, '#14082e'); fancy('МИНИ-МАТЧ ' + CFG.year, 160, 96, 'y', 17, ICE);
      if ((T * 1.8 | 0) % 2 === 0) shT('НАЖМИ ПРОБЕЛ ИЛИ КЛИКНИ', 160, 142, '#fff', 'a', .5); shT('БЕГАТЬ', 74, 170, '#8fe9ff'); shT('СТРЕЛКИ/МЫШЬ', 142, 170, '#fff'); shT('УДАР', 74, 183, '#8fe9ff'); shT('ПРОБЕЛ/КЛИК', 142, 183, '#fff'); shT('СВЕЧА', 74, 196, '#8fe9ff'); shT('X/ПРАВАЯ', 142, 196, '#fff'); shT('ИГРАЕМ ДО 60 ОЧКОВ', 160, 218, '#ffd22e', 'a', .5);
    } else if (mode === 'over') {
      g.fillStyle = 'rgba(16,6,44,.72)'; g.fillRect(0, 0, GW, GH); const us = won === 'us'; fancy(us ? 'ПОБЕДА!' : 'МАТЧ!', 160, 24, 'x', 40, us ? GOLD : ICE); shT(N.us + ' ' + PT[pts[0]] + ':' + PT[pts[1]] + ' ' + N.them, 160, 76, '#fff', 'a', .5);
      const y = 96, e = clamp(mt * 2.2 - .6, 0, 1), w = Math.round(272 * e); if (w > 8) { R('#fff', 160 - w / 2 - 1, y - 1, w + 2, 64); R('#14082e', 160 - w / 2, y, w, 62); R('#3a1c78', 160 - w / 2 + 2, y + 2, w - 4, 58); } if (e >= 1) { shT(us ? 'ГЕЙМ ЗА НАМИ' : 'ГЕЙМ ЗА НИМИ', 160, y + 9, '#ffd22e', 'a', .5); fancy(us ? 'КРАСИВАЯ ИГРА' : 'РЕВАНШ?', 160, y + 24, 'y', 17, ICE); shT(us ? 'СОПЕРНИКИ ПРОСЯТ РЕВАНШ' : 'В ЭТОТ РАЗ ТОЧНО ПОЛУЧИТСЯ', 160, y + 47, '#c8b8ff', 'a', .5); }
      if (mt > 1.4) { shT('ЛУЧШИЙ РОЗЫГРЫШ', 42, 174, '#8fe9ff'); shT(String(best), 278, 174, '#fff', 'a', 1); shT('УДАРОВ ОТ СТЕКЛА', 42, 187, '#8fe9ff'); shT(String(glassHits), 278, 187, '#fff', 'a', 1); if ((T * 1.8 | 0) % 2 === 0) shT('ПРОБЕЛ - ЕЩЕ РАЗ', 160, 212, '#fff', 'a', .5); }
    } else {
      hud(); if (mode === 'serve' && ball.held && server === 0 && pl[0].st !== 'serve' && (T * 2.4 | 0) % 2 === 0 && !msg) shT('ПРОБЕЛ - ПОДАЧА', 160, 128, '#fff', 'a', .5);
      if (msg) { const e = Math.min(1, msg.t * 7), dx = (1 - e) * 200 * (msg.t < .2 ? 1 : 0); fancy(msg.s, 160 + dx, msg.small ? 66 : 104, 'y', 17, msg.small ? ICE : GOLD); }
    }
    if (useMouse && mouse && mode !== 'title') { const [x, y] = mouse.map(Math.round); R('#14082e', x - 4, y - 1, 9, 3); R('#14082e', x - 1, y - 4, 3, 9); R('#ffe14a', x - 3, y, 7, 1); R('#ffe14a', x, y - 3, 1, 7); }
    return cv;
  }
  const hit = l => { if (mode === 'title') return start(); if (mode === 'over') { if (mt > 1.4) start(); return; } lob = l; press = N.easy ? .5 : .32; };
  newMatch(true);
  return { tick, draw, close,
    key(code, down) { const k = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }[code]; if (k) { keys[k] = down; if (down) useMouse = false; return; } if (!down) return; if (code === 'Space' || code === 'Enter' || code === 'KeyZ') hit(false); if (code === 'KeyX' || code === 'ShiftLeft') hit(true); },
    pointer(type, x, y, btn) { if (type === 'leave') return; const m = mouse; mouse = [x, y]; if (!m || hyp(m[0] - x, m[1] - y) > 1.2 || type === 'down') useMouse = true; if (type === 'down') hit(btn === 2); },
    debug: { get s() { return { mode, pts: [...pts], games: [...games], rally, plan, ball, pl, server, won }; }, hit, set: f => f({ pl, ball }), end: () => { games = [1, 0]; pts = [4, 2]; won = 'us'; mode = 'over'; mt = 3; best = 11; glassHits = 3; pl.forEach(p => setAnim(p, 'joy')); } } };
}
