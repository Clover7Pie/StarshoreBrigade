// 名單不先說破：還沒看到結局、還沒打贏的首領，用途換成不透露的寫法。作品、作者、授權照樣列。
import { type BossId, bosses } from '../../../hunt/roster';
import { chapterOf, finalBoss, roadOrder } from '../../campaign/road';
import type { CampaignSave } from '../../campaign/save';

/** 結局看過（或略過）了沒。打贏最後一戰、結局還等著演的時候不算。 */
export const endingSeen = (save: Pick<CampaignSave, 'pending' | BossId>) => chapterOf(save).cleared && !save.pending.includes('ending');
/** 給玩家看的進度：打贏最後一戰、結局還等著演的時候，當成還沒打贏，港口和標題才不會先說破。只拿來顯示，不能存回去。 */
export const asTold = <T extends Pick<CampaignSave, 'pending' | BossId>>(save: T): T =>
  !chapterOf(save).cleared || endingSeen(save) ? save : { ...save, [finalBoss]: { ...save[finalBoss], wins: 0 } };

/** 曲子的用途怎麼寫。看文字裡提到誰，之後新增別隻首領的曲子也管得到。 */
export function roleFor(save: Pick<CampaignSave, BossId>, ended: boolean): (use: string) => string {
  return use => {
    if (ended) return use;
    if (roadOrder.some(id => save[id].wins < 1 && use.includes(bosses[id].short))) return '某一場大戰的音樂';
    return use.includes('結局') ? '製作名單音樂' : use;
  };
}
