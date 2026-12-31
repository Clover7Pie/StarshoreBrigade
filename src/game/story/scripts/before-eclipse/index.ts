import type { Script } from '../../types';

// 最後一戰。夜月認出牠，語氣放輕。不管這一場派誰出戰都說得通，所以不提誰上場。
export default {
  id: 'before-eclipse', title: '魔狼戰前', event: 'before:eclipse',
  place: { set: 'eclipse', shot: 'battle', toward: [.6, 2.4, -8], by: .12, seconds: 26, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { boss: 'eclipse', x: .7, z: -3.4, height: 4.2 },
  recap: '魔狼是夜月失散的夥伴。天象每一波換一次：日蝕時火和雷打得更重，月蝕時換成冰和暗。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '好大的狼……牠怎麼一直看著夜月？' },
    { who: 'yozuki', face: 'surprised', react: { chidori: 'normal' }, text: '……耳朵上的月牙，是我掛的。' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'sad' }, text: '牠陪我長大。墜落那天，走散了。' },
    { who: 'yukino', face: 'normal', text: '報告。項圈一直在抽牠。日蝕時火和雷變強，月蝕時換冰和暗。' },
    { who: 'homura', face: 'angry', loud: true, react: { chidori: 'angry' }, text: '懂了！敲碎那個項圈，把牠接回來！' },
  ],
} satisfies Script;
