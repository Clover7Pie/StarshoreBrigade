// 把母圖和零件圖切成一層一層的小人零件。看得到的地方用母圖原圖，被擋住的地方才用零件圖補，
// 所以組裝起來和母圖幾乎一樣。這裡只管切；讀檔、檢查、打包在 ../puppet.mjs。
import { sharedRig } from '../../../src/game/puppet/rig.ts';
import { bleedColor } from './clean.mjs';
import { affine3, alphaMask, dilate, map, polyMask, sd, ss } from './geo.mjs';
import { clone, components, crop, drawAffine, make, sample } from './img.mjs';
import { inverse, register } from './register.mjs';

const { hipLine } = sharedRig;
/** 看得到內裡的開口，由好幾小塊組成，其他零件只留最大的一塊。 */
const openings = ['collarB', 'cuffB', 'guardB'];
export const over = (dst, src, m) => {
  for (let i = 0; i < dst.w * dst.h; i++) {
    const p = i * 4, sa = src.d[p + 3] / 255 * (m ? m[i] : 1);
    if (sa <= 0) continue;
    const da = dst.d[p + 3] / 255, oa = sa + da * (1 - sa);
    for (let c = 0; c < 3; c++) dst.d[p + c] = (src.d[p + c] * sa + dst.d[p + c] * da * (1 - sa)) / oa;
    dst.d[p + 3] = oa * 255;
  }
  return dst;
};
/** 只留最大的一塊。 */
export const main1 = (im) => {
  const c = components(im, 24), id = c.list[0]?.id;
  for (let i = 0; i < im.w * im.h; i++) if (c.L[i] !== id) im.d[i * 4 + 3] = 0;
  return im;
};
const masked = (im, m) => { const o = clone(im); for (let i = 0; i < im.w * im.h; i++) o.d[i * 4 + 3] = im.d[i * 4 + 3] * m[i]; return o; };

/** 零件圖：按樣板位置認出每個零件。必要的零件找不到就寫進 missing。 */
export function findParts(sheet, template, missing = []) {
  const list = components(sheet, 40).list.filter((q) => q.n > 1500), out = {}, used = new Set();
  for (const [k, t] of Object.entries(template.parts)) {
    let best = null, bd = 60;
    for (const q of list) {
      if (used.has(q.id) || q.n < (t.min ?? 0)) continue;
      const d = Math.hypot((q.x0 + q.x1) / 2 - t.at[0], (q.y0 + q.y1) / 2 - t.at[1]);
      if (d < bd) { bd = d; best = q; }
    }
    if (!best) { if (!t.optional) missing.push(`「${k}」${t.what ? `（${t.what}）` : ''}，應該在 ${t.at.join(',')} 附近`); continue; }
    used.add(best.id);
    out[k] = [best.x0 - 2, best.y0 - 2, best.x1 - best.x0 + 5, best.y1 - best.y0 + 5];
  }
  return out;
}

/** 自動對位：每個零件要怎麼縮放、旋轉、平移才會和母圖重合。回傳 { fit, score }。 */
export function fitParts(mother, sheet, template, known = {}) {
  const boxes = findParts(sheet, template), fit = { ...known }, score = {};
  for (const [k, b] of Object.entries(boxes)) {
    const t = template.parts[k];
    if (t.unused) continue;
    if (t.auto === false) { fit[k] ??= t.fit; continue; }
    const [x, y, r, s, l] = t.fit;
    const q = register(crop(sheet, ...b), mother, { x, y, r, s, l }, { range: { s: 0.08, l: 0.08, r: 6, t: 25, ...t.range } });
    fit[k] = [q.x, q.y, q.r, q.s, q.l].map((v) => +v.toFixed(3));
    score[k] = +q.score.toFixed(2);
  }
  return { fit, score };
}

/** 把每個零件照對位值擺到母圖上的位置。回傳 { 零件名: 母圖大小的圖 }。 */
export function placeParts(B, O, T, boxes = findParts(B, T)) {
  const [MW, MH] = T.size, place = (k) => {
    const im = make(MW, MH);
    if (!boxes[k] || !O.fit?.[k]) return im;
    const p = crop(B, ...boxes[k]), [x, y, r, s, l] = O.fit[k], R = Math.hypot(p.w * s, p.h * l) / 2 + 3;
    return drawAffine(im, p, inverse({ x, y, r, s, l }, p.w, p.h), { ss: 2, box: [x - R, y - R, x + R, y + R] });
  };
  return Object.fromEntries(Object.keys(T.parts).filter((k) => !T.parts[k].unused).map((k) => [k, place(k)]));
}

/** 遠側腿另外出一層（畫在後面）。line 是這位角色的髖部分界，沒寫就用共用的；兩層在髖部重疊一段，像素和權重都一樣，所以看不出接縫。 */
export function splitLegs(skin, T, line = hipLine) {
  const [MW, MH] = T.size, N = MW * MH, S = [MW, MH], [c0, f0] = line.far, sp = line.split, nl = Math.hypot(f0[0] - c0[0], f0[1] - c0[1]), nx = -(f0[1] - c0[1]) / nl, ny = (f0[0] - c0[0]) / nl;
  const farSide = polyMask(S, [...sp, [1000, 1342], [1000, 600], [f0[0], 640], [sp[0][0] + 6, 690]], { feather: 1 });
  const dF = (i) => ((i % MW) - c0[0]) * nx + (((i / MW) | 0) - c0[1]) * ny;
  return { legF: masked(skin, map(N, (i) => (dF(i) > -26 ? farSide[i] : 0))), body: masked(skin, map(N, (i) => 1 - (dF(i) > 0 ? farSide[i] : 0) * ss(0, 30, dF(i)))) };
}

/** 切一套衣服。回傳 { 層名: 母圖大小的圖 }。 */
export function cutOutfit(M, B, O, T) {
  const [MW, MH] = T.size, N = MW * MH, S = [MW, MH];
  const L = { ...T.lines, ...O.cuts }, rev = (a) => [...a].reverse(), boxes = findParts(B, T);
  const P = placeParts(B, O, T, boxes), A = alphaMask(M);
  // 各部位在母圖上露出來的範圍
  const sleeve = polyMask(S, [...L.armhole, [586, 470], [572, 505], [540, 552], [500, 610], [462, 662], [436, 690], [418, 684], ...rev(L.cuffN), [349, 643], [330, 610], [380, 530], [440, 470], [480, 440], [500, 418], [516, 406], [521, 405.5], [532, 398.5], [537.5, 379], [544, 364.5], [551, 358.5]], { grow: 1.6 });
  const armF = polyMask(S, [...L.jacketR, [778, 496], [800, 530], [830, 570], [868, 632], [900, 676], [923, 684], ...L.guardF, [974, 652], [992, 640], [985, 600], [950, 560], [905, 480], [860, 430], [820, 385], [790, 360], [772, 362], [762, 380]], { grow: -1 });
  const wrap = polyMask(S, L.wrap, { grow: 0.6 }), tail1 = polyMask(S, T.tail1, { feather: 2 }), tail2 = polyMask(S, T.tail2, { feather: 2 });
  const stub = polyMask(S, [[588, 634], [613, 647.5], [628, 640], [664, 580], [622, 556], [584, 610]], { feather: 2 }), bagA = alphaMask(P.bag), bag = map(N, (i) => bagA[i] * (1 - stub[i]));
  const coat = {};
  for (const k of ['coatN', 'coatF']) if (boxes[k]) coat[k] = L[k] ? map(N, ((p) => (i) => p[i] * A[i])(polyMask(S, L[k], { grow: 0.5 }))) : alphaMask(P[k]);
  // 身體：領口上緣到鞋底；左腰沿 waistL 切開背後的背帶
  const region = polyMask(S, [...L.collar, ...T.bodyRegion], { grow: 1 }), strapSide = polyMask(S, [...L.waistL, [560, 610], [520, 560], [540, 480]], { grow: -1.2 }), jaw = polyMask(S, T.jaw, { grow: 1.5 });
  const wide = (m, r) => dilate(m, MW, MH, r);
  const wS = wide(sleeve, 1), wW = wide(wrap, 1), wB = wide(bag, 4), wC = wide(map(N, (i) => Math.max(coat.coatN?.[i] ?? 0, coat.coatF?.[i] ?? 0)), L.coatN ? 1 : 5), wJ = wide(jaw, 1);
  const hidden = map(N, (i) => Math.max(wS[i], wW[i], wB[i], wC[i], wJ[i]));
  // 被前面的東西擋住
  // 補洞用的底圖：零件圖疊好，肩膀的橢圓斷面塗成同一塊布
  const fill = make(MW, MH);
  {
    const { c, r } = T.stump, im = P.torso;
    let q = [0, 0, 0], k = 0;
    for (let y = c[1] - 2; y < c[1] + 34; y++) for (let x = Math.round(c[0] + r[0]); x < c[0] + r[0] + 9; x++) {
      const p = (y * MW + x) * 4;
      if (im.d[p + 3] > 200) { q = q.map((e, j) => e + im.d[p + j]); k++; }
    }
    for (let y = c[1] - r[1] - 4; k && y < c[1] + r[1] + 4; y++) {
      const v = (y - c[1]) / r[1], half = r[0] * Math.sqrt(Math.max(0.02, 1 - v * v));
      for (let x = Math.floor(c[0] - half - 4); x < c[0] + half + 7; x++) {
        const p = (y * MW + x) * 4;
        const e = ss(0, 6, c[0] + half + 7 - x);
        if (im.d[p + 3] < 10) continue;
        for (let j = 0; j < 3; j++) im.d[p + j] = im.d[p + j] * (1 - e) + q[j] / k * e;
      }
    }
  }
  const fadeP = map(N, (i) => 1 - ss(728, 750, (i / MW) | 0));
  for (const [k, m] of [['legF'], ['legN'], ['torso'], ['pelvis', fadeP]]) over(fill, P[k], m);
  {
    const H = T.hipOuter, src = clone(fill);
    for (let y = H[0][1]; y < H[H.length - 1][1]; y++) {
      let j = 0;
      while (j < H.length - 2 && H[j + 1][1] < y) j++;
      const xt = H[j][0] + (H[j + 1][0] - H[j][0]) * (y - H[j][1]) / (H[j + 1][1] - H[j][1]);
      let xl = 0;
      while (xl < 760 && src.d[(y * MW + xl) * 4 + 3] < 128) xl++;
      if (xl >= 760) continue;
      for (let x = 440; x < xt + 110 && x < 720; x++) {
        const u = Math.round(x + (xl - xt) * (1 - ss(20, 100, x - xt))), a = (y * MW + x) * 4, b = (y * MW + u) * 4;
        for (let c = 0; c < 4; c++) fill.d[a + c] = src.d[b + c];
      }
    }
  }
  const bodyVis = map(N, (i) => region[i] * (1 - hidden[i]) * (1 - armF[i]) * (1 - strapSide[i])), bodyHid = map(N, (i) => region[i] * hidden[i] * A[i] * (1 - strapSide[i]));
  const skin = over(masked(fill, bodyHid), masked(M, bodyVis));
  // 整個身體是一張連續的皮
  {
    // 腰側的細線（母圖袖子描邊的殘留）比布薄得多，用「先縮再放」去掉
    const m = alphaMask(skin), e = dilate(map(N, (i) => 1 - m[i]), MW, MH, 3), o = dilate(map(N, (i) => 1 - e[i]), MW, MH, 4);
    for (let y = 440; y < 630; y++) for (let x = 740; x < 850; x++) { const i = y * MW + x; skin.d[i * 4 + 3] *= ss(0.2, 0.6, o[i]); }
  }
  const { legF, body } = splitLegs(skin, T);
  // 開口的內裡（袖口、護臂、領口）
  const open = (k) => {
    const im = make(MW, MH), src = O.open?.[k];
    if (!src) throw new Error(`open 缺「${k}」的三個點，開口會看穿`);
    const to = T.openTo[k], xs = to.map((p) => p[0]), ys = to.map((p) => p[1]);
    return drawAffine(im, B, affine3(src, to), { ss: 2, box: [Math.min(...xs) - 14, Math.min(...ys) - 24, Math.max(...xs) + 14, Math.max(...ys) + 24] });
  };
  const half = (im, k, sgn) => {
    const [a, b] = T.openTo[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = -(b[1] - a[1]) / l, uy = (b[0] - a[0]) / l;
    return masked(im, map(N, (i) => ss(-1, 1, sgn * (((i % MW) - a[0]) * ux + (((i / MW) | 0) - a[1]) * uy) + 9)));
  };
  const out = {};
  const put = (k, im) => { out[k] = openings.includes(k) ? im : main1(im); };
  const bv = wide(bodyVis, 1), shut = (i) => Math.max(bv[i], wW[i]) * A[i];
  put('body', body);
  put('legF', legF);
  put('wrap', masked(M, wrap));
  put('tail1', masked(M, tail1));
  put('tail2', masked(M, tail2));
  put('bag', masked(P.bag, map(N, (i) => 1 - stub[i])));
  put('sleeveN', masked(M, map(N, (i) => sleeve[i] * (1 - wW[i]))));
  put('armF', over(masked(over(clone(P.sleeveF), P.guardF), map(N, (i) => shut(i))), masked(M, map(N, (i) => armF[i] * (1 - wW[i])))));
  if (coat.coatN && L.coatN) {
    // 近側下擺被包包擋住的那塊：沿切線的左緣重畫描邊，裡面用下擺本身的布色補滿
    const src = clone(P.coatN), D = P.coatN.d, inn = map(N, (i) => coat.coatN[i] > 0.5 ? 1 : 0);
    for (let y = 640; y < 800; y++) {
      let xt = 0;
      while (xt < 700 && !inn[y * MW + xt]) xt++;
      if (xt >= 700) continue;
      const sy = Math.max(y, 736);
      let xl = 0;
      while (xl < 700 && src.d[(sy * MW + xl) * 4 + 3] < 128) xl++;
      if (xl >= 700) continue;
      for (let x = xt - 1; x < 700; x++) {
        const a = (y * MW + x) * 4, b = (sy * MW + xl + Math.min(14, x - xt)) * 4;
        for (let c = 0; c < 4; c++) D[a + c] = src.d[b + c];
      }
    }
  }
  for (const k of Object.keys(coat)) put(k, over(masked(P[k], map(N, (i) => wB[i] * A[i])), masked(M, map(N, (i) => coat[k][i] * (1 - wB[i])))));
  put('collarB', masked(open('collar'), polyMask(S, [[593, 283], [640, 268], [700, 268], [757, 304], [755, 318], [690, 324], [672, 324], [597, 302]], { feather: 2 })));
  put('cuffB', half(open('cuffN'), 'cuffN', 1));
  put('guardB', half(open('guardF'), 'guardF', 1));
  {
    // 背後的背帶：上端往身體底下延伸一段，免得轉腰時露出斷口
    const q = polyMask(S, [[634, 498], [634, 560], [602, 596], [594, 614], [536, 614], [556, 580], [590, 534], [604, 510], [612, 498]]), v = map(N, (i) => q[i] * strapSide[i]);
    const im = masked(M, v);
    bleedColor(im, 200, 18);
    const near = dilate(v, MW, MH, 16), qx = polyMask(S, [[590, 540], [612, 490], [660, 490], [640, 560], [606, 600]]);
    for (let i = 0; i < N; i++) im.d[i * 4 + 3] = Math.max(im.d[i * 4 + 3], 255 * ss(0.2, 0.8, near[i]) * qx[i] * bodyVis[i]);
    put('strapB', im);
  }
  return out;
}

// ── 頭、手、劍（每位角色、每把劍只做一次） ──
const toMother = ([cx, cy, r, s, l = s], w, h) => {
  const c = Math.cos(r * Math.PI / 180), q = Math.sin(r * Math.PI / 180);
  return [c * s, q * s, -q * l, c * l, cx - c * s * w / 2 + q * l * h / 2, cy - q * s * w / 2 - c * l * h / 2];
};
const toLocal = (o, dir, s) => {
  const c = Math.cos(-dir * Math.PI / 180) * s, q = Math.sin(-dir * Math.PI / 180) * s;
  return [c, q, -q, c, -c * o[0] + q * o[1], -q * o[0] - c * o[1]];
};

/** 切頭和手。sheet(檔名) 讀圖。回傳 [{ slot, variant, im, map, grid, strip }]。 */
export function cutHead(C, sheet) {
  const out = [], base = sheet(C.sheet);
  const put = (slot, variant, im, map, grid, more) => out.push({ slot, ...variant ? { variant } : {}, im, map, grid, ...more });
  const F = C.face, b0 = F.boxes.normal, m = toMother(F.fit, b0[2], b0[3]), nk = F.neck.map(([x, y]) => [x - b0[0], y - b0[1]]), fs = [b0[2], b0[3]];
  const nOut = polyMask(fs, nk, { grow: 0.8 }), nIn = polyMask(fs, nk, { grow: -2.2 });
  // tone：臉的膚色和母圖有一點差時，紅綠藍各乘多少（量母圖和組裝圖同一點的顏色算出來）
  // 半閉眼由程式做：把平常的眼睛往下眼瞼壓扁一半。每位角色只要填兩隻眼睛（含睫毛）的位置，不用另外畫
  const faces = Object.fromEntries(Object.entries(F.boxes).map(([k, b]) => [k, crop(base, ...b)]));
  // 只換五官：其他表情的輪廓、耳朵和皮膚一律用一般臉的，換表情時頭才不會跳。only 是一般臉上五官的範圍
  const spot = (line) => polyMask(fs, line.map(([x, y]) => [x - b0[0], y - b0[1]]), { feather: 6 });
  /** 把另一張臉的五官貼到一般臉上。m 是一般臉像素 → 那張臉像素。 */
  const patch = (im, m, only) => over(clone(faces.normal), drawAffine(make(...fs), im, m, { ss: 2 }), spot(only));
  if (F.only) for (const k of Object.keys(F.boxes)) if (k !== 'normal') faces[k] = patch(faces[k], [1, 0, 0, 1, 0, 0], F.only);
  // 後來補畫在別張圖上的表情，自己帶對位值 [中心x, 中心y, 旋轉度, 縮放]（一般臉的座標）
  for (const [k, { sheet: from, box, fit: [x, y, r, s, l = s], only }] of Object.entries(F.more ?? {})) faces[k] = patch(crop(sheet(from), ...box), inverse({ x: x - b0[0], y: y - b0[1], r, s, l }, box[2], box[3]), only);
  {
    const N = faces.normal, H = make(b0[2], b0[3]), ct = Math.cos(F.eyes.tilt * Math.PI / 180), st = Math.sin(F.eyes.tilt * Math.PI / 180), o = [0, 0, 0, 0];
    for (let y = 0; y < b0[3]; y++) for (let x = 0; x < b0[2]; x++) {
      let d = 0;
      for (const [cx, cy, rx, ry] of F.eyes.list) {
        const dx = x - (cx - b0[0]), dy = y - (cy - b0[1]), u = dx * ct + dy * st, v = -dx * st + dy * ct, top = -1.2 * ry;
        if (v > top && v < ry) d += ((v < 0 ? top + (v - top) * (0.2 / 1.2) : -ry + v * 2) - v) * (1 - ss(0.9, 1.1, Math.abs(u) / rx));
      }
      const i = (y * b0[2] + x) * 4;
      sample(N, x - d * st, y + d * ct, o);
      for (let c = 0; c < 3; c++) H.d[i + c] = o[3] > 1 ? o[c] * 255 / o[3] : N.d[i + c];
      H.d[i + 3] = o[3];
    }
    faces.half = H;
  }
  // 脖子是從同一張頭圖切的，要一起乘，不然下巴底下會有一道色差
  const toned = (im) => { if (F.tone) for (let i = 0; i < im.d.length; i++) if (i % 4 < 3) im.d[i] *= F.tone[i % 4]; return im; };
  Object.values(faces).forEach(toned);
  // keep：後髮要從頭的側面露出來時，光頭那一塊不留。沒寫就整顆頭都在
  const shown = F.keep && polyMask(fs, F.keep.map(([x, y]) => [x - b0[0], y - b0[1]]), { feather: 5 });
  for (const [k, im] of Object.entries(faces)) put('face', k, masked(im, map(b0[2] * b0[3], (i) => (1 - nOut[i]) * (shown ? shown[i] : 1))), m, 64);
  {
    const im = toned(crop(base, ...b0)), a = alphaMask(im), n = b0[2] * b0[3];
    const v = masked(im, nIn);
    bleedColor(v, 200, 30);
    const near = dilate(nIn, b0[2], b0[3], 26);
    for (let i = 0; i < n; i++) v.d[i * 4 + 3] = 255 * Math.max(nIn[i] * a[i], a[i] * ss(0.3, 0.7, near[i]) * ((i / b0[2] | 0) < 345 - b0[1] ? 1 : 0));
    put('neck', null, v, m, 16);
  }
  // sheet：這片頭髮畫在別張圖上時填。keep：前後兩片頭髮接起來會看到一圈邊時，只留這個範圍，soft 是邊緣淡出幾像素
  const lock = (h) => { const im = crop(h.sheet ? sheet(h.sheet) : base, ...h.box); return h.keep ? masked(im, polyMask([im.w, im.h], h.keep.map(([x, y]) => [x - h.box[0], y - h.box[1]]), { feather: h.soft ?? 1 })) : im; };
  for (const h of C.hair) put(h.slot, null, lock(h), toMother(h.fit, h.box[2], h.box[3]), 16);
  // 直直的一條（辮子）：鋪在同名的擺動鏈上
  for (const b of C.strips ?? []) put(b.slot, null, crop(base, ...b.box), null, 14, { strip: { top: 10, middle: b.box[2] / 2, along: b.along, across: b.across } });
  for (const [k, h] of Object.entries(C.hands)) {
    const whole = crop(sheet(h.sheet ?? C.sheet), ...h.box), n = whole.w * whole.h, at = toLocal([h.wrist[0] - h.box[0], h.wrist[1] - h.box[1]], h.dir, h.scale);
    // keep：圖上連著別的東西時，只留這個範圍
    const im = h.keep ? masked(whole, polyMask([whole.w, whole.h], h.keep.map(([x, y]) => [x - h.box[0], y - h.box[1]]), { grow: 0.6 })) : whole;
    if (k !== 'grip') { put('handF', k, im, at, 24); continue; }
    // 去掉當作劍柄的綠棒，和它露在手外面的描邊
    // clear：從握點往劍尖、往劍柄尾各多遠以外才清描邊，以及棒子的半徑。深色手套分不出皮膚，要自己填
    const [ahead, back, thick] = h.clear ?? [40, 38, 19], c = [h.at[0] - h.box[0], h.at[1] - h.box[1]], q = h.sword * Math.PI / 180, ux = Math.cos(q), uy = Math.sin(q);
    for (let i = 0; i < n; i++) {
      const p = i * 4, [r, g, b] = im.d.slice(p, p + 3), dx = (i % im.w) - c[0], dy = ((i / im.w) | 0) - c[1], t = dx * ux + dy * uy, v = Math.abs(-dx * uy + dy * ux);
      const green = g > r * 1.18 && g > b * 1.18, skin = !h.clear && r > 150 && r > g + 18;
      if (green || (v < thick && (t > ahead || t < -back) && !skin)) im.d[p + 3] = 0;
    }
    const { list, L } = components(im, 60);
    for (let i = 0; i < n; i++) if (L[i] !== list[0].id && im.d[i * 4 + 3] > 60) im.d[i * 4 + 3] = 0;
    // 整隻手墊在劍柄後面，四根手指另切一層壓在前面
    put('fingers', null, masked(im, polyMask([im.w, im.h], h.fingers.map(([x, y]) => [x - h.box[0], y - h.box[1]]), { grow: 0.8 })), at, 24);
    put('handN', null, im, at, 24);
  }
  // 握在手裡的道具（鐵鎚）：原點是握點，柄的方向朝右，跟著劍的骨頭走
  for (const [k, { sheet: from, box, grip, scale }] of Object.entries(C.props ?? {})) put('prop', k, crop(sheet(from), ...box), [scale, 0, 0, scale, (box[0] - grip[0]) * scale, (box[1] - grip[1]) * scale], 48);
  return out;
}

/** 握劍的手：手掌轉成朝右之後，手腕到握點的位移，以及劍和手掌的夾角。 */
export function gripOf({ wrist, at, dir, sword, scale }) {
  const c = Math.cos(-dir * Math.PI / 180) * scale, s = Math.sin(-dir * Math.PI / 180) * scale, dx = at[0] - wrist[0], dy = at[1] - wrist[1];
  return { at: [dx * c - dy * s, dx * s + dy * c].map((v) => +v.toFixed(3)), turn: +(sword - dir).toFixed(3) };
}

/** 每件道具敲到東西的那一點，離握點多遠、橫向多少。 */
export const toolsOf = (props) => Object.fromEntries(Object.entries(props).map(([k, { grip, tip, scale }]) => [k, [(tip[0] - grip[0]) * scale, (tip[1] - grip[1]) * scale].map((v) => +v.toFixed(3))]));

/** 頭的自動對位：臉和每片頭髮各找一組位置、角度、縮放，寫回 C。回傳分數。 */
export function fitHead(C, mother, sheet) {
  const base = sheet(C.sheet), score = {}, one = (name, box, [x, y, r, s, l = s], mask, from = base) => {
    const q = register(crop(from, ...box), mother, { x, y, r, s, l }, { range: { s: .1, l: .1, r: 4, t: 22 }, iters: [5200, 2600, 1300, 600], mask });
    score[name] = +q.score.toFixed(2);
    return [q.x, q.y, q.r, q.s, q.l].map((v) => +v.toFixed(3));
  };
  // 臉大半被頭髮蓋住，只拿五官來對
  const { only, boxes: { normal: [x0, y0] } } = C.face;
  C.face.fit = one('face', C.face.boxes.normal, C.face.fit, only && ((x, y) => sd(only, x + x0, y + y0) > 0));
  for (const h of C.hair) h.fit = one(h.slot, h.box, h.fit, undefined, h.sheet && sheet(h.sheet));
  return score;
}
