// Тот же растровый шрифт, что и в «Итогах»: text(ctx, строка, x, y, цвет, шрифт, выравнивание) и ширина tw(строка, шрифт).
import FONT from './font-data.js';
let atlas = null; const tints = new Map(), FA = { u: 10, b: 10, m: 11, k: 7, h: 22, a: 8, y: 14, x: 35 };
function tint(col) { let c = tints.get(col); if (!c) { if (tints.size > 60) tints.clear(); c = document.createElement('canvas'); c.width = atlas.width; c.height = atlas.height; const x = c.getContext('2d'); x.drawImage(atlas, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); tints.set(col, c); } return c; }
const glyph = (f, ch) => FONT[f].g[ch] || FONT[f].g['?'];
export function tw(s, f = 'u') { let w = 0; for (const ch of String(s)) w += glyph(f, ch)[6]; return w; }
export function text(g, s, x, y, col = '#000', f = 'u', align = 0) { if (!atlas) return; s = String(s); x = Math.round(x - tw(s, f) * align); y = Math.round(y); const t = tint(col); for (const ch of s) { const q = glyph(f, ch); if (q[2]) g.drawImage(t, q[0], q[1], q[2], q[3], x + q[4], y + FA[f] - q[5], q[2], q[3]); x += q[6]; } }
export async function init() { const i = new Image(); i.src = new URL('./assets/font.png', import.meta.url).href; await i.decode(); atlas = i; }
