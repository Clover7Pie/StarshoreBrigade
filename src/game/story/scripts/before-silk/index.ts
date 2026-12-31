import type { Script } from '../../types';

// 第三章兩隻的順序由玩家選，這裡不能提到另外一隻打過了沒。
export default {
  id: 'before-silk', title: '蛛后戰前', event: 'before:silk',
  place: { set: 'silk', shot: 'battle', toward: [0, 3.2, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'silk', x: .75, z: -3.8, height: 3.8 },
  recap: '消掉連著絲的牌，另一端那張也會一起消，還能幫隊友接出連消。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '咦？！我的牌跟妳們的，被絲綁在一起了！' },
    { who: 'yukino', face: 'normal', text: '報告。消掉連著的牌，隊友那張也會一起消。' },
    { who: 'homura', face: 'happy', loud: true, react: { chidori: 'surprised' }, text: '消得漂亮，還能幫她接出連消！' },
    { who: 'chidori', face: 'happy', text: '我這邊一拉，妳們那邊也跟著連！好耶！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……天越來越暗。別拉錯條。' },
  ],
} satisfies Script;
