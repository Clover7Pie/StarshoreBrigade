import type { BossBattleDef } from '../battle';

/** 潮甲巨蟹沒有特殊機制，只有出招和戰場。 */
export default {
  set: 'reef', tall: 4.3,
  strikes: {
    pincer: { action: 'claws', wind: 500, swing: 130, icon: 'pincer' },
    surf: { action: 'surf', wind: 560, swing: 260, icon: 'surf' },
    eddy: { action: 'eddy', wind: 480, swing: 400, icon: 'eddy' },
    breaker: { action: 'breaker', wind: 780, swing: 250, icon: 'breaker' },
  },
  shell: ['#ff8a6a', '#a3132a'],
} satisfies BossBattleDef;
