// 換階共用的咆哮，和身上零件爆出來的那一下。時間都是動作的第幾秒。
import type { EffectSpec, Key } from '../types';
import { crack, dust, impact, rubble, spray } from './water';

type Keys = Record<string, readonly Key[]>;
/** 把幾段接起來：同一個數值依序接在後面。 */
export const chain = (...parts: readonly Keys[]): Keys => { const all: Record<string, Key[]> = {}; for (const part of parts) for (const [name, list] of Object.entries(part)) (all[name] ??= []).push(...list); return all; };

/** 仰頭張鉗咆哮：.16 秒內整隻彈開，之後一直抖到 to。power 1 是登場時示威的幅度。 */
export const howl = (from: number, to: number, power = 1): Keys => {
  const open = from + .16, hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  const shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.floor((to - open - late) / .085) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .5 * i * .085 / (to - open)), i ? 'lin' : 'out3']);
  return {
    'body.x': shake(-20 * power, 7 * power), 'body.y': hold(6 * power), 'body.r': hold(4.8 * power), 'body.sy': hold(1 + .035 * power, 1), 'body.sx': hold(1 - .012 * power, 1),
    puff: hold(2 * power), turn: shake(-.2, .5 * power), nod: hold(-1.4),
    'shoulder.r': hold(2), 'shoulder.x': hold(-46 * power), 'big-upper-arm.r': hold(6 * power), 'big-fore.r': shake(8 * power, 1.4, .03), 'big-claw.r': shake(20, 2, .06), 'big-claw.s': hold(1 + .05 * power, 1), 'big-lower.r': shake(-22, 4, .06),
    'small-shoulder.r': hold(7), 'small-upper-arm.r': shake(32 * power, 2, .02), 'small-fore.r': shake(22, 4, .04), 'small-palm.r': shake(18, 6, .06), 'small-upper.r': shake(6, 12, .03), 'small-lower.r': shake(-6, 12, .03),
    glow: shake(1.6 * power, .35), tide: hold(1.1, 1),
  };
};
/** 收回待機的樣子。 */
export const home = (at: number, names: Keys, late: Readonly<Record<string, number>> = {}): Keys => Object.fromEntries(Object.keys(names).map(name => [name, [[at + (late[name] ?? 0), /\.s[xy]?$/.test(name) || name === 'tide' ? 1 : 0]] as const]));

/** 殼裡的力量爆出來：背後一圈光、貼著地的衝擊波、從殼上崩開的碎片。size 1 是第二階的分量。 */
export const burst = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [905, 330], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.6 * size, 'out3'], [.55, 3 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  ...impact(at, [905, 320], 1.4 * size, { layer: 'back' }),
  { art: 'shock', layer: 'back', at: [905, 948], from: at + .02, seconds: .5, flat: .26, light: true, keys: { s: [[0, 1.2], [.5, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] } },
  ...rubble(at, [880, 330], 6 + Math.round(size * 3), { layer: 'front', speed: 1350 + 300 * size, size: .55 + .15 * size, spread: 78, seed: 21, seconds: 1.15, wide: 330 }),
  ...spray(at + .03, [760, 900], 5 + Math.round(size * 3), { layer: 'back', speed: 1500 + 250 * size, size: .7 + .2 * size, spread: 72, seed: 5, seconds: 1.15 }),
  crack(at + .02, 860, 1.6, 1.2 * size, 966), dust(at + .02, 560, -1, size), dust(at + .02, 1250, 1, size),
];
