import { describe, expect, it } from 'vitest';
import { restoreProgress } from '../../src/hunt/progress';
import { huntAccess, recordHunt, startHunt } from '../../src/hunt/records';
import { bossIds } from '../../src/hunt/roster';
import { mastery } from '../../src/hunt/skills';

describe('公會十份委託的獨立進度', () => {
  it.each([0, 1, 2, 3])('舊檔 %i 勝保留資格，尚未統計的最快與無傷不補記', wins => {
    const progress = restoreProgress({ crab: { wins }, dragon: { wins } }, bossIds);
    for (const record of [progress.crab, progress.dragon]) {
      expect(record).toMatchObject({ seen: wins > 0, fastest: null, flawless: null });
      expect(huntAccess(record)).toEqual({ codex: wins ? 'complete' : 'unknown', passive: wins >= 3 });
    }
    const partial = restoreProgress({ crab: { ore: 1 }, dragon: { seen: true } }, bossIds);
    for (const record of [partial.crab, partial.dragon]) {
      expect(huntAccess(record)).toEqual({ codex: 'basic', passive: false });
    }
  });

  it.each(bossIds)('%s 初遇、重試、領取兩份素材中途回港，不列入通關紀錄', id => {
    const progress = restoreProgress({}, bossIds);
    const record = progress[id];
    const trip = startHunt(record);
    expect(huntAccess(record)).toEqual({ codex: 'basic', passive: false });
    const attempt = { paid: 1, won: false, wave: 1, peak: 17, flawless: true, skip: false };
    recordHunt(record, trip, attempt);
    expect(mastery(progress)).toBe(1);
    for (const paid of [0, 1, 2, 2]) recordHunt(record, trip, { ...attempt, paid });
    const reopened = restoreProgress(progress, bossIds);
    expect(reopened[id]).toMatchObject({
      seen: true, ore: 2, core: 0, wins: 0, skips: 0, best: 0, fastest: null, flawless: null,
    });
    expect(mastery(reopened)).toBe(2);
  });

  it('跳階同樣補滿三份，重複結算不重領，三勝無須鍛造就能使用被動', () => {
    const progress = restoreProgress({}, bossIds);
    bossIds.forEach((id, i) => {
      const record = progress[id];
      const win = { paid: 1, won: true, wave: 5 + i, peak: 4 + i, flawless: false, skip: true };
      const trip = startHunt(record);
      recordHunt(record, trip, { ...win, won: false, peak: 50 });
      recordHunt(record, trip, win);
      recordHunt(record, trip, win);
      expect(record).toMatchObject({ wins: 1, core: 1, ore: 3, fastest: 5 + i, best: 4 + i, flawless: 0, skips: 1 });
      expect(huntAccess(record)).toEqual({ codex: 'complete', passive: false });
      recordHunt(record, startHunt(record), { ...win, wave: 4 + i, skip: false, flawless: true });
      expect(huntAccess(record).passive).toBe(false);
      recordHunt(record, startHunt(record), { ...win, skip: false, peak: 5 + i });
      expect(huntAccess(record).passive).toBe(true);
    });
    const reopened = restoreProgress(progress, bossIds);
    bossIds.forEach((id, i) => expect(reopened[id]).toMatchObject({
      wins: 3, core: 3, ore: 9, fastest: 4 + i, best: 5 + i, flawless: 1, skips: 1, owned: false,
    }));
    expect(mastery(reopened)).toBe(120);
  });

  it('完整保留尚未接入的首領記錄及熟練度，出發只會選擇可接的委託', () => {
    const inventory = Object.fromEntries(bossIds.map((id, i) =>
      [id, { ore: i, core: 1, owned: id === 'eclipse' }]));
    const progress = restoreProgress({ ...inventory, target: 'eclipse' }, ['crab', 'dragon']);
    // 0 至 9 份素材、十顆核心，另有已經鍛造的蝕日劍。
    expect(mastery(progress)).toBe(59);
    expect(progress.target).toBe('crab');
    const all = restoreProgress(progress, bossIds);
    expect(mastery(all)).toBe(59);
    expect(all).toMatchObject(inventory);
  });
});
