// 小型影像工具：用 magick 進出 PNG，其餘在記憶體裡處理（RGBA、非預乘）
import { spawnSync } from 'node:child_process';
const M = (args, input) => {
  const r = spawnSync('magick', args, { input, maxBuffer: 1 << 29 });
  if (r.status !== 0) throw new Error('magick ' + args.join(' ') + '\n' + r.stderr);
  return r.stdout;
};
export const magick = M;
export const make = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });
export function load(file) {
  const [w, h] = M([file, '-format', '%w %h', 'info:']).toString().split(' ').map(Number);
  const b = M([file, '-depth', '8', '-colorspace', 'sRGB', 'rgba:-']);
  return { w, h, d: new Uint8ClampedArray(b.buffer, b.byteOffset, w * h * 4).slice() };
}
export const save = (file, im) => M(['-size', `${im.w}x${im.h}`, '-depth', '8', 'rgba:-', file], Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength));
export const saveWebp = (file, im, q = 90) => M(['-size', `${im.w}x${im.h}`, '-depth', '8', 'rgba:-', '-quality', String(q), '-define', 'webp:method=6', '-define', 'webp:alpha-quality=95', '-define', 'webp:exact=true', file], Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength));
export function crop(im, x, y, w, h) {
  const o = make(w, h);
  for (let j = 0; j < h; j++) {
    const sy = y + j;
    if (sy < 0 || sy >= im.h) continue;
    for (let i = 0; i < w; i++) {
      const sx = x + i;
      if (sx < 0 || sx >= im.w) continue;
      const a = (sy * im.w + sx) * 4, b = (j * w + i) * 4;
      o.d[b] = im.d[a];
      o.d[b + 1] = im.d[a + 1];
      o.d[b + 2] = im.d[a + 2];
      o.d[b + 3] = im.d[a + 3];
    }
  }
  return o;
}
export const clone = (im) => ({ w: im.w, h: im.h, d: im.d.slice() });
// 連通區域（alpha 大於門檻），回傳 [{id,n,x0,y0,x1,y1,cx,cy}] 與標籤圖
export function components(im, th = 24, conn8 = true) {
  const { w, h, d } = im, L = new Int32Array(w * h), out = [];
  const st = new Int32Array(w * h);
  let id = 0;
  for (let s = 0; s < w * h; s++) {
    if (L[s] || d[s * 4 + 3] <= th) continue;
    id++;
    let sp = 0;
    st[sp++] = s;
    L[s] = id;
    let n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, sx = 0, sy = 0;
    while (sp) {
      const p = st[--sp], x = p % w, y = (p / w) | 0;
      n++;
      sx += x;
      sy += y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (!conn8 && dx && dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!L[q] && d[q * 4 + 3] > th) { L[q] = id; st[sp++] = q; }
      }
    }
    out.push({ id, n, x0, y0, x1, y1, cx: sx / n, cy: sy / n });
  }
  return { list: out.sort((a, b) => b.n - a.n), L };
}
// 可分離高斯模糊（單一浮點通道）
export function blur1(src, w, h, s) {
  const r = Math.ceil(s * 3);
  const k = [];
  let t = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * s * s)); k.push(v); t += v; }
  for (let i = 0; i < k.length; i++) k[i] /= t;
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * src[y * w + Math.min(w - 1, Math.max(0, x + i))];
    a[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * a[Math.min(h - 1, Math.max(0, y + i)) * w + x];
    b[y * w + x] = v;
  }
  return b;
}
// 雙線性取樣（預乘 alpha），回傳 [r,g,b,a] 0..255，rgb 為預乘
export function sample(im, x, y, o) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  let r = 0, g = 0, b = 0, a = 0;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const xx = x0 + i, yy = y0 + j;
    if (xx < 0 || yy < 0 || xx >= im.w || yy >= im.h) continue;
    const w = (i ? fx : 1 - fx) * (j ? fy : 1 - fy);
    const p = (yy * im.w + xx) * 4;
    const al = im.d[p + 3] * w;
    r += im.d[p] * al / 255;
    g += im.d[p + 1] * al / 255;
    b += im.d[p + 2] * al / 255;
    a += al;
  }
  o[0] = r;
  o[1] = g;
  o[2] = b;
  o[3] = a;
  return o;
}
// src 疊到 dst 上（src-over），M 為 dst 像素 → src 像素的 2x3 矩陣 [a,b,c,d,e,f]：sx=a*x+c*y+e, sy=b*x+d*y+f；ss 為超取樣
export function drawAffine(dst, src, m, { ss = 2, alpha = 1, box } = {}) {
  const o = [0, 0, 0, 0];
  const [x0, y0, x1, y1] = box ?? [0, 0, dst.w, dst.h];
  for (let y = Math.max(0, y0 | 0); y < Math.min(dst.h, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(dst.w, x1); x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
      const px = x + (i + 0.5) / ss, py = y + (j + 0.5) / ss;
      const sx = m[0] * px + m[2] * py + m[4] - 0.5, sy = m[1] * px + m[3] * py + m[5] - 0.5;
      if (sx < -1 || sy < -1 || sx > src.w || sy > src.h) continue;
      sample(src, sx, sy, o);
      r += o[0];
      g += o[1];
      b += o[2];
      a += o[3];
    }
    const n = ss * ss;
    r = r / n * alpha;
    g = g / n * alpha;
    b = b / n * alpha;
    a = a / n * alpha;
    if (a <= 0) continue;
    const p = (y * dst.w + x) * 4, da = dst.d[p + 3] / 255, sa = a / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) continue;
    dst.d[p] = (r + dst.d[p] * da * (1 - sa)) / oa;
    dst.d[p + 1] = (g + dst.d[p + 1] * da * (1 - sa)) / oa;
    dst.d[p + 2] = (b + dst.d[p + 2] * da * (1 - sa)) / oa;
    dst.d[p + 3] = oa * 255;
  }
  return dst;
}
export function flatten(im, [r, g, b] = [124, 138, 166]) {
  const o = clone(im);
  for (let i = 0; i < o.d.length; i += 4) {
    const a = o.d[i + 3] / 255;
    o.d[i] = o.d[i] * a + r * (1 - a);
    o.d[i + 1] = o.d[i + 1] * a + g * (1 - a);
    o.d[i + 2] = o.d[i + 2] * a + b * (1 - a);
    o.d[i + 3] = 255;
  }
  return o;
}
