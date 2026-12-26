// 巨蟹各招共用的特效零件：水花和碎石。回傳一組 `EffectSpec`，時間都是動作的第幾秒。沙塵、撞擊、地裂是每隻首領共用的。
import { toss, type Toss } from '../moves';
import type { EffectSpec } from '../types';

export { crack, dust, impact } from '../moves';
const drops = ['drop-a', 'drop-b', 'drop-d', 'drop-e', 'drop-c'], rocks = ['rock-a', 'rock-c', 'shard-a', 'rock-d', 'rock-b', 'shard-b', 'coral'];

export const spray = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(drops, from, at, count, 2600, options).map(effect => ({ ...effect, fly: [effect.fly![0], effect.fly![1], effect.fly![2], effect.fly![3] * .3] as const }));
export const rubble = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(rocks, from, at, count, 3000, { seconds: 1.05, size: .7, ...options });

/** 一道浪從地面長高：art 和 `s`、`sy`、`cut` 的時間都從 from 算起。 */
export const wave = (art: EffectSpec['art'], from: number, seconds: number, at: readonly [number, number], keys: NonNullable<EffectSpec['keys']>, more: Partial<EffectSpec> = {}): EffectSpec => ({ art, layer: 'back', at, from, seconds, keys, ...more });
