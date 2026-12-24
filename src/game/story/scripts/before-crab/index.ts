import type { Script } from '../../types';

export default {
  id: 'before-crab', title: '巨蟹戰前', event: 'before:crab',
  place: { set: 'reef', shot: 'battle', toward: [0, 3.4, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right' },
  extra: { boss: 'crab', x: .4, z: -3.4, height: 5.2 },
  recap: '巨蟹會囤牌，囤越多下一招越痛。一招打出 4 連以上，就能震碎牠的牌陣。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '好大！……管他的，我先上！' },
    { who: 'homura', face: 'surprised', loud: true, react: { chidori: 'angry' }, text: '別急！牠在囤牌，囤越多，下一招越痛！' },
    { who: 'chidori', face: 'normal', text: '那就不讓牠囤啊。怎麼弄？' },
    { who: 'homura', face: 'happy', text: '一招打出 4 連以上，牌陣就碎給妳看！' },
    { who: 'chidori', face: 'happy', loud: true, react: { homura: 'surprised' }, text: '4 連？我打 5 連！走了！' },
  ],
} satisfies Script;
