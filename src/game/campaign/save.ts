import { cpuStyleFor } from '../../hunt/cpu-styles';
import { heroes, heroIds, type Hero } from '../../hunt/heroes';
import { restoreProgress, type HuntFormation, type Progress, type TeamPreset } from '../../hunt/progress';
import { isSaveObject, normalizeBattlePreferences } from '../../hunt/progress-settings';
import { bossIds, type BossId } from '../../hunt/roster';
import { events, isOpen, nextBoss, partnerOrder, road, roadOrder, starters } from './road';

export const campaignVersion = 26;
export const scenes = ['prologue', 'tutorial', 'port'] as const;
export type Scene = typeof scenes[number];
export const defaultCostume = 'default';

/** 一次出發。同一場討伐的素材與勝利只能領一次，續打時要沿用同一份。 */
export type Trip = { id: string; boss: BossId; paid: number; won: boolean; skip: boolean };
/** 編成裡的重複角色被換掉的說明。place 為 null 表示目前編成，數字為第幾組預設（由 0 起算）。 */
export type LineupNotice = { place: number | null; name: string; seat: number; from: Hero; to: Hero };

export type CampaignSave = Omit<Progress, 'version' | 'preferences'> & {
  version: typeof campaignVersion;
  partners: Hero[];
  /** 已看過的劇情。 */
  story: string[];
  /** 已發生、還沒播給玩家看的事件。 */
  pending: string[];
  /** 已出現過的教學提示。 */
  hints: string[];
  scene: Scene;
  costumes: { owned: Record<Hero, string[]>; worn: Record<Hero, string> };
  gacha: { tokens: number; pity: Record<string, number> };
  interrupted: { trip: Trip; wave: number; snapshot: string } | null;
  /** 最近各場已領到哪裡，由舊到新。以場次 id 防止同一場重領。 */
  claims: Trip[];
  notices: LineupNotice[];
  preferences: Record<string, unknown> & ReturnType<typeof normalizeBattlePreferences> & {
    speed: 1 | 2; musicVolume: number; soundVolume: number;
  };
};

type Data = Record<string, unknown>;
const data = (value: unknown): Data => isSaveObject(value) ? value : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown): value is string => typeof value === 'string' && value !== '';
const texts = (value: unknown) => [...new Set(list(value).filter(text))];
export const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const count = (value: unknown) => isCount(value) ? value : 0;
const volume = (value: unknown) => typeof value === 'number' && value >= 0 && value <= 1 ? value : 1;
const isHero = (value: unknown): value is Hero => heroIds.some(id => id === value);
const isBoss = (value: unknown): value is BossId => bossIds.some(id => id === value);
const perHero = <T>(make: (hero: Hero) => T) =>
  Object.fromEntries(heroIds.map(id => [id, make(id)])) as Record<Hero, T>;

// 由前到後保留第一個，重複的換成整隊都沒有的夥伴。候補席也一併整理，之後加人才不會又重複。
function distinct(party: readonly Hero[], place: number | null, name: string, notices: LineupNotice[]) {
  const spare = partnerOrder.filter(id => !party.includes(id));
  return party.map((hero, seat) => {
    if (party.indexOf(hero) === seat) return hero;
    const to = spare.shift()!;
    notices.push({ place, name, seat, from: hero, to });
    return to;
  });
}

function lineup<T extends HuntFormation>(formation: T, styles: unknown, partners: readonly Hero[],
    place: number | null, notices: LineupNotice[]): T {
  const name = 'name' in formation ? String(formation.name) : '';
  const party = distinct(formation.party, place, name, notices);
  const team = Math.min(formation.team, partners.length);
  // 出戰席只能是已加入的夥伴，沒加入的退到候補。
  for (let seat = 0; seat < team; seat++) {
    if (partners.includes(party[seat])) continue;
    const other = party.findIndex((id, i) => i >= team && partners.includes(id));
    [party[seat], party[other]] = [party[other], party[seat]];
  }
  // 舊版的主將固定由玩家操作，新版也要記住主將給自動戰鬥用的風格。
  const cpuStyles = formation.cpuStyles.map((style, seat) => seat ? style : cpuStyleFor(list(styles)[0]));
  return { ...formation, party, team, cpuStyles };
}

function noticeFrom(value: unknown): LineupNotice[] {
  const { place, name, seat, from, to } = data(value);
  const known = (place === null || isCount(place) && place < 5) && isCount(seat) && seat < 4;
  return known && typeof name === 'string' && isHero(from) && isHero(to) ? [{ place, name, seat, from, to }] : [];
}

function tripFrom(value: unknown): Trip | null {
  const { id, boss, paid, won, skip } = data(value);
  if (!text(id) || !isBoss(boss) || !isCount(paid) || paid > 3 || typeof won !== 'boolean') return null;
  return { id, boss, paid, won, skip: skip === true };
}

const claimLimit = 32;

/** 併入同一場已領的部分。呼叫端手上的行程可能是舊的，取兩邊領得較多的。 */
export function claimedTrip(claims: readonly Trip[], trip: Trip): Trip {
  const known = claims.find(({ id, boss }) => id === trip.id && boss === trip.boss);
  return known ? { ...trip, paid: Math.max(known.paid, trip.paid), won: known.won || trip.won, skip: known.skip || trip.skip } : { ...trip };
}

/** 記下一場的領取狀態。只留最近幾場，但可續打的那一場一定保留。 */
export function addClaim(claims: readonly Trip[], trip: Trip, resumable?: string): Trip[] {
  const list = [...claims.filter(({ id, boss }) => id !== trip.id || boss !== trip.boss), claimedTrip(claims, trip)];
  const extra = list.length - claimLimit;
  return extra > 0 ? list.filter(({ id }, i) => i >= extra || id === resumable) : list;
}

function interruptedFrom(value: unknown, claims: readonly Trip[]): CampaignSave['interrupted'] {
  const { trip: raw, wave, snapshot } = data(value);
  const known = tripFrom(raw), trip = known && claimedTrip(claims, known);
  if (!trip || trip.won || !isCount(wave) || !wave || !text(snapshot)) return null;
  return { trip, wave, snapshot };
}

/**
 * 把任何一代的存檔整理成完整的新版存檔。缺漏或型別錯誤只補該欄，同一份輸入永遠得到同一份結果。
 * 版本不是 26 的一律視為舊玩家：四位夥伴都在，劇情還沒看過。
 */
export function restoreCampaign(value: Data): CampaignSave {
  const { preferences: _, ...base } = restoreProgress(value, bossIds);
  const veteran = value.version !== campaignVersion;
  const joined = list(value.partners);
  const partners = partnerOrder.filter(hero => veteran || starters.includes(hero) || joined.includes(hero) ||
    roadOrder.some(id => road[id].joins === hero && base[id].wins > 0));
  const notices = list(value.notices).flatMap(noticeFrom);
  const active = lineup(base, value.cpuStyles, partners, null, notices);
  const presets = base.presets.map((preset, i): TeamPreset | null =>
    preset && lineup(preset, data(list(value.presets)[i]).cpuStyles, partners, i, notices));
  const saved = structuredClone(data(value.preferences));
  const battle = normalizeBattlePreferences(saved);
  const owned = data(data(value.costumes).owned), worn = data(data(value.costumes).worn);
  const costumes = perHero(hero => [...new Set([defaultCostume, ...texts(owned[hero])])]);
  const gacha = data(value.gacha);
  const story = texts(value.story);
  const paused = data(data(value.interrupted).trip).id;
  const claims = list(value.claims).reduce<Trip[]>((kept, item) => {
    const trip = tripFrom(item);
    return trip ? addClaim(kept, trip, text(paused) ? paused : undefined) : kept;
  }, []);
  const visited = bossIds.some(id => base[id].seen);
  return {
    ...active, presets, partners, notices, version: campaignVersion,
    target: isOpen(base, base.target as BossId) ? base.target : nextBoss(base) ?? base.target,
    story, claims,
    pending: texts(value.pending).filter(id => events.has(id) && !story.includes(id)),
    hints: texts(value.hints),
    scene: scenes.find(scene => scene === value.scene) ?? (veteran || visited ? 'port' : 'prologue'),
    costumes: {
      owned: costumes,
      worn: perHero(hero => costumes[hero].find(id => id === worn[hero]) ?? defaultCostume),
    },
    gacha: {
      tokens: count(gacha.tokens),
      pity: Object.fromEntries(Object.entries(data(gacha.pity)).filter((entry): entry is [string, number] => isCount(entry[1]))),
    },
    interrupted: interruptedFrom(value.interrupted, claims),
    preferences: {
      ...saved, ...battle,
      // 2 倍速取代舊的快速演出。
      speed: saved.speed === 1 || saved.speed === 2 ? saved.speed : battle.effects === 'fast' ? 2 : 1,
      musicVolume: volume(saved.musicVolume), soundVolume: volume(saved.soundVolume),
    },
  };
}

export const newCampaign = (preferences: Data = {}) =>
  restoreCampaign({ version: campaignVersion, team: 2, maxTeam: 2, preferences });

export function noticeText({ place, name, seat, from, to }: LineupNotice) {
  const where = place === null ? '目前編成' : name ? `編成預設「${name}」` : `編成預設第 ${place + 1} 組`;
  return `${where}第 ${seat + 1} 席的${heroes[from].name}重複，已換成${heroes[to].name}。`;
}
