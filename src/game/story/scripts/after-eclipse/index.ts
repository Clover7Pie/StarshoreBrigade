import type { Script } from '../../types';

// 停在「牠安靜下來了」。日蝕結束、回到夜月身邊、之後的事都留給結局。
export default {
  id: 'after-eclipse', title: '魔狼戰後', event: 'after:eclipse',
  place: { set: 'eclipse', shot: 'battle', toward: [.4, 1.6, -8], by: .16, seconds: 26, footing: .62, phase: 2 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right', yozuki: 'right' },
  extra: { image: 'bosses/eclipse-calm', x: .5, z: -2.8, height: 4.2, foot: .04 },
  recap: '項圈碎了，魔狼安靜下來，一直看著夜月。',
  lines: [
    { who: 'yukino', face: 'normal', text: '報告。項圈停了。牠的呼吸……很平穩。' },
    { who: 'chidori', face: 'happy', text: '夜月，妳看。牠在看妳。' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'normal' }, text: '……不用再嚎了。我在這裡。' },
  ],
} satisfies Script;
