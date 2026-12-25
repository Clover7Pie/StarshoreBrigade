// 誰站在港口、說什麼。加一位夥伴：小人的素材放進 src/assets/characters/ 就會出現，這裡只要有台詞。
import type { Hero } from '../../hunt/heroes';
import { type BossId, bosses } from '../../hunt/roster';
import { type CampaignSave, defaultCostume } from '../campaign/save';

/** 站位：公尺，z 越大越靠近鏡頭。第一格是主將，其餘照加入順序；站在建築之間，不擋門口。 */
export interface Spot { readonly x: number; readonly z: number; readonly face: 'left' | 'right' }
export const spots: readonly Spot[] = [
  { x: .45, z: 0, face: 'right' },
  { x: -4.65, z: -5.3, face: 'right' },
  { x: 2.7, z: -5.6, face: 'left' },
  { x: -1.95, z: -6.8, face: 'right' },
];

/** 每個人輪流說的話。口吻照 `story/voices.ts`，單元測試會檢查。{首領} 換成目前主線的首領。 */
export const chatter: Readonly<Record<Hero, readonly string[]>> = {
  chidori: ['{首領}在等我們！快走！', '包裡還有三封信沒送！', '飯糰？這次沒發霉啦！', '站著好無聊，我先上！'],
  homura: ['哈哈哈！小閃電又撞門啦？', '爐火正旺，打鐵要趁熱！', '劍鈍了拿來，包在我身上！', '慢著，吃飽再去打{首領}！'],
  yukino: ['報告，港口沒有異狀。', '這支手機……按了沒反應。', '出發前，請再確認裝備。'],
  yozuki: ['……看什麼。', '{首領}？慢慢來，不會跑。', '夜裡的海，安靜多了。'],
};
/** 結局後第一句換成這個。 */
export const afterword: Readonly<Record<Hero, string>> = {
  chidori: '天晴了！送信去！', homura: '哈哈哈！今天海風真舒服！', yukino: '報告，天氣晴朗。', yozuki: '……這片海，還不錯。',
};
export function sayings(hero: Hero, { boss, cleared }: { readonly boss: BossId; readonly cleared: boolean }): string[] {
  const lines = cleared ? [afterword[hero], ...chatter[hero].slice(1)] : chatter[hero];
  return lines.map(line => line.replace('{首領}', bosses[boss].short));
}

/** 存檔裡的造型代號換成小人的衣服代號。預設造型就是這位角色登記的第一套。 */
export const outfitFor = (costume: string, known: readonly string[]) => costume !== defaultCostume && known.includes(costume) ? costume : known[0];

export interface Person { readonly hero: Hero; readonly costume: string; readonly sword: string; readonly spot: Spot }
/** 站在港口的人：主將在中間，其他已加入的夥伴在旁邊。還沒有小人的人先略過，不留空位。 */
export function crowd(save: Pick<CampaignSave, 'party' | 'partners' | 'costumes' | 'loadouts'>, drawn: (hero: Hero) => boolean): Person[] {
  const { party, partners, costumes, loadouts } = save, order = [party[0]!, ...partners.filter(hero => hero !== party[0])];
  return order.filter(drawn).slice(0, spots.length).map((hero, i) => {
    const seat = Math.max(0, party.indexOf(hero));
    return { hero, costume: costumes.worn[hero], sword: loadouts[seat]?.[hero]?.weapon ?? 'basic', spot: spots[i]! };
  });
}
