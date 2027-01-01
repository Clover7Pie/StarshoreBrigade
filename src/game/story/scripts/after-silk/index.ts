import type { Script } from '../../types';

// 第三章兩隻的順序由玩家選：不說這是第幾台機器，也不提另外一個地方。語氣開始緊張：核心全送往黑日。
export default {
  id: 'after-silk', title: '蛛后戰後', event: 'after:silk',
  place: { set: 'silk', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/silk-calm', x: .75, z: -4.2, height: 4.9, foot: .033 },
  recap: '蛛后醒了。菌菇底下的機器把核心全送往黑日，那邊快要滿了。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！眼睛圓滾滾的，好可愛！' },
    { who: 'homura', face: 'surprised', react: { chidori: 'surprised' }, text: '菌菇底下藏著機器！管子一路通到洞頂外面！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……全往黑日送。那邊，快滿了。' },
    { who: 'yukino', face: 'happy', text: '報告。牠織了圍巾給我們……趕路用的。' },
  ],
} satisfies Script;
