import type { Script } from '../../types';

export default {
  id: 'after-crab', title: '巨蟹戰後', event: 'after:crab',
  place: { set: 'reef', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right' },
  extra: { image: 'story/crab-calm', x: .3, z: -3.4, height: 5.9, foot: .105 },
  recap: '巨蟹醒了，航道重新開通。牠的核心裡，卻卡著一塊沒人見過的金屬片。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！牠眼睛不發藍光了！' },
    { who: 'homura', face: 'surprised', text: '核心裡卡著這塊鐵片。怪了，我打鐵這麼多年，沒見過這種料。' },
    { who: 'chidori', face: 'happy', react: { homura: 'happy' }, text: '反正先收著！喂，大螃蟹，航道借過一下！' },
  ],
} satisfies Script;
