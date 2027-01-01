// 圖鑑館翻到哪裡、首領站在哪個場景。登記畫面時就要知道，所以和本體分開。
import type { BossId } from '../../../hunt/roster';
import { battleOf } from '../../bosses/battle';
import type { CampaignSave } from '../../campaign/save';
import { missingOffline } from '../../offline/client';
import { accessOf, firstBoss } from './data';

/** 看完劇情回來要停在原地，所以記在畫面外面。`back` 是「等一下會從劇情回來」，其他時候進來都重新翻到最新的一隻。 */
export const at: { page: 'beasts' | 'stories'; boss: BossId | null; form: number; calm: boolean; tab: 'data' | 'moves' | 'story'; scroll: number; played: string; back: boolean } =
  { page: 'beasts', boss: null, form: 0, calm: false, tab: 'data', scroll: 0, played: '', back: false };

/** 首領自己的戰場。還沒遇過的不先看到牠的戰場；沒網路又還沒下載完的不去載。這兩種都蓋著畫像，看不到後面，不必換。 */
export const fieldOf = (save: CampaignSave, id: BossId): string | null => accessOf(save, id) === 'unknown' || missingOffline(id) ? null : battleOf(id).set;
/** 一進圖鑑館要備好的場景：翻開的那一隻的戰場，看不到戰場就用淺灘。 */
export const fieldAtDoor = (save: CampaignSave): string => fieldOf(save, at.back && at.boss || firstBoss(save)) ?? 'reef';
