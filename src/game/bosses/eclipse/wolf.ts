// 魔狼各招共用的零件：仰頭狼嚎、尾巴和鬃毛、日月輪、黑焰、爪痕、黑日、聲波。時間都是動作的第幾秒。
// 特效圖都有日蝕（金）和月蝕（銀藍）兩張，這裡只寫名字，天象換了會自己換圖。
import { crack, dust as puffs, impact, type Keys, pick, toss, type Toss } from '../moves';
import type { BossAction, Easing, EffectSpec, Key } from '../types';

export { crack, impact, pick, walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 990, target = -290;
type Layer = EffectSpec['layer'];
const rest = (name: string) => /\.s[xy]?$/.test(name) || name === 'tide' ? 1 : 0;

/** 把幾段合成一個動作：同一個數值照時間排好，開頭和結尾沒寫的補回原位，日月輪和尾巴一直輕輕飄。 */
export function wolf({ parts, ...action }: Omit<BossAction, 'keys'> & { readonly parts: readonly Keys[] }): BossAction {
  const { seconds, loop } = action, all: Record<string, Key[]> = {};
  for (const part of parts) for (const [name, list] of Object.entries(part)) (all[name] ??= []).push(...list);
  // 日月輪：招式裡有寫就照招式的，不再加上平常的飄動
  for (const [name, list] of Object.entries(float(seconds))) all[name] ??= [...list];
  all['howl-chest.s'] ??= [[0, 0]];
  for (const [name, list] of Object.entries(all)) {
    list.sort(([a], [b]) => a - b);
    all[name] = list.filter(([t], i) => i === 0 || t > list[i - 1]![0] + 1e-6);
    if (list[0]![0] > 0) all[name].unshift([0, rest(name)]);
    if (!loop && action.next !== 'calm' && all[name].at(-1)![0] < seconds && all[name].at(-1)![1] !== rest(name) && name !== 'howl-chest.s') all[name].push([seconds, rest(name)]);
  }
  return { ...action, keys: all };
}
/** 背後的日月輪上下浮、左右微微轉，頭尾接得起來。 */
const float = (seconds: number, rounds = Math.max(1, Math.round(seconds / 3.4))): Keys => {
  const wave = (high: number, phase: number, times = rounds): Key[] => Array.from({ length: times * 12 + 1 }, (_, i) => [i / (times * 12) * seconds, high * (Math.sin(i / 12 * Math.PI * 2 + phase) - Math.sin(phase)), 'lin']);
  return { 'orbit-sun.y': wave(12, .3), 'orbit-moon.y': wave(-12, 1.1) };
};

// ── 身體 ──

/** 尾巴：抬多高（1 是豎起來、−1 是夾下去），尾尖往上捲多少。尾尖晚一點才到。 */
export const tail = (beats: readonly (readonly [at: number, up: number, curl?: number, easing?: Easing])[], late = .07): Keys => {
  const end = beats.at(-1)![0], line = (value: (up: number, curl: number) => number, wait = 0): Key[] => beats.map(([at, up, curl = 0, easing], i): Key => { const time = i === 0 || i === beats.length - 1 ? at : Math.min(at + wait, (at + beats[i + 1]![0]) / 2, end - .002 * (beats.length - i)); return easing ? [time, value(up, curl), easing] : [time, value(up, curl)]; });
  return { 'tail-a.r': line(up => -17 * up), 'tail-b.r': line((up, curl) => -9 * up - 16 * curl, late) };
};
/** 鬃毛：被風掀起來多少，正的往上炸開、負的貼著背。兩層差一點點。 */
export const mane = (beats: readonly (readonly [at: number, up: number, easing?: Easing])[], late = .04): Keys => {
  const end = beats.at(-1)![0], line = (value: (up: number) => number, wait = 0): Key[] => beats.map(([at, up, easing], i): Key => { const time = i === 0 || i === beats.length - 1 ? at : Math.min(at + wait, (at + beats[i + 1]![0]) / 2, end - .002 * (beats.length - i)); return easing ? [time, value(up), easing] : [time, value(up)]; });
  return { 'mane-a.r': line(up => -9 * up), 'mane-b.r': line(up => -5 * up, late), 'mane-a.sx': line(up => 1 + .05 * Math.max(0, up)), 'mane-b.sx': line(up => 1 + .04 * Math.max(0, up), late), 'mane-a.sy': line(up => 1 + .12 * Math.max(0, up)) };
};
/** 眼睛瞇著或睜大，兩隻一起。 */
export const eyes = (keys: readonly Key[]): Keys => ({ 'eye-near.sy': keys, 'eye-far.sy': keys });
/**
 * 仰頭狼嚎：從 from 到 to 換成仰頭的那套頭頸。前面先低頭吸一口氣（dip 秒），嚎的時候頭和下顎輕輕顫，最後甩下來。
 * power 1 是平常的分量；faint 是有氣無力、嚎到一半斷掉。同一個動作裡頭、頸、鬃毛的其他關鍵影格要避開這段時間。
 */
export const howl = (from: number, to: number, { power = 1, dip = .34, faint, back = .34 }: { readonly power?: number; readonly dip?: number; readonly faint?: true; readonly back?: number } = {}): Keys => {
  const up = from + .17, down = to - .12, count = Math.max(2, Math.floor((down - up) / .075)), shake = (value: number, by: number, fade = .5): Key[] => Array.from({ length: count }, (_, i): Key => [up + i * (down - up) / count, value + (i % 2 ? by : -by) * (1 - fade * i / count), i ? 'lin' : 'out3']);
  const off: Key[] = [[from - .004, 1], [from, 0, 'lin'], [to - .004, 0], [to, 1, 'lin']], on: Key[] = [[0, 0], [from - .004, 0], [from, 1, 'lin'], [to - .004, 1], [to, 0, 'lin']], low = faint ? -15 : 0;
  return {
    'neck.s': off, 'chest.s': off, 'howl-chest.s': on,
    'head.r': [[from - dip, 0], [from - .1, -13 * power], [from, 24, 'in'], [to, 24], [to + back * .55, -7, 'out'], [to + back, 0]], 'neck.r': [[from - dip, 0], [from - .1, -5 * power], [from, 5, 'in'], [to, 5], [to + back * .6, -2, 'out'], [to + back, 0]], 'jaw.r': [[from - dip, 0], [from - .12, 6], [from, -14, 'in'], [to, -10], [to + back, 0]],
    'howl-chest.r': [[from, -15 + low * .3], [up, 3.5 * power + low * .4, 'out3'], [up + .22, .5 + low * .3], [down, low * .5 - .5], [to, -15 + low * .3, 'in']], 'howl-chest.sy': [[from, .96], [up, 1.02 + .015 * power, 'out3'], [down, 1.01], [to, .97]],
    'howl-head.r': [[from, -30 + low], ...shake(3 * power + low, .9), [down, -2 + low], [to, -30 + low, 'in']], 'howl-jaw.r': [[from, 15], ...shake(faint ? 4 : -3 * power, 1.7), [down, faint ? 10 : 2], [to, 15, 'in']],
    'howl-mane.r': [[from, 8], ...shake(faint ? 3 : -6 * power, 1.6, .2), [down, 0], [to, 6]],
    puff: [[from - dip, 0], [from - .08, 2.2 * power], [up, -.7, 'out'], [down, -1], [to + .2, .4], [to + back, 0]],
    ...faint ? {} : { glow: [[from - dip, 0], [up, 1.15 * power, 'out3'], [down, .7 * power], [to + back, 0]] },
  };
};
/** 狼嚎時身體怎麼撐：先壓低，再把前半身挺起來。接在 body 的其他關鍵影格中間。 */
export const brace = (from: number, to: number, power = 1): Keys => ({
  'body.y': [[from - .34, 0], [from - .07, 34 * power], [from + .17, -11 * power, 'out3'], [to - .1, -7 * power], [to + .16, 14], [to + .4, 0]], 'body.x': [[from - .34, 0], [from - .07, 24 * power], [from + .17, -8 * power, 'out3'], [to - .1, 4], [to + .16, -8], [to + .4, 0]],
  'body.r': [[from - .34, 0], [from - .07, -2.6 * power], [from + .17, 2.5 * power, 'out3'], [to - .1, 1.9 * power], [to + .16, -1.2], [to + .4, 0]], 'body.sy': [[from - .34, 1], [from - .07, .96], [from + .17, 1.02, 'out3'], [to + .16, .985], [to + .4, 1]],
});
/** 四隻腳一起跳到離原位 x 的地方：前腳先離地、先落地。 */
export const leap = (jumps: readonly (readonly [from: number, to: number, x: number, high: number])[], seconds: number, step: typeof import('../moves').walk): Keys => Object.assign({}, ...(['far-front', 'near-front', 'far-hind', 'near-hind'] as const).map((limb, i) => step(limb, jumps.map(([from, to, x, high]) => { const wait = (i > 1 ? .035 : 0) + i % 2 * .01; return [from + wait, to + wait * .5, x, high * (i > 1 ? .75 : 1)] as const; }), seconds)));

// ── 特效 ──

/** 黑焰和煙慢慢變淡散掉。不用 `cut`：那是光碎掉的樣子，邊緣會帶一圈白藍。 */
const fade = (from: number, seconds: number): { readonly a: readonly Key[] } => ({ a: [[0, 1], [from, 1], [seconds, 0, 'in']] });
/** 踏步揚起的塵土。 */
export const dust = (...at: Parameters<typeof puffs>): EffectSpec => { const spec = puffs(...at); return { ...spec, keys: { ...spec.keys, cut: [[0, 0]], ...fade(.22, spec.seconds) } }; };

/** 狼嚎的聲波：從嘴邊一圈一圈往外推，頭上的空氣被震開。 */
export const cry = (from: number, to: number, power = 1): EffectSpec[] => Array.from({ length: Math.max(2, Math.round((to - from - .42) / .19)) }, (_, i): EffectSpec => ({
  art: 'shock', layer: i % 2 ? 'front' : 'back', on: 'howl', at: [-20 - i * 4, -30], from: from + .15 + i * .19, seconds: .62, light: true, ...i > 2 ? { extra: true as const } : {},
  keys: { s: [[0, .24 * power], [.62, (1.9 + i % 2 * .5) * power, 'out']], spin: [[0, i * 70], [.62, i * 70 + 26]], cut: [[0, 0], [.24, .08], [.62, 1, 'lin']], white: [[0, .5], [.2, 0]] },
}));
/** 貼著地往外擴的一圈光。 */
export const ring = (from: number, x: number, size: number, { seconds = .62, layer = 'back', extra, y = floor }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly y?: number } = {}): EffectSpec => ({ art: 'shock', layer, at: [x, y], from, seconds, flat: .24, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .5 * size], [seconds, 3.6 * size, 'out3']], spin: [[0, 0], [seconds, 40]], cut: [[0, 0], [seconds * .4, 0], [seconds, 1, 'lin']] } });
/** 黑焰沿著地捲過去；圖是往左捲的。 */
export const wave = (from: number, x: number, slide: number, size: number, { seconds = .8, layer = 'back', flip, extra, y = floor + 18 }: { readonly seconds?: number; readonly layer?: Layer; readonly flip?: true; readonly extra?: true; readonly y?: number } = {}): EffectSpec => ({ art: 'wave', layer, at: [x, y], from, seconds, light: true, ...flip ? { flip } : {}, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, slide, 'out']], s: [[0, .6 * size], [.12, size, 'out']], sy: [[0, .1], [.12, 1.3, 'out3'], [.28, 1], [seconds * .6, 1.1], [seconds, .45, 'in']], lean: [[0, 0], [seconds * .5, slide < 0 ? -50 : 50], [seconds, slide < 0 ? 40 : -40]], ...fade(seconds * .55, seconds) } });
/** 黑焰從地上竄起來。 */
export const flame = (from: number, x: number, size: number, { seconds = .7, layer = 'back', extra, y = floor + 14 }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly y?: number } = {}): EffectSpec => ({ art: 'splash', layer, at: [x, y], from, seconds, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .6 * size], [.1, size, 'out']], sy: [[0, .08], [.1, 1.5, 'out3'], [.24, 1.05], [seconds * .6, 1.2], [seconds, .4, 'in']], ...fade(seconds * .55, seconds) } });
/** 爆炸雲、煙放大 s 倍、轉 turn 度時，中心到最下緣多遠。 */
const reach = { blast: [218, 184], smoke: [156, 130] } as const, half = (art: keyof typeof reach, turn: number) => { const [x, y] = reach[art], a = turn * Math.PI / 180; return Math.hypot(x * Math.sin(a), y * Math.cos(a)); };
/** 從 y 這個高度脹大時要往上讓多少，底才不會伸到地面以下，露在地上的火下面。 */
const afloat = (y: number, art: keyof typeof reach, s: number, turn: number) => Math.min(0, floor + 8 - y - half(art, turn) * s);
/** 爆開的那一瞬間整片是白的，下一格直接換回原來的顏色：慢慢變的話會先經過灰色。 */
export const pop = (until: number): readonly Key[] => [[0, 1], [until, 1], [until + .001, 0, 'lin']];
/** 黑焰包著光炸開。 */
export const blast = (from: number, at: readonly [number, number], size: number, { layer = 'front', extra, seconds = .56 }: { readonly layer?: Layer; readonly extra?: true; readonly seconds?: number } = {}): EffectSpec => ({ art: 'blast', layer, at, from, seconds, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .3 * size], [.08, 1.15 * size, 'out3'], [seconds, 1.4 * size, 'out']], y: ([[0, .3], [.08, 1.15, 'out3'], [seconds, 1.4, 'out']] as const).map(([t, s, easing]): Key => { const y = afloat(at[1], 'blast', s * size, size * 40 + 14 * t / seconds); return easing ? [t, y, easing] : [t, y]; }), r: [[0, size * 40], [seconds, size * 40 + 14, 'out']], white: pop(.05), ...fade(seconds * .4, seconds) } });
/** 爪痕。 */
export const slash = (from: number, at: readonly [number, number], size: number, { tilt = 0, flip, layer = 'front', extra }: { readonly tilt?: number; readonly flip?: true; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({ art: 'slash', layer, at, from, seconds: .34, light: true, ...flip ? { flip } : {}, ...extra ? { extra } : {}, keys: { s: [[0, size * .7], [.07, size * 1.1, 'out3'], [.34, size * 1.2]], r: [[0, tilt + 16], [.08, tilt, 'out3'], [.34, tilt - 5]], sy: [[0, .5], [.07, 1.1], [.34, .5]], white: [[0, 1], [.1, .1]], cut: [[0, 0], [.14, 0], [.34, 1, 'lin']] } });
/** 一閃而過的光芒。簡化演出時不畫。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .32, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.32, 1.4 * size]], r: [[0, size * 40], [.32, size * 40 + 14]], a: [[0, 1], [.12, .9], [.32, 0]] }, ...more });
/** 一陣風。圖的捲頭朝左，往左吹；flip 往右。 */
export const gust = (from: number, at: readonly [number, number], [dx, dy]: readonly [number, number], size: number, { seconds = .7, layer = 'back', extra, tilt = 0, flip }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly tilt?: number; readonly flip?: true } = {}): EffectSpec => ({ art: 'gust', layer, at, from, seconds, ...extra ? { extra } : {}, ...flip ? { flip } : {}, keys: { x: [[0, 0], [seconds, dx, 'out']], y: [[0, 0], [seconds, dy, 'out']], s: [[0, size * .6], [seconds * .3, size, 'out']], sx: [[0, .5], [seconds * .4, 1.15, 'out'], [seconds, 1.35]], r: [[0, tilt - 4], [seconds, tilt + 4]], ...fade(seconds * .45, seconds) } });
/** 一團煙塵。 */
export const mist = (from: number, [x, y]: readonly [number, number], size: number, { seconds = .9, layer = 'back', extra, drift = -40, rise = -70, art = 'dust' }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly drift?: number; readonly rise?: number; readonly art?: 'dust' | 'smoke' } = {}): EffectSpec => ({ art, layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, drift, 'out']], y: art === 'smoke' ? [[0, afloat(y, art, .35 * size, 12)], [.16, Math.min(rise * size * .4, afloat(y, art, .9 * size, 12)), 'out3'], [seconds, Math.min(rise * size, afloat(y, art, 1.2 * size, 12)), 'out']] : [[0, 0], [seconds, rise * size, 'out']], s: [[0, .35 * size], [.16, .9 * size, 'out3'], [seconds, 1.2 * size]], r: [[0, -8], [seconds, 12]], ...fade(seconds * .4, seconds) } });
/** 黑焰的火星：從一片範圍裡冒出來往上飄。編號固定，每次重播都一樣。 */
export const embers = (from: number, [x, y]: readonly [number, number], count: number, { wide = 400, high = 80, wind = -60, rise = -320, seconds = 1, size = .3, seed = 1, layer = 'front', gap = .04 }: { readonly wide?: number; readonly high?: number; readonly wind?: number; readonly rise?: number; readonly seconds?: number; readonly size?: number; readonly seed?: number; readonly layer?: Layer; readonly gap?: number } = {}): EffectSpec[] =>
  Array.from({ length: count }, (_, i): EffectSpec => { const n = seed * 23 + i, long = seconds * pick(n + .5, .7, 1), big = size * pick(n + .2, .6, 1.3); return { art: 'drop', layer, light: true, at: [x + pick(n, -wide, wide), y + pick(n + .1, -high, high)], from: from + i * gap, seconds: long, fly: [wind * pick(n + .3, .4, 1.4), rise * pick(n + .4, .5, 1.4), -60, 0], ...i % 3 ? { extra: true as const } : {}, keys: { s: [[0, big * .3], [.12, big, 'out'], [long * .6, big * .8], [long, 0, 'in']], r: [[0, 60], [long, 78]] } }; });
/** 光點被吸到某一點。 */
export const gather = (from: number, on: string, count: number, far = 460, seconds = .42, gap = .045): EffectSpec[] => Array.from({ length: count }, (_, i): EffectSpec => { const a = i * 2.4, long = far * (1 + i % 3 * .25), x = Math.cos(a) * long, y = Math.sin(a) * long * .7; return { art: 'drop', on, layer: i % 2 ? 'front' : 'back', at: [0, 0], from: from + i * gap, seconds, light: true, ...i % 3 ? { extra: true as const } : {}, keys: { x: [[0, x], [seconds, 0, 'in']], y: [[0, y], [seconds, 0, 'in']], s: [[0, .1], [.14, .62, 'out'], [seconds, .12, 'in']], r: [[0, Math.atan2(y, x) * 180 / Math.PI + 40]] } }; });
/** 飛起來的石塊。 */
export const rubble = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['shard-a', 'rock-a', 'shard-b', 'rock-b'], from, at, count, 2600, { seconds: .95, size: .5, ...options });
/** 腳下往兩邊滾開的塵土。 */
export const settle = (from: number, size = 1): EffectSpec[] => [-1, 1].map((side): EffectSpec => ({ art: 'dust-low', layer: 'back', at: [side < 0 ? 280 : 1080, floor + 2], from, seconds: .8, extra: true, ...side > 0 ? { flip: true as const } : {}, keys: { x: [[0, 0], [.8, side * 230 * size, 'out3']], s: [[0, .4 * size], [.12, 1.1 * size, 'out'], [.8, 1.4 * size]], ...fade(.24, .8) } }));
/** 換階時力量從身上爆出來。size 1 是第二階的分量。 */
export const erupt = (at: number, size: number): EffectSpec[] => [
  flare(at, [640, 520], 2.6 * size, { layer: 'back', seconds: .32 }), blast(at, [620, 950 - 390 * size], 1.6 * size, { layer: 'back', seconds: .6 }), ...impact(at, [620, 520], 1.2 * size, { layer: 'back', star: false }), ring(at + .02, 680, 1.25 * size), ring(at + .16, 680, 1 * size, { extra: true }),
  flame(at + .03, 180, 1.1 * size), flame(at + .05, 1200, 1.15 * size), flame(at + .1, 660, 1.4 * size, { layer: 'back' }), wave(at + .04, 120, -520, 1.1 * size), wave(at + .06, 1220, 520, 1.1 * size, { flip: true }),
  ...rubble(at + .02, [660, 940], 6 + Math.round(size * 4), { layer: 'back', speed: 1300 + 200 * size, size: .5 + .1 * size, spread: 80, seed: 5, seconds: 1.1, wide: 520 }), ...embers(at + .06, [660, 800], 10, { wide: 640, high: 160, rise: -620, seconds: 1.1, size: .5, seed: 9, layer: 'back' }), crack(at + .02, 660, 1.6, 1.5 * size, floor + 6), ...settle(at + .02, 1.2 * size),
];
/** 黑日：從小變大停在空中，光冠慢慢轉動。keys 接在後面，決定它飛去哪裡。 */
export const orb = (from: number, seconds: number, at: readonly [number, number], size: number, keys: EffectSpec['keys'] = {}, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'orb', layer: 'front', at, from, seconds, light: true, keys: { s: [[0, .05 * size], [seconds * .6, size, 'out'], [seconds, 1.08 * size]], r: [[0, -14], [seconds, 14, 'lin']], sy: [[0, 1]], ...keys }, ...more });
/** 斷成兩半的項圈躺在哪裡：[圖, 橫, 直, 幾度]。 */
export const halves = [['collar-left', -40, 1006, -9], ['collar-right', 372, 1018, 12]] as const;
/** 留在地上的兩半項圈。 */
export const fallen = (from: number, seconds: number): EffectSpec[] => halves.map(([art, x, y, turn]): EffectSpec => ({ art, layer: 'front', at: [x, y], from, seconds, keys: { r: [[0, turn]], s: [[0, .74]] } }));
