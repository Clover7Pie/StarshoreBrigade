import type { Script } from '../../types';

// 第二章三隻的順序由玩家選：不說這是第幾台機器，也不提另外兩個地方。
// 夜月自己就把機器關了，但還是不說為什麼，等三隻都打完。
export default {
  id: 'after-sand', title: '帝蠍戰後', event: 'after:sand',
  place: { set: 'sand', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/sand-calm', x: .75, z: -4.2, height: 5.6, foot: .117 },
  recap: '帝蠍醒了。遺跡的沙瀑後面藏著一台機器，一直在抽走牠的核心。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！背上開了小花耶！' },
    { who: 'homura', face: 'surprised', react: { chidori: 'surprised' }, text: '沙瀑後面藏著機器！管子一路接到神殿底下！' },
    { who: 'yukino', face: 'normal', text: '報告。它在抽帝蠍的核心……咦，停了？' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'surprised' }, text: '……關好了。別看我，先帶牠去曬太陽。' },
  ],
} satisfies Script;
