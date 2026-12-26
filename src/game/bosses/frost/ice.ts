// 九尾狐各招共用的零件：九條尾巴怎麼甩、冰刺、雪浪、冰鏡、冰爆、雪花、嚎叫、換階爆發。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, pick, toss, type Toss } from '../moves';
import type { Easing, EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, walk } from '../moves';
import { walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 904, target = -260;
type Layer = EffectSpec['layer'];

/** 九條尾巴由上到下排在扇形的哪裡，-1 是最上面、1 是最下面。1～5 是前面亮的，6～9 是夾在後面暗的。 */
const fan = { 1: -1, 6: -.72, 2: -.5, 7: -.24, 3: 0, 8: .26, 4: .5, 9: .76, 5: 1 } as const;
/**
 * 尾巴的動作：每一拍是 [第幾秒, 整把轉幾度（負的往上抬）, 打開幾度（最上和最下各多轉這麼多）, 緩動]。
 * 第一拍在 0 秒、最後一拍在結尾；中間的由上往下一條一條晚一點，暗的四條再晚一點，尾尖最後才甩過去。
 * 順便讓飄在旁邊的冰鏡和雪風輕輕晃。
 */
export const tails = (beats: readonly (readonly [at: number, swing: number, open: number, easing?: Easing])[], { late = .05, curl = .55 }: { readonly late?: number; readonly curl?: number } = {}): Keys => {
  const end = beats.at(-1)![0], keys: Record<string, Key[]> = {};
  const lay = (wait: number, angle: (swing: number, open: number) => number) => beats.map(([at, swing, open, easing], i): Key => {
    const time = i === 0 || i === beats.length - 1 ? at : Math.min(at + wait, (at + beats[i + 1]![0]) / 2, end - .01 * (beats.length - i));
    return easing ? [time, angle(swing, open), easing] : [time, angle(swing, open)];
  });
  for (const [n, u] of Object.entries(fan)) {
    const dark = +n > 5, wait = late * ((u + 1) * .5 + (dark ? .7 : 0));
    keys[`tail-${n}.r`] = lay(wait, (swing, open) => swing * (dark ? .9 : 1) + open * u);
    if (!dark) keys[`tip-${n}.r`] = lay(wait + late * 1.4, (swing, open) => (swing * .8 + open * u) * curl);
  }
  return { ...keys, ...drift(end) };
};
/** 旁邊的冰鏡一上一下、雪風來回撲，開頭和結尾都在原位。 */
export const drift = (seconds: number, rounds = Math.max(1, Math.round(seconds / 2.7))): Keys => {
  const wave = (high: number, phase: number, times = rounds, base = 0): Key[] => Array.from({ length: times * 12 + 1 }, (_, i) => [i / (times * 12) * seconds, base + high * (Math.sin(i / 12 * Math.PI * 2 + phase) - Math.sin(phase)), 'lin']);
  return {
    'float-a.y': wave(17, 0), 'float-a.r': wave(3.4, 1.2), 'float-b.y': wave(-15, .8), 'float-b.r': wave(-3, 2),
    'gust-a.x': wave(-52, .3), 'gust-a.y': wave(20, 1.6), 'gust-a.r': wave(8, .9), 'gust-a.sx': wave(.1, 2.1, rounds, 1),
    'gust-b.x': wave(58, 1.1), 'gust-b.y': wave(-14, .2), 'gust-b.r': wave(-6, 1.9), 'gust-b.sx': wave(-.1, .4, rounds, 1),
  };
};
/** 四隻腳一起跳到離原位 x 的地方，再跳回來：前腳先離地、先落地。 */
export const leap = (jumps: readonly (readonly [from: number, to: number, x: number, high: number])[], end: number): Keys => Object.assign({}, ...(['far-front', 'near-front', 'far-hind', 'near-hind'] as const).map((limb, i) => walk(limb, jumps.map(([from, to, x, high]) => { const wait = (i > 1 ? .035 : 0) + i % 2 * .008; return [from + wait, to + wait * .5, x, high * (i > 1 ? .8 : 1)] as const; }), end)));

/** 飛起來的冰塊；鏡子的碎片。 */
export const chunks = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['rock-a', 'rock-b'], from, at, count, 2700, { seconds: 1, size: .5, ...options });
export const chips = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['chip', 'rock-a', 'chip'], from, at, count, 2300, { seconds: .9, size: .4, ...options });

/** 從地裡竄出來的冰：冰柱 spire、冰叢 burst、冰刃 blade、雪浪 wave。冰停住一會兒再碎開，雪浪是往前捲。 */
export const spike = (art: 'spire' | 'burst' | 'blade' | 'wave', from: number, x: number, size: number, { seconds = .95, y = floor + 18, tilt = 0, layer = 'back', flip, extra, slide = 0 }: { readonly seconds?: number; readonly y?: number; readonly tilt?: number; readonly layer?: Layer; readonly flip?: true; readonly extra?: true; readonly slide?: number } = {}): EffectSpec => {
  const snow = art === 'wave';
  return {
    art, layer, at: [x, y], from, seconds, ...flip ? { flip } : {}, ...extra ? { extra } : {},
    keys: {
      x: [[0, 0], [seconds, slide, 'out']], s: [[0, size * .75], [.1, size, 'out']], r: [[0, tilt * .4], [.12, tilt, 'out']], white: [[0, .8], [.12, 0]],
      sy: [[0, .04], [.1, 1.14, 'out3'], [.2, 1], [seconds - .24, 1], [seconds, snow ? .35 : .9, 'in']], sx: [[0, 1.12], [.1, .95, 'out'], [.22, 1]],
      ...snow ? { a: [[0, 1], [seconds - .2, 1], [seconds, 0, 'lin']] as Key[] } : { cut: [[0, 0], [seconds - .3, 0], [seconds, 1, 'lin']] as Key[] },
    },
  };
};
/** 地上結成一片冰，最後碎掉。 */
export const freeze = (from: number, x: number, size: number, seconds: number, y = floor + 12): EffectSpec => ({ art: 'frozen', layer: 'back', at: [x, y], from, seconds, keys: { s: [[0, size * .2], [.2, size, 'out3'], [seconds, size * 1.03]], sy: [[0, .82]], white: [[0, .9], [.18, 0]], cut: [[0, 0], [seconds - .45, 0], [seconds, 1, 'lin']] } });
/** 一團揚起來的雪霧。 */
export const mist = (from: number, [x, y]: readonly [number, number], size: number, { seconds = 1, layer = 'back', extra, drift = -40, rise = -90 }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly drift?: number; readonly rise?: number } = {}): EffectSpec => ({ art: 'puff', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, drift, 'out']], y: [[0, 0], [seconds, rise * size, 'out']], s: [[0, .35 * size], [.16, .9 * size, 'out3'], [seconds, 1.2 * size]], r: [[0, -8], [seconds, 12]], a: [[0, 1], [seconds * .4, .95], [seconds, 0]] } });
/** 冰爆：白光閃一下、帶冰刺的雪團撐開，散成雪霧。 */
export const boom = (from: number, at: readonly [number, number], size: number, { layer = 'front', extra, fade = .8 }: { readonly layer?: Layer; readonly extra?: true; /** 雪霧多久散掉。 */ readonly fade?: number } = {}): EffectSpec[] => [
  { art: 'blast', layer, at, from, seconds: .56, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .3 * size], [.07, 1.14 * size, 'out3'], [.56, 1.3 * size, 'out']], r: [[0, -12], [.56, 8, 'out']], white: [[0, .85], [.05, .3], [.12, 0]], a: [[0, 1], [.3, 1], [.56, 0]] } },
  mist(from + .14, [at[0], at[1] - 40 * size], size, { layer, seconds: fade, extra: true }),
];
/** 一陣雪風：帶著雪花的風從 at 掃到 by 那麼遠，先拉長再淡掉。 */
export const gust = (from: number, at: readonly [number, number], [dx, dy]: readonly [number, number], size: number, { seconds = .7, layer = 'front', extra, tilt = 0, flip }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly tilt?: number; readonly flip?: true } = {}): EffectSpec => ({ art: 'wind', layer, at, from, seconds, light: true, ...extra ? { extra } : {}, ...flip ? { flip } : {}, keys: { x: [[0, 0], [seconds, dx, 'out']], y: [[0, 0], [seconds, dy, 'out']], s: [[0, size * .6], [seconds * .3, size, 'out']], sx: [[0, .7], [seconds * .4, 1.25, 'out'], [seconds, 1.5]], r: [[0, tilt - 5], [seconds, tilt + 5]], a: [[0, 0], [seconds * .18, 1], [seconds * .6, .9], [seconds, 0]] } });
/** 飄著的雪花：從一片範圍裡冒出來，被風帶走。編號固定，每次重播都一樣。 */
export const flakes = (from: number, [x, y]: readonly [number, number], count: number, { wide = 500, high = 120, wind = -260, rise = -120, seconds = 1.1, size = .24, seed = 1, layer = 'front', gap = .04 }: { readonly wide?: number; readonly high?: number; readonly wind?: number; readonly rise?: number; readonly seconds?: number; readonly size?: number; readonly seed?: number; readonly layer?: Layer; readonly gap?: number } = {}): EffectSpec[] =>
  Array.from({ length: count }, (_, i): EffectSpec => {
    const n = seed * 23 + i, long = seconds * pick(n + .5, .7, 1), big = size * pick(n + .2, .6, 1.3);
    return { art: 'flake', layer, light: true, at: [x + pick(n, -wide, wide), y + pick(n + .1, -high, high)], from: from + i * gap, seconds: long, fly: [wind * pick(n + .3, .4, 1.4), rise * pick(n + .4, .4, 1.5), 160, pick(n + .6, -200, 200)], ...i % 3 ? { extra: true as const } : {}, keys: { s: [[0, big * .3], [.12, big, 'out'], [long * .7, big], [long, 0, 'in']], white: [[0, .6], [long * .5, 0]] } };
  });
/** 冰鏡：翻著面出現、停在空中輕輕晃，到點碎開。 */
export const glass = (from: number, [x, y]: readonly [number, number], size: number, seconds: number, { tilt = 0, layer = 'back', extra }: { readonly tilt?: number; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({ art: 'mirror', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { s: [[0, size * .3], [.18, size * 1.12, 'out3'], [.28, size], [seconds, size]], sx: [[0, -.9], [.1, .1, 'lin'], [.2, 1.05, 'out'], [.3, 1]], y: [[0, 40], [.24, 0, 'out3'], [seconds, -14]], r: [[0, tilt - 24], [.24, tilt, 'out3'], [seconds, tilt + 4]], white: [[0, 1], [.2, 0], [Math.max(.21, seconds - .16), 0], [Math.max(.3, seconds - .05), 1]], cut: [[0, 0], [seconds - .06, 0], [seconds, .7, 'lin']] } });
/** 冰箭：筆直射出去，尖端朝著飛的方向。 */
export const dart = (from: number, seconds: number, [x, y]: readonly [number, number], [tx, ty]: readonly [number, number], size: number, { extra, layer = 'front' }: { readonly extra?: true; readonly layer?: Layer } = {}): EffectSpec => ({ art: 'rock-a', layer, at: [x, y], from, seconds, light: true, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, tx - x, 'in']], y: [[0, 0], [seconds, ty - y, 'in']], s: [[0, size * .5], [seconds * .4, size, 'out']], sy: [[0, 1], [seconds, 1.35]], r: [[0, Math.atan2(ty - y, tx - x) * 180 / Math.PI + 60]], white: [[0, .9], [seconds, .35]] } });
/** 貼著地往外擴的一圈光。 */
export const ripple = (from: number, x: number, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'shock', layer: 'back', at: [x, floor], from, seconds: .5, flat: .26, light: true, keys: { s: [[0, 1], [.5, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] }, ...more });
/** 一閃而過的光芒。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });

/** 仰頭長嚎：.16 秒內挺胸、鼻子朝天、耳朵往後貼，之後微微顫到 to。power 1 是登場時示威的幅度。尾巴另外用 `tails` 寫。 */
export const howl = (from: number, to: number, power = 1): Keys => {
  const open = from + .16, hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  const shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.floor((to - open - late) / .085) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .5 * i * .085 / (to - open)), i ? 'lin' : 'out3']);
  return {
    'body.x': shake(26 * power, 3 * power), 'body.y': hold(-6 * power), 'body.r': hold(4.4 * power), 'body.sy': hold(1 + .025 * power, 1), 'body.sx': hold(1 - .008 * power, 1),
    puff: hold(1.9 * power), turn: shake(-.2, .35 * power), nod: hold(-1),
    'head.r': shake(23 * power, 1.3, .02), 'head.x': hold(4 * power), 'head.y': hold(-4 * power), 'jaw.r': shake(-7, 2.4, .03), 'near-ear.r': hold(13), 'far-ear.r': hold(11),
    glow: shake(1.3 * power, .3),
  };
};

/** 換階時身上的冰爆出來：背後一圈光、貼著地的衝擊波、背上竄出的冰、往外捲的雪風。size 1 是第二階的分量。 */
export const burst = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [680, 430], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.7 * size, 'out3'], [.55, 3.1 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  ...impact(at, [690, 430], 1.3 * size, { layer: 'back' }), ripple(at + .02, 640, size), freeze(at + .02, 640, 1.9 * size, 1.4),
  gust(at + .03, [380, 420], [-620, -80], .95 * size, { seconds: .8, tilt: -4 }), gust(at + .05, [1060, 360], [600, -120], 1 * size, { seconds: .85, tilt: -12, layer: 'back', flip: true }),
  ...chunks(at + .02, [680, 440], 4 + Math.round(size * 3), { layer: 'back', speed: 1300 + 250 * size, size: .42 + .14 * size, spread: 74, seed: 5, seconds: 1.1, wide: 360 }),
  ...chips(at + .01, [700, 420], 6 + Math.round(size * 4), { speed: 1300 + 260 * size, size: .4 + .12 * size, spread: 72, seed: 8, seconds: 1.1, wide: 320 }),
  crack(at + .02, 660, 1.6, 1.3 * size, floor + 12), dust(at + .02, 300, -1, size, floor), dust(at + .02, 1080, 1, size, floor),
];
