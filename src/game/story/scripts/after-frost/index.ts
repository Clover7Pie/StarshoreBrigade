import type { Script } from '../../types';

// 第二章三隻的順序由玩家選：不說這是第幾台機器，也不提另外兩個地方。
// 夜月知道怎麼處理，但還是不說為什麼，等三隻都打完。
export default {
  id: 'after-frost', title: '九尾狐戰後', event: 'after:frost',
  place: { set: 'frost', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/frost-calm', x: .75, z: -4.2, height: 5.6, foot: .117 },
  recap: '九尾狐醒了。雪原底下埋著一台機器，一直在抽走牠的核心。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！九條尾巴都在搖！' },
    { who: 'yukino', face: 'normal', react: { chidori: 'surprised' }, text: '報告。雪堆底下有聲音，嗡嗡的。' },
    { who: 'homura', face: 'surprised', text: '是機器！管子插進冰裡，在抽牠的核心！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'angry' }, text: '……退後，我來關。聲音停了，牠才睡得好。' },
  ],
} satisfies Script;
