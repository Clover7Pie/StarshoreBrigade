// 大立繪和大招特寫穿哪一套：有那套衣服的圖就用，沒有就用原本那套。
import type { Hero } from '../../hunt/heroes';
import { defaultCostume } from '../campaign/save';
import { openCampaign } from '../campaign/store';
import { assets } from '../shell/catalog';

/** 單機玩家現在讓這個人穿哪一套。讀不到就當作預設。 */
export const wornBy = (hero: string): string => openCampaign().save.costumes.worn[hero as Hero] ?? defaultCostume;

/** 素材代號：`chidori`，或有另一套圖時的 `chidori-night`。 */
export function dressed(kind: 'portraits' | 'cutins', hero: string, costume: string): string {
  const id = `${hero}-${costume}`;
  return costume !== defaultCostume && assets.has(`${kind}/${id}`) ? id : hero;
}
