import type { HuntPassive } from '../passives';

export default {
  id: 'crab',
  effect: '每場首次承受框外傷害時，少扣 2 血，最低為 0。無法抵擋咆哮或爆炸。',
  firstOutside: 2,
} satisfies HuntPassive;
