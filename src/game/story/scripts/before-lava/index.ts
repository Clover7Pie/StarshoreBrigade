import type { Script } from '../../types';

// 第二章三隻的順序由玩家選，這裡不能提到另外兩隻打過了沒。
export default {
  id: 'before-lava', title: '炎蜥戰前', event: 'before:lava',
  place: { set: 'lava', shot: 'battle', toward: [0, 3.2, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'lava', x: .75, z: -3.8, height: 3.7 },
  recap: '牌上的炸彈要先打掉，留到收招就會爆，一排最多扣 2 血。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '好燙！地板在冒泡耶！' },
    { who: 'yukino', face: 'normal', text: '報告。炎蜥在我們的牌上黏了炸彈。' },
    { who: 'chidori', face: 'angry', text: '炸彈？！哪張？我現在就打！' },
    { who: 'homura', face: 'happy', loud: true, react: { chidori: 'happy' }, text: '對，這次手要快！打掉就拆了，留到收招就會炸！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……拆不完也別慌。一排最多扣兩滴血。' },
  ],
} satisfies Script;
