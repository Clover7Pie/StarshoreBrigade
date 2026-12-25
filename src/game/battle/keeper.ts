// 續打資料：每波開頭（和發動主動技之後）記一次，玩家確認離開或倒下後回港才清掉。打贏由記帳那邊自己清。
import { keepWave } from '../campaign/hunt';
import type { openCampaign } from '../campaign/store';
import type { Trip } from '../campaign/save';
import { seal } from '../core/checkpoint';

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
