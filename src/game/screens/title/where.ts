// 主按鈕下面那行小字：目前打到哪一章、哪一隻。
import { bosses } from '../../../hunt/roster';
import { finalBoss } from '../../campaign/road';
import type { CampaignSave } from '../../campaign/save';
import { chapterCard, quarry } from '../../port/depart';
import { endingSeen } from '../credits/spoilers';

/** 結局看過才寫「自由討伐」，那時沒有「現在這一隻」。打贏最後一戰、結局還沒演完時，照樣寫最後一戰，不先說破。 */
export function whereabouts(save: CampaignSave): string {
  if (endingSeen(save)) return chapterCard(save).title;
  const now = { ...save, [finalBoss]: { ...save[finalBoss], wins: 0 } };
  return `${chapterCard(now).title}　${bosses[quarry(now)].name}`;
}
