// 「出發討伐」要打誰、帶誰去。
import { chapterOf, nextBoss, road, roadOrder } from '../campaign/road';
import type { CampaignSave } from '../campaign/save';
import type { BattleSetup } from '../core';
import type { BossId } from '../../hunt/roster';

/** 目前主線的首領。結局後是玩家上次選的那一隻。 */
export const quarry = (save: CampaignSave): BossId => nextBoss(save) ?? save.target as BossId;

/** 照目前編成出戰：主將由玩家操作，其他交給電腦。 */
export function expedition(save: CampaignSave, seed: number): BattleSetup {
  return {
    boss: quarry(save), seed, autoFollow: save.preferences.autoFollow,
    seats: save.party.slice(0, save.team).map((hero, seat) => ({ hero, ...save.loadouts[seat]![hero]!, style: save.cpuStyles[seat], cpu: seat > 0 })),
  };
}

const numerals = ['', '一', '二', '三'] as const;
/** 左上角的章節牌：第幾章，以及這一章每一站打贏了沒、現在在哪一站。 */
export function chapterCard(save: CampaignSave) {
  const { chapter, cleared } = chapterOf(save), now = nextBoss(save);
  return {
    title: cleared ? '自由討伐' : `第${numerals[chapter]}章`,
    stops: roadOrder.filter(id => road[id].chapter === chapter).map(id => ({ id, done: save[id].wins > 0, now: id === now })),
  };
}
