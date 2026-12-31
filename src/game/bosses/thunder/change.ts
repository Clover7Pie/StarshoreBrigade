// 換階和被打倒：在空中、墜落在地上都可能發生，共用同一套時間，只差前半段是哪一套身體。
import { air, chain, crack, crackle, cry, downwash, dust, erupt, feathers, flap, flare, floor, gather, gust, home, impact, legs, pillar, plume, ring, rubble, splash, still, swap, tail, thunderbolt, wings, type Beat } from './thunder';
import type { Keys } from '../moves';
import type { BossAction, EffectSpec, Key } from '../types';

/** 換階爆開的那一刻、叫到第幾秒、整段多長。 */
const plans = [
  { name: '換階雷雲', at: 1.02, call: 1.95, seconds: 2.8, size: 1 },
  { name: '換階萬雷', at: 1.5, call: 2.6, seconds: 3.6, size: 1.25 },
  { name: '換階天罰', at: 2.2, call: 3.4, seconds: 5.2, size: 1.6 },
] as const;
const white = (at: number, hold = .05): Keys => ({ flare: [[at - .03, 0], [at, 1, 'in'], [at + hold, 1], [at + hold + .15, 0, 'out']] });
/** 趴著蓄力：身體一下一下繃緊，最後整隻壓低，下一刻就衝回空中。 */
const strain = (at: number): Keys => {
  const beats = Math.round(at / .42), pulse = (rest: number, peak: number): Key[] => Array.from({ length: beats }, (_, i): Key[] => { const t = at * i / beats, k = (i + 1) / beats; return [[t + .02, rest], [t + at / beats * .4, rest + (peak - rest) * k, 'out']]; }).flat();
  return { 'low-body.sy': [...pulse(1, 1.05), [at, .9, 'in']], 'low-body.sx': [[0, 1], [at, 1.03, 'in']], 'low-wing.r': [...pulse(0, -6), [at, 3, 'in']], 'low-head.r': [...pulse(0, 9), [at, -4, 'in']], 'low-eye.sy': [[0, .55], [at * .6, .5], [at, 1.2, 'in']] };
};

/** 換到第 to 階（1～3）。down 是墜落在地上時換階：雷從地面竄起來，把牠整隻抬回空中。 */
export const evolve = (to: 1 | 2 | 3, down = false): BossAction => {
  const { name, at, call, seconds, size } = plans[to - 1]!, shout = cry(at, call, 1 + to * .06), last = to === 3, stamp = 3.86;
  // 蓄力時雙翅收起來包住身體，越包越緊；最後一階光會先全部熄掉，只剩兩下心跳。
  const coil: readonly Beat[] = to === 2
    ? [[0, .4], [.2, -.9, .9, 'out'], [.5, .9, -.2], [.72, -1, 1, 'out'], [1, .7, -1], [at - .08, .5, -1.2], [at + .1, 1.4, 1.4, 'out3']]
    : [[0, .4], [at * .4, -.3, -.7], [at * .75, -.55, -1], [at - .06, -.65, -1.2], [at + .1, 1.4, 1.3, 'out3']];
  const after: readonly Beat[] = last ? [[call, 1.25, 1.1], [stamp - .2, 1.45, .8], [stamp, -1.15, 1.2, 'in3'], [stamp + .3, -.6, .4], ...flap(stamp + .5, seconds, 1)] : [[call, 1.2, 1], ...flap(call + .1, seconds, 1, 1.1)];
  const rise = to === 2 ? -90 : -40, back = last ? 4.5 : call + .5;
  const wait: Keys = {
    'body.x': [[at * .5, 18], [at, 24]], 'body.y': to === 2 ? [[.2, 24], [.42, -46, 'out'], [.6, -30], [.94, rise, 'out'], [at, rise + 26]] : [[at * .5, 50], [at * .8, 58], [at, 70]], 'body.r': [[at * .6, -5], [at, -7]],
    puff: [[at * .6, 1], [at, 1.8]], turn: [[at, .6]], 'head.r': [[at * .5, -7], [at, -11]], 'head.x': [[at, 8]], 'jaw.r': [[at * .4, 6]], 'crest.r': [[at * .5, 8], [at, 12]], 'eye.sy': [[at * .5, .35], [at, .3], [at + .1, 1.3, 'out'], [seconds, 1]],
    glow: last ? [[.12, .8], [.5, -2.4, 'in'], [.92, -2.4], [.98, 1.1, 'out'], [1.16, -2], [1.34, -2], [1.4, 1.5, 'out'], [1.6, .2], [at, 1.9, 'in']] : [[at * .4, .7], [at * .6, .1], [at * .85, 1.2, 'in'], [at * .92, .6], [at, 1.9, 'in']],
  };
  const slam: Keys = last ? { 'body.x': [[stamp - .2, 40], [stamp, -40, 'in3']], 'body.y': [[stamp - .2, -110], [stamp, 34, 'in3'], [stamp + .24, 6, 'out']], 'body.r': [[stamp - .2, 9], [stamp, -7, 'in3']], 'head.r': [[stamp - .16, 9], [stamp + .04, -6, 'in3']], 'jaw.r': [[stamp, -12]], 'crest.r': [[stamp, -14, 'in']], glow: [[stamp, 1.8, 'in']], puff: [[stamp, -1, 'in']] } : {};
  const settled: Keys = { 'body.x': [[seconds, 0]], 'body.r': [[seconds, 0]], turn: [[at + .1, -.5, 'out3'], [seconds, 0]], 'head.x': [[at + .1, -8, 'out3'], [seconds, 0]] };
  const open: Keys = { 'body.x': [[at + .12, 0, 'out3'], [call, 10]], 'body.y': [[at + .14, rise - 60, 'out3'], [call, rise - 40]], 'body.r': [[at + .12, 10, 'out3'], [call, 7]] };
  const calls = home(seconds - .1, shout, { glow: .1, 'head.r': .08 });
  return air({
    name, seconds, next: 'idle',
    keys: chain(still(wait, shout, open), wait, white(at, last ? .08 : .05), open, shout, slam, settled, { 'body.y': [[back, -14], [seconds, 0]] }, calls,
      wings([...coil, ...after]), legs([[0, 0], [at * .6, -.9, -.6], [at, -1.1, -.8], [at + .1, .9, 1.2, 'out3'], [call, .3, .6], [seconds, 0]]), tail([[0, 0], [at, .6, -1], [at + .1, -.9, 1.5, 'out3'], [call, -.2, .8], [seconds, 0]]),
      down ? { ...strain(at), ...Object.fromEntries(Object.entries(swap(at + .012, 'air')).filter(([key]) => key !== 'flare')) } : {}),
    moments: [[at, 'launch'], ...last ? [[stamp, 'land'] as const] : [], [last ? 4.2 : call, 'recover']],
    holds: [[at + .02, .08 + to * .02, .05]],
    morph: [at + .01, .3],
    effects: [
      ...gather(at * .3, down ? 'low-chest' : 'core', 6 + to * 3, 520 + to * 60, .44), ...[.35, .55, .75].map((k, i) => crackle(at * k, down ? ['low-chest', 'low-wrist', 'low-face'][i]! : ['back', 'wrist', 'tip'][i]!, [0, 0], .32 + i * .05, i * 50)),
      ...last ? [.98, 1.4].flatMap((from, i): EffectSpec[] => [ring(from, 720, .7 + i * .3), flare(from, [560, down ? 760 : 520], 1.2 + i * .5, { layer: 'back' })]) : [], ...to === 2 && !down ? [...downwash(.16, 1.1), ...downwash(.68, 1.3)] : [],
      ...erupt(at, size), pillar(at + .1, -120, .9 + size * .3), pillar(at + .22, 1620, 1 + size * .3, { flip: true }), ...to > 1 ? [pillar(at + .4, 1300, 1.2, { extra: true }), pillar(at + .56, 60, 1.15, { flip: true, extra: true })] : [],
      ...down ? [...rubble(at, [640, 940], 8, { speed: 1300, spread: 80, seed: 91, wide: 420 }), ...downwash(at + .1, 1.6)] : [],
      ...last ? [ring(stamp, 720, 1.7), ...downwash(stamp, 1.8), ...thunderbolt(stamp, -160, 1.3), ...thunderbolt(stamp + .06, 1560, 1.3, { flip: true }), gust(stamp, [420, 800], [-900, -20], 1.1, { seconds: .8 }), gust(stamp + .04, [1060, 800], [800, -20], 1, { seconds: .8, flip: true, layer: 'back' }), crack(stamp, 720, 1.3, 1.3, floor + 10)] : [],
    ],
  });
};

const out = 1.4, land = 2.04, wash = 3.96;
/** 身上的電一處一處爆開：[第幾秒, 飛著時在哪裡, 趴著時在哪裡, 多大]。 */
const leaks = [[.34, 430, 330, 380, 820, .7], [.62, 940, 260, 960, 620, .85], [.86, 300, 480, 260, 850, 1], [1.06, 560, 470, 560, 760, 1.2]] as const;
/**
 * 被打倒：身上的電一處一處爆開，核心碎片從胸口衝出來，光同時熄掉；飛著的會從空中直直摔下來。
 * 停在頭上的碎片放出柔光，光裡的天鵬收好翅膀坐著，睜開溫和的眼睛。
 */
export const defeat = (down = false): BossAction => {
  const [cx, cy] = down ? [560, 760] : [560, 470], high = down ? -470 : -250;
  // 碎片離開胸口、停在頭上，最後往隊伍飛去。落地後牠比較低，碎片也停低一點
  const path: Keys = { x: [[0, 0], [.55, -30, 'out3'], [2.35, -50], [3.6, -30], [4.2, -900, 'in']], y: [[0, 0], [.55, high, 'out3'], [1, high + 26], [1.5, high - 6], [2, high + 20], [2.9, high], [3.6, high - 24], [4.2, high + 340, 'in']] };
  const falling: Keys = down ? {} : { 'body.y': [[out, 40], [out + .1, -70, 'out3'], [land - .02, 190, 'fall'], [land + .1, 200]], 'body.x': [[out, 30], [out + .1, 40, 'out3'], [land, -110, 'in'], [land + .1, -140]], 'body.r': [[out, -4], [out + .12, 14, 'out3'], [land, -20, 'in']] };
  const reset = wash + .002, hit = (from: number, by: number): Key[] => leaks.slice(0, 3).flatMap(([t], i): Key[] => [[t, from], [t + .09, from + by * (1 + i * .15), 'out']]);
  const flying: Keys = down ? { ...Object.fromEntries(['body.x', 'body.y'].map(key => [key, [[0, key === 'body.x' ? -140 : 200], [wash - .004, key === 'body.x' ? -140 : 200], [reset, 0, 'lin'], [6.6, 0]] as Key[]])) } : chain({
    'body.x': [[0, 0], [.1, 40, 'out3'], ...hit(26, 20), [1.3, 24]], 'body.y': [[0, 0], [.1, -24, 'out3'], ...hit(26, -34), [1.3, 46]], 'body.r': [[0, 0], [.1, 9, 'out3'], ...hit(-2, 9), [1.3, -5]],
    'head.r': [[0, 0], [.14, 15, 'out'], ...hit(-6, 17), [1.3, -9], [out + .12, 20, 'out3'], [land, -10, 'in'], [wash - .1, -8], [reset, 0, 'lin'], [6.6, 0]], 'jaw.r': [[0, 4], [.12, -14, 'out'], [.5, -4], [1.3, 2], [out + .1, -18, 'out3'], [land, 0], [6.6, 0]], 'eye.sy': [[0, 1], [out, 1.2], [out + .3, .3], [land, .1], [wash - .1, .1], [reset, 1, 'lin'], [6.6, 1]],
  }, falling, { 'body.x': [[wash - .004, -140], [reset, 0, 'lin'], [6.6, 0]], 'body.y': [[wash - .004, 200], [reset, 0, 'lin'], [6.6, 0]], 'body.r': [[land + .1, 0], [6.6, 0]] },
  wings([[0, .3], [.12, 1.2, 1, 'out3'], [.44, .2, -.4], [.7, 1, .9, 'out'], [.84, .1, -.3], [.96, 1.1, 1, 'out'], [1.3, -.5, -.8], [out + .1, 1.45, 1.3, 'out3'], [land, 1.3, -.8], [land + .2, 0], [6.6, 0]]), legs([[0, 0], [.12, -.8, -.5, 'out3'], [.7, .5, .8], [1.3, -.8], [out + .12, .9, 1, 'out3'], [land, -.9, -.6], [land + .2, 0], [6.6, 0]]), tail([[0, 0], [.14, -.9, 1, 'out3'], [1.3, .5, -.8], [out + .1, -1, 1.4, 'out3'], [land, -1, -.4], [land + .2, 0], [6.6, 0]]));
  const lying: Keys = {
    'low-body.sy': down ? [[0, 1], [.08, .92, 'out'], ...hit(.97, .07), [1.3, .93], [out + .08, 1.09, 'out3'], [land, .88, 'in'], [land + .16, 1.03, 'out'], [land + .36, .97], [wash, .98], [6.6, 1]] : [[0, 1], [land, .84], [land + .14, 1.05, 'out'], [land + .34, .96], [wash, .98], [6.6, 1]],
    'low-wing.r': down ? [[0, 0], [.1, -8, 'out3'], ...hit(0, -9), [1.3, 2], [out + .1, -17, 'out3'], [land, 4, 'in'], [land + .2, 0], [6.6, 0]] : [[0, 0], [land, -14], [land + .16, 4, 'in'], [land + .32, -2], [land + .5, 1], [6.6, 0]],
    'low-head.r': down ? [[0, 0], [.1, 10, 'out3'], ...hit(-1, 13), [1.3, -3], [out + .1, 22, 'out3'], [land, -5, 'in'], [land + .2, 1], [wash, -2], [6.6, 0]] : [[0, 0], [land, 12], [land + .14, -5, 'in'], [land + .3, 2], [wash, -2], [6.6, 0]],
    'low-eye.sy': [[0, down ? .6 : .4], [out, down ? 1.1 : .4], [land, .1], [6.6, .1]],
  };
  const body: Key[] = down ? [[0, 0], [reset - .006, 0], [reset, 1, 'lin'], [6.6, 1]] : [[0, 1], [land - .004, 1], [land, 0, 'lin'], [reset - .006, 0], [reset, 1, 'lin'], [6.6, 1]], ground: Key[] = down ? [[0, 1], [reset - .006, 1], [reset, 0, 'lin'], [6.6, 0]] : [[0, 0], [land - .004, 0], [land, 1, 'lin'], [reset - .006, 1], [reset, 0, 'lin'], [6.6, 0]];
  return air({
    name: '被打倒', seconds: 6.6, next: 'calm', settle: 60,
    keys: {
      ...flying, ...lying, 'body.s': body, 'low-body.s': ground,
      glow: [[0, 0], [.05, 1.6, 'out'], [.3, .2], [.34, 1.7, 'in'], [.54, .3], [.62, 1.9, 'in'], [.8, .5], [.86, 2.1, 'in'], [1, .9], [1.06, 2.3, 'in'], [1.24, 1.6], [out, 2.7, 'in'], [1.56, -.6, 'out'], [2.2, -5], [6.6, -5]],
      tide: down ? [[0, 0]] : [[0, 1], [out, 1], [land - .1, 0], [6.6, 0]], shed: [[0, 0], [1.9, 0], [3.9, 2.4, 'lin'], [6.6, 9, 'lin']],
      flare: [[0, 1], [.04, 1], [.13, 0, 'out'], [out - .04, 0], [out, 1, 'in'], [1.46, 1], [1.57, 0, 'out'], ...down ? [] : [[land - .05, 0], [land - .008, 1, 'in'], [land + .04, 1], [land + .18, 0, 'out']] as Key[], [3.76, 0], [3.9, 1, 'in'], [4.1, 1], [4.36, 0, 'io']], calm: [[0, 0], [wash - .02, 0], [wash + .02, 1, 'lin'], [6.6, 1]],
    },
    blink: [6],
    moments: [[out, 'launch'], [land, 'land'], [4.4, 'recover']],
    holds: [[.02, .1, .05], [out + .01, .14, .05], [land + .012, .07, .08]],
    effects: [
      ...leaks.flatMap(([from, ax, ay, lx, ly, size], i): EffectSpec[] => { const at = down ? [lx, ly] as const : [ax, ay] as const; return [flare(from, at, size), ...feathers(from, at, 3, { speed: 800, size: .4, toward: i % 2 ? 26 : -26, spread: 50, seed: 101 + i, seconds: .8 })]; }),
      flare(out, [cx, cy], 3, { layer: 'back', seconds: .7, keys: { s: [[0, 1.4], [.12, 3.4, 'out3'], [.7, 4]], r: [[0, 0], [.7, 16]], a: [[0, 1], [.3, .9], [.7, 0]] } }), ...impact(out, [cx, cy], 1.4, { layer: 'back', star: false }), ...feathers(out + .01, [cx + 80, cy], 12, { speed: 1300, spread: 80, seed: 121, seconds: 1.2, wide: 300 }),
      // 摔在地上
      ring(land, 660, 1.2), crack(land, 640, 1.8, 1.7, floor + 10), ...rubble(land, [640, 950], 9, { speed: 1100, spread: 78, seed: 131, wide: 620 }), dust(land, 260, -1, 1.4, floor), dust(land, 1060, 1, 1.4, floor), splash(land + .02, 300, .8), splash(land + .04, 1120, .8, { flip: true, extra: true }),
      plume(land + .1, [980, 380], 'plume-a', .55, 100, 480, 1.7), plume(land + .3, [420, 400], 'plume-c', .5, -90, 460, 1.7), plume(land + .5, [720, 340], 'plume-b', .5, 80, 500, 1.6),
      // 碎片停在頭上時光芒慢慢轉
      { art: 'rays', layer: 'front', at: [cx, cy], from: out + .01, seconds: 4.2, light: true, keys: { ...path, s: [[0, .2], [.3, .95, 'out'], [2.3, .85], [2.52, 1.5, 'out'], [3, 1], [3.6, .9], [4.2, .3, 'in']], r: [[0, 0], [4.2, 150, 'lin']], a: [[0, .5], [.3, .8], [4, .7], [4.2, 0]] } },
      { art: 'core', id: 'core', layer: 'front', at: [cx, cy], from: out + .01, seconds: 4.2, light: true, keys: { ...path, s: [[0, .2], [.18, .74, 'out3'], [.5, .56], [2.3, .56], [2.5, .7, 'out'], [3, .56], [3.6, .56], [4.2, .16, 'in']], r: [[0, -50], [.55, 10, 'out'], [1.4, -5], [2.4, 5], [3.4, -4], [4.2, -40, 'in']], white: [[0, 1], [.16, 0], [2.3, 0], [2.5, .8], [3, 0], [3.9, 0], [4.2, 1]] } },
      // 碎片放出柔光，把失控的力量洗掉
      { art: 'shock', layer: 'front', at: [cx - 40, cy + high], from: 3.68, seconds: .8, light: true, keys: { s: [[0, .4], [.8, 5.4, 'out']], spin: [[0, 0], [.8, 40]], cut: [[0, 0], [.3, 0], [.8, 1, 'lin']] } },
    ],
  }, 0);
};
