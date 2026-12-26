import type { Script } from '../../types';

export default {
  id: 'before-forest', title: '巨鹿戰前', event: 'before:forest',
  place: { set: 'forest', shot: 'battle', toward: [0, 3.2, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'forest', x: .9, z: -3.8, height: 4.6 },
  recap: '消掉種子，巨鹿會回血；放著不管，收招時自己會枯。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '森林站起來了！……咦，那是鹿角？' },
    { who: 'yukino', face: 'normal', text: '報告。牠在我們的牌上撒了種子。' },
    { who: 'chidori', face: 'angry', text: '長在我的牌上？全部拔光！' },
    { who: 'homura', face: 'surprised', loud: true, react: { chidori: 'surprised' }, text: '慢著！拔一顆，牠就補一次血！先想清楚再拔！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……放著就好。收招的時候，自己會枯。' },
  ],
} satisfies Script;
