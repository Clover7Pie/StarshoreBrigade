// 房間裡的選項，全部來自玩家自己的存檔：英雄、已持有的武器、已解鎖的被動、可討伐的委託。
import { bosses } from '../hunt/roster';
import { commissions } from '../hunt/commissions';
import { heroes, heroIds } from '../hunt/heroes';
import { openProgress } from '../hunt/progress';
import { passiveIds, passiveName } from '../hunt/passives';
import { huntAccess } from '../hunt/records';
import { swords } from '../hunt/rules';
import type { Loadout } from './room';

export type Choice = { id: string; name: string };
const named = <T extends { name: string }>(table: Record<string, T>) => (id: string) => table[id]?.name ?? id;
const heroName = named(heroes), weaponName = named(swords), bossName = named(bosses);

export const describeLoadout = (loadout: Loadout) =>
  [heroName(loadout.hero), weaponName(loadout.weapon), loadout.passive ? passiveName(loadout.passive) : '未裝備']
    .join('・');
export const describeBoss = (id: string) => id ? bossName(id) : '未選擇';

export function loadKit() {
  const { save } = openProgress(commissions.ids);
  const records = save as unknown as Record<string, { owned: boolean; seen: boolean; wins: number }>;
  const hero = save.party[0];
  const equipped = save.loadouts[0][hero];
  const weapons = ['basic', ...Object.keys(swords).filter(id => id !== 'basic' && records[id]?.owned)];
  const passives = passiveIds.filter(id => records[id] && huntAccess(records[id]).passive);
  const choices = (ids: readonly string[], label: (id: string) => string): Choice[] =>
    ids.map(id => ({ id, name: label(id) }));
  return {
    heroes: choices(heroIds, heroName),
    weapons: choices(weapons, weaponName),
    passives: choices(passives, passiveName),
    bosses: choices(commissions.ids, bossName),
    // 進房時的預設配裝取自存檔第 1 席，房內的更動只在這次房間有效。
    loadout: { hero, weapon: equipped.weapon, passive: equipped.passive } as Loadout,
    target: save.target,
  };
}
