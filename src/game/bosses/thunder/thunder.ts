// 天鵬各招共用的零件：兩隻翅膀、兩腳、飛起來和趴下的互換、落雷、雷爆、風、羽毛。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, pick, toss, type Toss } from '../moves';
import type { BossAction, Easing, EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, pick } from '../moves';
/** 地面的高度；招式打在隊伍那邊的位置。 */
export const floor = 984, target = -250;
type Layer = EffectSpec['layer'];

// ── 兩套身體 ──
// 飛行和墜落是同一份骨架裡的兩套零件：平常把趴著的那套縮成 0，墜落時反過來。互換一定藏在白光裡。

/** 整段都在飛。 */
export const aloft: Keys = { 'low-body.s': [[0, 0]] };
/** 整段都趴著。腳下的雲渦散掉；命中的位置挪到趴著的胸口。 */
export const downed: Keys = { 'body.s': [[0, 0]], 'body.x': [[0, -140]], 'body.y': [[0, 200]], tide: [[0, 0]] };
/** 第 at 秒換成另一套，前後的白光一起寫好。to 是換成飛的還是趴的。 */
export const swap = (at: number, to: 'air' | 'low', hold = .05): Keys => {
  const off: Key[] = [[0, 1], [at - .004, 1], [at, 0, 'lin']], on: Key[] = [[0, 0], [at - .004, 0], [at, 1, 'lin']];
  return { 'body.s': to === 'air' ? on : off, 'low-body.s': to === 'air' ? off : on, tide: to === 'air' ? [[0, 0], [at, 0], [at + .4, 1, 'out']] : [[0, 1], [at - .3, 1], [at, 0]], flare: [[0, 0], [at - .06, 0], [at - .01, 1, 'in'], [at + hold, 1], [at + hold + .16, 0, 'out']] };
};

// ── 翅膀 ──

/** 翅膀舉多高：1 舉到最高、0 是定稿的樣子、−1 拍到最低。open 是飛羽張多開，正的張開、負的收攏。 */
export type Beat = readonly [at: number, up: number, open?: number, easing?: Easing];
const near = (up: number) => up > 0 ? -15 * up : -42 * up, late = .05;
/** 兩隻翅膀一起動。力量從肩膀傳到羽尖：翅臂先動，三片飛羽一片比一片晚，再由骨架的彈簧甩一下。 */
export const wings = (beats: readonly Beat[]): Keys => {
  const end = beats.at(-1)![0];
  const line = (value: (up: number, open: number) => number, wait: number): Key[] => beats.map(([at, up, open = 0, easing], i): Key => {
    // 頭尾要剛好對齊，中間才往後延
    const time = i === 0 || i === beats.length - 1 ? at : Math.min(at + wait, (at + beats[i + 1]![0]) / 2 + wait * .4, end - .004 * (beats.length - i));
    return easing ? [time, value(up, open), easing] : [time, value(up, open)];
  });
  return {
    'wing-arm.r': line(near, 0), 'wing-arm.sy': line(up => 1 - .1 * Math.max(0, -up), 0), 'wing-arm.sx': line(up => 1 - .05 * Math.abs(up), 0),
    'wing-a.r': line((up, open) => -7 * up - 9 * open, late * 1.5), 'wing-b.r': line((up, open) => -4.5 * up - 1.5 * open, late * 1.2), 'wing-c.r': line((up, open) => -2.5 * up + 5 * open, late),
    'far-c.r': line(up => up > 0 ? 6 * up : -16 * up, late * .5), 'far-c.sy': line(up => up > 0 ? 1 + .05 * up : 1 + .5 * up, late * .5),
    'far-a.r': line((up, open) => 5 * up - 6 * open, late * 1.6), 'far-b.r': line((up, open) => 3 * up + 2 * open, late * 1.3),
  };
};
/** 在空中拍翅膀：count 下，從 from 到 to，身體在翅膀往下壓的時候浮起來、抬翅膀的時候沉下去。power 1 是待機。 */
export const flap = (from: number, to: number, count: number, power = 1): readonly Beat[] => {
  const long = (to - from) / count;
  // 往下壓得快、舉起來慢，舉的時候飛羽收攏，少兜一點風
  return Array.from({ length: count }, (_, i) => from + i * long).flatMap((at): Beat[] => [[at + .3 * long, -.86 * power, .7 * power, 'io'], [at + .52 * long, -.5 * power, -.2], [at + long, .62 * power, -.35 * power, 'io']]);
};
/** 拍翅膀時身體的起伏。和 `flap()` 用同樣的 from、to、count。 */
export const bob = (from: number, to: number, count: number, high = 30, at = 0): Key[] => { const long = (to - from) / count; return Array.from({ length: count }, (_, i) => from + i * long).flatMap((t): Key[] => [[t + .14 * long, at + high * .35], [t + .46 * long, at - high], [t + long, at]]); };

/** 兩隻腳：往前伸多少（1 是整個往前抓、−1 是收到肚子下面），爪子張多開。近側的早一點。 */
export const legs = (beats: readonly (readonly [at: number, reach: number, grip?: number, easing?: Easing])[]): Keys => {
  const line = (value: (reach: number, grip: number) => number, wait = 0): Key[] => beats.map(([at, reach, grip = 0, easing], i): Key => { const time = i === 0 || i === beats.length - 1 ? at : Math.min(at + wait, (at + beats[i + 1]![0]) / 2); return easing ? [time, value(reach, grip), easing] : [time, value(reach, grip)]; });
  return { 'near-thigh.r': line(reach => 13 * reach), 'near-shank.r': line(reach => reach > 0 ? 16 * reach : -26 * reach, .02), 'near-foot.r': line((reach, grip) => 9 * reach + 14 * grip, .04), 'far-shank.r': line(reach => 18 * reach, .03), 'far-foot.r': line((reach, grip) => 8 * reach + 14 * grip, .06) };
};
/** 尾羽：抬高（正）或垂下，張開多少。 */
export const tail = (beats: readonly (readonly [at: number, up: number, open?: number, easing?: Easing])[]): Keys => {
  const line = (value: (up: number, open: number) => number): Key[] => beats.map(([at, up, open = 0, easing]): Key => easing ? [at, value(up, open), easing] : [at, value(up, open)]);
  return { 'tail-a.r': line((up, open) => -14 * up - 7 * open), 'tail-b.r': line((up, open) => -14 * up + 7 * open) };
};
/** 飄在旁邊的捲雲、閃電、電球：繞著原位慢慢飄，頭尾接得起來。 */
export const drift = (seconds: number, rounds = Math.max(1, Math.round(seconds / 2.8))): Keys => {
  const wave = (high: number, phase: number, times = rounds, base = 0): Key[] => Array.from({ length: times * 12 + 1 }, (_, i) => [i / (times * 12) * seconds, base + high * (Math.sin(i / 12 * Math.PI * 2 + phase) - Math.sin(phase)), 'lin']);
  // 閃電是一下一下抖的，不是飄的
  const jitter = (high: number, seed: number, base = 0): Key[] => { const n = Math.round(seconds / .14); return Array.from({ length: n + 1 }, (_, i) => [i / n * seconds, base + (i % n ? pick(seed + i, -high, high) : 0), 'lin']); };
  return { 'float-cloud.x': wave(26, .4), 'float-cloud.y': wave(-10, 1.4), 'float-cloud.sx': wave(.04, 2, rounds, 1), 'float-bolt.r': jitter(3, 11), 'float-bolt.sx': jitter(.07, 41, 1), 'float-ball.x': wave(18, 0), 'float-ball.y': wave(26, 1.1), 'float-ball.r': wave(20, .6) };
};
/** 接在最前面：這些數值第 0 秒都在原位，後面的段落就不用各自寫開頭。 */
export const still = (...all: readonly Keys[]): Keys => Object.fromEntries(all.flatMap(keys => Object.keys(keys)).map(name => [name, [[0, /\.s[xy]?$/.test(name) || name === 'tide' ? 1 : 0]] as const]));
/** 眼睛瞇著或睜大。 */
export const eyes = (keys: readonly Key[]): Keys => ({ 'eye.sy': keys });
/** 仰頭長鳴到 to，喙張大、整顆頭顫動。 */
export const cry = (from: number, to: number, power = 1): Keys => {
  const open = from + .13, count = Math.floor((to - open) / .08), shake = (value: number, by: number): Key[] => Array.from({ length: Math.max(1, count) + 1 }, (_, i): Key => [open + i * .08, value + (i % 2 ? by : -by) * (1 - .6 * i / (count + 1)), i ? 'lin' : 'out3']);
  return { 'head.r': shake(12 * power, 1.1), 'jaw.r': shake(-11 * power, 2), 'crest.r': shake(-12 * power, 2.4), glow: shake(1.1 * power, .3), puff: [[open, 1.4 * power, 'out3'], [to, 1.2 * power]] };
};

// ── 雷 ──

/** 一道從天上打到地上的雷。size 是粗細，再細也從畫面上緣外面打下來。一道只亮一下就散，不會連著閃。 */
export const pillar = (from: number, x: number, size: number, { seconds = .42, y = floor + 10, layer = 'back', extra, flip }: { readonly seconds?: number; readonly y?: number; readonly layer?: Layer; readonly extra?: true; readonly flip?: true } = {}): EffectSpec => ({
  art: 'pillar', layer, at: [x, y], from, seconds, light: true, ...extra ? { extra } : {}, ...flip ? { flip } : {},
  keys: { s: [[0, size]], sy: [[0, 1.3], [.05, Math.max(2.1, 3.8 / size), 'out3'], [seconds, Math.max(2.1, 3.8 / size)]], sx: [[0, .5], [.05, 1.5, 'out3'], [.16, 1.05], [seconds, .5, 'in']], white: [[0, .8], [.1, 0]], cut: [[0, 0], [seconds * .5, 0], [seconds, 1, 'lin']] },
});
/** 雷打中的地方炸開。 */
export const blast = (from: number, at: readonly [number, number], size: number, { layer = 'front', extra }: { readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({
  art: 'burst', layer, at, from, seconds: .46, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .3 * size], [.07, 1.1 * size, 'out3'], [.46, 1.3 * size, 'out']], r: [[0, size * 50], [.46, size * 50 + 16, 'out']], white: [[0, .9], [.06, .2], [.12, 0]], cut: [[0, 0], [.18, 0], [.46, 1, 'lin']] },
});
/** 雷沿著地面往上竄。 */
export const splash = (from: number, x: number, size: number, { seconds = .5, y = floor + 14, layer = 'front', extra, flip }: { readonly seconds?: number; readonly y?: number; readonly layer?: Layer; readonly extra?: true; readonly flip?: true } = {}): EffectSpec => ({
  art: 'splash', layer, at: [x, y], from, seconds, light: true, ...extra ? { extra } : {}, ...flip ? { flip } : {}, keys: { s: [[0, .7 * size], [.08, size, 'out']], sy: [[0, .1], [.08, 1.25, 'out3'], [.2, 1], [seconds, .4, 'in']], white: [[0, .7], [.09, 0]], cut: [[0, 0], [seconds * .5, 0], [seconds, 1, 'lin']] },
});
/** 貼著地往外擴的一圈雷。 */
export const ring = (from: number, x: number, size: number, { seconds = .6, y = floor, layer = 'back', extra }: { readonly seconds?: number; readonly y?: number; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({
  art: 'ring', layer, at: [x, y], from, seconds, flat: .26, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .5 * size], [seconds, 3.4 * size, 'out3']], spin: [[0, 0], [seconds, 60]], cut: [[0, 0], [seconds * .4, 0], [seconds, 1, 'lin']] },
});
/** 雷落在一點：雷柱、炸開、地上竄起的雷和裂痕。 */
export const thunderbolt = (from: number, x: number, size: number, { flip, extra }: { readonly flip?: true; readonly extra?: true } = {}): EffectSpec[] => [pillar(from, x, size, { layer: 'front', ...flip ? { flip } : {}, ...extra ? { extra } : {} }), splash(from + .02, x, .8 * size, extra ? { extra } : {}), blast(from + .01, [x, floor - 60 * size], .5 * size, { extra: true })];
/** 一閃而過的光芒。簡化演出時不畫。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });
/** 電球被吸過去。 */
export const gather = (from: number, on: string, count: number, far = 480, seconds = .4): EffectSpec[] => Array.from({ length: count }, (_, i): EffectSpec => { const a = i * 2.4, long = far * (1 + i % 3 * .2); return { art: 'ball', on, layer: i % 2 ? 'front' : 'back', at: [0, 0], from: from + i * .05, seconds, light: true, ...i % 2 ? { extra: true as const } : {}, keys: { x: [[0, Math.cos(a) * long], [seconds, 0, 'in']], y: [[0, Math.sin(a) * long * .66], [seconds, 0, 'in']], s: [[0, .08], [.12, .5, 'out'], [seconds, .08, 'in']], r: [[0, 0], [seconds, 260]] } }; });
/** 身上劈啪作響的一小截電。 */
export const crackle = (from: number, on: string, at: readonly [number, number], size = .3, turn = 0): EffectSpec => ({ art: 'bolt', on, layer: 'front', at, from, seconds: .2, light: true, extra: true, keys: { s: [[0, size * .6], [.05, size, 'out'], [.2, size * .9]], r: [[0, turn], [.2, turn + 12, 'lin']], white: [[0, .8], [.07, 0]], cut: [[0, 0], [.09, 0], [.2, 1, 'lin']] } });

// ── 風和羽毛 ──

/** 一陣風：從 at 掃到 by 那麼遠。圖的尖端朝左。 */
export const gust = (from: number, at: readonly [number, number], [dx, dy]: readonly [number, number], size: number, { seconds = .62, layer = 'front', extra, tilt = 0, flip }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly tilt?: number; readonly flip?: true } = {}): EffectSpec => ({
  art: 'gust', layer, at, from, seconds, ...extra ? { extra } : {}, ...flip ? { flip } : {},
  keys: { x: [[0, 0], [seconds, dx, 'out']], y: [[0, 0], [seconds, dy, 'out']], s: [[0, size * .6], [seconds * .3, size, 'out']], sx: [[0, .5], [seconds * .4, 1.15, 'out'], [seconds, 1.35]], sy: [[0, .7], [seconds * .3, 1], [seconds, .7]], r: [[0, tilt - 4], [seconds, tilt + 4]], cut: [[0, 0], [seconds * .45, 0], [seconds, 1, 'lin']] },
});
/** 射出去的雷羽：從 at 直直飛到 to，尖端朝著飛的方向。 */
export const dart = (from: number, [x, y]: readonly [number, number], [tx, ty]: readonly [number, number], size = 1, { seconds = .24, extra }: { readonly seconds?: number; readonly extra?: true } = {}): EffectSpec => ({
  art: 'dart', layer: 'front', at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, tx - x, 'in']], y: [[0, 0], [seconds, ty - y, 'in']], s: [[0, .5 * size], [.06, size, 'out']], sx: [[0, .7], [seconds, 1.25]], r: [[0, Math.atan2(y - ty, x - tx) * 180 / Math.PI]], white: [[0, .8], [.07, 0]] },
});
/** 爪子抓過去的三道弧光。 */
export const slash = (from: number, at: readonly [number, number], size: number, { tilt = 0, flip, layer = 'front', extra }: { readonly tilt?: number; readonly flip?: true; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({ art: 'slash', layer, at, from, seconds: .32, light: true, ...flip ? { flip } : {}, ...extra ? { extra } : {}, keys: { s: [[0, size * .7], [.07, size * 1.1, 'out3'], [.32, size * 1.2]], r: [[0, tilt + 16], [.08, tilt, 'out3'], [.32, tilt - 5]], sy: [[0, .5], [.07, 1.1], [.32, .5]], white: [[0, 1], [.1, .2]], cut: [[0, 0], [.13, 0], [.32, 1, 'lin']] } });
/** 掉下來的羽毛，左右飄著慢慢落。 */
export const plume = (from: number, [x, y]: readonly [number, number], art: 'plume-a' | 'plume-b' | 'plume-c', size = .5, aside = 90, down = 380, seconds = 1.5): EffectSpec => ({ art, layer: 'front', at: [x, y], from, seconds, extra: true, keys: { x: [[0, 0], [seconds * .34, aside], [seconds * .68, aside * .2], [seconds, aside * .9]], y: [[0, 0], [seconds, down, 'lin']], r: [[0, -30], [seconds * .34, 30], [seconds * .68, -24], [seconds, 20]], s: [[0, size]], cut: [[0, 0], [seconds - .3, 0], [seconds, 1, 'lin']] } });
/** 打散的羽毛往外飛。 */
export const feathers = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['plume-a', 'plume-b', 'plume-c'], from, at, count, 1500, { seconds: 1.05, size: .6, speed: 900, ...options });
/** 打碎的石頭。 */
export const rubble = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['shard-a', 'shard-b', 'shard-b'], from, at, count, 2600, { seconds: .95, size: .6, ...options });
/** 翅膀往下壓，把地上的水氣吹開。 */
export const downwash = (from: number, size = 1): EffectSpec[] => [dust(from, 420, -1, size, floor), dust(from + .03, 1040, 1, size, floor)];

/** 換階時身上的力量爆出來。size 1 是第二階的分量。 */
export const erupt = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [620, 500], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.7 * size, 'out3'], [.55, 3.1 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  blast(at, [620, 500], 2.1 * size, { layer: 'back' }), ...impact(at, [620, 500], 1.2 * size, { layer: 'back', star: false }), ring(at + .02, 720, 1.2 * size), splash(at + .03, 330, .8 * size), splash(at + .05, 1180, .85 * size, { flip: true }),
  gust(at + .03, [260, 520], [-560, -60], .7 * size, { seconds: .7, tilt: 4 }), gust(at + .05, [1160, 480], [520, -80], .7 * size, { seconds: .75, tilt: -6, layer: 'back', flip: true }),
  ...feathers(at + .02, [640, 460], 6 + Math.round(size * 4), { layer: 'back', speed: 1100 + 200 * size, size: .55 + .15 * size, spread: 80, seed: 5, seconds: 1.2, wide: 260 }), crack(at + .02, 720, 1.6, 1.3 * size, floor + 10), ...downwash(at + .02, 1.2 * size),
];

/** 平常飛在定稿的上面多高，爪子才不會像踩在地上。 */
const hover = -46;
/** 整段都在飛的動作：藏好趴著的那套，雲和閃電照樣飄。high 是整段抬高多少；最後要落地坐好的給 0。 */
export const air = (action: BossAction, high = hover): BossAction => ({ ...action, keys: { ...drift(action.seconds), ...aloft, ...action.keys, 'body.y': (action.keys['body.y'] ?? [[0, 0]]).map(([at, value, ...rest]): Key => [at, value + high, ...rest] as unknown as Key) } });
/** 整段都趴著的動作。 */
export const low = (action: BossAction): BossAction => ({ ...action, keys: { ...downed, ...action.keys } });
