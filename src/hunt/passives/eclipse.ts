import type { HuntPassive } from '../passives';

export default {
  id: 'eclipse',
  effect: '目前生命為 4 或以下時，傷害增加 25%。',
  lowHealth: { atMost: 4, percent: 25 },
} satisfies HuntPassive;
