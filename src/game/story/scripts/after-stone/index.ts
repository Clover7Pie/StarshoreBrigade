import type { Script } from '../../types';

// 夜月第一次現身。她認得碎片，但只露出一點口風；下一段（夜月加入）從千鳥問她是誰接下去。
export default {
  id: 'after-stone', title: '玄龜戰後', event: 'after:stone',
  place: { set: 'stone', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yozuki: 'right' },
  extra: { image: 'bosses/stone-calm', x: .3, z: -3.4, height: 5.2, foot: .045 },
  recap: '玄龜醒了，核心裡又有碎片。陌生女孩盯著它看。',
  lines: [
    { who: 'chidori', face: 'happy', text: '醒了！牠背上的瀑布又流下來了！' },
    { who: 'homura', face: 'surprised', react: { chidori: 'surprised' }, text: '核心裡又卡著一塊，和上次那塊一樣。' },
    { who: 'yozuki', face: 'normal', text: '……果然。這裡也有。' },
    { who: 'chidori', face: 'surprised', loud: true, react: { yozuki: 'closed' }, text: '哇！妳是誰？什麼時候站在那裡的？' },
  ],
} satisfies Script;
