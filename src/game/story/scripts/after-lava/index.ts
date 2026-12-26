import type { Script } from '../../types';

// 第二章三隻的順序由玩家選：不說這是第幾台機器，也不提另外兩個地方。
// 夜月知道怎麼關，但還是不說為什麼，等三隻都打完。
export default {
  id: 'after-lava', title: '炎蜥戰後', event: 'after:lava',
  place: { set: 'lava', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/lava-calm', x: .75, z: -4.2, height: 5.6, foot: .117 },
  recap: '炎蜥醒了。火山裡藏著一台機器，一直在抽走牠的核心。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！牠趴著打呵欠了！' },
    { who: 'homura', face: 'surprised', react: { chidori: 'surprised' }, text: '岩縫裡有台機器，管子還對著牠的核心。' },
    { who: 'yukino', face: 'normal', text: '報告。機器還在轉，它在抽核心裡的光。' },
    { who: 'yozuki', face: 'angry', react: { chidori: 'angry' }, text: '……左邊那根先拔。別問我怎麼知道。' },
  ],
} satisfies Script;
