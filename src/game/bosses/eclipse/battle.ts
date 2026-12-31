import type { Note } from '../../audio/score';
import { describeMechanic } from '../../core/state';
import type { BossBattleDef } from '../battle';

const howls: readonly (readonly Note[])[] = [
  [{ name: 'howl', rate: 1, level: .95 }],
  [{ name: 'howl', rate: .82 }, { name: 'gong', rate: .7, delay: .1, level: .7 }],
  [{ name: 'howl', rate: .66 }, { name: 'howl', rate: .99, delay: .12, level: .55 }, { name: 'gong', rate: .5, delay: .1 }],
];

/** 魔狼。單數波日蝕、雙數波月蝕，一律讀規則核心的 `stage`；天空、身上的記號和牌框在開波的同一刻一起換。 */
export default {
  set: 'eclipse', tall: 3.7, brow: .74,
  strikes: {
    eclipse1: { action: 'dusk', wind: 480, swing: 180 },
    eclipse2: { action: 'bloodhowl', wind: 640, swing: 200 },
    eclipse3: { action: 'blacksun', wind: 760, swing: 220 },
    eclipse4: { action: 'eternal', wind: 960, swing: 240 },
  },
  shell: ['#8f8ab8', '#1c1730'], core: ['#fff3c8', '#ffc14a', '#5f86e8'], card: 'bosses/eclipse-card',
  // 三次狼嚎都要聽得完、看得完：登場又長又穩，換階一次比一次重，最後一次斷在喉嚨裡。全部可以點一下跳過。
  pace: {
    enter: { land: 440, roar: 1200, done: 2420, over: 3150, leave: 1180 },
    evolve: { burst: 560, done: 1780, leave: 1260 },
    defeat: { core: 780, land: 2760, calm: 4000, fly: 6200, home: 6650, over: 7500 },
  },
  closeups: { enter: { frame: [.6, .56], by: .3 }, evolve: { frame: [.6, .56], by: .3 }, defeat: { frame: [.55, .46], by: .3 } },
  voice: {
    evolve: to => howls[to - 1] ?? [],
    last: [{ name: 'howl', rate: 1.24, delay: 2.2, level: .4 }],
    sky: moon => moon ? [{ name: 'gong', rate: 1.3, level: .55 }, { name: 'wind', rate: 1.15, level: .6 }] : [{ name: 'gong', rate: .85, level: .6 }, { name: 'fire', rate: .8, level: .4 }],
  },
  // 打贏之後太陽回來。
  mechanic: { sky: state => state.boss > 0 && describeMechanic('eclipse', state).stage === 'moon' ? 1 : 0 },
} satisfies BossBattleDef;
