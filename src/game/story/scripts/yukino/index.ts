import type { Script } from '../../types';

export default {
  id: 'yukino', title: '雪乃報到', event: 'join:yukino',
  place: { set: 'harbor', shot: 'port', toward: [1.2, 4.6, -20], by: .05, seconds: 40 },
  sides: { chidori: 'left', homura: 'left', yukino: 'right' },
  recap: '雪乃加入了。她一板一眼，守得很牢，手機還在學。',
  lines: [
    { who: 'yukino', face: 'normal', text: '報告！守護騎士雪乃，前來協防。' },
    { who: 'chidori', face: 'surprised', text: '哇，好正經！叫我千鳥就好！' },
    { who: 'yukino', face: 'normal', react: { chidori: 'angry' }, text: '是，「千鳥就好」閣下。' },
    { who: 'chidori', face: 'happy', text: '才不是那樣叫！手機拿著，有事就打給我！' },
    { who: 'yukino', face: 'surprised', text: '這塊發光的板子……要朝哪裡打？' },
    { who: 'homura', face: 'happy', loud: true, text: '哈哈哈！劍先收起來，那是電話！' },
    { who: 'yukino', face: 'closed', text: '……失禮了。說明書，我今晚背完。' },
    { who: 'yukino', face: 'happy', react: { homura: 'normal' }, text: '不過，擋招我很在行。防守請交給我。' },
  ],
} satisfies Script;
