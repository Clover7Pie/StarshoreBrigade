// 每一種圖層怎麼跟著骨架走。綁定時算好每個網格點屬於哪裡，之後每格只算位置。
import type { Drape } from './cloth';
import { type Chain, type Limb, mix, type Posture, rad, type Skeleton, smooth, type Spot, wrap } from './skeleton';
import type { LayerArt, LayerSpec, Point } from './types';

export interface Net { readonly x: Float32Array; readonly y: Float32Array; readonly uv: Float32Array; readonly quads: [number, number, number, number][] }
/** 這一格共用的東西：姿勢、衣物、髮尾晃了多少。 */
export interface Frame { readonly posture: Posture; readonly drape: Drape; readonly hair: number }
/** 第 i 個網格點現在在哪裡。 */
export type Mover = (frame: Frame, i: number, out: Spot) => void;

/** 只在有圖的格子鋪網格。貼圖座標上下顛倒，配合 three 預設的貼圖方向。 */
export function net({ rect: [rx, ry, rw, rh], at: [u, v, uw, vh], grid, cells, map }: LayerArt): Net {
  const known = new Map<number, number>(), x: number[] = [], y: number[] = [], uv: number[] = [], quads: Net['quads'] = [];
  const point = (i: number, j: number) => {
    const key = j * 4096 + i, old = known.get(key);
    if (old !== undefined) return old;
    const px = Math.min(rx + rw, Math.max(rx, i * grid)), py = Math.min(ry + rh, Math.max(ry, j * grid));
    known.set(key, x.length);
    x.push(map ? map[0] * px + map[2] * py + map[4] : px); y.push(map ? map[1] * px + map[3] * py + map[5] : py);
    uv.push(u + (px - rx) / rw * uw, 1 - v - (py - ry) / rh * vh);
    return x.length - 1;
  };
  for (const [j, from, to] of cells) for (let i = from; i <= to; i++) quads.push([point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)]);
  return { x: Float32Array.from(x), y: Float32Array.from(y), uv: Float32Array.from(uv), quads };
}
export const triangles = (quads: Net['quads']) => quads.flatMap(([a, b, c, d], i) => i & 1 ? [a, d, b, b, d, c] : [a, d, c, a, c, b]);

const each = (n: number, make: (i: number) => number) => Float32Array.from({ length: n }, (_, i) => make(i));
/** 疊在自己身上時，靠近末端的畫在上面。 */
const sorted = (net: Net, key: (i: number) => number) => net.quads.sort((a, b) => key(a[0]) - key(b[0]));

function torso(net: Net, { bind }: Skeleton): Mover {
  const up = net.y.map(y => bind.upness(y)), shift = net.x.map((x, i) => bind.shiftness(x, net.y[i]!));
  return ({ posture }, i, out) => posture.torso(net.x[i]!, net.y[i]!, up[i]!, shift[i]!, out);
}
function neck(net: Net, { bind }: Skeleton): Mover {
  const shift = net.x.map((x, i) => bind.shiftness(x, net.y[i]!)), up = net.y.map(y => smooth(326, 288, y));
  return ({ posture }, i, out) => {
    const x = net.x[i]!, y = net.y[i]!, k = up[i]!;
    posture.torso(x, y, 1, shift[i]!, out);
    const [px, py] = out;
    posture.head(x, y, out);
    out[0] = mix(px, out[0], k); out[1] = mix(py, out[1], k);
  };
}
/** 整個身體是一張連續的皮：軀幹、兩條腿、兩隻腳平滑混合，所以腰線和褲管沒有接縫。 */
function body(net: Net, skeleton: Skeleton): Mover {
  const { hipLine } = skeleton.rig, { legN, legF } = skeleton.limbs, n = net.x.length, trunk = torso(net, skeleton);
  const aside = (line: readonly Point[], x: number, y: number) => {
    let i = 0;
    while (i < line.length - 2 && line[i + 1]![1] < y) i++;
    const a = line[i]!, b = line[i + 1]!;
    return x - (y <= line[0]![1] ? line[0]![0] : a[0] + (b[0] - a[0]) * Math.min(1, (y - a[1]) / (b[1] - a[1])));
  };
  const below = ([a, b]: readonly [Point, Point], x: number, y: number) => (-(b[1] - a[1]) * (x - a[0]) + (b[0] - a[0]) * (y - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const far = each(n, i => smooth(-16, 16, aside(hipLine.split, net.x[i]!, net.y[i]!)));
  const part = (limb: Limb, line: readonly [Point, Point], share: (i: number) => number, from: number, to: number) => {
    const uv = Array.from({ length: n }, (_, i) => limb.along(net.x[i]!, net.y[i]!));
    return { u: each(n, i => uv[i]![0]), v: each(n, i => uv[i]![1]), weight: each(n, i => smooth(...hipLine.band, below(line, net.x[i]!, net.y[i]!)) * share(i)), sole: each(n, i => smooth(limb.long + from, limb.long + to, uv[i]![0])) };
  };
  const near = part(legN, hipLine.near, i => 1 - far[i]!, -40, 34), away = part(legF, hipLine.far, i => far[i]!, -46, 30);
  sorted(net, i => near.weight[i]! > .5 ? 1000 + near.u[i]! : away.weight[i]! > .5 ? 500 + away.u[i]! * .5 : 0);
  return (frame, i, out) => {
    const { posture } = frame, trunkShare = 1 - near.weight[i]! - away.weight[i]!;
    let x = 0, y = 0;
    const add = (k: number) => { x += out[0] * k; y += out[1] * k; };
    if (trunkShare > .001) { trunk(frame, i, out); add(trunkShare); }
    for (const [leg, bent, foot] of [[near, posture.legN, posture.footN], [away, posture.legF, posture.footF]] as const) {
      const w = leg.weight[i]!, f = leg.sole[i]!;
      if (w <= .001) continue;
      if (f < 1) { bent.map(leg.u[i]!, leg.v[i]!, out); add(w * (1 - f)); }
      if (f > 0) { foot.map(net.x[i]!, net.y[i]!, out); add(w * f); }
    }
    out[0] = x; out[1] = y;
  };
}
function arm(net: Net, skeleton: Skeleton, which: 'armN' | 'armF'): Mover {
  const uv = Array.from(net.x, (x, i) => skeleton.limbs[which].along(x, net.y[i]!));
  sorted(net, i => uv[i]![0]);
  return ({ posture }, i, out) => posture[which].map(uv[i]![0], uv[i]![1], out);
}
/** 離肩膀多遠，袖籠淡出用。 */
export const reach = (net: Net, skeleton: Skeleton) => net.x.map((x, i) => skeleton.limbs.armN.along(x, net.y[i]!)[0]);

function head(net: Net, { rig: { hair } }: Skeleton, [side, nod, sway]: NonNullable<LayerSpec['depth']>): Mover {
  const loose = net.y.map(y => smooth(hair.from, hair.to, y) * sway), [ox, oy] = hair.pivot;
  return ({ posture, hair: swing }, i, out) => {
    let x = net.x[i]!, y = net.y[i]!;
    if (sway) { const a = loose[i]! * swing, c = Math.cos(a), s = Math.sin(a), px = x - ox, py = y - oy; x = ox + px * c - py * s; y = oy + px * s + py * c; }
    posture.head(x + posture.pose.yaw * side, y + posture.pose.nod * nod, out);
  };
}

/** 沿節點的平滑曲線：第 u 節的位置與方向。每格要算上千次，所以不建立任何暫時的物件。 */
const curve = { x: 0, y: 0, dx: 1, dy: 0 };
function rope(p: Float64Array, n: number, u: number) {
  const j = Math.min(n - 1, Math.max(0, Math.floor(u))), t = u - j;
  for (let e = 0; e < 2; e++) {
    const b = p[j * 2 + e]!, c = p[j * 2 + 2 + e]!, a = j ? p[j * 2 - 2 + e]! : 2 * b - c, d = j + 2 <= n ? p[j * 2 + 4 + e]! : 2 * c - b;
    let at: number, slope: number;
    if (t < 0) { slope = (c - a) / 2; at = b + slope * t; }
    else if (t > 1) { slope = (d - b) / 2; at = c + slope * (t - 1); }
    else {
      const two = 2 * a - 5 * b + 4 * c - d, three = 3 * b - a - 3 * c + d;
      at = .5 * (2 * b + (c - a) * t + two * t * t + three * t * t * t); slope = .5 * (c - a + 2 * two * t + 3 * three * t * t);
    }
    if (e) { curve.y = at; curve.dy = slope; } else { curve.x = at; curve.dx = slope; }
  }
  const l = Math.hypot(curve.dx, curve.dy) || 1;
  curve.dx /= l; curve.dy /= l;
  return curve;
}
function chain(net: Net, art: LayerArt, chain: Chain): Mover {
  const n = net.x.length, u = new Float32Array(n), v = new Float32Array(n), fix = new Float32Array(n * 2), { points, links, segment, name } = chain, r = curve;
  if (art.strip) {
    const { top, middle, along, across } = art.strip;
    for (let i = 0; i < n; i++) { u[i] = Math.max(0, (net.y[i]! - top) * along / segment); v[i] = -(net.x[i]! - middle) * across; }
  } else {
    const still = new Float64Array(points.flat());
    for (let i = 0; i < n; i++) {
      let best = Infinity;
      for (let j = 0; j < links; j++) {
        const a = points[j]!, b = points[j + 1]!, ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey;
        const h = Math.min(j === links - 1 ? 9 : 1, Math.max(j ? 0 : -9, ((net.x[i]! - a[0]) * ex + (net.y[i]! - a[1]) * ey) / l2));
        const qx = net.x[i]! - a[0] - ex * h, qy = net.y[i]! - a[1] - ey * h, far = Math.hypot(qx, qy);
        if (far < best) { best = far; u[i] = j + h; v[i] = (-ey * qx + ex * qy) / Math.sqrt(l2); }
      }
      // 曲線和折線的方向略有差，先記下修正量，靜止時才會完全等於母圖。
      rope(still, links, u[i]!);
      const ex = net.x[i]! - (r.x - r.dy * v[i]!), ey = net.y[i]! - (r.y + r.dx * v[i]!);
      fix[i * 2] = ex * r.dx + ey * r.dy; fix[i * 2 + 1] = -ex * r.dy + ey * r.dx;
    }
  }
  sorted(net, i => u[i]!);
  return ({ drape }, i, out) => {
    rope(drape.get(name)!, links, u[i]!);
    const a = fix[i * 2]!, b = fix[i * 2 + 1]! + v[i]!;
    out[0] = r.x + r.dx * a - r.dy * b; out[1] = r.y + r.dy * a + r.dx * b;
  };
}
function hung({ drape }: Frame, chain: Chain, x: number, y: number, out: Spot) {
  const p = drape.get('bag')!, a = Math.atan2(p[3]! - p[1]!, p[2]! - p[0]!) - chain.turns[0]!, c = Math.cos(a), s = Math.sin(a), px = x - chain.points[0]![0], py = y - chain.points[0]![1];
  out[0] = p[0]! + px * c - py * s; out[1] = p[1]! + px * s + py * c;
}
/** 背後的背帶：上端跟著軀幹，下端跟著包包。 */
function strap(net: Net, skeleton: Skeleton): Mover {
  const trunk = torso(net, skeleton), low = net.y.map(y => smooth(535, 600, y)), bag = skeleton.chains.get('bag')!;
  return (frame, i, out) => {
    trunk(frame, i, out);
    const k = low[i]!, [x, y] = out;
    if (k > 0) { hung(frame, bag, net.x[i]!, net.y[i]!, out); out[0] = mix(x, out[0], k); out[1] = mix(y, out[1], k); }
  };
}

export function mover(spec: LayerSpec, net: Net, art: LayerArt, skeleton: Skeleton): Mover {
  switch (spec.skin) {
    case 'torso': return torso(net, skeleton);
    case 'neck': return neck(net, skeleton);
    case 'body': return body(net, skeleton);
    case 'armN': case 'armF': return arm(net, skeleton, spec.skin);
    case 'head': return head(net, skeleton, spec.depth ?? [0, 0, 0]);
    case 'strap': return strap(net, skeleton);
    case 'chain': return chain(net, art, skeleton.chains.get(spec.slot)!);
    case 'bag': { const bag = skeleton.chains.get('bag')!; return (frame, i, out) => hung(frame, bag, net.x[i]!, net.y[i]!, out); }
    case 'handN': case 'handF': { const which = spec.skin; return ({ posture }, i, out) => {
      const { at, angle } = posture[which], c = Math.cos(angle * rad), s = Math.sin(angle * rad), x = net.x[i]!, y = net.y[i]!;
      out[0] = at[0] + x * c - y * s; out[1] = at[1] + x * s + y * c;
    }; }
    case 'sword': return ({ posture }, i, out) => {
      const { sw, sl } = posture.pose, c = Math.cos(sw * rad), s = Math.sin(sw * rad), x = net.x[i]! * (net.x[i]! > 0 ? sl : 1), y = net.y[i]!;
      out[0] = posture.grip[0] + x * c - y * s; out[1] = posture.grip[1] + x * s + y * c;
    };
  }
}
/** 髮尾相對頭部晃了多少（弧度），有上限。 */
export const hairSwing = (posture: Posture, drape: Drape) => { const h = drape.get('hair')!; return .2 * Math.tanh(wrap(Math.atan2(h[3]! - h[1]!, h[2]! - h[0]!) - Math.PI / 2 - posture.pose.head * rad) / .2); };
