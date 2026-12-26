// 連線房間能選的東西，全部來自玩家自己的新存檔：已加入的夥伴、有的劍、學會的被動、有的造型、開放的首領。
import { type Hero, heroes } from '../../hunt/heroes';
import { passiveName } from '../../hunt/passives';
import { huntAccess } from '../../hunt/records';
import type { BossId } from '../../hunt/roster';
import { swords, type Weapon } from '../../hunt/rules';
import type { Loadout } from '../../online/room';
import { openBosses, partnerOrder, roadOrder } from '../campaign/road';
import { type CampaignSave, defaultCostume } from '../campaign/save';
import { quarry } from '../port/depart';
import { outfitsOf } from '../puppet/load';
import { assets } from '../shell/catalog';

/** 造型的名字。沒寫或這一端沒有的，就是平常那一套。 */
export function costumeName(hero: string, costume: string | undefined): string {
  const outfits = outfitsOf(hero), id = costume && costume !== defaultCostume && outfits.includes(costume) ? costume : outfits[0];
  return assets.get(`characters/${hero}-${id}`)?.use.split('：')[1] ?? '平常的衣服';
}
/** 一個人的配裝，念成一句話。 */
export const describe = ({ hero, weapon, passive, costume }: Loadout) => [heroes[hero as Hero]?.name, costume && costume !== defaultCostume && outfitsOf(hero).includes(costume) && costumeName(hero, costume), swords[weapon as Weapon]?.name, passive ? passiveName(passive as BossId) : '未裝備'].filter(Boolean).join('・');

export interface Kit {
  readonly heroes: readonly Hero[];
  readonly blades: readonly Weapon[];
  readonly passives: readonly BossId[];
  readonly bosses: readonly BossId[];
  /** 這位夥伴有的造型。平常那一套一定有。 */
  costumes(hero: Hero): string[];
  /** 現在在編成裡替這位夥伴穿的。 */
  worn(hero: Hero): string;
  /** 進房時的配裝，取自編成的隊長。房間裡再換只在這次有效，不寫回存檔。 */
  readonly loadout: Loadout;
  readonly target: BossId;
}
/** drawn 是素材登記的衣服，第一套是平常的。 */
export function kitOf(save: CampaignSave, drawn: (hero: string) => readonly string[] = outfitsOf): Kit {
  const hero = save.party[0]!, gear = save.loadouts[0]![hero]!, blades: Weapon[] = ['basic', ...roadOrder.filter(id => save[id].owned)], passives = roadOrder.filter(id => huntAccess(save[id]).passive);
  const costumes = (who: Hero) => [defaultCostume, ...drawn(who).slice(1).filter(id => save.costumes.owned[who].includes(id))];
  const worn = (who: Hero) => costumes(who).includes(save.costumes.worn[who]) ? save.costumes.worn[who] : defaultCostume;
  const bosses = openBosses(save), wanted = quarry(save);
  return {
    heroes: partnerOrder.filter(id => save.partners.includes(id)), blades, passives, bosses, costumes, worn,
    loadout: { hero, weapon: blades.find(id => id === gear.weapon) ?? 'basic', passive: passives.find(id => id === gear.passive) ?? null, costume: worn(hero) },
    target: bosses.includes(wanted) ? wanted : bosses[0]!,
  };
}
