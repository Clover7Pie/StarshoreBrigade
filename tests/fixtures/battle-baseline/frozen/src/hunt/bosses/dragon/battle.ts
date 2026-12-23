import type { BossBattle, Encounter } from '../../encounter';

function crackScore({ form, flags }: Encounter, seat: number) {
  if (form < 2 || flags.broken || (flags.cracks & (1 << seat))) return 0;
  return flags.cracks ? 4 : 2;
}

export const dragonBattle: BossBattle = {
  score(ctx, seat, steps) {
    return steps.length >= 4 ? crackScore(ctx, seat) : 0;
  },
  followScore: crackScore,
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
