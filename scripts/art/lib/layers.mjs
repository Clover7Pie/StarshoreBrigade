// 通用切法：衣服資料寫了 layers 就走這裡，不套千鳥的切線。每一層圈出它在母圖上露出來的範圍，由前往後寫：
//   看得到的地方用母圖原圖；被前面的層擋住的地方用零件圖補；其他地方是空的。
// 所以組裝起來和母圖幾乎一樣，擺動時後面也不會破洞。
import { main1, over, placeParts, splitLegs } from './cut.mjs';
import { alphaMask, dilate, map, polyMask, ss } from './geo.mjs';
import { clone, make } from './img.mjs';

const masked = (im, m) => { const o = clone(im); for (let i = 0; i < im.w * im.h; i++) o.d[i * 4 + 3] = im.d[i * 4 + 3] * m[i]; return o; };
const most = (a, b) => map(a.length, (i) => Math.max(a[i], b[i]));

/** 零件圖上把肩膀的斷面畫成一圈橢圓線；手臂抬起來會看到，所以塗成旁邊的布色。c 中心、r 半徑、from 取色的範圍 [x, y, 寬, 高]。 */
function plain(im, { c, r, from: [fx, fy, fw, fh] }) {
  let q = [0, 0, 0], k = 0;
  for (let y = fy; y < fy + fh; y++) for (let x = fx; x < fx + fw; x++) { const p = (y * im.w + x) * 4; if (im.d[p + 3] > 200) { q = q.map((e, j) => e + im.d[p + j]); k++; } }
  if (!k) throw Error(`plain 的 from ${[fx, fy, fw, fh]} 那裡沒有布可以取色`);
  for (let y = Math.floor(c[1] - r[1]); y < c[1] + r[1]; y++) for (let x = Math.floor(c[0] - r[0]); x < c[0] + r[0]; x++) {
    const p = (y * im.w + x) * 4, e = (1 - ss(.82, 1, Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1]))) * ss(-12, 6, x - c[0]); // 外側的輪廓線要留著
    for (let j = 0; j < 3; j++) im.d[p + j] = im.d[p + j] * (1 - e) + q[j] / k * e;
  }
}

/** 切一套衣服。回傳 { 層名: 母圖大小的圖 }。欄位說明在 art/characters/README.md。 */
export function cutLayers(M, B, O, T, rig) {
  const S = T.size, [W, H] = S, N = W * H, P = placeParts(B, O, T), A = alphaMask(M), out = {};
  for (const { part, ...rest } of O.plain ?? []) plain(P[part], rest);
  let taken = new Float32Array(N);
  for (const { slot, region, parts = [], art, inside, loose, spread = 3 } of O.layers) {
    const own = region ? region.map((line) => polyMask(S, line, { grow: .6 })).reduce(most) : dilate(alphaMask(P[parts[0]]), W, H, spread);
    if (slot) {
      const stack = make(W, H), hidden = dilate(taken, W, H, 1);
      for (const item of parts) { const [name, line] = Array.isArray(item) ? item : [item]; over(stack, P[name], line && polyMask(S, line, { feather: 8 })); }
      // art 是 part：整件都用零件圖（吊飾、工具、衣襬），本來就完整，不必拼。
      let im = art === 'part' ? stack : over(masked(stack, map(N, (i) => hidden[i] * A[i])), masked(M, map(N, (i) => own[i] * (1 - taken[i]))));
      if (inside) im = masked(im, polyMask(S, inside, { feather: 2 }));
      if (!loose) im = main1(im);
      if (slot === 'body') Object.assign(out, splitLegs(im, T, rig?.hipLine)); else out[slot] = im;
    }
    taken = most(taken, own);
  }
  return out;
}
