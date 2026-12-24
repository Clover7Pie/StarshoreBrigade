// 幾何小工具：多邊形遮罩（帶羽化）、三點仿射、遮罩運算。遮罩是整張母圖大小的 Float32Array（0..1）
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function sd(P, x, y) {
  let d = 1e9, c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const h = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    const q = (wx - ex * h) ** 2 + (wy - ey * h) ** 2;
    if (q < d) d = q;
    if ((by > y) !== (ay > y) && x < ((ax - bx) * (y - by)) / (ay - by) + bx) c = !c;
  }
  d = Math.sqrt(d);
  return c ? d : -d;
}
// grow：往外擴（正）或往內縮（負）幾個像素；feather：邊緣過渡寬度
export function polyMask([W, H], P, { feather = 1.4, grow = 0 } = {}) {
  const m = new Float32Array(W * H);
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), pad = Math.abs(grow) + feather + 1;
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), x1 = Math.min(W, Math.ceil(Math.max(...xs) + pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) - pad)), y1 = Math.min(H, Math.ceil(Math.max(...ys) + pad));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const d = sd(P, x + 0.5, y + 0.5) + grow;
    if (d > -feather) m[y * W + x] = ss(-feather / 2, feather / 2, d);
  }
  return m;
}
export const alphaMask = (im) => { const m = new Float32Array(im.w * im.h); for (let i = 0; i < m.length; i++) m[i] = im.d[i * 4 + 3] / 255; return m; };
export const map = (n, f) => { const m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = f(i); return m; };
// 往外擴張 r 像素（方形近似，兩次一維最大值）
export function dilate(m, W, H, r) {
  const a = new Float32Array(m.length), b = new Float32Array(m.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let k = Math.max(0, x - r); k <= Math.min(W - 1, x + r); k++) { const q = m[y * W + k]; if (q > v) v = q; }
    a[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r); k++) { const q = a[k * W + x]; if (q > v) v = q; }
    b[y * W + x] = v;
  }
  return b;
}
// 三點仿射：把來源三點對到目標三點，回傳「目標像素 → 來源像素」矩陣 [a,b,c,d,e,f]
export function affine3(src, dst) {
  const [p, q, r] = dst, [P, Q, R] = src;
  const ux = q[0] - p[0], uy = q[1] - p[1], vx = r[0] - p[0], vy = r[1] - p[1], D = ux * vy - uy * vx;
  const Ux = Q[0] - P[0], Uy = Q[1] - P[1], Vx = R[0] - P[0], Vy = R[1] - P[1];
  const a = (Ux * vy - Vx * uy) / D, c = (Vx * ux - Ux * vx) / D, b = (Uy * vy - Vy * uy) / D, d = (Vy * ux - Uy * vx) / D;
  return [a, b, c, d, P[0] - a * p[0] - c * p[1], P[1] - b * p[0] - d * p[1]];
}
