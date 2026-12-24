// 把「改圖」配準到原圖：量每個區塊差幾像素、解出仿射、重新取樣。生圖工具改圖後常整體偏移或縮放零點幾像素。
import { make, sample } from '../../../../scripts/art/lib/img.mjs';

const gray = (im) => {
  const out = new Float32Array(im.w * im.h);
  for (let i = 0; i < out.length; i++) {
    const a = im.d[i * 4 + 3] / 255;
    out[i] = (im.d[i * 4] * .3 + im.d[i * 4 + 1] * .59 + im.d[i * 4 + 2] * .11) * a + 110 * (1 - a);
  }
  return out;
};

/** 每個區塊在 B 裡的位移（次像素）。skip(x, y) 為真的地方不量，例如被改掉的劍和手。 */
export function measure(A, B, { size = 24, reach = 7, skip = () => false } = {}) {
  const a = gray(A), b = gray(B), out = [], n = size * size, w = Math.min(A.w, B.w), h = Math.min(A.h, B.h);
  for (let y = reach + 1; y + size + reach < h; y += size) for (let x = reach + 1; x + size + reach < w; x += size) {
    if (skip(x + size / 2, y + size / 2)) continue;
    let gx = 0, gy = 0, gxy = 0, mean = 0;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const p = (y + j) * A.w + x + i, dx = a[p + 1] - a[p - 1], dy = a[p + A.w] - a[p - A.w];
      gx += dx * dx; gy += dy * dy; gxy += dx * dy; mean += a[p];
    }
    gx /= n; gy /= n; gxy /= n; mean /= n;
    // 兩個方向都要有紋理，否則沿著邊滑動也看不出來。
    if ((gx + gy) / 2 - Math.sqrt(((gx - gy) / 2) ** 2 + gxy * gxy) < 120) continue;
    const cost = (sx, sy) => {
      let other = 0, sum = 0;
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) other += b[(y + j + sy) * B.w + x + i + sx];
      other /= n;
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const e = a[(y + j) * A.w + x + i] - mean - b[(y + j + sy) * B.w + x + i + sx] + other; sum += e * e; }
      return sum / n;
    };
    let best = Infinity, bx = 0, by = 0;
    for (let sy = -reach; sy <= reach; sy++) for (let sx = -reach; sx <= reach; sx++) { const c = cost(sx, sy); if (c < best) { best = c; bx = sx; by = sy; } }
    if (Math.abs(bx) === reach || Math.abs(by) === reach) continue;
    const sub = (m, z, p) => { const d = m - 2 * z + p; return d > 0 ? Math.max(-.5, Math.min(.5, (m - p) / (2 * d))) : 0; };
    out.push({ x: x + size / 2, y: y + size / 2, dx: bx + sub(cost(bx - 1, by), best, cost(bx + 1, by)), dy: by + sub(cost(bx, by - 1), best, cost(bx, by + 1)) });
  }
  return out;
}

/** 偏差的中位數與第 95 百分位，像素。 */
export function spread(spots) {
  const far = spots.map(({ dx, dy }) => Math.hypot(dx, dy)).sort((a, b) => a - b), at = (t) => +(far[Math.min(far.length - 1, Math.floor(far.length * t))] ?? 0).toFixed(2);
  return { blocks: far.length, middle: at(.5), most: at(.95) };
}

function solve(spots, value) {
  const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (const spot of spots) { const row = [spot.x, spot.y, 1], v = value(spot); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i][j] += row[i] * row[j]; m[i][3] += row[i] * v; } }
  for (let i = 0; i < 3; i++) {
    let k = i;
    for (let j = i + 1; j < 3; j++) if (Math.abs(m[j][i]) > Math.abs(m[k][i])) k = j;
    [m[i], m[k]] = [m[k], m[i]];
    for (let j = 0; j < 3; j++) if (j !== i) { const g = m[j][i] / m[i][i]; for (let c = i; c < 4; c++) m[j][c] -= g * m[i][c]; }
  }
  return m.map((row, i) => row[3] / row[i]);
}

/** 解出 A 座標 → B 座標的仿射，反覆剔除對不上的區塊。 */
export function fit(spots) {
  let use = spots, m;
  for (let turn = 0; turn < 6; turn++) {
    const x = solve(use, (p) => p.x + p.dx), y = solve(use, (p) => p.y + p.dy);
    m = [x[0], y[0], x[1], y[1], x[2], y[2]];
    const miss = (p) => Math.hypot(m[0] * p.x + m[2] * p.y + m[4] - p.x - p.dx, m[1] * p.x + m[3] * p.y + m[5] - p.y - p.dy);
    const sorted = use.map(miss).sort((a, b) => a - b), limit = Math.max(.35, sorted[sorted.length >> 1] * 3);
    use = spots.filter((p) => miss(p) <= limit);
  }
  return m;
}

/** 把 B 重新取樣到 A 的座標。 */
export function warp(B, m, w, h) {
  const out = make(w, h), q = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    sample(B, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], q);
    const p = (y * w + x) * 4, a = q[3] / 255;
    if (a > 0) out.d.set([q[0] / a, q[1] / a, q[2] / a, q[3]], p);
  }
  return out;
}

export function align(A, B, skip) {
  const before = measure(A, B, { skip }), out = warp(B, fit(before), A.w, A.h);
  return { im: out, before: spread(before), after: spread(measure(A, out, { skip })) };
}
