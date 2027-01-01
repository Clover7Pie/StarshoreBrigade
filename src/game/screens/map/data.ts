// 世界地圖的資料面：每一站是什麼狀態、要不要演亮起、首領頁寫什麼。只有計算，不碰畫面。
// 解鎖條件一律取自 campaign/road，數字取自原本的規則。
import { waveDamage } from '../../../hunt/damage';
import { huntAccess } from '../../../hunt/records';
import { bosses, type BossId, elements } from '../../../hunt/roster';
import { recipe } from '../../../hunt/rules';
import { missingWins, nextBoss, road, roadOrder } from '../../campaign/road';
import type { CampaignSave } from '../../campaign/save';
import { endingSeen } from '../credits/spoilers';

export type NodeState = 'locked' | 'open' | 'beaten';
export function stateOf(save: CampaignSave, boss: BossId): NodeState {
  if (missingWins(save, boss).length) return 'locked';
  return save[boss].wins > 0 ? 'beaten' : 'open';
}

export const lockText = (save: CampaignSave, boss: BossId) =>
  `打贏${missingWins(save, boss).map(id => bosses[id].short).join('、')}後開放`;

export const chapterNames = ['', '第一章', '第二章', '第三章'] as const;
export const placeLine = (boss: BossId) => `${chapterNames[road[boss].chapter]}・${bosses[boss].place}`;

/** 一開始看哪一隻：剛才看的，否則主線下一隻，全部打贏後是上次出發的那一隻。 */
export const firstPick = (save: CampaignSave, last: BossId | null): BossId =>
  last ?? nextBoss(save) ?? (roadOrder.includes(save.target as BossId) ? save.target as BossId : 'crab');

/** 「這隻亮過了」記在存檔的 hints。 */
const lit = (boss: BossId) => 'map:lit:' + boss;
/** 一次最多同時開放三隻；更多代表是舊進度，不補演。 */
const most = 3;

/** 該演亮起的首領：開放了、還沒出發過，地圖上也沒亮過。回傳要記下的記號和要演的首領。 */
export function lights(save: CampaignSave): { show: BossId[]; marks: string[] } {
  const unseen = roadOrder.filter(id => !save.hints.includes(lit(id)) && stateOf(save, id) !== 'locked');
  const fresh = unseen.filter(id => !save[id].seen && !save[id].wins);
  return { show: fresh.length > most ? [] : fresh, marks: unseen.map(lit) };
}

export function affinity(boss: BossId) {
  const { weak, resist } = bosses[boss], { rates } = waveDamage(bosses[boss]);
  return {
    weak: { element: weak, name: elements[weak]!, percent: rates[weak]! - 100 },
    resist: { element: resist, name: elements[resist]!, percent: 100 - rates[resist]! },
  };
}

export function records(save: CampaignSave, boss: BossId) {
  const { wins, best, fastest, flawless } = save[boss];
  return [
    { label: '討伐次數', value: wins ? `${wins}` : '—', unit: wins ? '次' : '' },
    { label: '最高連數', value: best ? `${best}` : '—', unit: best ? '連' : '' },
    { label: '最快波數', value: fastest ? `${fastest}` : '—', unit: fastest ? '波' : '' },
    // 舊存檔可能沒記過無傷，那是「不知道」，不是 0 次。
    { label: '無傷次數', value: wins && flawless != null ? `${flawless}` : '—', unit: wins && flawless != null ? '次' : '' },
  ];
}

export function loot(save: CampaignSave, boss: BossId) {
  const record = save[boss], { ore, core, blade, passive } = bosses[boss];
  return {
    ore: { name: ore, have: record.ore }, core: { name: core, have: record.core },
    blade, forged: record.owned, ready: !record.owned && record.ore >= recipe.ore && record.core >= recipe.core,
    passive, learned: huntAccess(record).passive,
  };
}

/** 看完結局後再打的首領：是殘留能量復發。結局還等著演的時候不先說破，和港口、標題一致。 */
export const relapse = (save: CampaignSave, boss: BossId) => endingSeen(save) && save[boss].wins > 0;
