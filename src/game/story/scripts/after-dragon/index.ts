import type { Script } from '../../types';

// 白龍醒了，可是沒有人擋著黑日了。最後一句帶到最後一戰，先不說那是誰。
export default {
  id: 'after-dragon', title: '白龍戰後', event: 'after:dragon',
  place: { set: 'dragon', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/dragon-calm', x: .75, z: -4.2, height: 4.6, foot: .05 },
  recap: '白龍醒了。沒有牠擋著，黑日整個露了出來，遠處傳來狼的叫聲。',
  lines: [
    { who: 'chidori', face: 'normal', text: '醒了……辛苦你了。好好睡一覺吧。' },
    { who: 'yukino', face: 'surprised', react: { chidori: 'surprised' }, text: '報告。沒有牠擋著，黑日……全露出來了。' },
    { who: 'yozuki', face: 'closed', text: '……安靜。你們聽，有狼在叫。' },
  ],
} satisfies Script;
