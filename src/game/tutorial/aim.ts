// 手指和對話放在哪裡。純計算，單位是介面像素（844×390 基準），不碰網頁元素。
import type { Gesture } from './lessons';

export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** 不想蓋到的東西，weight 越大越不能蓋。 */
export interface Keep extends Box { readonly weight: number }
export interface Point { readonly x: number; readonly y: number }

export const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export const grow = ({ x, y, w, h }: Box, by: number): Box => ({ x: x - by, y: y - by, w: w + by * 2, h: h + by * 2 });
/** 包住兩個框的最小範圍。 */
export function join(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}
const cover = (box: Box, keeps: readonly Keep[]) => keeps.reduce((sum, keep) => sum + overlap(box, keep) * keep.weight, 0);
const spill = (box: Box, room: Box) => box.w * box.h - overlap(box, room);

/** 重疊的亮框併成一個，挖洞時才不會有一塊又暗回去。 */
export function merge(boxes: readonly Box[]): Box[] {
  const left = [...boxes];
  for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) {
    const a = left[i]!, b = left[j]!;
    if (!overlap(a, b)) continue;
    left[i] = join(a, b);
    left.splice(j, 1);
    i = -1; break;
  }
  return left;
}

/** 手在指尖的哪一邊，單位向量。前面的優先：右手由右下伸過來最自然。 */
const s = Math.SQRT1_2;
export const sides: readonly Point[] = [{ x: s, y: s }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: -s, y: s }, { x: -1, y: 0 }, { x: s, y: -s }, { x: 0, y: -1 }, { x: -s, y: -s }];
/** 手佔的範圍，從指尖往手腕分三段估。長約 60、手掌寬約 38，和 finger.ts 的圖一致。 */
const handBoxes = (tip: Point, side: Point): Box[] => [[12, 16], [30, 34], [48, 38]].map(([far, wide]) =>
  ({ x: tip.x + side.x * far! - wide! / 2, y: tip.y + side.y * far! - wide! / 2, w: wide!, h: wide! }));

/** 只是指著的時候，指尖離目標多遠。 */
const outside = 5;
/** 指尖落在哪。要點的停在目標裡面、靠手的那一側，圖案和數字才看得到；只是指著的停在外緣。depth 0 是正中央、1 是邊上。 */
export function tipOn(target: Box, side: Point, gesture: Gesture, depth = .42): Point {
  const from = { x: target.x + target.w / 2, y: target.y + target.h / 2 };
  if (gesture !== 'point') return { x: from.x + side.x * target.w / 2 * depth, y: from.y + side.y * target.h / 2 * depth };
  // 斜著伸過來也要停在上緣或下緣外面，不壓到字。
  return { x: from.x + side.x * (target.w / 2 + outside), y: from.y + Math.sign(side.y) * target.h / 2 + side.y * outside };
}

export interface Reach { readonly side: Point; readonly tip: Point; readonly cost: number }
/** 手從哪一邊伸過來，才不會蓋到牌、連數和守備。before 是現在的方向，差不多好就不換，手才不會跳來跳去。 */
export function reach(target: Box, gesture: Gesture, room: Box, keeps: readonly Keep[], before: Point | null = null, depth?: number): Reach {
  let best: Reach | null = null, kept: Reach | null = null;
  sides.forEach((side, order) => {
    const tip = tipOn(target, side, gesture, depth);
    const cost = handBoxes(tip, side).reduce((sum, box) => sum + cover(box, keeps) + spill(box, room) * 8, order * 40);
    const found = { side, tip, cost };
    if (before && side.x === before.x && side.y === before.y) kept = found;
    if (!best || cost < best.cost) best = found;
  });
  const old = kept as Reach | null, top = best as unknown as Reach;
  return old && old.cost <= top.cost * 1.3 + 200 ? old : top;
}
/** 手佔的範圍，放對話時要避開。手腕被壓到一點沒關係，指尖和手掌要看得到。 */
export const handArea = ({ tip, side }: Pick<Reach, 'tip' | 'side'>, weight: number): Keep[] => handBoxes(tip, side).map((box, part) => ({ ...box, weight: part < 2 ? weight : weight / 8 }));

/**
 * 對話放哪裡：不蓋到任何要看的東西，其次離目標近。before 是現在的位置，差不多好就不搬。
 * size.button 是右邊「略過」的寬度：它會收點擊，更不能壓到牌和按鈕。傳回左上角。
 */
export function placeBubble(size: { w: number; h: number; button?: number }, near: Point, room: Box, keeps: readonly Keep[], before: Point | null = null): Point {
  let best: Point = { x: room.x, y: room.y }, least = Infinity;
  const { w, h, button = 0 } = size;
  const cost = ({ x, y }: Point) => cover({ x, y, w, h }, keeps) + 4 * cover({ x: x + w - button, y, w: button, h }, keeps) + Math.hypot((x + size.w / 2 - near.x) * .8, y + size.h / 2 - near.y) * 3;
  const right = Math.max(room.x, room.x + room.w - size.w), bottom = Math.max(room.y, room.y + room.h - size.h);
  const steps = (from: number, to: number, by: number) => { const list = []; for (let at = from; at < to; at += by) list.push(at); return [...list, to]; };
  for (const y of steps(room.y, bottom, 6)) for (const x of steps(room.x, right, 14)) {
    const price = cost({ x, y });
    if (price < least) { least = price; best = { x, y }; }
  }
  const inside = before && before.x <= right && before.y <= bottom;
  return inside && cost(before) <= least * 1.25 + 60 ? before : best;
}

/** 這一刻手指的樣子。press 0 是抬起、1 是按下；at 0 在第一個目標、1 在第二個；alpha 是濃淡。 */
export interface Pose { readonly press: number; readonly at: number; readonly alpha: number }
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
/** 在 at 毫秒按到底：先慢慢靠近，停一下，再彈起來。 */
const push = (t: number, at: number) => t < at ? ease((t - at + 170) / 170) : 1 - ease((t - at - 90) / 190);
export const cycles: Readonly<Record<Gesture, number>> = { tap: 1250, double: 1650, pair: 2500, point: 1100, none: 1 };
export function pose(gesture: Gesture, ms: number, calm: boolean): Pose {
  if (calm || gesture === 'none') return { press: 1, at: 0, alpha: 1 };
  const t = ms % cycles[gesture];
  switch (gesture) {
    case 'tap': return { press: push(t, 480), at: 0, alpha: 1 };
    case 'double': return { press: Math.max(push(t, 400), push(t, 820)), at: 0, alpha: 1 };
    case 'point': return { press: .5 - .5 * Math.cos(t / cycles.point * Math.PI * 2), at: 0, alpha: 1 };
    // 第一拍點這張，滑過去，第二拍點那張，淡掉再重來。
    case 'pair': return { press: Math.max(push(t, 420), push(t, 1330)), at: ease((t - 700) / 420), alpha: Math.min(ease(t / 160), 1 - ease((t - 2150) / 200)) };
  }
}
