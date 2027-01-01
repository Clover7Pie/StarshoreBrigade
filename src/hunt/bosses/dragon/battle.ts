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
  hit({ form, flags, rows }, { seat, depth, follow, cut }) {
    if (form < 2 || (!follow && (cut || depth < 4))) return;
    const bit = 1 << seat;
    if ((flags.cracks & bit) || flags.broken) return;
    // 兩排各打中一次才破月。一個人出戰沒有第二排，打中一次就破。
    const enough = !!flags.cracks || rows.length === 1;
    flags.cracks |= bit;
    if (enough) flags.broken = 1;
    return { crack: true };
  },
  finish({ form, flags }) {
    return { roar: form >= 2 && !flags.broken ? 3 : 0 };
  },
};
