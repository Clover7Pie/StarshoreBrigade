// 寫動作用的小工具：接關鍵影格、走一步、拋碎片、沙塵、撞擊、地裂。每隻首領都能用，特效圖集裡有同名的圖就行（dust-low、rays、star、shock、crack）。
// 回傳的時間都是動作的第幾秒。
import type { Easing, EffectSpec, Key } from './types';

export type Keys = Record<string, readonly Key[]>;
/** 把幾段接起來：同一個數值依序接在後面。 */
export const chain = (...parts: readonly Keys[]): Keys => { const all: Record<string, Key[]> = {}; for (const part of parts) for (const [name, list] of Object.entries(part)) (all[name] ??= []).push(...list); return all; };

/** 收回待機的樣子。 */
export const home = (at: number, names: Keys, late: Readonly<Record<string, number>> = {}): Keys => Object.fromEntries(Object.keys(names).map(name => [name, [[at + (late[name] ?? 0), /\.s[xy]?$/.test(name) || name === 'tide' ? 1 : 0]] as const]));

/** 腳走幾步：每一步是 [離地, 落地, 落在離原位多遠, 抬多高, 停在最高處到幾秒（沒寫就不停）, 往前移的緩動]。離地前後各多留一點點，踩著的時候才不會滑。 */
export const walk = (limb: string, steps: readonly (readonly [from: number, to: number, x: number, high: number, stay?: number, easing?: Easing])[], end: number): Keys => {
  const x: Key[] = [[0, 0]], y: Key[] = [[0, 0]];
  let at = 0;
  for (const [from, to, next, high, stay, easing] of steps) { x.push([from, at, 'lin'], easing ? [to, next, easing] : [to, next]); y.push([from - .01, 0, 'lin'], [stay ? from + (stay - from) * .7 : (from + to) / 2, -high, 'out'], ...stay ? [[stay, -high * 1.04] as const] : [], [to + .01, 0, 'in']); at = next; }
  if (steps.at(-1)![1] + .01 < end) y.push([end, 0]);
  return { [`${limb}.x`]: x, [`${limb}.y`]: y };
};

/** 固定的亂數：同一個編號永遠同一個值，逐格看和重播才會一樣。 */
export const pick = (seed: number, low: number, high: number) => { const v = Math.abs(Math.sin(seed * 91.7 + 13.1) * 9631.7) % 1; return low + (high - low) * v; };

export interface Toss { readonly layer?: EffectSpec['layer']; readonly size?: number; readonly speed?: number; /** 往上噴的中心方向（度，0 是正上方、負的往左）和張角。 */ readonly toward?: number; readonly spread?: number; readonly seconds?: number; readonly seed?: number; /** 從多寬的範圍冒出來，離中心最遠幾像素。 */ readonly wide?: number }
/** 從一點往上噴出去再落下。前三塊以後都算點綴，低畫質時不畫。 */
export function toss(arts: readonly string[], from: number, [x, y]: readonly [number, number], count: number, fall: number, { layer = 'front', size = .6, speed = 1100, toward = 0, spread = 70, seconds = .85, seed = 1, wide = 30 }: Toss): EffectSpec[] {
  return Array.from({ length: count }, (_, i) => {
    const n = seed * 17 + i, angle = (toward + spread * ((i + .5) / count - .5) * 2 + pick(n, -8, 8)) * Math.PI / 180, fast = speed * pick(n + .3, .7, 1.15);
    // 掉回原來的高度就散掉，不會一路落到前景的沙上
    const long = Math.min(seconds * pick(n + .6, .8, 1), Math.max(.45, 2 * Math.cos(angle) * fast / fall + .06));
    return {
      art: arts[(i + seed) % arts.length]!, layer, at: [x + (wide > 30 ? ((i + .5) / count * 2 - 1) * wide : 0) + pick(n + .1, -30, 30), y + (wide > 30 ? pick(n + .4, -50, 60) : 0)], from, seconds: long, fly: [Math.sin(angle) * fast, -Math.cos(angle) * fast, fall, pick(n + .9, -260, 260)],
      keys: { s: [[0, size * .3], [.08, size * pick(n + .2, .7, 1.2), 'out']], cut: [[0, 0], [long * .7, 0], [long, 1, 'lin']] }, ...i > 2 ? { extra: true as const } : {},
    };
  });
}
/** 沙塵：貼著地往旁邊滾開。toward 是往左（-1）還是往右（1）。 */
export const dust = (from: number, x: number, toward: -1 | 1, size = 1, y = 950): EffectSpec => ({
  art: 'dust-low', layer: 'back', at: [x, y], from, seconds: .75, extra: true, ...toward > 0 ? { flip: true as const } : {},
  keys: { x: [[0, 0], [.75, toward * 190 * size, 'out3']], s: [[0, .3 * size], [.12, .9 * size, 'out'], [.75, 1.15 * size]], cut: [[0, 0], [.22, 0], [.75, 1, 'lin']] },
});
/** 撞擊的那一下：白光、星形水花、一圈衝擊波。size 1 大約是大鉗的大小；flat 是衝擊波壓扁幾倍，貼在地上往外擴時用；打在地上時把光芒和星形關掉，下半截才不會伸進沙裡。 */
export const impact = (from: number, at: readonly [number, number], size = 1, { layer = 'front', flat = 1, star = true }: { readonly layer?: EffectSpec['layer']; readonly flat?: number; readonly star?: boolean } = {}): EffectSpec[] => [
  ...!star ? [] : [{ art: 'rays', layer, at, from, seconds: .2, light: true, flash: true, keys: { s: [[0, 1.1 * size], [.06, 2 * size, 'out'], [.2, 2.2 * size]], r: [[0, 0], [.2, 9]], a: [[0, 1], [.09, 1], [.2, 0, 'in']] } }, { art: 'star', layer, at, from, seconds: .34, keys: { s: [[0, .5 * size], [.05, 1.5 * size, 'out3'], [.34, 1.8 * size, 'out']], white: [[0, 1], [.05, .7], [.13, 0]], cut: [[0, 0], [.1, 0], [.34, 1, 'lin']] } }] satisfies EffectSpec[],
  { art: 'shock', layer, at, from: from + .02, seconds: .36, light: true, flat, keys: { s: [[0, .4 * size], [.36, (flat < 1 ? 4.2 : 2.7) * size, 'out3']], spin: [[0, 0], [.36, 30]], cut: [[0, 0], [.14, 0], [.36, 1, 'lin']] } },
];
/** 地面裂開。 */
export const crack = (from: number, x: number, seconds: number, size = 1, y = 962): EffectSpec => ({
  art: 'crack', layer: 'back', at: [x, y], from, seconds, keys: { s: [[0, .4 * size], [.09, 1.5 * size, 'out3']], sy: [[0, .5]], cut: [[0, 0], [seconds - .6, 0], [seconds, 1, 'lin']] },
});
