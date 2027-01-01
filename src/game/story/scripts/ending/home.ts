import type { Script } from '../../types';

// 結局第二幕：回到港口放晴。依序交代那群人的下場、殘留能量復發（之後自由討伐的理由）、夜月的星星和去留。
// 只從 index.ts 接過來，圖鑑館不另外列一段。
export default {
  id: 'ending-home', title: '結局　放晴', event: 'ending',
  place: { set: 'harbor', shot: 'port', toward: [1.2, 4.6, -20], by: .05, seconds: 60, phase: 2 },
  sides: { chidori: 'left', homura: 'left', yukino: 'left', yozuki: 'right' },
  extra: { image: 'bosses/eclipse-calm', x: .6, z: -2.2, height: 2.6, foot: .04 },
  recap: '日蝕結束，狼回到夜月身邊，她決定留下來。殘留能量偶爾會讓巨獸復發，再去叫醒就好。',
  lines: [
    { sky: 4, text: '回到星岸港那天，雲全散了。' },
    { who: 'yukino', face: 'normal', picture: 'blockade', text: '報告。那群人搭船想逃，全被巨蟹堵在外海。' },
    { who: 'chidori', face: 'happy', text: '大螃蟹！這次堵得好！' },
    { who: 'homura', face: 'happy', picture: null, text: '罰他們把機器拆光！拆下來的鐵，歸我！' },
    { who: 'yozuki', face: 'closed', text: '……拆完，再把偷的光還回去。' },
    { who: 'yukino', face: 'normal', text: '核心裡還有殘留能量，巨獸偶爾會復發。' },
    { who: 'chidori', face: 'happy', loud: true, text: '那就再去叫牠們起床！我最會了！' },
    { who: 'yozuki', face: 'normal', text: '……牠也會。到時候，我去叫。' },
    { who: 'homura', face: 'surprised', react: { yozuki: 'surprised' }, text: '咦？那顆星星，昨天有亮嗎？' },
    { who: 'yozuki', face: 'surprised', text: '……是我家。' },
    { who: 'chidori', face: 'sad', text: '那……妳要回去了嗎？' },
    { who: 'yozuki', face: 'closed', text: '風大，聽不見。' },
    { who: 'yukino', face: 'normal', react: { yozuki: 'surprised' }, text: '報告。今天沒有風。' },
    { who: 'yozuki', face: 'happy', text: '……我說，不走。飯糰還沒吃完。' },
    { who: 'homura', face: 'happy', loud: true, text: '哈哈哈！小閃電，這次別放到發霉啊！' },
    { who: 'chidori', face: 'angry', react: { yozuki: 'closed' }, text: '才不會！好了快走，信都遲到了！' },
    { picture: 'departure', hold: 2.5, text: '星岸破魔團，今天也出發了。' },
  ],
} satisfies Script;
