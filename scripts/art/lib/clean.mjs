// 去背清理：低透明度雜點歸零、內部補滿、邊緣用內側顏色回填（去掉底色滲入）
import { components } from './img.mjs';
export function clean(im, { lo = 28, hi = 232, minArea = 260, solid = 205, bleed = 10 } = {}) {
  const { w, h, d } = im, n = w * h;
  for (let i = 0; i < n; i++) { const a = d[i * 4 + 3]; d[i * 4 + 3] = a <= lo ? 0 : a >= hi ? 255 : Math.round((a - lo) / (hi - lo) * 255); }
  const c = components(im, 0);
  const small = new Set(c.list.filter((q) => q.n < minArea).map((q) => q.id));
  for (let i = 0; i < n; i++) if (small.has(c.L[i])) d[i * 4 + 3] = 0;
  bleedColor(im, solid, bleed);
  return im;
}
// 不可信的邊緣像素（alpha 低於 solid）改用最近實心像素的顏色，並往外擴 steps 像素，避免縮圖時出現白邊
export function bleedColor(im, solid = 205, steps = 10) {
  const { w, h, d } = im, n = w * h;
  let ok = new Uint8Array(n);
  for (let i = 0; i < n; i++) ok[i] = d[i * 4 + 3] >= solid ? 1 : 0;
  for (let s = 0; s < steps; s++) {
    const add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (ok[i]) continue;
      let r = 0, g = 0, b = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (!ok[j]) continue;
        const q = dx && dy ? 0.7 : 1;
        r += d[j * 4] * q;
        g += d[j * 4 + 1] * q;
        b += d[j * 4 + 2] * q;
        k += q;
      }
      if (k) add.push(i, r / k, g / k, b / k);
    }
    if (!add.length) break;
    for (let q = 0; q < add.length; q += 4) {
      const i = add[q];
      d[i * 4] = add[q + 1];
      d[i * 4 + 1] = add[q + 2];
      d[i * 4 + 2] = add[q + 3];
      ok[i] = 1;
    }
  }
  return im;
}
