// 續打資料：每波開頭（和發動主動技之後）記一次，玩家確認離開或倒下後回港才清掉。打贏由記帳那邊自己清。
import { keepWave } from '../campaign/hunt';
import type { openCampaign } from '../campaign/store';
import type { CampaignSave, Trip } from '../campaign/save';
import { resumeBattle } from '../core';
import { readCheckpoint, seal } from '../core/checkpoint';
import type { BattleRequest } from './request';

type Campaign = Pick<ReturnType<typeof openCampaign>, 'save' | 'update'>;

/** 自動戰鬥是暫時的：不管現在誰在打，存下的一定是「玩家操作 seat 那一席」。 */
function asPlayed(snapshot: string, seat: number) {
  const { data } = JSON.parse(snapshot) as { data: { setup: { seats: { cpu: boolean }[] } } };
  data.setup.seats.forEach((item, i) => { item.cpu = i !== seat; });
  return seal(data);
}

export function keepHunt(campaign: Campaign, trip: Trip, wave: number, snapshot: string | null, seat: number) {
  if (snapshot) campaign.update(save => ({ save: keepWave(save, trip, wave, asPlayed(snapshot, seat)) }));
}

/** 這一場不打了。已經拿到的素材早就記在存檔裡，不受影響。 */
export function dropHunt(campaign: Campaign, trip: Trip) {
  campaign.update(save => ({ save: save.interrupted?.trip.id === trip.id ? { ...save, interrupted: null } : save }));
}

/** 從存檔接著打中斷的那一場。沒有是 null，紀錄讀不出來是 'broken'。 */
export function pickUp({ interrupted }: CampaignSave): BattleRequest | 'broken' | null {
  if (!interrupted) return null;
  const { trip, snapshot } = interrupted, point = readCheckpoint(snapshot);
  if (typeof point === 'string' || point.setup.boss !== trip.boss || !resumeBattle(snapshot).battle) return 'broken';
  return { setup: point.setup, resume: snapshot, trip };
}

/** 已經進場打過的請求，記著是哪一場。 */
const entered = new WeakMap<BattleRequest, string>();
export const enteredWith = (request: BattleRequest, trip: Trip) => void entered.set(request, trip.id);
/**
 * 真正要打的內容。同一份請求再進場一次（瀏覽器的下一頁）不能從頭開新的一場、蓋掉打到一半的紀錄：
 * 還沒打完就接著打，已經結束就回傳 null。練習每次都從頭。
 */
export function admit(request: BattleRequest, campaign: Pick<Campaign, 'save'> | null): BattleRequest | null {
  const id = entered.get(request);
  if (!campaign || id === undefined) return request;
  const left = campaign.save.interrupted?.trip.id === id ? pickUp(campaign.save) : null;
  return left && left !== 'broken' ? { ...left, ...request.pinFollow ? { pinFollow: true } : {} } : null;
}
