import type { Line, Script } from '../../types';

// 夜月第一次現身。她認得碎片，但只露出一點口風；下一段（夜月加入）從千鳥問她是誰接下去。
// 舊玩家的夜月早就在隊上，不能再問她是誰，改成問碎片。
const found: readonly Line[] = [
  { who: 'chidori', face: 'happy', text: '醒了！牠的眼睛不凶了！' },
  { who: 'homura', face: 'surprised', react: { chidori: 'surprised' }, text: '核心裡又卡著一塊，和上次那塊一樣。' },
  { who: 'yozuki', face: 'normal', text: '……果然。這裡也有。' },
];

export default {
  id: 'after-stone', title: '玄龜戰後', event: 'after:stone',
  place: { set: 'stone', shot: 'battle', toward: [0, 3, -8], by: .1, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yozuki: 'right' },
  extra: { image: 'bosses/stone-calm', x: 1.15, z: -4.2, height: 5.2, foot: .045 },
  recap: '玄龜醒了，核心裡又有碎片。陌生的女劍士盯著它看。',
  lines: [
    ...found,
    { who: 'chidori', face: 'surprised', loud: true, react: { yozuki: 'closed' }, text: '哇！妳是誰？什麼時候站在那裡的？' },
  ],
  known: {
    who: 'yozuki', recap: '玄龜醒了，核心裡又有碎片。夜月好像見過，卻不肯說。',
    lines: [...found, { who: 'chidori', face: 'surprised', react: { yozuki: 'closed' }, text: '夜月，妳見過這塊鐵片？' }],
  },
} satisfies Script;
