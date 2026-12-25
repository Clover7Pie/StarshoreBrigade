import { newCampaign, type CampaignSave } from '../campaign/save';
import type { BattleSetup } from '../core';
import { expedition } from '../port/depart';
import type { Lesson } from './lessons';
import { hintOf, seenLessons } from './tutor';
import { bossIds } from '../../hunt/roster';

/**
 * 教學戰的種子，由 `node scripts/hunt-simulation/tutorial.mjs` 挑出來，規則和數值與一般討伐完全相同。
 * 條件由 tests/unit/tutorial-seed.test.mjs 守住，規則改到就要重挑。
 *
 * 從 100000～1099999 找到 89 個開場好教的，選最容得下點錯的一個：
 * 開場第 3、5 張只隔一張，打出 4 連；第二對也是一樣的兩張，打完就全部進框，第一波不會受傷。
 * 照引導打第 2 波遇到充能滿和換階，第 5 波滿血打贏。模擬真人邊想邊打 200 場全贏；
 * 每一對有一成機會亂選還贏九成四，兩成亂選贏八成三。援護三場遇到兩場、護符三場遇到一場，沒遇到的之後討伐再教。
 * 四種代打風格都贏；完全亂點 12 場最早第 3 波才倒。
 */
export const tutorialSeed = 319983;

/** 第一戰，照新玩家當時的隊伍與裝備：千鳥、焰華，都是星岸旅劍。重看教學也用這一場，不管現在練到哪。 */
export const tutorialSetup = (): BattleSetup => expedition(newCampaign(), tutorialSeed);

type Campaign = { readonly save: CampaignSave; update(change: (save: CampaignSave) => { save: CampaignSave }): unknown };
/** 打贏過任何首領。不必從頭教，也不用再走一次序章。 */
export const veteran = (save: CampaignSave) => bossIds.some(id => save[id].wins > 0);
/** 教過哪些，讀寫存檔的 `hints`。單機討伐都用這一份，連線共鬥不用。 */
export function lessonMemory(campaign: Campaign) {
  const { save } = campaign;
  return {
    seen: seenLessons(save.hints, veteran(save)),
    learned(lessons: readonly Lesson[]) {
      campaign.update(save => ({ save: { ...save, hints: [...new Set([...save.hints, ...lessons.map(hintOf)])] } }));
    },
  };
}
/** 重看：從頭教一遍，不動存檔。 */
export const rehearsal = () => ({ seen: [] as Lesson[], learned() {} });
