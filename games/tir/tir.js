// ТИР: стрелковый тир от первого лица, экран 320×240, как на 16-битной приставке.
// Подключается так же, как падел: createTir({ text, tw, close }) -> { tick, draw, key, pointer, stop }.
import DATA from './tir-data.js';
import { unlock, play, music, mute, isMuted } from './tir-sound.js';

export const GW = 320, GH = 240;

/* ================= что можно менять ================= */
export const CFG = {
  title: 'ТИР', sub: 'БОЕВЫЕ СТРЕЛЬБЫ 2026', head: 'СПАСИБО ЗА ИГРУ', result: 'ЕЩЁ РАЗОК?',
  shots: 10, paperTime: 25, plateTime: 20,                // длина упражнений
  help: 2.2,                                              // помощь в прицеливании, пикселей
  ranks: [[3200, 'СНАЙПЕР'], [1900, 'КУЧНО КЛАДЁТ'], [950, 'УВЕРЕННЫЙ СТРЕЛОК'], [0, 'ПЕРВЫЙ РАЗ В ТИРЕ']],
};
// Новый ствол: строка здесь и лист кадров tir-gunN.png. bars — точность, мягкость отдачи, темп (0…1); auto — огонь при зажатой кнопке, dot — точка коллиматора
export const GUNS = [
  { name: 'ПЯ', kind: 'ПИСТОЛЕТ ЯРЫГИНА', cal: '9Х19', mag: 18, cd: .14, spread: 2.4, kick: 12, reload: 1.45, bars: [.62, .5, .8] },
  { name: 'CZ 75', kind: 'ПИСТОЛЕТ', cal: '9Х19', mag: 16, cd: .17, spread: 1.8, kick: 9, reload: 1.5, bars: [.78, .68, .62] },
  { name: 'РПК', kind: 'ПУЛЕМЁТ', cal: '7.62Х39, ОДИНОЧНЫМИ', mag: 40, cd: .2, spread: 1.8, kick: 8, reload: 2.1, long: true, bars: [.84, .6, .5] },
  { name: 'AR-15', kind: 'КАРАБИН', cal: '.223', mag: 30, cd: .11, spread: 1.4, kick: 5, reload: 1.75, auto: .14, long: true, dot: true, bars: [.94, .82, .96] },
];

/* ================= картинки ================= */
const O = DATA.obj, SH = { gun: [], range: null }; let ready = false, failed = false, loading = null;
const pic = async src => { const i = new Image(); i.src = src; await i.decode(); if (typeof createImageBitmap === 'function') try { return await createImageBitmap(i); } catch { /* обычная картинка тоже годится */ } return i; };
export function load() { return loading ||= Promise.all([pic(new URL('./tir-range.png', import.meta.url).href), ...GUNS.map((_, i) => pic(new URL(`./tir-gun${i}.png`, import.meta.url).href))]).then(([r, ...g]) => { SH.range = r; SH.gun = g; ready = true; }).catch(e => { failed = true; loading = null; console.error(e); }); }

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot, sg = Math.sign, pick = a => a[Math.random() * a.length | 0];
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const INK = '#0a0618', GOLD = ['#ffffce', '#ffff74', '#ffce34', '#ff9000', '#ff5700', '#ce3400'], ICE = ['#ffffff', '#ceffff', '#90ceff', '#5790ff', '#5757ce', '#5734ac'], FIRE = ['#ffffff', '#ffffac', '#ffce57', '#ff7434', '#ce3457', '#901a74'];
const CX = 160, CY = 104, Z1 = 1.6;                                        // точка схода и увеличение в прицеле

export function createTir({ text, tw, close = () => {} }) {
  const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; load();
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  /* ---------- состояние ---------- */
  let mode = 'title', T = 0, mt = 0, gun = 0, sel = 0, spin = 0;
  const ptr = { x: 160, y: 104 }, keys = {}; let held = false, adsHold = false, adsLock = false, ads = 0;
  let kx = 0, ky = 0, shake = 0, flash = 0, bloom = 0, sway = 0;            // отдача
  let st = 'draw', at = 0, cd = 0, ammo = GUNS.map(g => g.mag), next = -1, want = 0, flv = 0;
  let ex = 0, exT = 0, phase = '', score = 0, shown = 0, shots = 0, hits = 0, combo = 0, best = 0, parts = [0, 0, 0], msg = null;
  let bits = [], shells = [], smoke = [], pops = [], marks = [];
  let paper, plates, movers, queue, beeped, bestScore = 0, record = false;
  try { bestScore = +localStorage.getItem('tir-best-3') || 0; } catch { /* без рекорда */ }

  /* ---------- мир и экран ---------- */
  const aim = () => ({ x: clamp(ptr.x + kx + Math.sin(T * 1.1) * sway, 4, GW - 4), y: clamp(ptr.y + ky + Math.sin(T * 1.7) * sway, 6, GH - 6) });
  let V = { x: 160, y: 104, z: 1, px: 0, py: 0 };
  const view = () => { const a = aim(), z = 1 + (Z1 - 1) * ease(ads); V = { x: a.x, y: a.y, z, px: -(a.x - CX) * .035, py: -(a.y - CY) * .03 }; };
  const scr = (wx, wy, par = 1) => [V.x + (CX + V.px * par + wx - V.x) * V.z, V.y + (CY + V.py * par + wy - V.y) * V.z];
  const world = () => [V.x - CX - V.px, V.y - CY - V.py];                  // куда смотрит прицел
  function obj(n, wx, wy, s = 1, o = {}) {                                 // спрайт в мире; для прицела берётся крупный вариант
    let z = V.z * s, k = n; if (O['z' + n] && z > 1.25) { k = 'z' + n; z /= Z1; } const q = O[k], [x, y] = scr(wx, wy, o.par); blit(q, x, y, z, z * (o.sy ?? 1), o.flip, o.dy);
  }
  function blit(q, x, y, zx = 1, zy = zx, flip = false, dy = 0) {
    if (Math.abs(zx - 1) < .02) zx = 1; if (Math.abs(zy - 1) < .02) zy = 1; const w = Math.round(q[2] * zx), h = Math.round(q[3] * zy); if (w < 1 || h < 1) return; const ox = Math.round((flip ? -q[4] - q[2] : q[4]) * zx), oy = Math.round(q[5] * zy) + dy;
    if (flip) { g.save(); g.translate(Math.round(x) + ox + w, Math.round(y) + oy); g.scale(-1, 1); g.drawImage(SH.range, q[0], q[1], q[2], q[3], 0, 0, w, h); g.restore(); } else g.drawImage(SH.range, q[0], q[1], q[2], q[3], Math.round(x) + ox, Math.round(y) + oy, w, h);
  }

  /* ---------- упражнения ---------- */
  const EX = [
    { n: 'МИШЕНЬ', s: `${CFG.shots} ВЫСТРЕЛОВ, БЕРИ ДЕСЯТКУ` }, { n: 'ТАРЕЛКИ', s: 'РОНЯЙ СТАЛЬ, КОПИ СЕРИЮ' }, { n: 'НА ХОДУ', s: 'МИШЕНИ ЕДУТ, БЕРИ УПРЕЖДЕНИЕ' },
  ];
  // едущие мишени: [пауза до выезда, дистанция в метрах, откуда (-1 слева, 1 справа), скорость м/с, где развернётся (0…1, 0 — не разворачивается)]
  const RIDE = [[.3, 7, -1, 1.1, 0], [2.6, 10, 1, 1.2, 0], [2.2, 14, -1, 1.2, 0], [2, 7, 1, 1.5, .6], [2.2, 10, -1, 1.5, 0], [.9, 14, 1, 1.4, 0], [2.6, 10, 1, 1.7, .55], [1.6, 7, -1, 2, 0], [1.6, 14, -1, 1.6, .5], [3.4, 14, 1, 1.5, 0], [.1, 10, -1, 1.7, 0], [.1, 7, 1, 1.9, 0]];
  const HALF = 2.7, FAR_X = { 7: 1, 10: 1.5, 14: 2 };                     // полширины зала, м; надбавка за дальность
  const ROWS = [{ r: 14, y: 6, k: 37.1, xs: [-74, -37, 0, 37, 74], p: 30, rad: 5.6 }, { r: 10, y: 30, k: 52, xs: [-94, -47, 0, 47, 94], p: 20, rad: 7.8 }, { r: 7, y: 62, k: 74.3, xs: [-111, -56, 0, 56, 111], p: 10, rad: 11.2 }];
  function begin(i) {
    ex = i; phase = 'intro'; exT = 0; beeped = false; say(null);
    if (i === 0) { paper = { z: 18, holes: [], sum: 0, n: 0, x: 0 }; play('motor'); }
    if (i === 1) { plates = []; ROWS.forEach((r, ri) => r.xs.forEach(x => plates.push({ ri, x, st: 'down', a: 1, t: 0, spl: [] }))); plates.wait = .2; plates.last = -1; }
    if (i === 2) { movers = []; queue = RIDE.map(r => [...r]); movers.n = 0; }
  }
  const say = (s, d = 1.3, b = GOLD, f = 'y') => { msg = s ? { s, d, t: 0, b, f } : null; };
  const pop = (s, wx, wy, c = '#ffff74') => pops.push({ s: String(s), wx, wy, t: 0, c });
  const give = (p, i = ex) => { score += p; parts[i] += p; };
  const chain = ok => { if (ok) { combo++; best = Math.max(best, combo); } else combo = 0; };
  const mult = () => combo >= 8 ? 3 : combo >= 4 ? 2 : 1;
  function start() { ammo = GUNS.map(g => g.mag); score = shown = shots = hits = combo = best = 0; parts = [0, 0, 0]; marks = []; shells = []; bits = []; pops = []; smoke = []; mode = 'play'; mt = 0; gun = sel; equip(); record = false; music('game'); play('ok'); begin(0); }
  function finish() { mode = 'over'; mt = 0; record = score > bestScore; if (record) { bestScore = score; try { localStorage.setItem('tir-best-3', score); } catch { /* ничего */ } } held = false; adsLock = adsHold = false; music('menu'); play('fanfare'); }

  function runEx(dt) {
    exT += dt;
    if (phase === 'intro') {
      if (ex === 0) { const k = ease(exT / 1.3); paper.z = 18 + (7 - 18) * k; }
      if (exT > 1.9) { phase = 'go'; exT = 0; play('beep'); say('ОГОНЬ!', .7, FIRE); }
      return;
    }
    if (phase === 'go') {
      const lim = ex === 0 ? CFG.paperTime : ex === 1 ? CFG.plateTime : 999, left = Math.ceil(lim - exT); if (left <= 3 && left > 0 && left !== beeped) { beeped = left; play('tick'); }
      if (ex === 0 && (exT > lim || paper.n >= CFG.shots)) { phase = 'show'; exT = 0; }
      if (ex === 1) { plateLogic(dt, lim); if (exT > lim) { phase = 'end'; exT = 0; play('beep'); plates.forEach(p => { if (p.st === 'up') p.st = 'fold'; }); say(`+${parts[1]}`, 1.3); } }
      if (ex === 2) { if (queue.length && (queue[0][0] -= dt) <= 0) { const [, z, d, v, turn] = queue.shift(); movers.push({ z, d: -d, x: d * (HALF + .5), v, turn, hit: 0, t: 0, holes: [] }); movers.n++; play('motor'); if (queue.length === 2) { say('ВСЕ СРАЗУ!', .9, FIRE); play('combo'); } } if (!queue.length && !movers.length) { phase = 'end'; exT = 0; play('beep'); say(`+${parts[2]}`, 1.3); } }
    } else if (phase === 'show') { // мишень едет к стрелку
      const a = exT - .55; if (a > 0 && a - dt <= 0) play('motor'); if (a > 0) paper.z = 7 + (2.78 - 7) * ease(a / 1.1); if (a > 1.2 && a - dt <= 1.2) { say(`${paper.sum} ИЗ ${CFG.shots * 10}`, 1.9); play(paper.sum >= CFG.shots * 8 ? 'combo' : 'ok'); } if (a > 3.1) begin(1);
    } else if (phase === 'end' && exT > 1.5) { if (ex === 1) begin(2); else finish(); }
    platesAnim(dt); ride(dt);
  }
  function ride(dt) { if (ex !== 2 || !movers) return; for (const m of movers) { m.t += dt; if (m.hit) m.hit += dt; m.x += m.d * m.v * (m.hit ? .25 : 1) * dt; if (m.turn && !m.hit && m.x * m.d > (m.turn * 2 - 1) * HALF) { m.d *= -1; m.turn = 0; play('motor'); } if (!m.hit && m.x * m.d > HALF + .5) { m.gone = true; chain(false); } if (m.hit > .8) m.gone = true; } const n = movers.n; movers = movers.filter(m => !m.gone); movers.n = n; }
  function plateLogic(dt, lim) {
    const rush = exT > lim - 5; if (rush && !plates.rush) { plates.rush = true; say('ВСЕ СРАЗУ!', .9, FIRE); play('combo'); plates.forEach(p => { if (p.st !== 'up') { p.st = 'rise'; p.life = 9; p.t = -rnd(0, .35); } }); }
    if (rush) return; plates.wait -= dt; const up = plates.filter(p => p.st === 'up' || p.st === 'rise').length;
    if (plates.wait < 0 && up < 3) { const f = plates.filter((p, i) => p.st === 'down' && i !== plates.last); const p = pick(f); plates.last = plates.indexOf(p); p.st = 'rise'; p.t = 0; p.life = 2.6; p.spl = []; plates.wait = rnd(.3, .6); }
  }
  function platesAnim(dt) { if (ex !== 1) return; for (const p of plates) { p.t += dt; if (p.st === 'rise' && p.t > 0) { if (p.t - dt <= 0) play('up'); p.a = Math.max(0, p.a - dt * 6); if (!p.a) { p.st = 'up'; p.t = 0; } } if (p.st === 'up' && p.t > p.life) { p.st = 'fold'; } if (p.st === 'fold' || p.st === 'fall') { p.a = Math.min(1, p.a + dt * (p.st === 'fall' ? 9 : 4)); if (p.a === 1) p.st = 'down'; } } }

  /* ---------- попадания ---------- */
  function impact(wx, wy) { // координаты в мире
    const live = phase === 'go', h = CFG.help;
    if (ex === 0 && phase !== 'show') { const s = 7 / paper.z, dx = (wx - paper.x) / s, dy = (wy + 1) / s, dm = hyp(dx, dy);
      if (Math.abs(dx) < 33.5 && dy > -45 && dy < 33) { const ring = dm < 4.1 + h * .5 ? 10 : dm < 34 ? Math.max(5, 10 - Math.ceil((dm - 4.1) / 3.72)) : Math.abs(dx) < 26 && dy > -14 || hyp(dx, dy + 34) < 9 ? 5 : 0;
        if (live) { paper.holes.push([dx, dy, ring]); paper.n++; paper.sum += ring; if (ring) { hits++; give(ring * 10); } chain(ring >= 8); } else if (paper.n < CFG.shots) paper.holes.push([dx, dy, -1]);
        play('paper'); burst(wx, wy, 5, ['#ffffce', '#ceceac', '#907457'], 26); if (live) { pop(ring || 'МИМО', wx, wy - 10, ring === 10 ? '#ff7434' : ring ? '#ffff74' : '#90ceff'); if (ring === 10) { play('ten'); say('ДЕСЯТКА!', .55, FIRE); } } return true; }
      if (live) { paper.n++; chain(false); pop('МОЛОКО', wx, wy - 8, '#ceffff'); play('miss'); } }
    if (ex === 1) { for (let i = plates.length - 1; i >= 0; i--) { const p = plates[i], r = ROWS[p.ri]; if (p.st !== 'up' && !(p.st === 'rise' && p.a < .5) && !(p.st === 'fold' && p.a < .5)) continue; const y = r.y - .24 * r.k; if (hyp(wx - p.x, wy - y) > r.rad + h) continue;
        p.st = 'fall'; p.t = 0; p.spl.push([(wx - p.x) / r.k, (wy - y) / r.k]); chain(true); hits++; const v = r.p * mult(); give(v); pop('+' + v, p.x, y - r.rad - 6, mult() > 1 ? '#ff9057' : '#ffff74'); play(p.ri ? 'plateS' : 'plate', p.x / 160); if (combo === 4) { say('СЕРИЯ Х2', .8); play('combo'); } if (combo === 8) { say('СЕРИЯ Х3', .8, FIRE); play('combo'); } burst(wx, wy, 9, ['#ffffff', '#ffff74', '#ff9000', '#90909f'], 70); return true; }
      if (live) chain(false); }
    if (ex === 2) { for (const m of [...movers].sort((a, b) => a.z - b.z)) { if (m.hit) continue; const s = 7 / m.z, dx = (wx - m.x * 520 / m.z) / s, dy = (wy + s) / s, k = h / s * .6; if (Math.abs(dx) > 33.5 + k || dy < -45 - k || dy > 33 + k) continue;
        const dm = hyp(dx, dy), ring = dm < 4.1 + k ? 10 : dm < 34 ? Math.max(5, 10 - Math.ceil((dm - 4.1) / 3.72)) : 5, v = Math.round(ring * 10 * FAR_X[m.z]); m.hit = .001; m.holes.push([dx, dy]); chain(true); hits++; give(v); pop('+' + v, wx, wy - 12, ring === 10 ? '#ff7434' : '#ffff74'); play('paper'); play('plateS', wx / 160); if (ring === 10) { play('ten'); say('ДЕСЯТКА!', .6, FIRE); } burst(wx, wy, 10, ['#ffffce', '#ceceac', '#907457', '#ff9000'], 60); return true; }
      if (live) chain(false); }
    // стена и пулеуловитель
    const far = Math.abs(wx) < 74 && wy > -34 && wy < 36; play('rubber'); burst(wx, wy, far ? 5 : 9, far ? ['#ce7457', '#905757', '#573457'] : ['#ffce74', '#ffffff', '#907490'], far ? 22 : 60); marks.push([wx, wy, far ? 1 : 2]); if (marks.length > 70) marks.shift(); return false;
  }
  function burst(wx, wy, n, cs, v) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(.2, 1) * v; bits.push({ x: wx, y: wy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .5, t: 0, d: rnd(.2, .5), c: pick(cs), s: Math.random() < .3 ? 2 : 1 }); } }

  /* ---------- оружие ---------- */
  function equip() { st = 'draw'; at = 0; ads = 0; next = -1; play('cloth'); }
  function swap(i) { if (i === gun || i < 0 || i >= GUNS.length) return; next = i; if (st !== 'stow') { st = 'stow'; at = 0; } sel = i; }
  function reload() { const G = GUNS[gun]; if (ammo[gun] >= G.mag || st === 'reload' || st === 'draw' || st === 'stow') return; st = 'reload'; at = 0; adsLock = false; }
  function inspect() { if (st === 'idle' && mode === 'play') { st = 'look'; at = 0; adsLock = false; play('cloth'); } }
  function trigger() {
    const G = GUNS[gun]; if (st === 'reload' || st === 'draw' || st === 'stow') { want = .18; return; } if (cd > 0) { want = .12; return; }
    if (!ammo[gun]) { play('dry'); reload(); return; }
    want = 0; ammo[gun]--; shots++; st = 'fire'; at = 0; cd = G.cd; view(); const sp = (G.spread + bloom) * (ads > .6 ? .22 : 1), a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * sp; const [wx, wy] = world(); impact(wx + Math.cos(a) * r, wy + Math.sin(a) * r);
    play('shot' + gun); const m = ads > .6 ? .55 : 1; ky -= G.kick * m; kx += rnd(-.35, .35) * G.kick * m; bloom = Math.min(5, bloom + G.kick * .16); shake = G.kick * .16; flash = .055; flv = Math.random() * 4 | 0;
    const k = frame(1), z = DATA.mz[gun][k], [bx, by] = base(); shells.push({ x: bx + z[2], y: by + z[3], vx: rnd(70, 130), vy: rnd(-190, -130), a: rnd(0, 8), va: rnd(18, 34), t: 0, s: G.long ? 1.35 : 1, on: false }); if (shells.length > 26) shells.splice(shells.findIndex(s => s.on), 1);
    for (let i = 0; i < 4; i++) smoke.push({ x: bx + z[0] + rnd(-3, 3), y: by + z[1] + rnd(-3, 3), vx: rnd(-5, 5), vy: rnd(-26, -10), r: rnd(2, 5), t: 0, d: rnd(.4, .9) });
  }
  const slot = () => clamp(Math.round(V.x / 80), 0, 4);
  const frame = n => ads > .6 ? 'a_' + n : `h${slot()}_${n}`;
  function base() { // точка привязки кадра на экране
    const h = [CX + (V.x - slot() * 80) * .38, 110 + (V.y - CY) * .5], e = ease(ads); let y = 0; if (st === 'draw') y = (1 - ease(at / .28)) * 130; if (st === 'stow') y = ease(at / .18) * 130;
    const hx = st === 'reload' || st === 'look' || (ads > 0 && ads <= .6) ? CX + (V.x - CX) * .2 : h[0]; return [hx + (V.x - hx) * e, h[1] + (V.y - h[1]) * e + y + (e < .5 ? Math.sin(T * 1.9) * 1.1 : 0)];
  }
  function gunFrame() {
    const G = GUNS[gun], M = DATA.guns[gun]; let f;
    if (st === 'reload') f = 'r_' + clamp(Math.floor(at / G.reload * 16), 0, 15); else if (st === 'look') f = 'i_' + clamp(Math.floor(at / 2.6 * 14), 0, 13);
    else if (ads > .12 && ads <= .6) f = 't_' + (ads > .36 ? 1 : 0); else f = frame(st === 'fire' ? (at < .035 ? 1 : at < .085 ? 2 : 3) : ammo[gun] ? 0 : 4);
    return M[f] || M[f.replace(/_4$/, '_0')];
  }
  function runGun(dt) {
    const G = GUNS[gun], p = at; at += dt; cd = Math.max(0, cd - dt); want = Math.max(0, want - dt); const cue = (t, s) => { if (p < t && at >= t) play(s); };
    if (st === 'fire' && at > .13) { st = 'idle'; if (!ammo[gun]) { play('slide'); setTimeout(() => { if (mode === 'play' && !ammo[gun]) reload(); }, 220); } }
    if (st === 'draw' && at > .28) { st = 'idle'; play('slide'); } if (st === 'stow' && at > .18) { gun = next; equip(); }
    if (st === 'reload') { cue(G.reload * .16, 'magout'); cue(G.reload * .6, 'magin'); cue(G.reload * .76, 'slide'); if (at > G.reload) { ammo[gun] = G.mag; st = 'idle'; } }
    if (st === 'look') { cue(.85, 'slide'); if (at > 2.6) st = 'idle'; }
    if (want > 0 && cd <= 0 && (st === 'idle' || st === 'fire')) trigger(); else if (held && G.auto && at > G.auto && (st === 'fire' || st === 'idle') && ammo[gun]) trigger();
    const w = (adsHold || adsLock) && st !== 'reload' && st !== 'look' && st !== 'draw' && st !== 'stow'; ads = clamp(ads + (w ? 1 : -1) * dt * 7, 0, 1); sway += ((ads > .6 ? .35 : .8) - sway) * dt * 5;
    const q = Math.exp(-dt * 9); kx *= q; ky *= q; bloom *= Math.exp(-dt * 6); shake *= Math.exp(-dt * 22); flash = Math.max(0, flash - dt);
  }

  /* ---------- такт ---------- */
  function tick(dt) {
    if (!ready) return; dt = Math.min(dt, .05); T += dt; mt += dt; if (msg && (msg.t += dt) > msg.d) msg = null; spin += dt;
    if (mode === 'play') {
      const kv = 150 * dt * (ads > .5 ? .55 : 1); if (keys.l) ptr.x -= kv; if (keys.r) ptr.x += kv; if (keys.u) ptr.y -= kv; if (keys.d) ptr.y += kv; ptr.x = clamp(ptr.x, 4, 316); ptr.y = clamp(ptr.y, 6, 234);
      runGun(dt); view(); runEx(dt); shown += Math.ceil((score - shown) * .2);
    } else { ads = 0; view(); }
    bits = bits.filter(b => { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; return (b.t += dt) < b.d; }); smoke = smoke.filter(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.r += dt * 7; return (s.t += dt) < s.d; }); pops = pops.filter(p => (p.t += dt) < .9);
    for (const s of shells) { if (s.on) continue; s.t += dt; s.vy += 620 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; const fl = 214 + (s.a * 7 % 14); if (s.vy > 0 && s.y > fl) { if (s.x > 26 && s.x < 294 && s.vy > 60) { s.y = fl; s.vy *= -.34; s.vx *= .5; s.va *= .5; play('shell'); } else if (s.x > 26 && s.x < 294) { s.on = true; s.a = pick([0, 7, 0]); s.wx = s.x - CX - V.px * 1.9; s.wy = fl - CY - V.py * 1.9; } else if (s.y > 260) s.dead = true; } } shells = shells.filter(s => !s.dead);
  }

  /* ================= отрисовка ================= */
  const tmp = document.createElement('canvas'); tmp.width = 320; tmp.height = 64; const tg = tmp.getContext('2d');
  function fancy(s, x, y, f, h, bands, al = .5, ol = INK) { // градиентные буквы с обводкой
    const w = tw(s, f), x0 = Math.round(x - w * al); y = Math.round(y); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, 1], [-1, 1], [1, -1], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [-1, 2], [2, 3], [1, 3]]) text(g, s, x0 + a, y + b, ol, f);
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 320, 64); text(tg, s, 0, 2, '#fff', f); tg.globalCompositeOperation = 'source-in'; const n = bands.length, gr = tg.createLinearGradient(0, 2, 0, 2 + h); bands.forEach((c, i) => { gr.addColorStop(i / n, c); gr.addColorStop((i + .999) / n, c); }); tg.fillStyle = gr; tg.fillRect(0, 0, 320, 64); g.drawImage(tmp, x0, y - 2);
  }
  const tx = (s, x, y, c = '#fff', al = 0, f = 'a') => { for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) text(g, s, x + a, y + b, INK, f, al); text(g, s, x, y, c, f, al); };
  const dith = (x, y, w, h, c, m = 0) => { g.fillStyle = c; for (let j = 0; j < h; j++) for (let i = (j + m + x + y) & 1; i < w; i += 2) g.fillRect(x + i, y + j, 1, 1); };
  let shadeC = null; const shade = () => { if (!shadeC) { shadeC = document.createElement('canvas'); shadeC.width = GW; shadeC.height = GH; const c = shadeC.getContext('2d'); c.fillStyle = 'rgba(10,6,24,.62)'; c.fillRect(0, 0, GW, GH); c.fillStyle = 'rgba(10,6,24,.5)'; for (let y = 0; y < GH; y += 2) c.fillRect(0, y, GW, 1); } g.drawImage(shadeC, 0, 0); };
  const led = document.createElement('canvas'); led.width = 72; led.height = 11; const lg = led.getContext('2d'); let ledS = '';

  function hall() {
    const lit = flash > 0 ? 'f' : ''; obj('hall' + lit, 0, 0); // табло над пулеуловителем
    let s = CFG.title, c = '#ff9000'; if (mode === 'play') { if (phase === 'go') { if (ex === 0) s = `${String(Math.max(0, CFG.shots - paper.n)).padStart(2, '0')} ПУЛЬ`; if (ex === 1) { const l = Math.max(0, CFG.plateTime - exT); s = l.toFixed(1); c = l < 5 ? '#ff3434' : c; } if (ex === 2) s = `${movers.n} ИЗ ${RIDE.length}`; } else s = phase === 'intro' ? (T * 5 & 1 ? 'ГОТОВ?' : '') : 'СТОП'; }
    if (s + c !== ledS) { ledS = s + c; lg.clearRect(0, 0, 72, 11); text(lg, s, 36, 2, c, 'a', .5); } const [x, y] = scr(-36, -21.5); g.drawImage(led, Math.round(x), Math.round(y), Math.round(72 * V.z), Math.round(11 * V.z));
    for (const [mx, my, r] of marks) { const [a, b] = scr(mx, my), k = V.z > 1.3 ? r + 1 : r; R('#0a0618', a - k / 2, b - k / 2, k, k); }
  }
  function targets() {
    if (ex === 0 && paper) {
      const p = paper, s = 7 / p.z, ry = -.93 * 520 / p.z, off = s > 1 ? (s - 1) * 4 : 0; if (phase !== 'show' || s < 2.5) obj('car', p.x, ry + off, s);
      const z = V.z * s, n = z > 1.62 ? 2 : z > 1.02 ? 1 : 0, [x, y] = scr(p.x, -1 * s + off + (s > 1.05 ? -Math.sin(exT * 9) * 1 * (s < 2.4) : 0)), k = z / [1, 1.6, 2.54][n]; blit(O['ch' + n], x, y, k);
      const hs = z > 2 ? 4 : z > 1.3 ? 3 : 2; p.holes.forEach(([hx, hy, r], i) => { const a = Math.round(x + hx * z - hs / 2), b = Math.round(y + hy * z - hs / 2); if (hs > 2) { R('#ceceac', a - 1, b, hs + 2, hs); R('#ceceac', a, b - 1, hs, hs + 2); } R(INK, a, b, hs, hs); if (hs > 3) { R('#573457', a + 1, b + 1, 1, 1); } if (phase === 'show' && s > 2.3 && r === 10 && (T * 6 + i & 1)) R('#ff9000', a + 1, b + 1, hs - 2, hs - 2); });
    }
    if (ex === 1 && plates) for (let ri = 0; ri < 3; ri++) { const r = ROWS[ri], n = 'beam' + r.r; if (!ri) { const [x, y] = scr(0, r.y), z = V.z, q = O[z > 1.25 ? 'z' + n : n], zz = z > 1.25 ? z / Z1 : z, h = Math.round(14 * z); g.drawImage(SH.range, q[0], q[1] + q[3] - 8, q[2], 7, Math.round(x + q[4] * zz), Math.round(y + (q[3] + q[5] - 3) * zz), Math.round(q[2] * zz), h); }
      for (const p of plates) if (p.ri === ri && p.a < .99) { const y = r.y - .24 * r.k; obj(`pl${r.r}_${Math.min(4, Math.round(p.a * 4))}`, p.x, y); for (const [a, b] of p.spl) { const [sx, sy] = scr(p.x + a * r.k, y + b * r.k * (1 - p.a) + p.a * .17 * r.k); R('#575790', sx - 1, sy - 1, 3, 2); } } obj(n, 0, r.y); }
  }
  function rides() { // едут по рельсу под потолком, дальние рисуются первыми
    for (const z of [14, 10, 7]) { const s = 7 / z, k = 520 / z, ry = -.93 * k, [x0, y0] = scr(-HALF * k, ry), [x1] = scr(HALF * k, ry), h = Math.max(1, Math.round(2 * s * V.z)); R(INK, x0, y0 - h - 1, x1 - x0, h + 2); R('#74748f', x0, y0 - h, x1 - x0, h);
      const l = movers.filter(m => m.z === z); if (!l.length) continue; g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, GH); g.clip();
      for (const m of l) { const q = V.z * s, n = q > 1.62 ? 2 : q > 1.02 ? 1 : 0, e = q / [1, 1.6, 2.54][n], wx = m.x * k, drop = m.hit ? m.hit * m.hit * 230 * s : 0, sx = m.hit ? Math.max(.08, Math.abs(Math.cos(m.hit * 13))) : 1, [x, y] = scr(wx + (m.hit ? 0 : Math.sin(m.t * 7) * .8 * s), -s + drop); obj('car', wx, ry, s); blit(O['ch' + n], x, y, e * sx, e);
        for (const [hx, hy] of m.holes) { const a = Math.max(2, Math.round(2.4 * q)); R(INK, x + hx * q * sx - a / 2, y + hy * q - a / 2, a, a); } }
      g.restore(); } }
  function monitor() { // экран с пробоинами, как на настоящем рубеже
    if (ex !== 0 || !paper || phase === 'show' || mode !== 'play') return; const x = 246, y = 8, w = 66, h = 66; R(INK, x - 2, y - 2, w + 4, h + 14); R('#575774', x - 1, y - 1, w + 2, h + 12); R('#0a0618', x, y, w, h); const q = O.ch1; g.drawImage(SH.range, q[0] - q[4] - 32, q[1] - q[5] - 32, 64, 64, x + 1, y + 1, 64, 64);
    paper.holes.forEach(([a, b], i) => { const px = clamp(x + 33 + a * 1.6, x + 2, x + w - 3), py = clamp(y + 33 + b * 1.6, y + 2, y + h - 3), l = i === paper.holes.length - 1; R(INK, px - 2, py - 2, 4, 4); R(l && (T * 6 & 1) ? '#ff5734' : '#ffff74', px - 1, py - 1, 2, 2); }); text(g, String(paper.sum), x + w - 2, y + h + 2, '#ffff74', 'a', 1); text(g, 'СУММА', x + 2, y + h + 2, '#ceceff', 'a');
  }
  function gunLayer() {
    const q = gunFrame(), [bx, by] = base(), z = DATA.mz[gun][frame(1)]; if (flash > 0 && z) { blit(O['fl' + flv], bx + z[0], by + z[1], GUNS[gun].long ? 1.15 : ads > .6 ? 1.3 : 1); }
    if (q) g.drawImage(SH.gun[gun], q[0], q[1], q[2], q[3], Math.round(bx + q[4]), Math.round(by + q[5]), q[2], q[3]);
    for (const s of smoke) { const r = s.r | 0, k = s.t / s.d; g.fillStyle = k < .5 ? '#ceceff' : '#9090ac'; const x0 = Math.round(s.x), y0 = Math.round(s.y), m = k < .4 ? 2 : 3; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r && ((x0 + i + (y0 + j) * (m === 2 ? 1 : 2)) % m + m) % m === 0 && (m === 2 || (y0 + j) & 1)) g.fillRect(x0 + i, y0 + j, 1, 1); }
  }
  const casing = s => { const q = O['cs' + ((s.a | 0) % 8 + 8) % 8]; let x = s.x, y = s.y; if (s.on) [x, y] = scr(s.wx, s.wy, 1.9); blit(q, x, y, s.s * (s.on ? V.z : 1)); };
  function cross() {
    const a = [Math.round(V.x), Math.round(V.y)]; if (ads > .6) { if (GUNS[gun].dot && st !== 'reload') { R('#ff3434', a[0] - 1, a[1] - 1, 3, 3); R('#ffceac', a[0], a[1], 1, 1); } return; } if (ads > .12 || st === 'reload' || st === 'look') { if (st === 'reload') { const k = clamp(at / GUNS[gun].reload, 0, 1); R(INK, a[0] - 13, a[1] - 3, 27, 6); R('#575790', a[0] - 12, a[1] - 2, 25, 4); R('#ffce34', a[0] - 12, a[1] - 2, 25 * k, 4); } else R('#fff', a[0], a[1], 1, 1); return; }
    const d = Math.round(4 + bloom * 1.5); for (const [x, y, w, h] of [[-d - 4, 0, 4, 1], [d + 1, 0, 4, 1], [0, -d - 4, 1, 4], [0, d + 1, 1, 4]]) R(INK, a[0] + x - 1, a[1] + y - 1, w + 2, h + 2); for (const [x, y, w, h] of [[-d - 4, 0, 4, 1], [d + 1, 0, 4, 1], [0, -d - 4, 1, 4], [0, d + 1, 1, 4]]) R('#ffffff', a[0] + x, a[1] + y, w, h); R(INK, a[0] - 1, a[1] - 1, 3, 3); R('#ff5734', a[0], a[1], 1, 1);
  }
  function hud() {
    tx('ОЧКИ', 10, 10, '#90ceff'); fancy(String(shown).padStart(5, '0'), 9, 21, 'y', 17, GOLD, 0); if (ex === 1 && combo > 1) { tx('СЕРИЯ ' + combo, 10, 44, '#fff'); if (mult() > 1) tx('Х' + mult(), 10 + tw('СЕРИЯ ' + combo, 'a') + 8, 44, '#ff9057'); }
    const G = GUNS[gun], n = ammo[gun], low = n <= 5, bx = 10, by = 222; const step = G.mag > 20 ? 3 : 5, bw = step - 2 > 2 ? 3 : 2; R(INK, bx - 3, by - 17, Math.max(G.mag * step, 60) + 6, 31); tx(G.name, bx, by - 13, '#ceceff'); text(g, `${n}`, bx + Math.max(G.mag * step, 60) - 1, by - 13, low && (T * 5 & 1) ? '#ff5734' : '#ffff74', 'a', 1);
    for (let i = 0; i < G.mag; i++) { const x = bx + i * step, on = i < n; R(on ? '#ce7400' : '#343457', x, by + 3, bw, 7); if (on) { R('#ffce57', x, by + 3, 1, 7); R('#ffac90', x, by, bw, 3); R(INK, x + bw - 1, by, 1, 1); } }
    if (!n && st !== 'reload' && (T * 5 & 1)) tx('R: МАГАЗИН', V.x, V.y + 14, '#ff9057', .5);
  }
  function banner() {
    if (mode === 'play' && phase === 'intro') { const e = exT < .3 ? 1 - ease(exT / .3) : exT > 1.65 ? -ease((exT - 1.65) / .25) : 0, x = e * 340; R(INK, 0, 74, GW, 48); R('#5734ac', 0, 76, GW, 44); R('#34207a', 0, 98, GW, 22); dith(0, 94, GW, 4, '#34207a'); R('#ff9000', 0, 75, GW, 1); R('#ff9000', 0, 120, GW, 1); tx(`УПРАЖНЕНИЕ ${ex + 1}`, 160 - x, 80, '#ffce34', .5); fancy(EX[ex].n, 160 + x, 90, 'y', 17, ICE); tx(EX[ex].s, 160 - x, 110, '#fff', .5); }
    if (msg) { const e = msg.t < .12 ? (1 - msg.t / .12) * 60 : 0; fancy(msg.s, (ex === 0 && phase === 'go' && msg.d < .6 ? 72 : 160) + e, ex === 0 && phase === 'show' ? 196 : ex === 0 && phase === 'go' && msg.d < .6 ? 48 : 46, msg.f, 17, msg.b); }
  }
  function scene() { // зал целиком
    const q = shake > .3 ? [rnd(-shake, shake), rnd(-shake, shake)].map(Math.round) : [0, 0]; g.setTransform(1, 0, 0, 1, q[0], q[1]); hall(); if (mode === 'play') targets(); if (ex === 2 && movers && mode === 'play') rides();
    for (const b of bits) { const [x, y] = scr(b.x, b.y); R(b.c, x, y, b.s, b.s); } obj('booth' + (flash > 0 ? 'f' : ''), 0, 0, 1, { par: 1.9 }); for (const s of shells) if (s.on) casing(s); g.setTransform(1, 0, 0, 1, 0, 0);
  }

  function gunCard(i, x, y, s) { const f = 'tt_' + (Math.floor(spin * 11) % 24), q = DATA.guns[i][f]; if (q) g.drawImage(SH.gun[i], q[0], q[1], q[2], q[3], Math.round(x + q[4] * s), Math.round(y + q[5] * s), Math.round(q[2] * s), Math.round(q[3] * s)); }
  const cards = () => GUNS.map((_, i) => ({ x: 14 + i * (292 / GUNS.length), y: 166, w: 292 / GUNS.length - 6, h: 40 }));
  const GO = { x: 105, y: 212, w: 110, h: 18 }, inb = (b, x, y) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
  let deskC = null; function desk() { if (!deskC) { deskC = document.createElement('canvas'); deskC.width = GW; deskC.height = GH; const c = deskC.getContext('2d'); // фон выбора: свет лампы на тёмной сетке
      const L = ['#0a0618', '#1a0a34', '#34207a', '#5734ac', '#7457ce'], B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const d = hyp((x - 160) / 175, (y - 92) / 88), gd = y > 128 ? ((Math.abs((x - 160) / (y - 104) * 24) % 16 < 1.1 || [130, 134, 140, 148, 159, 173, 191, 214].includes(y)) ? .9 : 0) : 0; let v = (1 - d) * 3.4 + gd + (B[(y & 3) * 4 + (x & 3)] / 16 - .5) * .95; c.fillStyle = L[clamp(Math.round(v), 0, 4)]; c.fillRect(x, y, 1, 1); } } g.drawImage(deskC, 0, 0); }

  function drawTitle() {
    V = { x: 160, y: 104, z: 1, px: Math.sin(T * .5) * 5, py: Math.sin(T * .37) * 2 }; scene(); shade(); const d = Math.max(0, 1 - mt * 2.4); gunCard(Math.floor(spin * 11 / 24) % GUNS.length, 160, 152, 1);
    fancy(CFG.title, 160, 34 - d * 90, 'x', 40, FIRE); fancy(CFG.sub, 160, 80 + d * 30, 'y', 17, ICE); if (T * 1.8 & 1) tx('НАЖМИ ПРОБЕЛ ИЛИ КЛИКНИ', 160, 204, '#fff', .5); tx('ЛКМ ОГОНЬ  ПКМ ПРИЦЕЛ  R МАГАЗИН', 160, 226, '#90ceff', .5); if (bestScore) tx('РЕКОРД ' + bestScore, 160, 215, '#ffce34', .5);
  }
  function drawPick() {
    desk(); const G = GUNS[sel]; tx('ВЫБЕРИ СТВОЛ', 160, 8, '#ffce34', .5); const s = 1; gunCard(sel, 160, 74, s); fancy(G.name, 160, 128 + 2, 'y', 17, GOLD); tx(`${G.kind}, ${G.cal}`, 160, 150, '#ceceff', .5);
    ['ТОЧНОСТЬ', 'КОНТРОЛЬ', 'ТЕМП'].forEach((n, i) => { const x = 16, y = 24 + i * 19; tx(n, x, y, '#fff'); for (let k = 0; k < 10; k++) { const on = k < Math.round(G.bars[i] * 10); R(INK, x + k * 6 - 1, y + 9, 6, 6); R(on ? ['#5790ff', '#ffce34', '#ff7434'][i] : '#34205a', x + k * 6, y + 10, 4, 4); } }); tx('МАГАЗИН', 304, 24, '#fff', 1); fancy(String(G.mag), 304, 35, 'y', 17, ICE, 1);
    cards().forEach((b, i) => { const on = i === sel; R(INK, b.x - 1, b.y - 1, b.w + 2, b.h + 2); R(on ? '#ff9000' : '#5734ac', b.x, b.y, b.w, b.h); R(on ? '#5734ac' : '#1a0a34', b.x + 1, b.y + 1, b.w - 2, b.h - 2); const q = DATA.guns[i].ic_0; g.drawImage(SH.gun[i], q[0], q[1], q[2], q[3], Math.round(b.x + b.w / 2 + 4 - q[2] / 2), Math.round(b.y + 14 - q[3] / 2), q[2], q[3]); text(g, String(i + 1), b.x + 4, b.y + 4, on ? '#ffce34' : '#7457ce', 'a'); text(g, GUNS[i].name, b.x + b.w / 2, b.y + 29, on ? '#fff' : '#9090ce', 'a', .5); });
    const h = T * 2.4 & 1; R(INK, GO.x - 1, GO.y - 1, GO.w + 2, GO.h + 3); R('#901a00', GO.x, GO.y, GO.w, GO.h + 1); R(h ? '#ff7434' : '#ff5700', GO.x, GO.y, GO.w, GO.h - 2); R('#ffce74', GO.x, GO.y, GO.w, 1); tx('НА РУБЕЖ', 160, GO.y + 4, '#fff', .5); cursor();
  }
  function drawOver() {
    V = { x: 160, y: 104, z: 1, px: 0, py: 0 }; scene(); shade(); const rank = CFG.ranks.find(r => score >= r[0])[1]; fancy(rank, 160, 16, 'y', 17, FIRE); const cnt = Math.round(score * ease((mt - .2) / .9)); fancy(String(cnt), 160, 36, 'x', 40, GOLD);
    EX.forEach((e, i) => { if (mt < .5 + i * .2) return; const y = 88 + i * 13; tx(e.n, 70, y, '#90ceff'); tx(String(parts[i]), 250, y, '#fff', 1); }); if (mt > 1.1) { tx('ТОЧНОСТЬ', 70, 127, '#90ceff'); tx(`${shots ? Math.round(hits / shots * 100) : 0}%`, 250, 127, '#fff', 1); tx(record ? 'НОВЫЙ РЕКОРД!' : 'РЕКОРД ' + bestScore, 160, 142, '#ffce34', .5); }
    const e = clamp(mt * 2.2 - 3, 0, 1), w = Math.round(276 * e); if (w > 8) { R('#ff9000', 160 - w / 2 - 1, 159, w + 2, 45); R(INK, 160 - w / 2, 160, w, 43); R('#34207a', 160 - w / 2 + 2, 162, w - 4, 39); } if (e >= 1) { tx(CFG.head, 160, 167, '#ffce34', .5); fancy(CFG.result, 160, 179, 'y', 17, ICE); } if (mt > 2.2 && T * 1.8 & 1) tx('ПРОБЕЛ: ЕЩЁ РАЗ', 160, 220, '#fff', .5);
  }
  function cursor() { const x = Math.round(ptr.x), y = Math.round(ptr.y); R(INK, x - 5, y - 1, 11, 3); R(INK, x - 1, y - 5, 3, 11); R('#ffff74', x - 4, y, 9, 1); R('#ffff74', x, y - 4, 1, 9); R('#ff5734', x, y, 1, 1); }

  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    if (!ready) { R(INK, 0, 0, GW, GH); text(g, failed ? 'НЕ ЗАГРУЗИЛОСЬ. НАЖМИ ПРОБЕЛ' : 'ЗАГРУЗКА' + '...'.slice(0, 1 + (performance.now() / 300 | 0) % 3), 160, 116, '#ffce34', 'a', .5); return cv; }
    if (mode === 'title') drawTitle(); else if (mode === 'pick') drawPick(); else if (mode === 'over') drawOver(); else {
      scene(); for (const p of pops) { const [x, y] = scr(p.wx, p.wy - p.t * 18); if (p.t < .6 || T * 14 & 1) tx(p.s, x, y, p.c, .5); }
      if (!(ex === 0 && phase === 'show' && exT > .5)) { gunLayer(); for (const s of shells) if (!s.on) casing(s); cross(); } monitor(); hud(); banner();
    }
    if (isMuted()) tx('БЕЗ ЗВУКА', 310, 226, '#90ceff', 1); return cv;
  }

  /* ---------- управление ---------- */
  function press() { // выстрел или «дальше»
    unlock(); if (!ready) { if (failed) { failed = false; load(); } return; }
    if (mode === 'title') { mode = 'pick'; mt = 0; music('menu'); play('ok'); return; } if (mode === 'pick') { if (mt > .25) start(); return; } if (mode === 'over') { if (mt > 2.2) { mode = 'pick'; mt = 0; play('ok'); } return; } if (st === 'look') { st = 'idle'; } trigger();
  }
  const pickGun = i => { if (mode === 'pick') { sel = (i + GUNS.length) % GUNS.length; spin = 0; play('slide'); } else if (mode === 'play') swap((i + GUNS.length) % GUNS.length); };
  return {
    tick, draw, close, stop() { music(false); held = false; },
    key(code, down) {
      const k = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }[code]; if (k) { if (mode === 'pick') { if (down && (k === 'l' || k === 'r')) pickGun(sel + (k === 'r' ? 1 : -1)); } else keys[k] = down; return true; }
      if (code === 'Space' || code === 'Enter') { if (down && !held) press(); held = down; return true; } if (code === 'ShiftLeft' || code === 'KeyX') { adsHold = down; return true; }
      if (!down) return false; if (/^Digit[1-9]$/.test(code)) { const i = +code[5] - 1; if (i < GUNS.length) pickGun(i); return true; } if (code === 'KeyR') { reload(); return true; } if (code === 'KeyF') { inspect(); return true; } if (code === 'KeyQ') { pickGun((mode === 'pick' ? sel : gun) + 1); return true; } if (code === 'KeyM') { unlock(); mute(); return true; } return false;
    },
    pointer(type, x, y, btn = 0) { // координаты экрана 320×240
      if (type === 'leave') { held = false; adsHold = false; return; } if (Number.isFinite(x)) { ptr.x = clamp(x, 0, GW); ptr.y = clamp(y, 0, GH); }
      if (type === 'up') { if (btn === 2) adsHold = false; else held = false; return; } if (type !== 'down') return; if (btn === 2) { if (mode === 'play') adsHold = true; return; }
      if (mode === 'pick') { unlock(); const i = cards().findIndex(b => inb(b, x, y)); if (i >= 0) { pickGun(i); return; } if (inb(GO, x, y) || y < 130) press(); return; } view(); press(); held = true;
    },
    wheel(d) { pickGun((mode === 'pick' ? sel : gun) + (d > 0 ? 1 : -1)); }, act: { ads: v => { adsLock = v ?? !adsLock; return adsLock; }, reload, inspect, next: () => pickGun((mode === 'pick' ? sel : gun) + 1) },
    get mode() { return mode; },
    debug: { get s() { return { mode, phase, ex, exT, score, parts, shots, hits, combo, best, ammo, gun, st, paper, plates, movers, ads, V }; }, scr, ROWS, set: f => f({ ptr, begin: i => { mode = 'play'; begin(i); }, gun: i => { gun = sel = i; }, ads: v => { ads = v; adsLock = v > .5; }, st: (s, t) => { st = s; at = t; }, over: s => { score = s; finish(); mt = 3; }, flash: v => { flash = v; }, phase: (p, t) => { phase = p; exT = t; } }) },
  };
}
