import type { Script } from '../../types';

// 第二章三隻的順序由玩家選，這裡不能提到另外兩隻打過了沒。
export default {
  id: 'before-sand', title: '帝蠍戰前', event: 'before:sand',
  place: { set: 'sand', shot: 'battle', toward: [0, 3.2, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'sand', x: .75, z: -3.8, height: 3.7 },
  recap: '配完第一對，流沙上的牌會往箭頭移一格。按住牌，就能先看移完的樣子。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '咦？！牌底下的沙在動！' },
    { who: 'yukino', face: 'normal', text: '報告。配完第一對，流沙上的牌會往箭頭移一格。' },
    { who: 'chidori', face: 'angry', text: '那我看好的牌，不就跑掉了！' },
    { who: 'homura', face: 'happy', loud: true, react: { chidori: 'surprised' }, text: '先別急著放手！按住牌，就看得到移完的樣子！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……讓流沙把要的牌，送到一起。' },
  ],
} satisfies Script;
