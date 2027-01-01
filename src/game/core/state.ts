import { commissions } from '../../hunt/commissions';
import type { CpuStyle } from '../../hunt/cpu-styles';
import type { Encounter, HandCard } from '../../hunt/encounter';
import type { BossId } from '../../hunt/roster';

export type SeatPhase = 'waiting' | 'free' | 'offer' | 'ready';
export type SeatState = {
  cards: number[];
  marks: (string | null)[];
  health: number;
  charge: number;
  defense: number;
  power: number;
  counter: number | null;
  ward: boolean;
  state: SeatPhase;
  pairs: number;
  loss: number;
  cpuStyle: CpuStyle;
  hand: { id: number; color: number; mark: NonNullable<HandCard['mark']> | null }[];
  continuing: boolean;
  chain: number;
  peak: number;
  line: string;
  moves: number;
  enraged: boolean;
  chances: number;
  progress: number;
  effective: number;
  healed: number;
  frostIce: number;
  fireRemoved: number;
  broken: number;
  extraLoss: number;
  blocked: number;
  shellUsed: boolean;
  blessingStreak: number;
  blessingHealed: number;
  resonanceGain: number | null;
  carry: number[];
};

/** 唯讀戰況。欄位和舊版模擬器輸出的規則狀態相同，才能沿用同一套基準比對。 */
export type BattleState = {
  wave: number;
  phase: 'busy' | 'play' | 'end';
  boss: number;
  total: number;
  aid: boolean;
  paid: number;
  settled: boolean;
  flawless: boolean;
  rival: number;
  attack: { id: string; title: string; form: number; size: number; bonus: number };
  next: { id: string; form: number; size: number };
  manualSeats: number[];
  /** 正在出招的席位。只取決於規則時間，不列入演出清單的變化。 */
  busySeats: number[];
  best: number;
  brokenBy: string;
  moonHits: number[];
  scattered: number;
  burnt: number;
  teamHit: number;
  roarLoss: number;
  rivalCards: number[];
  rivalKept: number;
  drawn: number;
  encounter: Omit<Encounter, 'rows'>;
  rows: SeatState[];
};

/** 首領牌陣的變化，依序是燒掉哪幾張、尾端補上哪些、前端震碎幾張。 */
export type RivalChange = { burnt: number[]; added: number[]; scattered: number };

const seatAmounts = ['health', 'charge', 'defense', 'power'] as const;
const teamAmounts = ['boss', 'total'] as const;
type SeatAmount = typeof seatAmounts[number];
type TeamAmount = typeof teamAmounts[number];
type SeatFacts = Omit<SeatState, SeatAmount>;
type TeamFacts = Omit<BattleState, TeamAmount | 'rows' | 'rivalCards' | 'busySeats'>;
export type SeatChange = { seat: number; add: Partial<Record<SeatAmount, number>>; set: Partial<SeatFacts> };
/**
 * 一步造成的變化。血量、充能、防禦、威力和首領血量記增減，兩席同時演出時才不會倒退。
 * 其餘欄位直接記變化後的值。
 */
export type Change = {
  add: Partial<Record<TeamAmount, number>>;
  set: Partial<TeamFacts>;
  rival: RivalChange | null;
  seats: SeatChange[];
};

export const noRivalChange = (): RivalChange => ({ burnt: [], added: [], scattered: 0 });

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!same(a[i], b[i])) return false;
    return true;
  }
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  for (const key of keys) if (!same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) return false;
  return true;
}

function compare<T extends object, Amount extends keyof T>(before: T, after: T, amounts: readonly Amount[], skipped: readonly (keyof T)[] = []) {
  const add: Partial<Record<Amount, number>> = {}, set: Partial<T> = {};
  let changed = false;
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (before[key] === after[key] || skipped.includes(key) || same(before[key], after[key])) continue;
    changed = true;
    if ((amounts as readonly (keyof T)[]).includes(key)) add[key as Amount] = Number(after[key]) - Number(before[key]);
    else set[key] = after[key];
  }
  return { add, set, changed };
}

export function changeBetween(before: BattleState, after: BattleState, rival: RivalChange): Change {
  const team = compare(before, after, teamAmounts, ['rows', 'rivalCards', 'busySeats']);
  return {
    add: team.add, set: team.set,
    rival: rival.burnt.length || rival.added.length || rival.scattered ? rival : null,
    seats: after.rows.flatMap((row, seat) => {
      const { add, set, changed } = compare(before.rows[seat], row, seatAmounts);
      return changed ? [{ seat, add, set }] : [];
    }),
  };
}

/** 把一步的變化套到戰況上，傳回新的戰況。畫面照演出清單依序套用，就能重現每一步。 */
export function applyChange(state: BattleState, { add, set, rival, seats }: Change): BattleState {
  let rivalCards = state.rivalCards;
  if (rival) {
    const burnt = new Set(rival.burnt);
    rivalCards = rivalCards.filter((_, i) => !burnt.has(i)).concat(rival.added).slice(rival.scattered);
  }
  const rows = state.rows.slice();
  for (const change of seats) {
    const row = { ...rows[change.seat], ...change.set };
    for (const key of seatAmounts) row[key] += change.add[key] ?? 0;
    rows[change.seat] = row;
  }
  return { ...state, ...set, boss: state.boss + (add.boss ?? 0), total: state.total + (add.total ?? 0), rivalCards, rows };
}

/** 這一席守住了、還剩一對：這時收招一定先追擊一刀。safe 是牌都在框內。 */
export const chasing = ({ state, pairs, continuing }: Pick<SeatState, 'state' | 'pairs' | 'continuing'>, safe: boolean) => safe && state === 'free' && pairs === 1 && !continuing;
/** 現在就結算的話，沒打斷的咆哮每人扣幾血；沒有咆哮、首領倒下是 0。和核心結算讀同一條規則。chaser 是收招前會先追擊的那一席，追擊也可能打斷咆哮。 */
export function roarOf(boss: BossId, { attack, boss: life, encounter, rows }: BattleState, chaser?: number): number {
  if (!life || attack.id !== 'moon') return 0;
  const { battle } = commissions.get(boss)!, ctx: Encounter = { ...encounter, flags: { ...encounter.flags }, rows: rows.map(() => []) };
  if (chaser !== undefined) battle.hit?.(ctx, { seat: chaser, kind: 'follow', depth: 1, ids: [], cards: [], follow: true });
  return battle.finish?.(ctx)?.roar ?? 0;
}
/** 首領機制給人看的說明。只看傳入的戰況，演出途中的戰況也適用。 */
export function describeMechanic(boss: BossId, { encounter, rows, next }: BattleState) {
  const { battle } = commissions.get(boss)!;
  const ctx: Encounter = { ...encounter, rows: rows.map(row => row.hand.map(({ mark, ...card }) => mark ? { ...card, mark } : card)) };
  return {
    stage: battle.stageState?.(ctx) ?? '',
    forecast: battle.forecast?.(ctx, next.form) ?? '',
    hint: battle.hint?.(ctx) ?? '',
    lanes: rows.map((_, seat) => battle.lane?.(ctx, seat) ?? ''),
  };
}
