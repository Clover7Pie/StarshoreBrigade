// 立繪和劇情圖共用：多邊形遮罩、縮圖。
import { blur1, magick } from '../../scripts/art/lib/img.mjs';

/** 多邊形變成 0～1 的遮罩，邊緣柔化 soft 像素。 */
export function mask(w, h, polys, soft, [ox, oy] = [0, 0], grow = 0) {
  const m = new Float32Array(w * h);
  for (const poly of polys) for (let y = 0; y < h; y++) {
    const Y = y + oy + .5, cuts = [];
    poly.forEach(([x1, y1], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; if ((y1 <= Y) !== (y2 <= Y)) cuts.push(x1 + (Y - y1) / (y2 - y1) * (x2 - x1)); });
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.max(0, Math.ceil(cuts[i] - ox - .5)); x < Math.min(w, cuts[i + 1] - ox - .5); x++) m[y * w + x] = 1;
  }
  let out = m;
  if (grow) { const wide = blur1(m, w, h, grow); out = wide.map(v => v > .12 ? 1 : 0); }
  return soft ? blur1(out, w, h, soft) : out;
}

/** 等比縮小，寬高取 4 的倍數。 */
export function shrink(im, by) {
  const w = Math.round(im.w * by / 4) * 4, h = Math.round(im.h * w / im.w / 4) * 4;
  const raw = magick(['-size', `${im.w}x${im.h}`, '-depth', '8', 'rgba:-', '-filter', 'Lanczos', '-resize', `${w}x${h}!`, 'rgba:-'], Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength));
  return { w, h, d: new Uint8ClampedArray(raw) };
}
