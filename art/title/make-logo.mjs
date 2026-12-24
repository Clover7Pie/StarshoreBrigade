// 產生標題的向量名稱。用法：node art/title/make-logo.mjs
// 字形輪廓取自 Noto Sans TC Black（SIL OFL 1.1），描成路徑後再排版，執行時不需要字型檔。
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const EM = 1200;
const browser = await chromium.launch();
const page = await browser.newPage();
/** 把一個字畫成黑白圖，沿邊界描出多邊形，再簡化成俐落的折線。 */
const trace = (text, spacing = 0) => page.evaluate(async ([text, EM, spacing]) => {
  const font = `900 ${EM}px "Noto Sans TC"`;
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  g.font = font; g.letterSpacing = spacing + 'px';
  c.width = Math.ceil(g.measureText(text).width) + 80; c.height = EM * 1.3;
  g.font = font; g.letterSpacing = spacing + 'px'; g.textBaseline = 'alphabetic'; g.fillText(text, 40, EM);
  const { width: w, height: h } = c, d = g.getImageData(0, 0, w, h).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  // 每條邊界都讓實心在右手邊，接起來就是一圈圈輪廓。
  const next = new Map(), put = (a, b, c2, d2) => { const k = a + ',' + b; (next.get(k) ?? next.set(k, []).get(k)).push([c2, d2]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) {
    if (!on(x, y - 1)) put(x, y, x + 1, y);
    if (!on(x + 1, y)) put(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) put(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) put(x, y + 1, x, y);
  }
  const simplify = (p, eps) => {
    const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const jobs = [[0, p.length - 1]];
    while (jobs.length) {
      const [a, b] = jobs.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], len = Math.hypot(dx, dy);
      let far = 0, at = 0;
      for (let i = a + 1; i < b; i++) {
        const q = len ? Math.abs((p[i][0] - p[a][0]) * dy - (p[i][1] - p[a][1]) * dx) / len : Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]);
        if (q > far) { far = q; at = i; }
      }
      if (far > eps) { keep[at] = 1; jobs.push([a, at], [at, b]); }
    }
    return p.filter((_, i) => keep[i]);
  };
  const loops = [];
  for (const start of next.keys()) while (next.get(start)?.length) {
    const loop = []; let k = start;
    do { const [x, y] = next.get(k).pop(); loop.push([x, y]); k = x + ',' + y; } while (k !== start && next.get(k)?.length);
    if (loop.length > 60) loops.push(simplify([...loop, loop[0]], 2.4).slice(0, -1));
  }
  return { loops, width: w - 80 };
}, [text, EM, spacing]);

const path = ({ loops }, x, y, size) => loops.map(loop => 'M' + loop.map(([a, b]) =>
  `${+(x + (a - 40) * size / EM).toFixed(1)} ${+(y + (b - EM) * size / EM).toFixed(1)}`).join('L') + 'Z').join('');

// 「破魔」比較大、比較熱，是整個名字的重心。
const layout = [['星', 18, 208, 168, 'a'], ['岸', 176, 208, 168, 'a'], ['破', 330, 222, 222, 'b'], ['魔', 540, 222, 222, 'b'], ['團', 754, 208, 168, 'a']];
const glyphs = [];
for (const [text, x, y, size, tone] of layout) glyphs.push({ tone, d: path(await trace(text), x, y, size) });
const sub = path(await trace('STARSHORE BRIGADE', 150), 300, 279, 33);
await browser.close();

const all = glyphs.map(g => g.d).join(''), tone = t => glyphs.filter(g => g.tone === t).map(g => g.d).join('');
const star = (x, y, r, k = .2) => 'M' + Array.from({ length: 8 }, (_, i) => {
  const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * k : r * (i % 4 ? .72 : 1);
  return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`;
}).join('L') + 'Z';
writeFileSync(new URL('../../src/assets/title/logo/logo.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 310">
<defs>
<linearGradient id="a" x1="0" y1="50" x2="0" y2="225" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#eaf7ff"/><stop offset=".5" stop-color="#bfe4ff"/><stop offset="1" stop-color="#7cc0f8"/></linearGradient>
<linearGradient id="b" x1="0" y1="25" x2="0" y2="242" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fffbe0"/><stop offset=".48" stop-color="#ffe46b"/><stop offset=".48" stop-color="#ffb52b"/><stop offset="1" stop-color="#f0591c"/></linearGradient>
<linearGradient id="r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd23f" stop-opacity="0"/><stop offset=".25" stop-color="#ffc23a"/><stop offset=".8" stop-color="#fff6c4"/><stop offset="1" stop-color="#fff"/></linearGradient>
<path id="w" d="${all}"/><path id="s" d="${sub}"/>
</defs>
<path d="M8 262Q520 300 992 214Q560 330 8 262Z" fill="#161c46" stroke="#161c46" stroke-width="14" stroke-linejoin="round"/>
<path d="M8 262Q520 300 992 214Q560 330 8 262Z" fill="url(#r)"/>
<g transform="translate(44 0) skewX(-9)" stroke-linejoin="round">
<use href="#w" y="9" fill="#0a1038" stroke="#0a1038" stroke-width="36" opacity=".55"/>
<use href="#w" fill="#f2b637" stroke="#f2b637" stroke-width="36"/>
<use href="#w" fill="#161c46" stroke="#161c46" stroke-width="25"/>
<path d="${tone('a')}" fill="url(#a)"/><path d="${tone('b')}" fill="url(#b)"/>
<use href="#s" fill="#161c46" stroke="#161c46" stroke-width="13"/><use href="#s" fill="#fff9e8"/>
</g>
<path d="${star(66, 52, 48)}" fill="#fff6c4" stroke="#161c46" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/>
<path d="${star(958, 44, 30)}" fill="#fff" stroke="#161c46" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>
</svg>
`);
