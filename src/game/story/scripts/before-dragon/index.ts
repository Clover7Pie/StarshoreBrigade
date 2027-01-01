import type { Script } from '../../types';

// 第三章最後一段前的重頭戲：天鵬和蛛后都打贏了才會來。白龍一直用月亮擋著黑日，撐到最後自己也失控，語氣要沉。
export default {
  id: 'before-dragon', title: '白龍戰前', event: 'before:dragon',
  place: { set: 'dragon', shot: 'battle', toward: [0, 3.2, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'dragon', x: .75, z: -3.8, height: 4.1 },
  recap: '滿月以後，要兩個人各打出 4 連或追擊，才能打碎月亮。',
  lines: [
    { who: 'yukino', face: 'normal', text: '報告。一直替大家擋著黑日的，就是這隻白龍。' },
    { who: 'chidori', face: 'surprised', text: '牠在幫我們？那……牠怎麼瞪著我？' },
    { who: 'yozuki', face: 'closed', text: '……撐太久了。牠自己，也快醒不過來了。' },
    { who: 'homura', face: 'angry', loud: true, react: { chidori: 'normal' }, text: '月亮一圓就會砸下來！兩個人各打出 4 連或追擊，把它打碎！' },
    { who: 'chidori', face: 'angry', react: { homura: 'normal' }, text: '……你擋夠久了。剩下的，換我們來！' },
  ],
} satisfies Script;
