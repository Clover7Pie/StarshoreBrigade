import type { HuntPassive } from '../passives';

export default {
  id: 'dragon',
  effect: '每次追擊追加 3 點固定傷害，無視弱點和抗性。改配第二對時不會觸發。',
  followUp: 3,
} satisfies HuntPassive;
