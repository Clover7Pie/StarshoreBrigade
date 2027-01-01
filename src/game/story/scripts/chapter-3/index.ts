import type { Script } from '../../types';

// 第二章收尾，也是第三章開場。三隻都打贏才會演，所以可以說「那三台機器」，但不說先後。
// 夜月承認毀掉她故鄉的是同一批人；「本來不是」留給魔狼戰前才說破。最後帶到山頂和地底，先去哪裡由玩家選。
export default {
  id: 'chapter-3', title: '第三章　不亮的星星', event: 'chapter:3',
  place: { set: 'harbor', shot: 'port', toward: [1.2, 4.6, -20], by: .05, seconds: 60, phase: 2 },
  sides: { chidori: 'left', homura: 'left', yukino: 'left', yozuki: 'right' },
  recap: '毀掉夜月故鄉的，和打碎片的是同一批人。天上出現黑日，太陽缺了一角。',
  lines: [
    { who: 'homura', face: 'normal', text: '夜月，那三台機器妳都會關。在哪學的？' },
    { who: 'yozuki', face: 'closed', react: { homura: 'surprised' }, text: '……在家裡。那種東西，以前到處都是。' },
    { who: 'yozuki', face: 'normal', picture: 'homeworld', text: '我家是一顆星星。被他們抽到不亮了。' },
    { who: 'chidori', face: 'sad', text: '就妳一個人逃出來？' },
    { who: 'yozuki', face: 'closed', close: true, text: '……本來不是。' },
    { who: 'yukino', face: 'sad', picture: null, text: '毀掉閣下故鄉的，和打碎片的……是同一批人？' },
    { who: 'yozuki', face: 'sad', text: '同一批人。看到第一塊，就認出來了。' },
    { who: 'homura', face: 'angry', loud: true, react: { yozuki: 'surprised' }, text: '怎麼不早說！一個人悶著，爐火都會熄！' },
    { who: 'yozuki', face: 'closed', text: '說了，妳們就會想插手。' },
    { who: 'chidori', face: 'angry', loud: true, react: { yozuki: 'surprised' }, text: '早就插手啦！飯糰分妳一半，不准再說沒事！' },
    { who: 'yozuki', face: 'normal', react: { chidori: 'happy' }, text: '……沒發霉吧。' },
    { who: 'yukino', face: 'surprised', react: { yozuki: 'surprised' }, text: '報告。雲後面的太陽……缺了一角。' },
    { who: 'yozuki', face: 'angry', text: '黑日。我家最後那天，也是這樣。' },
    { who: 'chidori', face: 'angry', text: '那就趁它還沒吃飽，把它關掉！' },
    { who: 'homura', face: 'happy', text: '山頂和地底都有機器在響。挑一個，走！' },
  ],
} satisfies Script;
