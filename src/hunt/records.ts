import type { HuntRecord } from './progress';

export function huntAccess(record: { seen: boolean; wins: number }) {
  return {
    codex: record.wins > 0 ? 'complete' : record.seen ? 'basic' : 'unknown',
    passive: record.wins >= 3,
  } as const;
}

export function startHunt(record: HuntRecord) {
  record.seen = true;
  return { paid: 0, won: false, skip: false };
}

type Outcome = {
  paid: number; won: boolean; skip: boolean; wave: number; peak: number; flawless: boolean;
};

export function recordHunt(record: HuntRecord, trip: ReturnType<typeof startHunt>, result: Outcome) {
  if (trip.won) return;
  // 同波重試時，已領的素材不會回退，提前擊殺仍補齊三階。
  const paid = result.won ? 3 : result.paid;
  if (paid > trip.paid) {
    record.ore += paid - trip.paid;
    trip.paid = paid;
  }
  if (!result.won) return;
  trip.won = true;
  trip.skip = result.skip;
  record.wins++;
  record.core++;
  if (result.skip) record.skips++;
  record.best = Math.max(record.best, result.peak);
  record.fastest = Math.min(record.fastest ?? result.wave, result.wave);
  record.flawless = (record.flawless ?? 0) + Number(result.flawless);
}
