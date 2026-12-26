import type { BossBattleDef } from '../battle';

export default {
  set: 'thunder', tall: 3.9, crown: { idle: .67, fallen: .42, calm: .42 },
  strikes: {
    thunder1: { action: 'feather', wind: 460, swing: 180 },
    thunder2: { action: 'storm', wind: 580, swing: 200 },
    thunder3: { action: 'barrage', wind: 660, swing: 220 },
    thunder4: { action: 'judgment', wind: 800, swing: 240 },
  },
  shell: ['#6f8cff', '#1c2a9c'], core: ['#f2feff', '#35c8ff', '#2337c8'], card: 'bosses/thunder-card',
} satisfies BossBattleDef;
