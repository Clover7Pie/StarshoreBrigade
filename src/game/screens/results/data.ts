// 一場討伐的記帳，只有資料和計算，不碰畫面。報酬和紀錄一律交給 recordOutcome，這裡不另外算。
import { commissions } from '../../../hunt/commissions';
import { activeReady, heroes, outside, type Hero } from '../../../hunt/heroes';
import { type BossId, bosses } from '../../../hunt/roster';
import { cascade, type Weapon } from '../../../hunt/rules';
import { recordOutcome } from '../../campaign/hunt';
import { events, type CampaignEvent } from '../../campaign/road';
import type { CampaignSave, Trip } from '../../campaign/save';
import type { SaveIssue } from '../../campaign/store';
import type { BattleSetup, BattleState, HuntReport, SeatState } from '../../core';
import { forgeSwords, stateOf } from '../forge/data';

export interface HuntEnd {
  /** 出發時的行程。同一場（含重試）一直沿用。 */
  readonly trip: Trip;
  /** 核心 `end` 回報。 */
  readonly report: HuntReport;
  /** 演完這一波之後的戰況。 */
  readonly state: BattleState;
  readonly setup: BattleSetup;
  /** 玩家現在操作的席位。 */
  readonly me?: number;
}

export interface Records {
  /** 第一次打贏這隻首領。 */
  readonly first: boolean;
  /** 以下只有打贏過、這次更好時才算。 */
  readonly peak: boolean;
  readonly wave: boolean;
  readonly flawless: boolean;
}

interface Shared { readonly boss: BossId; readonly team: readonly Hero[]; readonly peak: number; readonly wave: number }
export interface Victory extends Shared {
  readonly won: true;
  readonly flawless: boolean;
  /** 這一場（含之前幾波）拿到的素材。 */
  readonly ore: number;
  readonly core: number;
  readonly records: Records;
  /** 素材夠打造的劍，沒有是 null。 */
  readonly forge: Weapon | null;
}
export interface Defeat extends Shared {
  readonly won: false;
  readonly fallen: readonly Hero[];
  readonly advice: string;
  /** 首領剩多少血。 */
  readonly left: number;
  readonly ore: number;
}
export type Summary = (Victory | Defeat) & {
  /** 這一場沒寫進存檔的原因。有寫進去就沒有這一項。 */
  readonly unsaved?: SaveIssue;
};

/**
 * 記下一波結束的回報。`summary` 只有打贏或有人倒下時才有，中間的波次是 null（素材照樣記下）。
 * 可以直接交給 `campaign.update(save => settleHunt(save, end))`；重送、重試、重新整理都不會重發。
 */
export function settleHunt(save: CampaignSave, { trip, report, state, setup, me }: HuntEnd):
    { save: CampaignSave; trip: Trip; summary: Summary | null } {
  const boss = trip.boss, before = save[boss];
  const done = recordOutcome(save, trip, report);
  const team = setup.seats.map(seat => seat.hero);
  const shared = { boss, team, peak: report.peak, wave: report.wave };
  if (report.won) {
    const beaten = before.wins > 0;
    const records: Records = {
      first: !beaten,
      peak: beaten && report.peak > before.best,
      wave: beaten && before.fastest !== null && before.fastest !== undefined && report.wave < before.fastest,
      flawless: beaten && report.flawless && !before.flawless,
    };
    return { save: done.save, trip: done.trip, summary: {
      ...shared, won: true, flawless: report.flawless, records,
      ore: done.trip.paid, core: done.trip.won ? 1 : 0, forge: forgeable(done.save, boss),
    } };
  }
  if (!report.dead) return { save: done.save, trip: done.trip, summary: null };
  const driven = me ?? state.manualSeats[0] ?? 0;
  return { save: done.save, trip: done.trip, summary: {
    ...shared, won: false, left: state.boss, ore: done.trip.paid,
    fallen: state.rows.flatMap((row, seat) => row.health ? [] : [team[seat]!]),
    advice: adviceFor(state, setup, driven, report.peak),
  } };
}

/**
 * 沒寫進存檔時照實帶著原因，也不叫人拿存不下來的素材去鍛造。
 * 每次寫的都是整份存檔，所以只看最後這一次有沒有寫進去。
 */
export function owned(summary: Summary, problem: SaveIssue | null): Summary {
  if (!problem) return summary;
  return summary.won ? { ...summary, unsaved: problem, forge: null } : { ...summary, unsaved: problem };
}

/** 現在打得出哪把劍，優先給剛打的這隻首領。 */
function forgeable(save: CampaignSave, boss: BossId): Weapon | null {
  return [boss, ...forgeSwords].find(id => stateOf(save, id) === 'craftable') ?? null;
}

/** 護符多守的格數，和核心一致。 */
const wardSlots = 3;

/**
 * 挑一句對這一場最有用的建議。只講查得到的事實，由確定性高的排到低的。
 * 看的是倒下的人（操作中的那位優先）。
 */
export function adviceFor(state: BattleState, setup: BattleSetup, me: number, peak: number): string {
  const rows = state.rows, down = rows.flatMap((row, seat) => row.health ? [] : [seat]);
  const who = down.includes(me) || !down.length ? me : down[0]!;
  const row = rows[who]!, mine = who === me, name = heroes[setup.seats[who]!.hero].name;
  const beyond = (target: SeatState, seat: number) => {
    const { hero, passive } = setup.seats[seat]!;
    return outside({ ...target, hero, passive, row: target.cards });
  };
  const short = beyond(row, who), subject = mine ? '' : `${name}的`;
  // 倒下前的血，和守備擋不掉的傷害（咆哮、印記）。後者不比血少時，守得再好也會倒。
  const before = row.health + row.loss;
  const marked = row.hand.map(({ mark, ...card }) => mark ? { ...card, mark } : card);
  const special = state.roarLoss + Math.max(commissions.get(setup.boss)!.battle.danger?.(marked) ?? 0, row.extraLoss);

  if (short === 0 || special > 0 && special >= before) return `這次是${bosses[setup.boss].short}的特殊傷害。${bosses[setup.boss].hint}`;
  if (row.ward && short <= wardSlots) return `${subject}護符還沒用，配過一對後用護符就守得住。`;
  const helper = rows.findIndex((other, seat) => seat !== who && other.health > 0 && beyond(other, seat) === 0);
  if (state.aid && helper >= 0 && row.marks.every(mark => !mark) &&
      row.cards.some((_, i) => cascade(row.cards, i).reduce((sum, step) => sum + step.length, 0) >= short)) {
    return mine ? `援護斬還沒用，請${heroes[setup.seats[helper]!.hero].name}斬一張就守得住。` : `援護斬還沒用，點${name}的頭像斬一張就守得住。`;
  }
  const own = rows[me]!, hero = setup.seats[me]!.hero;
  // 充能滿不代表放得出來：照規則查手上（或首領牌陣）有沒有能用的牌、血夠不夠。
  const castable = activeReady({ hero, row: own.cards, charge: own.charge, health: own.health + own.loss },
    state.rivalCards, i => !own.hand[i]?.mark?.locked);
  if (castable) return `${mine ? '' : `${heroes[hero].name}的`}主動技充滿了還沒放，下次早點用。`;
  if (short <= 2) return `${subject}只差 ${short} 張就守住了，挑能多消幾張的那一對。`;
  if (peak === 0) return '這場還沒打出連消。點一張牌，再點發亮的牌。';
  if (peak <= 2) return `這場最高只有 ${peak} 連，先找標示連數最高的那一對。`;
  if (state.aid && helper >= 0) return '援護斬還沒用，危急時點求援的頭像幫忙斬一張。';
  return `${subject}還差 ${short} 張守住，連數越高消得越多。`;
}

/** 下一件要播的事，沒有就是 null。 */
export const nextEvent = (save: CampaignSave): CampaignEvent | null =>
  save.pending.flatMap(id => events.get(id) ?? [])[0] ?? null;

/** 開頭連著的解鎖事件，合成一張公告。 */
export function cardBatch(save: CampaignSave): CampaignEvent[] {
  const list = save.pending.flatMap(id => events.get(id) ?? []);
  if (list[0]?.type !== 'unlock') return list.slice(0, 1);
  const end = list.findIndex(event => event.type !== 'unlock');
  return end < 0 ? list : list.slice(0, end);
}
