import type { Hero } from '../../hunt/heroes';
import type { CampaignSave } from '../campaign/save';

/** 出戰最多幾人。 */
const seats = 4;
export const fighting = (save: Pick<CampaignSave, 'party' | 'team'>, hero: Hero) => save.party.slice(0, save.team).includes(hero);

/**
 * 帶新夥伴出戰：坐到隊伍後面第一個空位，原本的人和順序都不動。
 * 四席都滿了才換掉最後一席。她在別席設定好的劍和配裝一起帶過去。
 */
export function bring(save: CampaignSave, hero: Hero): CampaignSave {
  if (!save.partners.includes(hero) || fighting(save, hero)) return save;
  const team = Math.min(seats, save.team + 1), to = team - 1, from = save.party.indexOf(hero), away = save.party[to]!;
  const party = [...save.party], loadouts = structuredClone(save.loadouts);
  if (from >= 0 && from !== to) {
    party[from] = away;
    loadouts[to]![hero] = structuredClone(save.loadouts[from]![hero]);
    loadouts[from]![away] = structuredClone(save.loadouts[to]![away]);
  }
  party[to] = hero;
  return { ...save, party, loadouts, team, maxTeam: Math.max(save.maxTeam, team) };
}
