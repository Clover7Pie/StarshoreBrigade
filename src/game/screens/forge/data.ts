// 工坊的規則面：每把劍現在是什麼狀態、打造、裝備、劍技怎麼畫。只有資料和計算，不碰畫面。
// 配方、解鎖條件、劍的配對規則都取自原本的規則，這裡不另寫數字。
import type { Hero } from '../../../hunt/heroes';
import { type BossId, bosses, elements } from '../../../hunt/roster';
import { recipe, swords, type Weapon } from '../../../hunt/rules';
import { missingWins, roadOrder } from '../../campaign/road';
import type { CampaignSave } from '../../campaign/save';
import { expedition, quarry } from '../../port/depart';
import type { BattleSetup } from '../../core';

/** 基本劍在最前面，首領的劍照主線順序。 */
export const forgeSwords: readonly Weapon[] = ['basic', ...roadOrder];

export type SwordState = 'owned' | 'craftable' | 'short' | 'locked';
export const stateText: Readonly<Record<SwordState, string>> = { owned: '已擁有', craftable: '可打造', short: '差素材', locked: '未解鎖' };

export function stateOf(save: CampaignSave, id: Weapon): SwordState {
  if (id === 'basic' || save[id].owned) return 'owned';
  const { ore, core } = save[id];
  if (ore >= recipe.ore && core >= recipe.core) return 'craftable';
  return missingWins(save, id).length ? 'locked' : 'short';
}

/** 解鎖條件：還要打倒誰。 */
export function unlockText(save: CampaignSave, id: BossId) {
  return `打倒${missingWins(save, id).map(boss => bosses[boss].short).join('、')}後解鎖`;
}

/** 打造：素材夠、還沒擁有才扣一次。重複呼叫不會再扣。 */
export function craft(save: CampaignSave, id: Weapon): { save: CampaignSave; crafted: boolean } {
  if (id === 'basic' || stateOf(save, id) !== 'craftable') return { save, crafted: false };
  const record = save[id];
  return { save: { ...save, [id]: { ...record, owned: true, ore: record.ore - recipe.ore, core: record.core - recipe.core } }, crafted: true };
}

/** 這位夥伴現在拿哪把劍（照目前編成的席位）。 */
export function weaponOf(save: CampaignSave, hero: Hero): Weapon {
  return (save.loadouts[Math.max(0, save.party.indexOf(hero))]?.[hero]?.weapon ?? 'basic') as Weapon;
}

/** 裝備：改這位夥伴目前席位的劍，和舊版一樣。同一把劍可以好幾位一起用。 */
export function equip(save: CampaignSave, hero: Hero, id: Weapon): { save: CampaignSave; equipped: boolean } {
  const seat = save.party.indexOf(hero);
  if (seat < 0 || !save.partners.includes(hero) || stateOf(save, id) !== 'owned' || weaponOf(save, hero) === id) return { save, equipped: false };
  const loadouts = save.loadouts.map((choices, i) => i === seat ? { ...choices, [hero]: { ...choices[hero]!, weapon: id } } : choices);
  return { save: { ...save, loadouts }, equipped: true };
}

/** 一開始要看哪一把：先看能打造的，再看下一隻首領的，都沒有就看主將手上的。 */
export function firstPick(save: CampaignSave): Weapon {
  const ready = forgeSwords.find(id => stateOf(save, id) === 'craftable');
  if (ready) return ready;
  const next = quarry(save);
  return stateOf(save, next) === 'short' ? next : weaponOf(save, save.party[0]!);
}

/** 去打某一隻首領拿素材：隊伍照目前編成。 */
export const huntFor = (save: CampaignSave, boss: BossId, seed: number): BattleSetup => ({ ...expedition(save, seed), boss });

/** 劍技的示意圖和一句話。圖照配對規則算出來，不另抄一份。 */
export type Skill =
  | { kind: 'same'; art: string; line: string }
  | { kind: 'spot'; art: string; line: string; pairs: readonly (readonly [number, number])[] }
  | { kind: 'mix'; art: string; line: string; colors: readonly [number, number] };

/** 示意用的牌數。 */
export const sample = 6;

export function skillOf(id: Weapon): Skill {
  const { art, pair } = swords[id], plain = Array.from<number>({ length: sample }).fill(0);
  if (id === 'basic') return { kind: 'same', art, line: '挑兩張同色的牌就能出手。' };
  const spots: (readonly [number, number])[] = [];
  for (let a = 0; a < sample; a++) for (let b = a + 1; b < sample; b++) if (pair(plain, a, b)) spots.push([a, b]);
  if (spots.length) {
    const mirrored = spots.every(([a, b]) => a + b === spots[0]![0] + spots[0]![1]);
    // 位置類的劍技挑靠中間的例子；左右對稱的畫兩對才看得出來。
    const picked = mirrored ? spots.slice(0, 2) : [spots.find(([a]) => a === 1) ?? spots[0]!];
    const gap = spots[0]![1] - spots[0]![0];
    const where = mirrored ? '左右對稱位置的兩張' : gap === 1 ? '挨在一起的兩張' : `中間隔${gap === 2 ? '一' : '兩'}張的兩張`;
    return { kind: 'spot', art, pairs: picked, line: `每波第一對：${where}，顏色不同也能配。` };
  }
  for (let a = 0; a < elements.length; a++) for (let b = a + 1; b < elements.length; b++) {
    if (pair([a, b], 0, 1)) return { kind: 'mix', art, colors: [a, b], line: `每波第一對：${elements[a]}牌和${elements[b]}牌也能湊成一對。` };
  }
  throw Error('看不懂的劍技：' + id);
}
