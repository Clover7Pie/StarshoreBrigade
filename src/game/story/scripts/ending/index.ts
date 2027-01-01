import type { Script } from '../../types';
import home from './home';

// 結局第一幕，接在魔狼戰後：黑日裂開、光還回去、太陽補圓，狼回到夜月身邊。
// 第二幕在 home.ts，看完這一幕會自己接下去。不提這一場是誰出戰。
export default {
  id: 'ending', title: '結局　放晴', event: 'ending',
  place: { set: 'eclipse', shot: 'battle', toward: [.4, 1.6, -8], by: .16, seconds: 40, footing: .62, phase: 2 },
  sides: { chidori: 'left', homura: 'left', yukino: 'left', yozuki: 'right' },
  extra: { image: 'bosses/eclipse-calm', x: .5, z: -2.8, height: 4.2, foot: .04 },
  // 在哪一幕略過都看同一句前情，所以要把整個結局說完。
  recap: home.recap, then: home,
  lines: [
    { text: '項圈裡的光，一顆一顆飛回天上。' },
    { who: 'yukino', face: 'surprised', picture: 'blackout-end', text: '報告。黑日……裂開了。' },
    { who: 'homura', face: 'surprised', loud: true, text: '搶來的光全倒出來了！快趴下！' },
    { text: '光落回海上、森林、雪原和山頂。巨獸們的核心，全都補滿了。' },
    { who: 'chidori', face: 'happy', loud: true, picture: null, sky: 0, text: '快看！太陽出來了！' },
    { text: '缺了好久的太陽，一點一點補圓。' },
    { picture: 'reunion', text: '大狼湊過來，額頭輕輕靠上夜月的額頭。' },
    { who: 'yozuki', face: 'sad', text: '……長大了。也瘦了。' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'sad' }, text: '走吧。這次不會走散了。' },
    { who: 'chidori', face: 'sad', picture: null, text: '我沒哭！是風太大！' },
    { who: 'yozuki', face: 'happy', text: '……嗯。風大。' },
  ],
} satisfies Script;
