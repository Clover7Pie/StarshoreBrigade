// 自動對位：找出一組「寬縮放 s、長縮放 l、旋轉 r、中心 x,y」，讓零件疊在母圖上時顏色吻合的像素最多（被遮住的部分自然不計分）
export function half(im) {
  const w = im.w >> 1, h = im.h >> 1, o = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const p = ((y * 2 + j) * im.w + x * 2 + i) * 4, al = im.d[p + 3];
      r += im.d[p] * al;
      g += im.d[p + 1] * al;
      b += im.d[p + 2] * al;
      a += al;
    }
    const q = (y * w + x) * 4;
    if (a) { o.d[q] = r / a; o.d[q + 1] = g / a; o.d[q + 2] = b / a; }
    o.d[q + 3] = a / 4;
  }
  return o;
}
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const DEG = Math.PI / 180;
// part：已裁好的零件；target：母圖；init：{x,y,r(度),s,l}；range：各項可搜尋的範圍（s、l 為比例，r 為度，t 為像素）
export function register(part, target, init, { range = {}, levels = [3, 2, 1, 0], iters = [3200, 1300, 700, 360], samples = 1600, sigma = [46, 38, 30, 26], mask, outside = 0.25, seed = 7 } = {}) {
  const S = { s: 0.12, l: 0.12, r: 10, t: 30, ...range };
  const P = [part], T = [target];
  for (let l = 1; l <= Math.max(...levels); l++) { P.push(half(P[l - 1])); T.push(half(T[l - 1])); }
  const R = rng(seed), g = () => R() + R() - 1;
  const cx = part.w / 2, cy = part.h / 2;
  let best = { ...init, l: init.l ?? init.s, score: -9 };
  const I = { ...best };
  const lim = (v, c, f) => Math.min(c * (1 + f), Math.max(c * (1 - f), v)), lin = (v, c, f) => Math.min(c + f, Math.max(c - f, v));
  levels.forEach((L, li) => {
    const p = P[L], t = T[L], k = 1 / (1 << L), pts = [];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const i = (y * p.w + x) * 4;
      if (p.d[i + 3] > 200 && (!mask || mask((x + 0.5) / k, (y + 0.5) / k))) pts.push([x + 0.5 - cx * k, y + 0.5 - cy * k, p.d[i], p.d[i + 1], p.d[i + 2]]);
    }
    const Q = pts.length > samples ? Array.from({ length: samples }, () => pts[Math.floor(R() * pts.length)]) : pts, sg = 1 / (2 * sigma[li] * sigma[li]);
    const score = (q) => {
      const c = Math.cos(q.r * DEG), s = Math.sin(q.r * DEG);
      let v = 0;
      for (const a of Q) {
        const dx = a[0] * q.s, dy = a[1] * q.l;
        const x = Math.floor(q.x * k + dx * c - dy * s), y = Math.floor(q.y * k + dx * s + dy * c);
        if (x < 0 || y < 0 || x >= t.w || y >= t.h) { v -= outside; continue; }
        const i = (y * t.w + x) * 4;
        if (t.d[i + 3] < 128) { v -= outside; continue; }
        const r = t.d[i] - a[2], gg = t.d[i + 1] - a[3], b = t.d[i + 2] - a[4];
        v += Math.exp(-(r * r + gg * gg + b * b) * sg);
      }
      return v / Q.length;
    };
    best.score = score(best);
    const n = iters[li], f0 = 0.5 ** li;
    for (let i = 0; i < n; i++) {
      const wide = li === 0 && i < n * 0.6, f = wide ? 1 : f0 * (0.05 + 0.6 * (1 - i / n)), o = wide ? I : best;
      const q = { s: lim(o.s * (1 + g() * S.s * f), I.s, S.s), l: lim(o.l * (1 + g() * S.l * f), I.l, S.l), r: lin(o.r + g() * S.r * f, I.r, S.r), x: lin(o.x + g() * S.t * f, I.x, S.t), y: lin(o.y + g() * S.t * f, I.y, S.t) };
      q.score = score(q);
      if (q.score > best.score) best = q;
    }
  } );
  return best;
}
// 畫到母圖座標用的反矩陣（母圖像素 → 零件像素）
export function inverse(q, w, h) {
  const c = Math.cos(q.r * DEG), s = Math.sin(q.r * DEG), l = q.l ?? q.s;
  return [c / q.s, -s / l, s / q.s, c / l, w / 2 - (q.x * c + q.y * s) / q.s, h / 2 - (-q.x * s + q.y * c) / l];
}
