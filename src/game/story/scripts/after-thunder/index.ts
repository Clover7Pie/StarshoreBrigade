import type { Script } from '../../types';

// 第三章兩隻的順序由玩家選：不說這是第幾台機器，也不提另外一個地方。語氣開始緊張：機器抽得更快、黑日變大。
export default {
  id: 'after-thunder', title: '天鵬戰後', event: 'after:thunder',
  place: { set: 'thunder', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/thunder-calm', x: .75, z: -4.2, height: 4.6, foot: .05 },
  recap: '天鵬醒了。山頂的機器抽得比以前都快，天上的黑日也變大了。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！羽毛蓬蓬的，好想抱一下！' },
    { who: 'yukino', face: 'surprised', react: { chidori: 'surprised' }, text: '報告。山頂的機器……抽得比之前都快。' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……黑日變大了。他們在趕時間。' },
    { who: 'homura', face: 'angry', loud: true, text: '那我們就比他們更快！走！' },
  ],
} satisfies Script;
