// 港口的四棟建築，以及每一棟現在該不該亮「有新東西」的記號。只有資料和計算，不碰畫面。
import type { Hero } from '../../hunt/heroes';
import { huntAccess } from '../../hunt/records';
import { lobbyAvailable } from '../../online/directory';
import { type BossId, bosses, bossIds } from '../../hunt/roster';
import { recipe } from '../../hunt/rules';
import { chapterOf, events, nextBoss } from '../campaign/road';
import type { CampaignSave } from '../campaign/save';
import { asTold, endingSeen } from '../screens/credits/spoilers';

export type PlaceId = 'guild' | 'forge' | 'codex' | 'dock';
export interface Place {
  /** 也是 3D 場景裡這棟建築的鏡位名稱。 */
  readonly id: PlaceId;
  readonly name: string;
  /** 走進去做什麼，一句話。 */
  readonly about: string;
  /** 進去要打開的畫面代號。由前到後找第一個做好的，都沒有就顯示「之後開放」。 */
  readonly screens: readonly string[];
}
export const places: readonly Place[] = [
  { id: 'guild', name: '公會', about: '看委託，整理隊伍', screens: ['guild', 'map', 'formation'] },
  { id: 'forge', name: '工坊', about: '用巨獸的素材打造新劍', screens: ['forge'] },
  { id: 'codex', name: '圖鑑館', about: '翻巨獸資料，重看劇情', screens: ['codex'] },
  { id: 'dock', name: '碼頭', about: '和朋友連線一起討伐', screens: lobbyAvailable ? ['dock', 'room'] : ['dock'] },
];
export const placeOf = (id: string) => places.find(place => place.id === id);

/** 一件新東西。`id` 記進存檔的 `hints`，看過就不再出現。 */
export interface News { readonly id: string; readonly place: PlaceId; readonly text: string }
const mark = 'port:';

type Watched = Pick<CampaignSave, 'hints' | 'story' | 'pending' | 'partners' | BossId>;
/** 所有還沒看過的新東西。 */
export function newsOf(save: Watched, nameOf: (hero: Hero) => string): News[] {
  const list: News[] = [], add = (place: PlaceId, id: string, text: string) => list.push({ place, id: mark + id, text });
  for (const id of bossIds) {
    const { owned, ore, core } = save[id];
    if (!owned && ore >= recipe.ore && core >= recipe.core) add('forge', 'forge:' + id, `可以打造${bosses[id].blade}了`);
    if (huntAccess(save[id]).passive) add('codex', 'passive:' + id, `學會新被動「${bosses[id].passive}」`);
  }
  for (const hero of save.partners) {
    // 舊玩家的四位夥伴本來就在，只有打贏後加入的才算新。
    const joined = 'join:' + hero;
    if (save.story.includes(joined) || save.pending.includes(joined)) add('guild', 'partner:' + hero, `${nameOf(hero)}加入了`);
  }
  for (const id of save.story) {
    const type = events.get(id)?.type;
    if (id === 'prologue' || type === 'before' || type === 'after' || type === 'chapter' || type === 'ending') add('codex', 'story:' + id, '有新的劇情可以重看');
  }
  return list.filter(({ id }) => !save.hints.includes(id));
}

/** 給玩家看的說明：一樣的只說一次，太多就收成一行，說明牌才不會長到蓋住畫面。 */
export function digest(news: readonly News[], most = 3): string[] {
  const texts = [...new Set(news.map(({ text }) => text))];
  return texts.length <= most ? texts : [...texts.slice(0, most - 1), `還有 ${texts.length - most + 1} 件新消息`];
}

/** 看過了：把這些記號記進存檔。沒有新的就傳回同一份，不必寫入。 */
export function noticed<T extends Pick<CampaignSave, 'hints'>>(save: T, news: readonly News[]): T {
  const fresh = news.map(({ id }) => id).filter(id => !save.hints.includes(id));
  return fresh.length ? { ...save, hints: [...save.hints, ...fresh] } : save;
}

/** 港口的天色，順序就是 3D 場景的第幾種氣氛。 */
export const skies = ['clear', 'dusk', 'gloom', 'eclipse', 'dawn'] as const;
export type Sky = typeof skies[number];
type Records = Parameters<typeof endingSeen>[0];
/** 第一章晴朗、第二章黃昏、第三章陰天，白龍也失控後黑日當空，看完結局才放晴。 */
export function skyOf(save: Records): Sky {
  const records = asTold(save), { chapter, cleared } = chapterOf(records);
  if (cleared) return 'dawn';
  if (chapter === 3) return nextBoss(records) === 'eclipse' || records.dragon.wins > 0 ? 'eclipse' : 'gloom';
  return chapter === 2 ? 'dusk' : 'clear';
}
export const skyForm = (sky: Sky) => skies.indexOf(sky);
