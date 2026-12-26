import type { Script } from '../../types';

// 第二章三隻的順序由玩家選，這裡不能提到另外兩隻打過了沒。
export default {
  id: 'before-frost', title: '九尾狐戰前', event: 'before:frost',
  place: { set: 'frost', shot: 'battle', toward: [0, 3.2, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'frost', x: .75, z: -3.8, height: 4.1 },
  recap: '冰封的牌不能直接配。連消接到它，或用援護斬，冰就會破。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '好冷！鼻子快凍掉了！' },
    { who: 'yukino', face: 'normal', text: '報告。九尾狐把我們的牌冰住了。' },
    { who: 'chidori', face: 'angry', text: '點了都沒反應！用敲的行不行？' },
    { who: 'homura', face: 'happy', loud: true, react: { chidori: 'surprised' }, text: '敲不破啦！先配旁邊的，連消接過去冰就碎了！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……接不到的，請隊友用援護斬。' },
  ],
} satisfies Script;
