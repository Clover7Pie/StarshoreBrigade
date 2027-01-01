import type { Script } from '../../types';

// 第二章開場，接在巨鹿戰後。四個人各想去不同的地方：三隻的順序由玩家選，這裡不能先決定。
// 夜月說溜嘴「是一群」，但還不說怎麼知道的。
export default {
  id: 'chapter-2', title: '第二章　三個方向', event: 'chapter:2',
  place: { set: 'harbor', shot: 'port', toward: [1.2, 4.6, -20], by: .05, seconds: 40, phase: 1 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  recap: '三塊碎片是同一把鎚子打的。火山、雪原、遺跡都有巨獸失控，先去哪裡都可以。',
  lines: [
    { who: 'homura', face: 'surprised', text: '三塊碎片擺在一起看，鎚痕一模一樣。' },
    { who: 'chidori', face: 'angry', text: '同一個壞蛋！在哪？我去找他！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'surprised' }, text: '……不是一個。是一群。' },
    { who: 'chidori', face: 'surprised', text: '妳又知道了？' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'angry' }, text: '風大，聽不見。' },
    { who: 'yukino', face: 'normal', react: { chidori: 'normal' }, text: '報告。火山、雪原、遺跡，三邊一樣急。先去哪都可以。' },
    { who: 'homura', face: 'happy', text: '先去火山！那裡的火，我想借來打鐵！' },
    { who: 'yukino', face: 'closed', text: '雪原。說明書寫著，手機要放在陰涼處。' },
    { who: 'yozuki', face: 'normal', react: { chidori: 'surprised' }, text: '遺跡。安靜。' },
    { who: 'chidori', face: 'happy', loud: true, text: '全部都去！路上再決定，好了快走！' },
  ],
} satisfies Script;
