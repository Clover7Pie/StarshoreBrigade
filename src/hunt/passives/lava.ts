import type { HuntPassive } from '../passives';

export default {
  id: 'lava',
  effect: '每波首次累計消除 3 張手上的火牌，追加 4 點固定傷害。',
  fireThreshold: { cards: 3, fixed: 4 },
} satisfies HuntPassive;
