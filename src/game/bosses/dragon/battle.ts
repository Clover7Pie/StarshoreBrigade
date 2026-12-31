import type { BossBattleDef } from '../battle';

/** 白龍：滿月和月蝕那兩階，兩個人各打出 4 連或追擊才能打碎月亮。 */
export default {
  set: 'dragon', tall: 4.15,
  strikes: {
    dragon1: { action: 'sweep', wind: 480, swing: 180 },
    dragon2: { action: 'breath', wind: 600, swing: 220 },
    dragon3: { action: 'fullmoon', wind: 760, swing: 240 },
    dragon4: { action: 'eclipse', wind: 900, swing: 260 },
  },
  shell: ['#fff6df', '#b98a4a'], core: ['#fffdf2', '#ffd98a', '#8a5a3a'], card: 'bosses/dragon-card',
} satisfies BossBattleDef;
