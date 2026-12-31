import type { Script } from '../../types';

// 第三章兩隻的順序由玩家選，這裡不能提到另外一隻打過了沒。
export default {
  id: 'before-thunder', title: '天鵬戰前', event: 'before:thunder',
  place: { set: 'thunder', shot: 'battle', toward: [0, 3.2, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'thunder', x: .75, z: -3.8, height: 4 },
  recap: '全隊一起湊滿指定的顏色，就能把天鵬打下來。牌角的閃電，是能補上幾張。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '飛那麼高，我的劍砍不到啦！' },
    { who: 'yukino', face: 'normal', text: '報告。湊滿牠怕的那幾種顏色，牠就會掉下來。' },
    { who: 'homura', face: 'happy', loud: true, react: { chidori: 'surprised' }, text: '誰的牌都算數！全隊一起湊，把牠打下來！' },
    { who: 'chidori', face: 'happy', text: '好！掉下來以後，收招大家一起砍！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……太陽又缺了一塊。要快。' },
  ],
} satisfies Script;
