import type { BossBattleDef } from '../battle';

/** 巨鹿：牌上長著寄生種子，消掉一顆牠就回血；留到收招會自己枯萎。 */
export default {
  set: 'forest', tall: 4.2,
  strikes: {
    forest1: { action: 'sprout', wind: 460, swing: 170 },
    forest2: { action: 'tangle', wind: 540, swing: 240 },
    forest3: { action: 'awaken', wind: 620, swing: 190 },
    forest4: { action: 'revive', wind: 760, swing: 260 },
  },
  shell: ['#b8e03a', '#5a3022'], core: ['#d6ffe6', '#2fe08c', '#0b7a4c'], card: 'bosses/forest-card',
} satisfies BossBattleDef;
