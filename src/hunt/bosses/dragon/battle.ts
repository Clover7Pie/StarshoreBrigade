import type { BossBattle } from '../../encounter';

export const dragonBattle: BossBattle = {
  hit({ form, flags }, { seat, depth, follow, cut }) {
    if (form < 2 || (!follow && (cut || depth < 4))) return;
    const bit = 1 << seat;
    if ((flags.cracks & bit) || flags.broken) return;
    const second = !!flags.cracks;
    flags.cracks |= bit;
    if (second) flags.broken = 1;
    return { crack: true };
  },
  finish({ form, flags }) {
    return { roar: form >= 2 && !flags.broken ? 3 : 0 };
  },
};
