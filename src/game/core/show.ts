import type { planTurn } from '../../hunt/encounter';
import type { Weapon } from '../../hunt/rules';
import { applyChange, type BattleState, type Change } from './state';

/** 命中月亮。crack 是打裂，break 是人數足夠、打斷咆哮。 */
export type MoonHit = { kind: 'crack' | 'break'; by: string; size: number };
/** 一段傷害。damage 依屬性分開，points 是合計，含固定追加。 */
export type Blow = { points: number; damage: number[]; fixed: number; healed: number };
export type RemovedCard = { slot: number; id: number; color: number };

type StepDetail =
  /** 付出代價、擺好架式。length 是命中前的準備時間。 */
  | { kind: 'start' }
  /** 一連。slots 是出手當下的牌位，impact 是牌合攏到命中的時間，和傷害、扣血同一刻。 */
  | { kind: 'hit'; impact: number; depth: number; cut: boolean; cards: RemovedCard[]; blow: Blow; scattered: number; moon: MoonHit | null }
  /** 討伐被動的固定追加。 */
  | { kind: 'bonus'; blow: Blow }
  /** 首領回血。 */
  | { kind: 'boss-heal'; points: number }
  /** 一對打完後首領機制移動手牌。 */
  | { kind: 'shift' }
  | { kind: 'flames'; burnt: number[]; draws: number; blow: Blow }
  | { kind: 'shield'; from: number; to: number }
  | { kind: 'rage'; cost: number }
  | { kind: 'ward'; from: number; to: number }
  | { kind: 'pursuit'; blow: Blow; moon: MoonHit | null }
  /** 這一席接下來能做什麼，或已經收招。 */
  | { kind: 'rest' }
  | { kind: 'gather' }
  | { kind: 'counter'; hits: { seat: number; blow: Blow }[] }
  | { kind: 'team-hit'; points: number }
  | { kind: 'roar'; points: number }
  | { kind: 'loss'; losses: number[]; extra: number[] }
  /** 首領換階。 */
  | { kind: 'evolve'; from: number; to: number };
/** at 是規則時間的起點，length 是佔用的長度，change 是這一步完成後的變化。 */
export type Step = StepDetail & { at: number; length: number; change: Change };
export type StepKind = Step['kind'];
export type DetailOf<K extends StepKind> = Omit<Extract<StepDetail, { kind: K }>, 'kind'>;

export type ActKind = 'pair' | 'active' | 'ward' | 'aid' | 'linked' | 'follow' | 'finish' | 'settle' | 'continue';
export type HuntReport = {
  event: 'progress' | 'finish';
  boss: string; manual: string; paid: number; won: boolean; peak: number; wave: number; flawless: boolean;
  opening: unknown; skip: boolean; dead: boolean;
  life?: number; total?: number; teamHit?: number; rows?: object[];
};

export type Entry =
  /** 開波或重試。state 是起始戰況，cast 是首領取牌與發牌的路徑。出招演出期間規則時間停住。 */
  | { type: 'wave'; at: number; retry: boolean; cast: ReturnType<typeof planTurn>; state: BattleState }
  /** 一席的一次行動。前一段還沒播完時，at 會排在它之後。 */
  | { type: 'move'; at: number; length: number; seat: number; by: number; act: ActKind; indices: number[]; name: string;
      art: { name: string; weapon: Weapon } | null; steps: Step[] }
  /** 收招結算。規則一次算完，steps 逐步交代反擊、合擊、咆哮、扣血與換階。 */
  | { type: 'settle'; at: number; length: number; steps: Step[] }
  /** 結算的規則時間走完，可以進下一波、重試或回港。 */
  | { type: 'end'; at: number; change: Change; report: HuntReport }
  /** 換手。manual 是手動席位的編號，從 1 起算。 */
  | { type: 'control'; at: number; change: Change; manual: string };
/** 演出清單，依規則發生的順序排列。 */
export type Show = Entry[];

/** 把清單的一段套到戰況上，傳回全部演完之後的戰況。逐步播放時改對每一步用 applyChange。 */
export function applyEntry(state: BattleState, entry: Entry): BattleState {
  if (entry.type === 'wave') return entry.state;
  if ('steps' in entry) return entry.steps.reduce((now, step) => applyChange(now, step.change), state);
  return applyChange(state, entry.change);
}
