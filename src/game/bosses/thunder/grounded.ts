// 墜落之後的動作。戰鬥照站法的名字找：`fallen` 是待機，`fallen-in`、`fallen-out` 是摔下來和飛回去，其餘是趴著時的版本。
import type { Keys } from '../moves';
import type { BossAction, EffectSpec, Key } from '../types';
import { blast, chain, crack, crackle, dart, downwash, dust, feathers, flap, flare, floor, gather, gust, legs, low, pillar, pick, plume, ring, rubble, splash, swap, tail, target, thunderbolt, wings, air } from './thunder';
import { defeat, evolve } from './change';

const quiet = ({ flare: _, ...keys }: Keys): Keys => keys;

/** 墜落：天上的雷反過來劈中牠，兩翼一軟，頭下腳上摔在地上，彈一下才趴平。 */
const slam = .62;
const fall = air({
  name: '墜落', seconds: 1.5, next: 'fallen', settle: 40,
  keys: chain({
    'body.x': [[0, 0], [.1, 46, 'out3'], [.24, 40], [slam, -130, 'in'], [slam + .06, -140], [1.5, -140]], 'body.y': [[0, 0], [.1, -74, 'out3'], [.24, -66], [slam, 190, 'fall'], [slam + .06, 200], [1.5, 200]], 'body.r': [[0, 0], [.1, 13, 'out3'], [.24, 9], [slam, -22, 'in'], [1.5, 0]], turn: [[0, 0], [.1, 1.3, 'out3'], [slam, -.8, 'in'], [.9, 0], [1.5, 0]],
    'head.r': [[0, 0], [.12, 21, 'out3'], [.3, 12], [slam, -12, 'in'], [1.5, 0]], 'jaw.r': [[0, 4], [.1, -18, 'out3'], [slam, -10], [1.5, 4]], 'crest.r': [[0, 0], [.12, 20, 'out3'], [slam, 18], [1.5, 0]], 'eye.sy': [[0, 1], [.06, .2, 'out'], [1.5, 1]],
    glow: [[0, 0], [.03, 2.8, 'out'], [.26, .6], [.5, -.8], [1, -1.4], [1.5, -.9]],
    'low-body.sy': [[0, 1], [slam, .74], [slam + .13, 1.1, 'out'], [slam + .29, .93, 'in'], [slam + .45, 1.03, 'out'], [slam + .62, .99], [1.5, 1]], 'low-body.sx': [[0, 1], [slam, 1.1], [slam + .13, .97, 'out'], [slam + .29, 1.02, 'in'], [1.5, 1]], 'low-body.y': [[0, 0], [slam, 0], [slam + .13, -46, 'out'], [slam + .28, 0, 'in'], [1.5, 0]],
    'low-wing.r': [[0, 0], [slam, -20], [slam + .17, 5, 'in'], [slam + .32, -6, 'out'], [slam + .46, 2, 'in'], [1.5, 0]], 'low-head.r': [[0, 0], [slam, 16], [slam + .15, -6, 'in'], [slam + .32, 5, 'out'], [slam + .48, -2, 'in'], [1.5, 0]], 'low-eye.sy': [[0, .15], [1.1, .15], [1.5, .6]],
  }, wings([[0, .3], [.1, 1.4, 1.3, 'out3'], [.3, 1.2, .2], [slam, 1.35, -.9], [1.5, 0]]), legs([[0, 0], [.12, .9, 1, 'out3'], [slam, -.9, -.6], [1.5, 0]]), tail([[0, 0], [.12, -1, 1.4, 'out3'], [slam, -1, -.5], [1.5, 0]]), quiet(swap(slam, 'low')),
  { flare: [[0, 1], [.05, 1], [.14, 0, 'out'], [slam - .05, 0], [slam - .008, 1, 'in'], [slam + .04, 1], [slam + .19, 0, 'out']] }),
  moments: [[.02, 'launch'], [slam, 'land'], [1.24, 'recover']],
  holds: [[.05, .1, .06], [slam + .012, .1, .06]],
  effects: [
    pillar(0, 600, 1.9, { layer: 'front', seconds: .4 }), blast(.02, [580, 440], 1.7), flare(.01, [580, 440], 2.4), crackle(.2, 'wrist', [0, 0], .4), crackle(.3, 'back', [0, 0], .4, 60), ...feathers(.04, [640, 420], 8, { speed: 1100, spread: 90, seed: 211, wide: 240 }),
    ring(slam, 640, 1.8), ring(slam + .1, 640, 1.2, { extra: true }), blast(slam, [620, 860], 1.9, { layer: 'back' }), crack(slam, 640, .88, 2, floor + 10), ...rubble(slam, [640, 940], 13, { speed: 1500, size: .75, spread: 82, seed: 221, wide: 640, seconds: .8 }), splash(slam + .01, 220, 1.2), splash(slam + .03, 1120, 1.2, { flip: true }), dust(slam, 220, -1, 1.7, floor), dust(slam, 1080, 1, 1.7, floor), flare(slam, [600, 860], 2),
    ...feathers(slam, [680, 760], 9, { speed: 1000, spread: 86, seed: 231, wide: 420, seconds: .8 }), dust(slam + .12, 300, -1, .8, floor), dust(slam + .12, 1000, 1, .8, floor), plume(slam + .2, [900, 420], 'plume-a', .55, 100, 440, .66), plume(slam + .16, [380, 460], 'plume-c', .5, -90, 420, .7),
  ],
} satisfies BossAction);

/** 再飛起來：撐起上半身，雷從腳下竄起，猛拍一下翅膀衝回空中。 */
const lift = .4;
const rise = air({
  name: '再飛起來', seconds: 1.3, next: 'idle', settle: 60,
  keys: chain({
    'low-body.sy': [[0, 1], [.16, 1.05, 'out'], [lift, .88, 'in'], [1.3, 1]], 'low-wing.r': [[0, 0], [.18, -10, 'out'], [lift, 4, 'in'], [1.3, 0]], 'low-head.r': [[0, 0], [.16, 10, 'out'], [lift, -3, 'in'], [1.3, 0]], 'low-eye.sy': [[0, .6], [.14, 1.2, 'out'], [1.3, .6]],
    'body.x': [[0, -140], [lift, -110], [.62, 12, 'out3'], [1.3, 0]], 'body.y': [[0, 200], [lift, 180], [.64, -84, 'out3'], [.86, -56], [1.08, 14], [1.3, 0]], 'body.r': [[0, 0], [lift, 14], [.66, 4, 'out'], [1.3, 0]], 'head.r': [[0, 0], [lift, 12], [.7, -5, 'out'], [1.3, 0]], 'jaw.r': [[0, 4], [lift, -14], [.8, -6], [1.3, 4]], 'crest.r': [[0, 0], [lift, 14], [.62, -14, 'out'], [1.3, 0]], glow: [[0, -.9], [lift, 2, 'in'], [.8, .4], [1.3, 0]],
  }, wings([[0, 1.3, -.4], [lift, 1.4, .2], [lift + .16, -1.15, 1.3, 'in'], [.8, .9, -.3], ...flap(.8, 1.3, 1)]), legs([[0, -.8], [lift, -.6], [.6, .9, .6, 'out'], [1.3, 0]]), tail([[0, .6], [lift, .8, -.4], [.64, -.7, 1, 'out'], [1.3, 0]]), swap(lift, 'air')),
  moments: [[lift, 'launch'], [.95, 'recover']],
  effects: [...gather(.02, 'low-chest', 6, 460, .34), splash(lift, 380, 1), splash(lift + .02, 940, 1, { flip: true }), ring(lift, 640, 1.4), ...downwash(lift, 1.6), ...rubble(lift, [640, 950], 6, { speed: 1000, seed: 241, wide: 420, seconds: .8 }), ...feathers(lift, [660, 700], 5, { speed: 900, seed: 251, wide: 320, seconds: .8 }), ...downwash(lift + .1, 1.3)],
} satisfies BossAction);

/** 趴著喘氣：胸口起伏，翅膀想撐又撐不起來，身上偶爾竄過一小截電。 */
const rest = low({
  name: '墜落中待機', seconds: 3.2, loop: true, settle: 160,
  keys: {
    'low-body.sy': [[0, 1], [.7, 1.035], [1.5, .99], [2.3, 1.04], [3.2, 1]], 'low-body.sx': [[0, 1], [.7, .994], [1.5, 1.003], [2.3, .993], [3.2, 1]], 'low-wing.r': [[0, 0], [.8, -2], [1.3, 0], [1.86, -7, 'out'], [2.02, -5.4], [2.16, -7], [2.5, 1, 'in'], [2.7, 0], [3.2, 0]], 'low-head.r': [[0, 0], [.7, 2.6], [1.5, -1], [1.9, 6, 'out'], [2.3, 5], [2.6, -1.4, 'in'], [3.2, 0]], 'low-head.y': [[0, 0], [.7, -5], [1.5, 2], [2.3, -6], [3.2, 0]],
    'low-foot.r': [[0, 0], [1.8, 0], [1.96, 5], [2.4, -1], [3.2, 0]], 'low-eye.sy': [[0, .6], [1.6, .55], [1.86, 1, 'out'], [2.3, .9], [2.6, .6], [3.2, .6]], glow: [[0, -.9], [1.7, -.9], [1.9, .2, 'out'], [2.5, -.8], [3.2, -.9]],
  },
  blink: [1.1], effects: [crackle(.5, 'low-wrist', [-60, 60], .3), crackle(1.86, 'low-chest', [40, -40], .34, 40), crackle(2.7, 'low-face', [120, -60], .26, -20)],
});
const hurt = low({
  name: '墜落中受擊', seconds: .8, next: 'fallen', settle: 50,
  keys: {
    'low-body.sy': [[0, 1], [.07, .87, 'out3'], [.22, 1.06, 'out'], [.42, .97], [.8, 1]], 'low-body.sx': [[0, 1], [.07, 1.04, 'out3'], [.22, .985], [.8, 1]], 'low-body.x': [[0, 0], [.07, 34, 'out3'], [.24, 30], [.8, 0]], 'low-body.r': [[0, 0], [.08, 2.4, 'out3'], [.4, 0], [.8, 0]],
    'low-wing.r': [[0, 0], [.1, -13, 'out3'], [.3, 3, 'in'], [.46, -2], [.8, 0]], 'low-head.r': [[0, 0], [.1, 15, 'out3'], [.3, -4, 'in'], [.48, 2], [.8, 0]], 'low-foot.r': [[0, 0], [.1, 10, 'out3'], [.36, 0], [.8, 0]], 'low-eye.sy': [[0, .6], [.05, .2, 'out'], [.5, .3], [.8, .6]], glow: [[0, -.9], [.05, 1.2, 'out'], [.24, -.6], [.8, -.9]],
  },
  moments: [[.5, 'recover']],
  effects: [...feathers(.04, [520, 760], 4, { speed: 700, size: .44, toward: 20, spread: 60, seed: 261, seconds: .7 }), dust(.02, 940, 1, .7, floor)],
});

/** 趴著出招：撐起頭、舉起一隻翅膀召雷，翅膀拍在地上的時候雷剛好劈到隊伍。 */
const strike = (name: string, call: number, hit: number, seconds: number, size: number, effects: readonly EffectSpec[]): BossAction => {
  const shake = (rest: number, by: number): Key[] => Array.from({ length: Math.max(2, Math.floor((hit - .24 - call) / .09)) }, (_, i): Key => [call + .1 + i * .09, rest + (i % 2 ? by : -by), i ? 'lin' : 'out3']);
  return low({
    name, seconds, next: 'fallen', settle: 100,
    keys: {
      'low-body.sy': [[0, 1], [call * .5, .95], [call + .1, 1.08, 'out'], [hit - .16, 1.09], [hit, .9, 'in3'], [hit + .2, 1.03, 'out'], [hit + .5, .99], [seconds, 1]], 'low-body.r': [[0, 0], [call + .1, 1.6, 'out'], [hit - .16, 2], [hit, -1.6, 'in3'], [hit + .5, 0], [seconds, 0]],
      'low-wing.r': [[0, 0], [call * .5, 3], ...shake(-19 - size * 2, 1), [hit - .14, -25], [hit, 5, 'in3'], [hit + .2, -3, 'out'], [hit + .5, 0], [seconds, 0]], 'low-head.r': [[0, 0], [call * .5, -4], ...shake(17, 1.4), [hit - .14, 19], [hit, -5, 'in3'], [hit + .24, 3, 'out'], [seconds, 0]],
      'low-eye.sy': [[0, .6], [call, 1.2, 'out'], [hit + .3, 1], [seconds, .6]], glow: [[0, -.9], [call, 1.4, 'in'], [hit, 2.2, 'in'], [hit + .5, -.4], [seconds, -.9]],
    },
    moments: [[call, 'launch'], [hit, 'land'], [Math.min(seconds - .2, hit + .6), 'recover']], holds: [[hit + .004, .06 + size * .02, .06]],
    effects: [...gather(.06, 'low-chest', 5 + Math.round(size * 3), 460), crackle(call, 'low-wrist', [0, 0], .4), crackle(call + .2, 'low-chest', [0, -40], .36, 40), flare(call + .06, [230, 780], .8 + size * .3), ring(hit, 900, .7 * size), dust(hit, 1080, 1, size, floor), ...rubble(hit, [980, 960], 4, { speed: 800, seed: 271 }), ...effects],
  });
};
const spots = [target - 210, target + 40, target + 260] as const;
const strikes = {
  'fallen-feather': strike('墜落中雷羽', .46, .96, 2.1, .8, [
    ...spots.map((x, i) => dart(.74 + i * .025, [980 + i * 110, 480 + i * 60], [x, 920], .85 + pick(i, 0, .15), { seconds: .23 })), ...spots.flatMap((x, i) => [splash(.96 + i * .025, x, .6), blast(.96 + i * .025, [x, 890], .5, i ? { extra: true } : {})]), flare(.96, [target + 40, 880], 1.2)]),
  'fallen-storm': strike('墜落中雷雲風暴', .6, 1.4, 2.7, 1, [
    gust(1.2, [620, 800], [-1100, 60], 1.1, { seconds: .75, tilt: -4 }), gust(1.28, [560, 600], [-1050, 240], .95, { seconds: .75, tilt: -10 }), ...thunderbolt(1.4, target + 40, 1), ...thunderbolt(1.5, target - 260, .85, { flip: true }), crack(1.4, target + 40, 1.2, 1.1, 1000), flare(1.4, [target + 40, 860], 1.4)]),
  'fallen-barrage': strike('墜落中萬雷轟頂', .8, 1.7, 3.2, 1.2, [
    pillar(.96, 1500, 1.1), pillar(1.12, 1180, .95, { flip: true }), pillar(1.28, 960, .85, { extra: true }), ...thunderbolt(1.7, target + 30, 1.4), ...thunderbolt(1.75, target - 290, 1.15, { flip: true }), ...thunderbolt(1.8, target + 380, 1.15), crack(1.7, target + 30, 1.5, 1.6, 1000), flare(1.7, [target + 30, 820], 2)]),
  'fallen-judgment': strike('墜落中天罰神雷', .9, 2, 3.8, 1.5, [
    ...gather(.4, 'low-chest', 10, 640), pillar(1.1, 1480, 1.3, { flip: true }), pillar(1.34, 1120, 1.05, { extra: true }), ring(1, 640, 1.4), ...thunderbolt(2, target + 70, 1.9), blast(2, [target + 70, 860], 1.7), ...thunderbolt(2.06, target - 290, 1.3, { flip: true }), ...thunderbolt(2.11, target + 480, 1.2, { extra: true }), ring(2.02, target + 70, 1.9), crack(2, target + 70, 1.8, 2, 1000), flare(2, [target + 70, 820], 2.6)]),
};

export const grounded: Record<string, BossAction> = {
  fallen: rest, 'fallen-in': fall, 'fallen-out': rise, 'fallen-hurt': hurt, ...strikes,
  'fallen-evolve-2': evolve(1, true), 'fallen-evolve-3': evolve(2, true), 'fallen-evolve-4': evolve(3, true), 'fallen-defeat': defeat(true),
};
