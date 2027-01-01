import { recordHunt } from '../../hunt/records';
import { bosses, type BossId } from '../../hunt/roster';
import { markSkipped } from '../story/skipped';
import { chapterGates, events, finalBoss, isOpen, openBosses, road, type CampaignEvent } from './road';
import { addClaim, claimedTrip, isCount, type CampaignSave, type Trip } from './save';

export type HuntResult = {
  won: boolean; paid: number; skip: boolean; wave: number; peak: number; flawless: boolean;
};

const eventsFor = (ids: readonly string[]) => ids.map(id => events.get(id)!);

/**
 * 看過結局之後，章節開場說的事（三個方向、太陽缺了一角）早就過去了，不再演。
 * 記成略過：不會再排進待播，圖鑑館的劇情回顧照樣看得到。
 */
function pastChapters(save: CampaignSave): CampaignSave {
  const late = save.story.includes('ending') ? save.pending.filter(id => events.get(id)?.type === 'chapter') : [];
  return late.reduce(markSkipped, late.length ? { ...save, pending: save.pending.filter(id => !late.includes(id)), story: [...save.story, ...late] } : save);
}

/** 出發。id 由呼叫端產生，每場不同。沒看過的戰前對話一併回傳，不列入回港後的待播。 */
export function beginHunt(save: CampaignSave, boss: BossId, id: string) {
  if (!isOpen(save, boss)) throw Error(bosses[boss].name + '尚未解鎖');
  const trip: Trip = { id, boss, paid: 0, won: false, skip: false };
  const opening = 'before:' + boss;
  return {
    save: { ...save, [boss]: { ...save[boss], seen: true } } as CampaignSave,
    trip, events: eventsFor(save.story.includes(opening) ? [] : [opening]),
  };
}

/** 保存單機的波初快照，重開後可從這一波繼續。 */
export function keepWave(save: CampaignSave, trip: Trip, wave: number, snapshot: string): CampaignSave {
  const claimed = claimedTrip(save.claims, trip);
  // 另一個分頁可能已經打贏這一場，不再留下可續打的快照。
  return claimed.won ? save : { ...save, interrupted: { trip: claimed, wave, snapshot } };
}

/**
 * 記下討伐途中或結束的回報。單機和連線共用，同一場的報酬與勝利只算一次。
 * 已領的部分以存檔記錄為準，其他分頁或斷線重連後拿舊行程重送也不會重領，但同一場要沿用同一個 id。
 */
export function recordOutcome(save: CampaignSave, begun: Trip, result: HuntResult):
    { save: CampaignSave; trip: Trip; events: CampaignEvent[] } {
  if (![result.paid, result.wave, result.peak].every(isCount) || result.paid > 3) return { save, trip: begun, events: [] };
  const trip = claimedTrip(save.claims, begun);
  const { boss } = trip;
  const record = { ...save[boss], seen: true }, after = { ...trip };
  recordHunt(record, after, result);
  const next: CampaignSave = { ...save, [boss]: record, claims: addClaim(save.claims, after, save.interrupted?.trip.id) };
  if (save.interrupted?.trip.id === trip.id) {
    next.interrupted = after.won ? null : { ...save.interrupted, trip: { ...after } };
  }
  if (!after.won || trip.won) return { save: next, trip: after, events: [] };

  const ids = ['after:' + boss];
  const { joins } = road[boss];
  if (joins && !save.partners.includes(joins)) {
    next.partners = [...save.partners, joins];
    ids.push('join:' + joins);
  }
  const already = openBosses(save);
  ids.push(...openBosses(next).filter(id => !already.includes(id)).map(id => 'unlock:' + id));
  for (const gate of chapterGates) {
    if (gate.after.includes(boss) && gate.after.every(id => next[id].wins > 0)) ids.push('chapter:' + gate.chapter);
  }
  if (boss === finalBoss) ids.push('ending');
  // 舊玩家重打時補播沒看過的劇情，看過或已在待播的不再送。
  const fresh = ids.filter(id => !save.story.includes(id) && !save.pending.includes(id));
  const told = pastChapters({ ...next, pending: [...save.pending, ...fresh] });
  return { save: told, trip: after, events: eventsFor(fresh.filter(id => told.pending.includes(id))) };
}

/** 演出播完或略過後呼叫。劇情留在已看紀錄，地圖解鎖只移出待播。 */
export function markPlayed(save: CampaignSave, id: string): CampaignSave {
  const seen = save.story.includes(id) || events.get(id)?.type === 'unlock';
  return pastChapters({ ...save, story: seen ? save.story : [...save.story, id], pending: save.pending.filter(item => item !== id) });
}

export const dismissNotices = (save: CampaignSave): CampaignSave => ({ ...save, notices: [] });
