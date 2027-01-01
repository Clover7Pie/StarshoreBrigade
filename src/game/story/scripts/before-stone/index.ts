import type { Script } from '../../types';

export default {
  id: 'before-stone', title: '玄龜戰前', event: 'before:stone',
  place: { set: 'stone', shot: 'battle', toward: [0, 3.4, -8], by: .12, seconds: 24, footing: .62, phase: 0 },
  sides: { chidori: 'left', homura: 'right', yukino: 'right' },
  extra: { boss: 'stone', x: 1.05, z: -3.8, height: 4.9 },
  recap: '第一對先敲破岩甲，第二對和追擊才打得痛。',
  lines: [
    { who: 'chidori', face: 'surprised', text: '島在動？……不對，這整座是烏龜！' },
    { who: 'yukino', face: 'normal', text: '報告。岩甲全部扣緊了，一片都沒鬆。' },
    { who: 'homura', face: 'happy', react: { chidori: 'normal' }, text: '一人敲一片！第一對先把岩甲敲開！' },
    { who: 'chidori', face: 'angry', text: '可是第一下打上去，不太痛耶？' },
    { who: 'homura', face: 'happy', loud: true, react: { chidori: 'happy' }, text: '甲開了才痛！第二對，還有追擊，都往那裡打！' },
  ],
} satisfies Script;
