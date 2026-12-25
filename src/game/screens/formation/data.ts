// 編成的規則面：換位、人數、劍、被動、衣服、作戰風格和五組預設。只有資料和計算，不碰畫面。
// 哪些劍和被動能用、每席怎麼記，都沿用原本的規則和存檔欄位，這裡不另外定。
import { type CpuStyle, cpuStyles } from '../../../hunt/cpu-styles';
import { type Hero, heroes } from '../../../hunt/heroes';
import { passiveFor, passiveIds, passiveName } from '../../../hunt/passives';
import type { TeamPreset } from '../../../hunt/progress';
import { huntAccess } from '../../../hunt/records';
import { type BossId, bosses } from '../../../hunt/roster';
import { recipe, swords, type Weapon } from '../../../hunt/rules';
import { road, roadOrder } from '../../campaign/road';
import { type CampaignSave, defaultCostume } from '../../campaign/save';

export const mostSeats = 4, leastSeats = 2;
type Gear = CampaignSave['loadouts'][number][string];

export const heroAt = (save: CampaignSave, seat: number) => save.party[seat]!;
export const joined = (save: CampaignSave, hero: Hero) => save.partners.includes(hero);
export const gearAt = (save: CampaignSave, seat: number): Gear => save.loadouts[seat]![heroAt(save, seat)]!;
export const limit = (save: CampaignSave) => Math.min(mostSeats, save.partners.length);
/** 打贏哪一隻她就會加入。 */
export const joinsAfter = (hero: Hero): BossId | undefined => roadOrder.find(id => road[id].joins === hero);
export const joinText = (hero: Hero) => { const boss = joinsAfter(hero); return boss ? `打贏${bosses[boss].short}就會加入` : '還沒加入'; };

/** 兩席互換。各自的劍、被動和作戰風格都跟著人走。還沒加入的人不能換。 */
export function trade(save: CampaignSave, a: number, b: number): CampaignSave {
  const one = save.party[a], two = save.party[b];
  if (a === b || !one || !two || !joined(save, one) || !joined(save, two)) return save;
  return shift(save, a, b);
}
function shift(save: CampaignSave, a: number, b: number): CampaignSave {
  const one = heroAt(save, a), two = heroAt(save, b), party = [...save.party], styles = [...save.cpuStyles], loadouts = structuredClone(save.loadouts);
  [party[a], party[b]] = [two, one];
  [styles[a], styles[b]] = [styles[b]!, styles[a]!];
  for (const hero of [one, two]) [loadouts[a]![hero], loadouts[b]![hero]] = [loadouts[b]![hero]!, loadouts[a]![hero]!];
  return { ...save, party, cpuStyles: styles, loadouts };
}

/** 出戰人數。上限是已加入的夥伴，出戰席一定都是已加入的人。 */
export function resize(save: CampaignSave, size: number): CampaignSave {
  const team = Math.max(leastSeats, Math.min(limit(save), size));
  let next = save;
  for (let seat = 0; seat < team; seat++) {
    if (joined(next, heroAt(next, seat))) continue;
    next = shift(next, seat, next.party.findIndex((hero, i) => i > seat && joined(next, hero)));
  }
  return team === save.team && next === save ? save : { ...next, team, maxTeam: Math.max(save.maxTeam, team) };
}

/** 待命的人加進隊伍最後面。 */
export function enlist(save: CampaignSave, seat: number): CampaignSave {
  return seat < save.team || save.team >= limit(save) || !joined(save, heroAt(save, seat)) ? save : resize(trade(save, seat, save.team), save.team + 1);
}
/** 出戰的人去待命，後面的人往前補。隊長要先和別人換位。 */
export function rest(save: CampaignSave, seat: number): CampaignSave {
  if (seat <= 0 || seat >= save.team || save.team <= leastSeats) return save;
  let next = save;
  for (let i = seat; i < save.team - 1; i++) next = trade(next, i, i + 1);
  return resize(next, save.team - 1);
}

// ── 劍和被動 ──
export const blades: readonly Weapon[] = ['basic', ...roadOrder];
export const ownsBlade = (save: CampaignSave, id: Weapon) => id === 'basic' || save[id].owned;
export function bladeLack(save: CampaignSave, id: BossId) {
  const { ore, core } = save[id];
  return ore >= recipe.ore && core >= recipe.core ? '素材齊了，去工坊就能打造' : `還沒打造（素材來自${bosses[id].short}）`;
}
function dress(save: CampaignSave, seat: number, change: Partial<Gear>): CampaignSave {
  const loadouts = structuredClone(save.loadouts), hero = heroAt(save, seat);
  loadouts[seat]![hero] = { ...loadouts[seat]![hero]!, ...change };
  return { ...save, loadouts };
}
export const arm = (save: CampaignSave, seat: number, weapon: Weapon) =>
  ownsBlade(save, weapon) && joined(save, heroAt(save, seat)) && gearAt(save, seat).weapon !== weapon ? dress(save, seat, { weapon }) : save;

export const passives: readonly BossId[] = roadOrder.filter(id => passiveIds.includes(id));
export const knowsPassive = (save: CampaignSave, id: BossId) => huntAccess(save[id]).passive;
export const learn = (save: CampaignSave, seat: number, passive: BossId | null) =>
  (passive === null || knowsPassive(save, passive)) && joined(save, heroAt(save, seat)) && gearAt(save, seat).passive !== passive ? dress(save, seat, { passive }) : save;
/** 給玩家看的一句話。數字以 `hunt/passives/` 為準，單元測試會對照。 */
export const passiveText: Readonly<Record<BossId, string>> = {
  crab: '第一次被打穿時，少扣 2 血', dragon: '每次追擊多打 3 點', eclipse: '血剩 4 以下，傷害多 25%', forest: '連兩波沒受傷，回 1 血',
  frost: '一波消滿 3 張冰牌，多守 1 張', lava: '一波消滿 3 張火牌，多打 4 點', sand: '每波第二對多打 3 點', silk: '每波隊友首次放主動技，多充 2 點',
  stone: '血量上限變成 14', thunder: '一開場就充能 16 點',
};
export const passiveLack = (save: CampaignSave, id: BossId) => `再打贏${bosses[id].short} ${3 - save[id].wins} 次就學會`;
export { passiveFor, passiveName };

/** 天生的能力，一句話。算法以 `hunt/heroes.ts` 為準。 */
export const traitText: Readonly<Record<Hero, string>> = {
  homura: '每消一張火牌，多打 1 點', yukino: '防禦有空格時，會打回去', chidori: '每波第二對，雷牌什麼都能配', yozuki: '扣的血會打回去，還能補血',
};

// ── 作戰風格 ──
export const styles = Object.keys(cpuStyles) as CpuStyle[];
export const styleText: Readonly<Record<CpuStyle, string>> = { balanced: '先求連得長', assault: '挑最痛的打', guard: '先少扣血', support: '先解首領機關' };
export const styleIcon: Readonly<Record<CpuStyle, string>> = { balanced: 'pair', assault: 'swords', guard: 'shield', support: 'rescue' };
export function command(save: CampaignSave, seat: number, style: CpuStyle): CampaignSave {
  if (save.cpuStyles[seat] === style) return save;
  const cpu = [...save.cpuStyles];
  cpu[seat] = style;
  return { ...save, cpuStyles: cpu };
}

// ── 衣服 ──
/** 一位角色的衣服：第一套是預設，其餘照素材登記。`outfits` 是小人登記的衣服代號。 */
export const wardrobe = (outfits: readonly string[]): string[] => [defaultCostume, ...outfits.slice(1)];
/** 穿上。換上的那一套同時記成擁有，重新開啟時才不會被當成沒有的衣服換掉。 */
export function wear(save: CampaignSave, hero: Hero, costume: string, outfits: readonly string[]): CampaignSave {
  const { owned, worn } = save.costumes;
  if (worn[hero] === costume || !joined(save, hero) || !wardrobe(outfits).includes(costume)) return save;
  return { ...save, costumes: { owned: { ...owned, [hero]: [...new Set([...owned[hero], costume])] }, worn: { ...worn, [hero]: costume } } };
}

// ── 五組預設 ──
export const presetName = (preset: TeamPreset | null, slot: number) => preset?.name || `隊伍 ${slot + 1}`;
export const nameLimit = 8;
const lineupOf = ({ team, maxTeam, manual, party, loadouts, cpuStyles }: CampaignSave | TeamPreset) => structuredClone({ team, maxTeam, manual, party, loadouts, cpuStyles });
const put = (save: CampaignSave, slot: number, preset: TeamPreset): CampaignSave => ({ ...save, presets: save.presets.map((old, i) => i === slot ? preset : old) });
export const store = (save: CampaignSave, slot: number): CampaignSave => put(save, slot, { name: presetName(save.presets[slot] ?? null, slot), ...lineupOf(save) });
export function rename(save: CampaignSave, slot: number, name: string): CampaignSave {
  const preset = save.presets[slot], wanted = [...name.trim()].slice(0, nameLimit).join('') || `隊伍 ${slot + 1}`;
  return preset && preset.name !== wanted ? put(save, slot, { ...preset, name: wanted }) : save;
}
export function apply(save: CampaignSave, slot: number): CampaignSave {
  const preset = save.presets[slot];
  return preset ? resize({ ...save, ...lineupOf(preset), maxTeam: Math.max(save.maxTeam, preset.maxTeam) }, preset.team) : save;
}
/** 現在的編成和這一組一模一樣。只比上場的人。 */
export function matches(save: CampaignSave, preset: TeamPreset | null): boolean {
  if (!preset || preset.team !== save.team) return false;
  const line = ({ party, team, loadouts, cpuStyles: cpu }: CampaignSave | TeamPreset) => JSON.stringify(party.slice(0, team).map((hero, i) => [hero, loadouts[i]![hero]!.weapon, loadouts[i]![hero]!.passive, cpu[i]]));
  return line(save) === line(preset);
}

/** 打這隻首領有利還是不利，看角色的屬性。 */
export function edgeOn(hero: Hero, boss: BossId): 'good' | 'bad' | null {
  const { element } = heroes[hero], { weak, resist } = bosses[boss];
  return element === weak ? 'good' : element === resist ? 'bad' : null;
}
export const bladeName = (id: string) => swords[id as Weapon].name;
