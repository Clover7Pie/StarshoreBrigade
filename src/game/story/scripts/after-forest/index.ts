import type { Script } from '../../types';

// 第一章的結尾：碎片不只一片，是有人打進去的。最後一句帶到第二章的三個地方，先去哪裡由玩家選。
// 夜月知道得比別人多，但還不說是誰、為什麼知道，等第二章結束。
export default {
  id: 'after-forest', title: '巨鹿戰後', event: 'after:forest',
  place: { set: 'forest', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/forest-calm', x: .9, z: -4.2, height: 5.2, foot: .06 },
  recap: '巨鹿醒了。碎片是有人打進核心的，火山、雪原、遺跡也出事了。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！牠角上開花了！' },
    { who: 'homura', face: 'surprised', react: { chidori: 'surprised' }, text: '第三塊碎片。邊上有鎚痕，是人打進去的。' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'angry' }, text: '……不是意外。有人要牠們失控。' },
    { who: 'yukino', face: 'normal', text: '報告。火山、雪原、遺跡，也有巨獸失控了。' },
  ],
} satisfies Script;
