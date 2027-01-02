import { allyChargeGain, attackPercent, handAttackBonus } from '../../hunt/attack-passives';
import { attackPath } from '../../hunt/attack-path';
import { maxCharge } from '../../hunt/balance';
import { commissions } from '../../hunt/commissions';
import { chooseCpuMove } from '../../hunt/cpu';
import { cpuStyleFor, type CpuStyle } from '../../hunt/cpu-styles';
import { elementHit, type WaveDamage } from '../../hunt/damage';
import {
  applyHit, attackDamage, bossHealing, canPair, completePair, counterSeat, formAt, formHP,
  handColors, selectable, settleEncounter, spellAt, takePending, type AttackKind, type Encounter
} from '../../hunt/encounter';
import { blessingAfter, frostAfter, healthLimit, openingCharge } from '../../hunt/guard-passives';
import {
  absorbDark, activeReady, chargeAfter, followUp, handMove, heroes, iceShield, outside, outsideDamage, partyFor,
  payHealth, rageCost, selectFlames, selectThunder, surgeAllowed, thunderTargets, wantsFlames, wantsRage, type Hero
} from '../../hunt/heroes';
import { passiveFor, passiveName } from '../../hunt/passives';
import type { BossId } from '../../hunt/roster';
import { cascade, partition, swords, type Weapon } from '../../hunt/rules';
import { baseDefense, startHuntWave } from '../../hunt/wave';
import { readCheckpoint, readWave, writeCheckpoint, type Checkpoint, type ResumeFailure } from './checkpoint';
import { createDice, type DiceCount } from './dice';
import type { Refusal } from './refusal';
import type { ActKind, Blow, DetailOf, Entry, HuntReport, MoonHit, Show, Step, StepKind } from './show';
import { changeBetween, chasing, describeMechanic, noRivalChange, roarOf, type BattleState, type SeatPhase, type SeatState } from './state';
import { tempo } from './tempo';

export type SeatSetup = {
  hero: Hero; weapon?: string | null; passive?: string | null; style?: string;
  /** 由電腦操作。 */
  cpu: boolean;
  name?: string;
};
export type BattleSetup = {
  boss: BossId; seed: number; seats: readonly SeatSetup[]; autoFollow?: boolean;
  /**
   * 任何席位隨時都能換手，包含 1P 主將和正在選援護目標的席位（會先取消選牌）。
   * 預設關閉，維持舊版規則：1P 固定手動，選援護目標時不能換手。
   */
  freeControl?: boolean;
  /**
   * 連線共鬥：每一波從種子和波數另起一組亂數，只要有波初狀態就能從那一波接上（`joinBattle`），所有人算出來的都一樣。
   */
  online?: boolean;
};

export type Command =
  /** 配對指定兩張牌，援護斬指定要消的一張。 */
  | { kind: 'pair' | 'aid'; seat: number; indices: readonly number[] }
  /** finish 是追擊或收招，continue 是保留第二對，settle 是沒有可配的牌時收招。 */
  | { kind: 'active' | 'ward' | 'finish' | 'continue' | 'settle'; seat: number }
  /** 準備援護斬，選牌期間電腦隊友停下等候。再下一次就取消。 */
  | { kind: 'aim'; seat: number }
  /** 換成手動、交給電腦。 */
  | { kind: 'takeover' | 'delegate'; seat: number }
  /** 只剩電腦隊友等待援護時，保留援護讓他們收招。 */
  | { kind: 'keep-aid' }
  /**
   * 換波與重試一律由外面下指令，自動戰鬥也一樣，推進時間不會自己換波。自動戰鬥在 end 之後下 next，
   * 有人倒下時會以 fallen 拒絕，這時停下來讓玩家選重試或回港。
   */
  | { kind: 'next' | 'retry' }
  | { kind: 'auto-follow'; on: boolean };
export type TimedCommand = Command & { at: number };
/** 一席出手的指令，連線時房主排順序的就是這些。 */
export type SeatMove = Extract<Command, { kind: 'pair' | 'aid' | 'active' | 'ward' | 'finish' | 'continue' | 'settle' }>;

/** 測試用。act 在每次出招改變戰況之前呼叫，step 在每一步算完之後呼叫。 */
export type Watch = {
  act?(act: { wave: number; seat: number; kind: ActKind; indices: number[] }): void;
  step?(step: Step): void;
};

/**
 * 一對牌配下去的結果，涵蓋到這道指令算完的那一刻：整段連消、首領在一對結束後移動手牌（流沙），
 * 以及同一道指令接著發生的跨排連動與自動追擊。
 * 不含之後才會發生的事：目標那一排正在選援護目標而延後的連動、隊友之後的出招、收招結算的反擊與咆哮。
 */
export type PairPreview = {
  /** 靠什麼配成：同色、劍技、引雷。 */
  by: 'same' | 'sword' | 'surge';
  /** 這一對自己打出幾連，不含之後的跨排連動。首領中途倒下就停在那一連。 */
  chain: number;
  /** 這一對自己消掉幾張。 */
  removed: number;
  /** 合攏後留下的牌，依新的順序。id 和戰況裡的牌相同。 */
  hand: SeatState['hand'];
  /** 是否守住，也就是沒有牌在框外。 */
  safe: boolean;
  /** 框外幾張。 */
  outside: number;
  /** 就此收招時框外會扣幾血，已算進被動減免，不超過剩餘血量。 */
  loss: number;
  /** 留下的首領標記在收招時另外扣幾血。守住了也會扣。 */
  markLoss: number;
  /** 首領會因為這道指令回幾血，含連動，已經算進滿血上限。只供顯示；核心的預覽一律會給。 */
  readonly heal?: number;
  /** 這一席有幾張封住的牌（冰封）會被這道指令消掉。只供顯示；核心的預覽一律會給。 */
  readonly freed?: number;
  /** 合攏後又被首領機制帶到別的位置的牌，現在在 `hand` 的第幾張（流沙）。只供顯示；沒有是空的，核心的預覽一律會給。 */
  readonly moved?: readonly number[];
  /** 全隊一起湊顏色的首領：這道指令替全隊補了幾張還缺的、會不會因此湊滿。只供顯示；沒有要湊的、已經湊滿、沒補到，或這一下就打倒了都不給。 */
  readonly gathered?: { readonly cards: number; readonly full: boolean };
  /** 被帶動的那幾次連消，依先後：哪一席、幾連、她依序消掉哪些牌（代號，被帶動的那張在第一下裡）。只供顯示；沒有帶動，或這一下就打倒了都不給。 */
  readonly linked?: readonly { readonly seat: number; readonly chain: number; readonly cards: readonly number[] }[];
  /** 要破月的那一波：這道指令會把月亮打裂還是打碎、靠連數還是追擊。只供顯示；打不到、她已經打過，或這一下就打倒了都不給。 */
  readonly moon?: { readonly kind: MoonHit['kind']; readonly by: 'chain' | 'follow' };
  /** 就此收招時，沒破的咆哮先扣幾血，不超過剩餘血量；守住而會先追擊的，照追擊之後算；框外的 `loss` 排在它後面。只供顯示；沒有咆哮就不給。 */
  readonly roar?: number;
  /** 依序被帶動連消的席位。 */
  linkedSeats: number[];
  /** 這道指令就會打倒首領。 */
  defeats: boolean;
};
/** 選了第一張之後能配的另一張。 */
export type PairPartner = PairPreview & { index: number };
/** 一席現在能做什麼。null 是可以用，否則是原因。aid 是求援，follow 是收招時能不能追擊。 */
export type SeatOptions = Record<'pair' | 'active' | 'ward' | 'aid' | 'follow' | 'finish' | 'continue' | 'settle', Refusal | null>;

type Hit = ReturnType<typeof elementHit<ReturnType<typeof handMove>['hits'][number]>>;
type Strike = { points: number; damage: number[]; fixed?: number; draws?: number; effective?: number; healed?: number };
type Pursuit = ReturnType<typeof elementHit<ReturnType<typeof followUp>>> & { effective?: number; healed?: number };
type Move = {
  name: string; hits: (Hit & { effective?: number; healed?: number })[];
  power?: number; skill?: boolean; burn?: number; crossed?: boolean; aidedBy?: number; fixed?: number; bossHeal?: number;
  followUp?: Pursuit; blast?: number; draws?: number; shield?: number; cost?: number;
};
type WaveSeat = { health: number; charge: number; ward: boolean; chances: number; progress: number; shellUsed: boolean; blessingStreak: number };
type Seat = WaveSeat & {
  id: number; name: string; hero: Hero; weapon: Weapon; passive: string | null; cpuStyle: CpuStyle; auto: boolean;
  state: SeatPhase; aim: '' | 'aid'; line: string;
  row: number[]; damageWave: WaveDamage; defense: number; left: number; continuing: boolean; chain: number; power: number;
  peak: number; moves: Move[]; frostIce: number; blessingHealed: number; counter: number | null; enraged: boolean;
  effective: number; healed: number; loss: number; extraLoss: number; blocked: number; broken: number; fireRemoved: number;
  resonanceGain: number | null;
  /** 電腦想下一步的排程編號，0 是沒有。 */
  timer: number;
  /** 還沒播完的出招，每段是剩下的等待。第一段正在進行。 */
  shows: number[][];
  /** 已排定的出招全部播完的時刻。 */
  until: number;
};
export type Opening = { wave: number; chain: number; power: number; pursuit?: number; [key: string]: unknown };

type Task = { id: number; at: number } & ({ type: 'think' | 'show'; seat: number } | { type: 'end' });
/** 同一時刻接著要做的事，依排入順序執行，不跨越公開呼叫。 */
type Job = { type: 'pending' } | { type: 'shown' | 'run'; seat: number };

export type WaveStart = {
  wave: number; rivalCards: number[]; dice: DiceCount;
  progress: { boss: number; aid: boolean; best: number; bestOpening: Opening | null; flawless: boolean };
  seats: WaveSeat[];
};
/** 連線時房主廣播的波初狀態。亂數由種子和波數決定，不必附上。 */
export type WaveSnapshot = Omit<WaveStart, 'dice'>;
type TeamStatus = {
  wave: number; phase: BattleState['phase']; boss: number; total: number; aid: boolean; best: number;
  bestOpening: Opening | null; flawless: boolean; paid: number; settled: boolean; teamHit: number; roarLoss: number;
  brokenBy: string; landed: [seat: number, reason: string][]; dragonCards: number[]; scattered: number; burnt: number; oldCount: number;
};
const snapshotVersion = 1;
/** 任何時刻的完整戰況，可直接轉成 JSON 文字。 */
export type BattleSnapshot = {
  version: number; setup: BattleSetup; autoFollow: boolean; time: number; tasks: Task[]; lastTask: number;
  start: WaveStart; rolls: number; rolled: number; drawn: number;
  team: TeamStatus; encounter: Encounter; seats: Seat[];
};

const wardBonus = 3;
const waveSeat = ({ health, charge, ward, chances, progress, shellUsed, blessingStreak }: WaveSeat): WaveSeat =>
  ({ health, charge, ward, chances, progress, shellUsed, blessingStreak });

type HuntWave = ReturnType<typeof startHuntWave<Opening | null>>;
/** 這一波已經備妥的牌堆與首領出招。預覽用的複本直接沿用，不必從頭重抽。 */
type Supply = { plan: HuntWave['plan']; deck: readonly number[] };
// 從抽到的位置接著發牌。預覽不能抽技能或重新開波，碰到就報錯，才不會洩漏抽選結果。
function borrowWave({ plan, deck }: Supply, drawn: number): HuntWave {
  const refuse = () => { throw Error('預覽不能動用亂數'); };
  return { plan, restore: refuse, skillRoll: refuse, get drawn() { return drawn; },
    drawCards: count => deck.slice(drawn, drawn += count) };
}

// 規則照搬改版前的討伐頁，函式名稱與判斷順序盡量相同，方便用提交紀錄逐段對照。
// 這裡不碰畫面，也不讀系統時間、亂數或瀏覽器儲存；時間由 advance 推進，亂數由種子決定。
function openBattle(setup: BattleSetup, saved: BattleSnapshot | null, watch: Watch,
    { resume = null, supply = null }: { resume?: Checkpoint | null; supply?: Supply | null } = {}) {
  const found = commissions.get(setup.boss);
  if (!found) throw Error('找不到對應的討伐委託');
  const enemy = found, { battle, id: enemyId } = enemy;
  const crew = setup.seats.length;
  if (crew < 1 || crew > 4) throw Error('討伐人數須為 1 到 4 人');
  const lastForm = enemy.forms.length - 1, required = Math.min(2, crew);
  const healthAtForm = (form: number) => formHP(form, crew, enemyId);
  const party = partyFor(setup.seats.map(seat => seat.hero));

  const players: Seat[] = saved ? structuredClone(saved.seats) : setup.seats.map((seat, id) => {
    const passive = passiveFor(seat.passive)?.id ?? null;
    return {
      id, name: seat.name ?? id + 1 + 'P', hero: party[id], passive,
      weapon: seat.weapon && Object.hasOwn(swords, seat.weapon) ? seat.weapon as Weapon : 'basic',
      cpuStyle: cpuStyleFor(seat.style), auto: seat.cpu,
      health: healthLimit(passive), charge: openingCharge(passive), ward: true, chances: 0, progress: 0, shellUsed: false, blessingStreak: 0,
      state: 'waiting', aim: '', line: '', row: [], damageWave: { rates: [], carry: [] }, defense: baseDefense, left: 2, continuing: false,
      chain: 0, power: 0, peak: 0, moves: [], frostIce: 0, blessingHealed: 0, counter: null, enraged: false, effective: 0, healed: 0,
      loss: 0, extraLoss: 0, blocked: 0, broken: 0, fireRemoved: 0, resonanceGain: null, timer: 0, shows: [], until: 0,
    };
  });

  // 還原時從波初的位置開始，openWave 會照原樣再抽一次。
  let dice = createDice(setup.seed, supply ? undefined : (saved ?? resume)?.start.dice, setup.online ? (saved ?? resume)?.start.wave ?? 0 : undefined);
  let start: WaveStart, huntWave: HuntWave, deck: readonly number[], action: ReturnType<typeof spellAt>, encounter: Encounter;
  let rolls = 0, rolled = 0;
  let wave: number, phase: BattleState['phase'], boss: number, total: number, aid: boolean, best: number, bestOpening: Opening | null;
  let flawless: boolean, paid: number, settled: boolean, teamHit: number, roarLoss: number, brokenBy: string;
  let landed: Map<number, string>, dragonCards: number[], scattered: number, burnt: number, oldCount: number;
  let autoFollow = saved?.autoFollow ?? setup.autoFollow ?? true;

  /** 連線：自己的預演還沒被房主確認，先不收招結算。 */
  let waiting = false;

  // ── 規則時間 ──
  let time = (saved ?? resume)?.time ?? 0, lastTask = saved?.lastTask ?? 0;
  const tasks: Task[] = saved ? structuredClone(saved.tasks) : [];
  const jobs: Job[] = [];
  function schedule(ms: number, task: { type: 'think' | 'show'; seat: number } | { type: 'end' }) {
    tasks.push({ id: ++lastTask, at: time + ms, ...task });
    return lastTask;
  }
  function cancel(id: number) {
    const index = tasks.findIndex(task => task.id === id);
    if (index >= 0) tasks.splice(index, 1);
  }
  // 同一時刻到期的，先排的先做。
  const nextTask = () => tasks.reduce<Task | undefined>((first, task) => !first || task.at < first.at ? task : first, undefined);
  function runJobs() {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      if (job.type === 'pending') resolvePending();
      else if (job.type === 'shown') finishShow(players[job.seat]);
      else startShow(players[job.seat]);
    }
  }
  function runTask(task: Task) {
    cancel(task.id);
    time = task.at;
    if (task.type === 'think') think(players[task.seat]);
    else if (task.type === 'show') { if (!waitShow(players[task.seat])) finishShow(players[task.seat]); }
    else finishSettle();
    runJobs();
  }

  // ── 演出清單 ──
  let entries: Show = [], seen: BattleState, rival = noRivalChange();
  function takeChange() {
    // 傳出去的是複本。畫面就地修改也不會影響下一次比對。
    const now = state(), change = structuredClone(changeBetween(seen, now, rival));
    seen = now; rival = noRivalChange();
    return change;
  }
  /** 一段演出。emit 記下目前為止的變化，waits 是這一步依序佔用的規則時間。 */
  function script(at: number) {
    const steps: Step[] = [], waits: number[] = [];
    let length = 0;
    return {
      steps, waits, at,
      get length() { return length; },
      emit<K extends StepKind>(kind: K, detail: DetailOf<K>, ...spent: number[]) {
        const ms = spent.reduce((sum, n) => sum + n, 0);
        const step = { kind, ...detail, at: at + length, length: ms, change: takeChange() } as unknown as Step;
        steps.push(step); waits.push(...spent);
        length += ms;
        watch.step?.(step);
      },
    };
  }
  type Script = ReturnType<typeof script>;
  const scriptFor = (p: Seat) => script(p.shows.length ? p.until : time);
  type MoveInfo = Pick<Extract<Entry, { type: 'move' }>, 'act' | 'indices' | 'name'> & Partial<Pick<Extract<Entry, { type: 'move' }>, 'by' | 'art'>>;
  function record(p: Seat, { at, length, steps }: Script, info: MoveInfo) {
    entries.push({ type: 'move', at, length, seat: p.id, by: p.id, art: null, ...info, steps });
  }
  // 每一席的演出排成佇列，一次播一段。規則在指令到達當下已經算完，這裡只計算佔用的時間。
  function show(p: Seat, played: Script, info: MoveInfo) {
    record(p, played, info);
    p.shows.push(played.waits); p.until = played.at + played.length;
    if (p.shows.length === 1) startShow(p);
  }
  function startShow(p: Seat) {
    // 不佔時間的，等目前這件事做完才算結束。
    if (!waitShow(p)) jobs.push({ type: 'shown', seat: p.id });
  }
  function waitShow(p: Seat) {
    const ms = p.shows[0].shift();
    return ms !== undefined && schedule(ms, { type: 'show', seat: p.id }) > 0;
  }
  function finishShow(p: Seat) {
    p.shows.shift();
    const more = p.shows.length > 0;
    refresh(); settle();
    if (more) jobs.push({ type: 'run', seat: p.id });
  }

  // ── 判斷 ──
  const nextSpell = () => spellAt(enemyId, formAt(boss, crew, enemyId), crew, dragonCards.length);
  const acting = () => players.some(p => p.shows.length > 0);
  // 規則上這一席能不能出招，與演出是否播完無關。
  const unlocked = (p: Seat) => phase === 'play' && boss > 0 && ['free', 'offer'].includes(p.state);
  // 這一席能不能收指令：規則允許，而且上一段出招已播完。
  const idle = (p: Seat) => unlocked(p) && !p.shows.length;
  const raging = () => action.id === 'moon' && !brokenBy && boss > 0;
  const safe = (p: Seat) => outside(p) === 0;
  // 每項判斷只寫一次，說得出原因就是不能用。
  function whyNoWard(p: Seat): Refusal | null {
    if (!p.ward) return 'ward-used';
    if (safe(p)) return 'already-safe';
    if (p.left > 1) return 'pair-first';
    return p.left === 1 && outside(p) > wardBonus ? 'too-many' : null;
  }
  const wardOK = (p: Seat) => !whyNoWard(p);
  function whyNoPursuit(p: Seat): Refusal | null {
    if (p.left > 1) return 'pair-first';
    if (p.left < 1) return 'pairs-done';
    if (p.continuing) return 'continuing';
    return safe(p) ? null : 'not-safe';
  }
  const canPursue = (p: Seat) => !whyNoPursuit(p);
  const canFinish = (p: Seat) => p.state === 'offer' || p.state === 'free' && canPursue(p);
  const helperFor = (p: Seat) => players.find(q => q !== p && q.state === 'ready' && safe(q));
  const pendingAid = () => players.find(p => p.aim === 'aid');
  // 手上無合法對子時也會進入待收招，仍可求援，避免電腦等待一個不能用的援護。
  function whyNotEligible(p: Seat): Refusal | null {
    if (!aid) return 'aid-used';
    if (p.state !== 'offer') return p.left > 1 ? 'pair-first' : 'pairs-left';
    if (safe(p)) return 'already-safe';
    if (crew === 1) return 'alone';
    return helperFor(p) ? null : 'no-helper';
  }
  const eligible = (p: Seat) => !whyNotEligible(p);
  const whyNoAid = (p: Seat): Refusal | null => whyNotEligible(p) ?? (!pendingAid() || p.aim === 'aid' ? null : 'aid-busy');
  const canAid = (p: Seat) => !whyNoAid(p);
  const allowed = (p: Seat) => (index: number) => selectable(encounter, p.id, index);
  const readySkill = (p: Seat) => activeReady(p, dragonCards, allowed(p));
  const canCast = (p: Seat) => unlocked(p) && !p.aim && readySkill(p);
  const hasSurge = (p: Seat) => surgeAllowed(p.hero, p.left);
  const openingSword = (p: Seat): Weapon => p.left === 2 ? p.weapon : 'basic';
  const mayPair = (p: Seat, a: number, b: number) => !p.aim && canPair(encounter, p.id, a, b, hasSurge(p), openingSword(p), p.row);
  const hasPair = (p: Seat) => p.row.some((_, i) => p.row.some((_, j) => j > i && mayPair(p, i, j)));
  const damageFor = (p: Seat, kind: AttackKind) => attackDamage(battle, encounter, p.id, kind, p.damageWave);
  const cpuConsidersPair = (p: Seat) => p.auto && (p.cpuStyle !== 'balanced' ||
    (battle.danger?.(encounter.rows[p.id]) ?? 0) >= p.health);

  // ── 出招 ──
  // 登記這一席已經命中月亮。滿足破月人數就打斷咆哮。
  function breakMoon(p: Seat, reason: string): MoonHit | null {
    if (!raging() || landed.has(p.id)) return null;
    landed.set(p.id, reason);
    const by = [...landed.keys()].map(id => players[id].name).join('＋'), size = landed.size;
    if (size < required) return { kind: 'crack', by, size };
    brokenBy = by;
    return { kind: 'break', by, size };
  }
  const moonWait = (moon: MoonHit | null) => !moon ? [] : [moon.kind === 'break' ? tempo.moonBreak : tempo.crack];
  // 震碎首領牌陣前幾張。移除任意牌位只改留存張數，不倒退抽牌進度。
  function scatter(p: Seat, requested: number) {
    const count = Math.min(requested, dragonCards.length);
    dragonCards.splice(0, count); rival.scattered += count;
    oldCount = Math.max(0, oldCount - count); scattered += count; p.broken += count;
    return count;
  }
  // 從波初預定的牌堆取牌。
  function takeCards(count: number) {
    const cards = huntWave.drawCards(count);
    dragonCards.push(...cards); rival.added.push(...cards);
  }
  // 首領扣血、隊伍威力、夜月吸血、發牌進首領牌陣。
  function strike(p: Seat, hit: Strike): Blow {
    total += hit.points; p.power += hit.points; boss = Math.max(0, boss - hit.points);
    // 援護斬和追擊均按手牌所屬排結算，一段只換算一次。
    if (p.hero === 'yozuki' && hit.damage[heroes.yozuki.element]) {
      const { effective, healed, ...rest } = absorbDark(p, hit.damage[heroes.yozuki.element]);
      Object.assign(p, rest);
      hit.effective = effective; hit.healed = healed;
      p.effective += effective; p.healed += healed;
      if (effective) p.line += '　有效暗傷 ' + effective;
      if (healed) p.line += '　回復 ' + healed + ' 血';
    }
    takeCards(hit.draws ?? hit.points);
    if (!boss) encounter.pending.length = 0;
    return { points: hit.points, damage: hit.damage.slice(), fixed: hit.fixed ?? 0, healed: hit.healed ?? 0 };
  }
  function spendCharge(p: Seat) {
    p.charge -= maxCharge;
    for (const q of players) {
      const gain = allyChargeGain(q, p.id);
      if (gain === null) continue;
      q.resonanceGain = gain;
      q.charge += gain;
    }
  }
  // 結算待處理的跨排連動。規則上它們在觸發的那一道指令之後立刻發生。
  function afterRule() {
    if (phase === 'play' && boss > 0 && encounter.pending.length) resolvePending();
  }
  // 命中的火牌燒掉後牌陣立即補位，隊友不會再選到同一張。
  function castFlames(p: Seat) {
    const { used } = attackPath(nextSpell(), crew, dragonCards.length);
    const { indices, points, draws } = selectFlames(dragonCards, used, huntWaveRoll);
    if (!indices.size) return;
    watch.act?.({ wave, seat: p.id, kind: 'active', indices: [...indices] });
    const { active: name, element } = heroes[p.hero];
    const played = scriptFor(p);
    spendCharge(p);
    oldCount -= [...indices].filter(i => i < oldCount).length;
    burnt += indices.size;
    dragonCards = dragonCards.filter((_, i) => !indices.has(i)); rival.burnt.push(...indices);
    p.line = name + '・燒掉 ' + indices.size + ' 張';
    const hit = elementHit(damageFor(p, 'skill'), { element, points, draws, depth: 5, damage: partition([element], points) }, { percent: attackPercent(p) });
    p.moves.push({ name, skill: true, hits: [], blast: indices.size, draws, power: hit.points });
    const blow = strike(p, hit);
    played.emit('flames', { burnt: [...indices], draws, blow }, tempo.flames);
    finishTurn(p, played);
    show(p, played, { act: 'active', indices: [...indices], name });
    afterRule();
  }
  function castShield(p: Seat) {
    watch.act?.({ wave, seat: p.id, kind: 'active', indices: [] });
    const { active: name } = heroes.yukino;
    const played = scriptFor(p);
    const shield = iceShield(p.row), from = p.defense;
    spendCharge(p); p.defense += shield;
    p.line = name + '・防禦 ＋' + shield + ' 格';
    p.moves.push({ name, skill: true, hits: [], shield });
    played.emit('shield', { from, to: p.defense }, tempo.shield);
    finishTurn(p, played);
    show(p, played, { act: 'active', indices: [], name });
    afterRule();
  }
  function castRage(p: Seat) {
    watch.act?.({ wave, seat: p.id, kind: 'active', indices: [] });
    const { active: name } = heroes.yozuki;
    const played = scriptFor(p);
    spendCharge(p); p.enraged = true;
    Object.assign(p, payHealth(p, rageCost));
    p.line = name + '・付 ' + rageCost + ' 血，暗傷加倍';
    p.moves.push({ name, skill: true, hits: [], cost: rageCost });
    played.emit('rage', { cost: rageCost }, tempo.rage);
    finishTurn(p, played);
    show(p, played, { act: 'active', indices: [], name });
    afterRule();
  }
  function resolvePending() {
    if (phase !== 'play' || !boss || !encounter.pending.length) return;
    // 只等正在選援護目標的那一排，選牌不會擋住連動。
    const target = takePending(encounter, seat => !!players[seat].aim);
    if (target) execute(players[target.seat], 'linked', target.index);
  }
  const huntWaveRoll = () => { rolled++; rolls = Math.max(rolls, rolled); return huntWave.skillRoll(); };
  function execute(p: Seat, kind: 'pair' | 'aid' | 'active' | 'linked', a = -1, b?: number) {
    const crossed = kind === 'linked', wasReady = p.state === 'ready';
    if (!(unlocked(p) || crossed && wasReady)) return;
    const helper = kind === 'aid', cut = helper || kind === 'active' || crossed;
    if (kind === 'active') {
      if (!canCast(p)) return;
      if (p.hero === 'homura') return castFlames(p);
      if (p.hero === 'yukino') return castShield(p);
      if (p.hero === 'yozuki') return castRage(p);
      a = selectThunder(p.row, huntWaveRoll, allowed(p));
    } else if (helper) {
      if (p.aim !== 'aid' || !canAid(p) || !Number.isInteger(a) || a < 0 || a >= p.row.length || b !== undefined) return;
    } else if (!crossed && (p.state !== 'free' || p.left < 1 || b === undefined || !mayPair(p, a, b))) return;
    const indices = b === undefined ? [a] : [a, b];
    watch.act?.({ wave, seat: p.id, kind, indices });
    const steps = cascade(p.row, a, b);
    const attack = cut ? 'skill' : p.left === 2 ? 'first' : 'second';
    const damage = damageFor(p, attack);
    const { hits: rawHits, ...summary } = handMove(p.hero, p.row, steps, cut, crossed ? 1 : p.chain, p.enraged);
    const move: Move & { power: number } = { ...summary, power: 0, hits: [] };
    const secondPair = !cut && p.left === 1;
    const opening = p.id === 0 && !cut && p.left === 2 ? {
      wave, weapon: p.weapon, hero: p.hero, enraged: p.enraged, passive: p.passive, health: p.health, chances: p.chances,
      progress: p.progress, fireRemoved: p.fireRemoved, bossLife: boss, damageWave: structuredClone(damage), row: p.row.slice(),
      locked: encounter.rows[p.id].flatMap((card, i) => card.mark?.locked ? [i] : []),
      pair: steps[0],
    } : null;
    const actor = helper ? helperFor(p)! : p;
    const linked = !cut && b !== undefined && p.row[a] !== p.row[b];
    const weapon = openingSword(p), art = linked ? (hasSurge(p) ? '引雷' : swords[weapon].art) : '';
    if (linked) move.name = art + '・' + move.name;
    if (kind === 'active') move.name = heroes[p.hero].active;
    if (crossed) { move.name = '跨排連動'; move.crossed = true; }
    if (helper) { move.name = actor.name + ' 援護斬'; move.aidedBy = actor.id; aid = false; }
    // 規則先算完整招。演出照這份結果重播，所以兩席同時出招時，結果只取決於哪個指令先到。
    const played = scriptFor(p);
    p.aim = '';
    if (kind === 'active') spendCharge(p);
    if (!cut) { p.left--; p.chain = 0; }
    p.line = cut ? move.name + '・接續連消' : linked ? art + '・跨色配對' : '兩張配對';
    played.emit('start', {}, ...(cut ? [tempo.cutIn] : []));
    const cardIds = encounter.rows[p.id].map(card => card.id);
    let ids = p.row.map((_, i) => i), count = 0, pendingHeal = 0;
    for (const [k, matched] of steps.entries()) {
      if (!boss) break;
      const raw = rawHits[k];
      const hit: Move['hits'][number] = elementHit(damage, raw, { percent: attackPercent(p) });
      move.hits.push(hit); move.power += hit.points;
      count += hit.count; p.chain = hit.depth; p.peak = Math.max(p.peak, p.chain); best = Math.max(best, p.peak);
      p.charge = chargeAfter(p.charge, hit.removed, p.hero);
      p.line = (hit.cut ? move.name : (helper ? '援護・' : '') + p.chain + ' 連') + '　消掉 ' + count + ' 張';
      if (p.passive === 'frost') {
        const { total, shield } = frostAfter(p.frostIce, iceShield(hit.removed));
        p.frostIce = total; p.defense += shield;
        if (shield) p.line += '　寒霜結界・防禦 ＋1 格';
      }
      const blow = strike(p, hit);
      const effect = applyHit(battle, encounter, {
        seat: p.id, kind: attack, depth: hit.depth, cut: hit.cut, ids: matched.map(i => cardIds[i]),
      }, boss);
      const shattered = effect.scatter ? scatter(p, effect.scatter) : 0;
      pendingHeal += effect.heal;
      const moon = effect.crack ? breakMoon(p, p.chain + ' 連') : null;
      // 這一步消掉的牌離開手牌，後面的牌補位。
      const cards = matched.map((id, i) => ({ slot: ids.indexOf(id), id: cardIds[id], color: raw.removed[i] }));
      p.row = p.row.filter((_, i) => !matched.includes(ids[i]));
      ids = ids.filter(id => !matched.includes(id));
      const impact = tempo.collapse(raw.depth);
      played.emit('hit', { impact, depth: hit.depth, cut: hit.cut, cards, blow, scattered: shattered, moon },
        impact, ...moonWait(moon), tempo.follow(raw.depth));
    }
    const removed = move.hits.flatMap(hit => hit.removed);
    if (p.hero === 'homura') move.burn = removed.filter(c => c === heroes.homura.element).length;
    const bonus = handAttackBonus(p.passive, p.fireRemoved, removed, secondPair);
    p.fireRemoved = bonus.fireRemoved;
    if (boss && bonus.fixed) {
      move.fixed = bonus.fixed; move.power += bonus.fixed;
      p.line += '　' + passiveName(p.passive) + ' ＋' + bonus.fixed + ' 點';
      played.emit('bonus', { blow: strike(p, { points: bonus.fixed, fixed: bonus.fixed, damage: partition([], 0) }) });
    }
    const restored = bossHealing(encounter, boss, pendingHeal, healthAtForm(0));
    if (restored) {
      boss += restored; move.bossHeal = restored;
      p.line += '　' + enemy.short + '回復 ' + restored + ' 血';
      played.emit('boss-heal', { points: restored });
    }
    // 第一對既保留起手牌序，也保留命中時實際結算出的傷害。
    if (opening && move.hits.length && (!bestOpening || move.hits.length > bestOpening.chain ||
        move.hits.length === bestOpening.chain && move.power > bestOpening.power)) {
      bestOpening = { ...opening, chain: move.hits.length, power: move.power, fixed: move.fixed ?? 0,
        hits: structuredClone(move.hits), bossHeal: move.bossHeal ?? 0 };
    }
    if (move.hits.length) p.moves.push(move);
    const settleOnly = crossed && wasReady;
    if (!settleOnly && !cut && boss) {
      completePair(battle, encounter, p.id);
      if (battle.afterPair) {
        p.row = handColors(encounter, p.id);
        played.emit('shift', {});
      }
    }
    if (settleOnly) played.emit('rest', {});
    else finishTurn(p, played);
    show(p, played, { act: kind, indices, name: move.name, by: actor.id, art: linked ? { name: art, weapon } : null });
    afterRule();
  }
  // 出招後這一席接下來的狀態，需要自動收招時一併收招。傳回是否接著收招。
  function finishTurn(p: Seat, played: Script): boolean {
    p.state = nextStateFor(p);
    if (p.state !== 'offer' || canCast(p) || !safe(p)) {
      played.emit('rest', {});
      return false;
    }
    return lock(p, false, played);
  }
  function nextStateFor(p: Seat): SeatPhase {
    if (!boss) return 'ready';
    // 開盾可在第一次配對前就守住。等待玩家決定時仍可直接選牌。
    const choose = p.continuing || (!p.auto && !autoFollow) || p.hero === 'yukino' && p.defense > baseDefense ||
      cpuConsidersPair(p);
    return p.left > 0 && (p.left === 2 || !safe(p) || choose) && hasPair(p) ? 'free' : 'offer';
  }
  // 玩家或電腦自己決定不再出招時，由這裡結束這一席的出招階段。
  function finishAction(p: Seat) {
    const played = scriptFor(p), info = { act: 'settle' as const, indices: [], name: '收招' };
    if (!finishTurn(p, played)) {
      record(p, played, info);
      refresh(); settle();
      return;
    }
    show(p, played, info);
    afterRule();
  }
  function pursuitMoves(p: Seat) {
    const first = p.moves.findIndex(move => !move.skill);
    return p.moves.slice(first).filter(move => !move.crossed);
  }
  function lockIn(p: Seat, useWard = false) {
    const played = scriptFor(p), act = useWard ? 'ward' : canPursue(p) ? 'follow' : 'finish';
    if (!lock(p, useWard, played)) return false;
    show(p, played, { act, indices: [], name: useWard ? '潮汐護符' : act === 'follow' ? '追擊' : '收招' });
    afterRule();
    return true;
  }
  // 用護符、追擊、收招。不能收招時傳回 false，戰況不變。
  function lock(p: Seat, useWard: boolean, played: Script): boolean {
    if (phase !== 'play' || p.aim || p.state === 'ready' || (useWard && !wardOK(p))) return false;
    watch.act?.({ wave, seat: p.id, kind: useWard ? 'ward' : canPursue(p) ? 'follow' : 'finish', indices: [] });
    p.line = '收招';
    if (useWard) {
      const from = p.defense;
      p.ward = false; p.defense += wardBonus; p.line = '潮汐護符・防禦擴至 ' + p.defense + ' 格';
      played.emit('ward', { from, to: p.defense }, tempo.ward);
      if (p.left === 1 && (!p.auto && !autoFollow || cpuConsidersPair(p) && hasPair(p))) {
        finishTurn(p, played);
        return true;
      }
    }
    if (canPursue(p) && boss > 0) {
      const moves = pursuitMoves(p), move = moves.at(-1)!;
      const all = moves.flatMap(m => m.hits.flatMap(h => h.removed));
      const fixed = passiveFor(p.passive)?.followUp ?? 0;
      const hit: Pursuit = elementHit(damageFor(p, 'follow'), followUp(p.hero, all, p.enraged), { fixed, percent: attackPercent(p) });
      move.followUp = hit; p.left = 0; p.line = '追擊 ＋' + hit.points;
      if (p.id === 0 && bestOpening?.wave === wave) bestOpening = { ...bestOpening, pursuit: hit.points };
      const blow = strike(p, hit);
      const effect = applyHit(battle, encounter, { seat: p.id, kind: 'follow', depth: hit.depth, ids: [] }, boss);
      const moon = effect.crack ? breakMoon(p, '追擊') : null;
      played.emit('pursuit', { blow, moon }, ...moonWait(moon), tempo.pursuit);
    }
    p.state = 'ready';
    played.emit('rest', {});
    return true;
  }

  // ── 收招結算 ──
  // 全員收招後一次算完反擊、合擊、咆哮、扣血與換階，再依規則時間走到這一波結束。
  function settle() {
    if (phase !== 'play' || waiting) return;
    if (boss > 0 && encounter.pending.length) resolvePending();
    if (boss > 0 && (encounter.pending.length || !players.every(p => p.state === 'ready'))) return;
    if (acting()) return;
    phase = 'busy';
    const played = script(time);
    for (const p of players) { p.state = 'ready'; p.aim = ''; }
    refresh();
    played.emit('gather', {}, tempo.gather);
    const result = settleEncounter(battle, encounter, players, boss);
    if (boss) {
      const { element } = heroes.yukino, hits: DetailOf<'counter'>['hits'] = [];
      for (const p of players) {
        if (p.hero !== 'yukino') continue;
        const points = p.counter = result.counters[p.id];
        if (points) hits.push({ seat: p.id, blow: strike(p, { points, damage: partition([element], points) }) });
      }
      if (hits.length) played.emit('counter', { hits }, tempo.counter);
    }
    if (result.teamHit) {
      teamHit = result.teamHit;
      boss = Math.max(0, boss - teamHit);
      total += teamHit;
      takeCards(teamHit);
      played.emit('team-hit', { points: teamHit }, tempo.teamHit);
    }
    if (result.roar) { roarLoss = result.roar; played.emit('roar', { points: result.roar }, tempo.roar); }
    for (const p of players) {
      p.blocked = boss ? outside(p) - outsideDamage(p) : 0;
      if (p.blocked) p.shellUsed = true;
      p.extraLoss = result.extra[p.id];
      p.loss = result.losses[p.id];
      Object.assign(p, payHealth(p, p.loss));
      if (p.passive === 'forest') {
        const { streak, heal } = blessingAfter(p.health, p.blessingStreak, !!(p.loss || p.enraged));
        p.blessingStreak = streak; p.blessingHealed = heal; p.health += heal;
      }
    }
    // 夜月付血也算失血，吸回血量並不撤銷；重試才還原波初紀錄。
    if (players.some(p => p.loss || p.enraged)) flawless = false;
    // 同一場只結算每個門檻一次。重試可以重打傷害，不能重抽報酬。
    paid = Math.max(paid, boss ? formAt(boss, crew, enemyId) : lastForm);
    settled = boss === 0;
    played.emit('loss', { losses: players.map(p => p.loss), extra: players.map(p => p.extraLoss) });
    const next = nextSpell();
    if (!fallen() && boss > 0 && next.form !== action.form) played.emit('evolve', { from: action.form, to: next.form });
    entries.push({ type: 'settle', at: played.at, length: played.length, steps: played.steps });
    schedule(played.length, { type: 'end' });
  }
  function finishSettle() {
    phase = 'end';
    entries.push({ type: 'end', at: time, change: takeChange(), report: report('progress') });
  }
  const fallen = () => players.some(p => !p.health);
  const manualSeats = () => players.filter(p => p.id && !p.auto).map(p => p.id + 1).join('');
  function report(event: HuntReport['event']): HuntReport {
    const message: HuntReport = { event, boss: enemyId, manual: manualSeats(), paid, won: settled, peak: best, wave, flawless,
      opening: event === 'finish' ? structuredClone(bestOpening) : null,
      skip: boss === 0 && action.form !== lastForm, dead: fallen() };
    if (event === 'progress') return message;
    return { ...message, life: boss, total, teamHit, rows: players.map(p => ({
      hero: p.hero, weapon: p.weapon, passive: p.passive, auto: p.auto, cpuStyle: p.cpuStyle,
      power: p.power, health: p.health, remaining: p.row.length, defense: p.defense, charge: p.charge, counter: p.counter,
      pursuit: p.moves.reduce((points, move) => points + (move.followUp?.points ?? 0), 0),
      fixed: p.moves.reduce((points, move) => points + (move.fixed ?? 0) + (move.followUp?.fixed ?? 0), 0),
      loss: p.loss, specialLoss: p.extraLoss, roar: roarLoss,
      encounter: battle.lane?.(encounter, p.id),
    })) };
  }

  // ── 電腦 ──
  function refresh() {
    scheduleThinking();
    if (phase === 'play' && encounter.pending.length) jobs.push({ type: 'pending' });
  }
  const canThink = (p: Seat) => p.auto && idle(p) && !p.aim;
  function scheduleThinking() {
    for (const p of players) {
      if (!canThink(p)) { stopThinking(p); continue; }
      if (!p.timer) p.timer = schedule(tempo.think(p.id, p.moves.length > 0), { type: 'think', seat: p.id });
    }
  }
  function stopThinking(p: Seat) {
    if (p.timer) cancel(p.timer);
    p.timer = 0;
  }
  /**
   * 電腦的下一步，null 是先等隊友。alike 是同樣由電腦判斷的席位：連線時被代理的人規則上仍是手動，
   * 但其他代理不必等她。
   */
  function plan(p: Seat, alike: (q: Seat) => boolean): SeatMove | null {
    const { id: seat } = p;
    if (wantsActive(p)) return { kind: 'active', seat };
    if (wardOK(p) && (p.cpuStyle === 'guard' || p.left === 1 || outside(p) >= 2 || outside(p) >= p.health)) return { kind: 'ward', seat };
    if (p.state === 'offer') {
      const target = aidTarget(p, alike);
      if (target >= 0) return { kind: 'aid', seat, indices: [target] };
      // 隊員全都擋不住時不能互相等待。電腦只等仍有機會守住的隊員。
      const possible = players.some(q => q !== p && (
        q.state === 'free' || safe(q) ||
        q.state === 'offer' && !alike(q) && (canCast(q) || wardOK(q) && outside(q) <= wardBonus)
      ));
      return outsideDamage(p) > 0 && aid && possible ? null : { kind: 'finish', seat };
    }
    const choice = chooseMove(p);
    if (choice?.type === 'follow') return { kind: 'finish', seat };
    return choice?.type === 'pair' ? { kind: 'pair', seat, indices: choice.steps[0] } : { kind: 'settle', seat };
  }
  function think(p: Seat) {
    p.timer = 0;
    if (!canThink(p)) return;
    const move = plan(p, q => q.auto);
    // 電腦直接斬，不經過玩家的「準備選牌」，其他電腦才不會提早重想。
    if (move?.kind === 'aid') p.aim = 'aid';
    if (move) act(p, move);
  }
  function wantsActive(p: Seat) {
    if (!canCast(p)) return false;
    if (p.hero === 'yukino') return p.left === 2;
    const hold = battle.holdSkill?.(encounter, heroes[p.hero].element) ?? false;
    if (p.hero === 'homura') return wantsFlames(dragonCards, boss, damageFor(p, 'skill'), attackPercent(p), hold);
    if (hold) return false;
    if (p.hero === 'chidori') return thunderTargets(p.row, allowed(p)).canChain;
    if (p.cpuStyle === 'guard' && p.health - rageCost <= outsideDamage(p)) return false;
    return wantsRage(p);
  }
  /** 請隊友斬哪一張，-1 是現在不求援。 */
  function aidTarget(p: Seat, alike: (q: Seat) => boolean) {
    if (!canAid(p) || outsideDamage(p) === 0) return -1;
    if (p.cpuStyle !== 'support' && !players.every(q => q.state === 'ready' || q.state === 'offer' && alike(q))) return -1;
    let target = -1, most = 0;
    for (let i = 0; i < p.row.length; i++) {
      const count = cascade(p.row, i).reduce((sum, step) => sum + step.length, 0);
      if (count > most) { target = i; most = count; }
    }
    return target;
  }
  function chooseMove(p: Seat) {
    const pursuit = canPursue(p) ? {
      removed: pursuitMoves(p).flatMap(m => m.hits.flatMap(h => h.removed)),
      fixed: passiveFor(p.passive)?.followUp,
    } : undefined;
    return chooseCpuMove(p.cpuStyle, battle, encounter, p.id,
      { ...p, surge: hasSurge(p), weapon: openingSword(p), percent: attackPercent(p) }, boss,
      { rivalCount: dragonCards.length }, pursuit);
  }

  // ── 開波 ──
  function openWave() {
    const { rivalCards, progress, seats } = start;
    huntWave = startHuntWave<Opening | null>(enemy, start.wave, rivalCards, progress, seats, dice);
    // 先看過整副牌堆供預覽沿用。接著一定會用 restore 回到第一張。
    deck = huntWave.drawCards(Infinity);
    action = huntWave.plan.spell;
    rolls = rolled = 0;
  }
  function prepare(retry = false) {
    for (const p of players) stopThinking(p);
    if (!retry) {
      if (setup.online) dice = createDice(setup.seed, undefined, wave);
      start = structuredClone({ wave, rivalCards: dragonCards, dice: dice.used(),
        progress: { boss, aid, best, bestOpening, flawless }, seats: players.map(waveSeat) });
      openWave();
    }
    // 回到這一波的起點。重試時牌堆與技能的抽選照原樣重來。
    total = 0; roarLoss = 0; teamHit = 0; brokenBy = ''; landed = new Map(); rolled = 0;
    const restored = huntWave.restore();
    ({ encounter, boss, aid, best, bestOpening, flawless, rivalCards: dragonCards } = restored);
    oldCount = dragonCards.length; scattered = burnt = 0;
    for (const p of players) Object.assign(p, restored.seats[p.id], { state: 'free', aim: '', line: '' });
    phase = 'play';
    rival = noRivalChange();
    refresh();
    seen = state();
    entries.push({ type: 'wave', at: time, retry, cast: structuredClone(huntWave.plan), state: state() });
  }

  // ── 指令 ──
  // 能不能用只在這裡判斷。指令先問過才執行，所以查詢的答案和實際下指令一定一致。
  function whyNoControl(p: Seat | undefined, auto: boolean): Refusal | null {
    if (!p) return 'no-seat';
    if (!p.id && !setup.freeControl) return 'leader-fixed';
    if (p.auto === auto) return auto ? 'already-cpu' : 'already-manual';
    return p.aim && !setup.freeControl ? 'aiming' : null;
  }
  const waitingAid = () => players.filter(p => p.auto && eligible(p));
  function whyNoKeepAid(): Refusal | null {
    if (phase !== 'play') return closed();
    if (pendingAid()) return 'aid-busy';
    if (acting()) return 'busy';
    const waiting = waitingAid();
    return waiting.length && players.every(p => p.state === 'ready' || waiting.includes(p)) ? null : 'nobody-waiting';
  }
  const closed = (): Refusal => phase === 'busy' ? 'settling' : 'wave-over';
  function whyNotIdle(p: Seat, ordered: boolean): Refusal | null {
    if (phase !== 'play') return closed();
    if (!boss) return 'boss-down';
    if (!unlocked(p)) return 'stopped';
    return ordered || idle(p) ? null : 'busy';
  }
  function whyNoActive(p: Seat): Refusal | null {
    if (canCast(p)) return null;
    if (p.charge < maxCharge) return 'charging';
    if (p.hero === 'yozuki') return 'low-health';
    if (p.hero === 'yukino') return 'no-ice';
    if (p.hero === 'homura') return 'no-fire';
    return p.row.includes(heroes.chidori.element) ? 'thunder-locked' : 'no-thunder';
  }
  // 指令可能來自重播或外部資料，'0'、'length' 這類也不能當成牌位。
  const hasCard = (p: Seat, index: number) => Number.isInteger(index) && p.row[index] !== undefined;
  function whyNoPair(p: Seat, indices: readonly number[]): Refusal | null {
    const [a, b, ...extra] = indices;
    if (indices.some(i => hasCard(p, i) && !allowed(p)(i))) return 'card-locked';
    if (extra.length || a === b || !hasCard(p, a) || !hasCard(p, b)) return 'pick-two';
    return mayPair(p, a, b) ? null : 'no-match';
  }
  /** ordered 是連線時排好順序的指令：只看規則，不管這一席上一招播完了沒。 */
  function whyNot(command: Command, ordered: boolean): Refusal | null {
    switch (command.kind) {
      case 'next': return phase !== 'end' ? 'wave-running' : !boss ? 'hunt-won' : fallen() ? 'fallen' : null;
      case 'retry': return phase === 'busy' ? 'settling' : acting() ? 'busy' : settled ? 'hunt-won' : null;
      case 'keep-aid': return whyNoKeepAid();
      case 'auto-follow': return null;
      case 'takeover': return whyNoControl(players[command.seat], false);
      case 'delegate': return whyNoControl(players[command.seat], true);
    }
    const p = players[command.seat], stopped = p ? whyNotIdle(p, ordered) : 'no-seat';
    if (stopped) return stopped;
    // 電腦隊友也能由玩家代為求援。
    if (command.kind === 'aim') return whyNoAid(p);
    if (command.kind === 'aid') return whyNoAid(p) ?? (command.indices.length === 1 && hasCard(p, command.indices[0]) ? null : 'pick-one');
    if (p.auto) return 'cpu-seat';
    if (p.aim) return 'aiming';
    if (command.kind === 'active') return whyNoActive(p);
    if (command.kind === 'ward') return whyNoWard(p);
    if (command.kind === 'finish') return canFinish(p) ? null : whyNoPursuit(p);
    if (p.state !== 'free' || p.left < 1) return p.left > 0 && !hasPair(p) ? 'no-pair' : 'pairs-done';
    if (command.kind === 'pair') return whyNoPair(p, command.indices);
    if (command.kind === 'settle') return hasPair(p) ? 'pairs-left' : null;
    return whyNoPursuit(p);
  }
  const refusal = (command: Command) => whyNot(command, false);
  function options(seat: number): SeatOptions {
    const p = players[seat], ask = (kind: 'active' | 'ward' | 'finish' | 'continue' | 'settle' | 'aim') => refusal({ kind, seat });
    const settle = ask('settle'), finish = ask('finish');
    return {
      // 沒有可配的牌才能直接收招，所以收招的答案反過來就是能不能配對。
      pair: settle === 'pairs-left' ? null : settle ?? 'no-pair',
      active: ask('active'), ward: ask('ward'), aid: ask('aim'),
      follow: finish ?? whyNoPursuit(p), finish, continue: ask('continue'), settle,
    };
  }
  function setDriver(p: Seat, auto: boolean) {
    p.auto = auto; p.aim = '';
    stopThinking(p);
    refresh();
    entries.push({ type: 'control', at: time, change: takeChange(), manual: manualSeats() });
  }
  function toggleAim(p: Seat) {
    p.aim = p.aim ? '' : 'aid';
    refresh();
  }
  function perform(command: Command, ordered = false): boolean {
    if (whyNot(command, ordered)) return false;
    switch (command.kind) {
      case 'next': wave++; prepare(); return true;
      case 'retry': prepare(true); return true;
      case 'keep-aid': for (const p of waitingAid()) if (eligible(p)) lockIn(p); return true;
      case 'auto-follow': autoFollow = command.on; return true;
    }
    const p = players[command.seat];
    switch (command.kind) {
      case 'takeover': setDriver(p, false); return true;
      case 'delegate': setDriver(p, true); return true;
      case 'aim': toggleAim(p); return true;
      default: return act(p, command);
    }
  }
  /** 一席真的出手。能不能用由呼叫的人先確認。 */
  function act(p: Seat, command: SeatMove): boolean {
    switch (command.kind) {
      case 'aid':
        if (!p.aim) toggleAim(p);
        execute(p, 'aid', command.indices[0]);
        return true;
      case 'active': execute(p, 'active'); return true;
      case 'ward': return lockIn(p, true);
      case 'finish': return lockIn(p);
      case 'pair': execute(p, 'pair', command.indices[0], command.indices[1]); return true;
      case 'settle': finishAction(p); return true;
    }
    watch.act?.({ wave, seat: p.id, kind: 'continue', indices: [] });
    p.continuing = true;
    const played = scriptFor(p);
    played.emit('rest', {});
    record(p, played, { act: 'continue', indices: [], name: '繼續配對' });
    refresh();
    return true;
  }
  /** 連線：替被代理的席位想下一步。proxied 是所有被代理的席位，現在不能動或要等隊友是 null。 */
  function advise(seat: number, proxied: ReadonlySet<number>): SeatMove | null {
    const p = players[seat];
    return p && idle(p) ? plan(p, q => q.auto || proxied.has(q.id)) : null;
  }

  // ── 預覽 ──
  // 在複本上真的下一次指令再讀結果，不另寫一套計算。原本的戰況和亂數都不會動到。
  /** 全隊湊顏色湊到哪裡，讀規則自己寫的說明。 */
  function gathering(at: BattleState) {
    if (setup.boss !== 'thunder') return { cards: 0, full: false };
    const { stage, hint } = describeMechanic(setup.boss, at);
    return { cards: [...hint.matchAll(/(\d+)\/\d+/g)].reduce((sum, [, have]) => sum + Number(have), 0), full: stage === 'grounded' };
  }
  function preview(from: BattleSnapshot, seat: number, a: number, b: number): PairPreview {
    const trial = openBattle(setup, from, {}, { supply: { plan: huntWave.plan, deck } });
    const opened = trial.state(), stood = opened.rows[seat].hand, shut = stood.filter(card => card.mark?.locked);
    const moves = trial.command({ kind: 'pair', seat, indices: [a, b] }).show.filter(entry => entry.type === 'move');
    const hits = moves[0].steps.filter(step => step.kind === 'hit');
    const now = trial.state(), { hand, cards, ...row } = now.rows[seat], { hero, passive } = players[seat];
    const defender = { ...row, hero, passive, row: cards };
    const left = hand.map(({ mark, ...card }) => mark ? { ...card, mark } : card);
    const had = gathering(opened), got = gathering(now), more = got.cards - had.cards;
    const lunar = moves.flatMap(move => move.steps).flatMap(step => (step.kind === 'hit' || step.kind === 'pursuit') && step.moon ? [{ kind: step.moon.kind, by: step.kind === 'hit' ? 'chain' as const : 'follow' as const }] : [])[0], roar = roarOf(setup.boss, now, chasing(row, outside(defender) === 0) ? seat : undefined);
    const loss = now.boss ? Math.min(row.health, outsideDamage(defender)) : 0, kept = new Set(hand.map(card => card.id)), order = stood.filter(card => kept.has(card.id));
    return {
      by: !moves[0].art ? 'same' : hasSurge(players[seat]) ? 'surge' : 'sword',
      chain: hits.length, removed: hits.reduce((sum, hit) => sum + hit.cards.length, 0), hand,
      safe: outside(defender) === 0, outside: outside(defender), loss,
      moved: order.length === hand.length ? hand.flatMap(({ id }, index) => order[index].id === id ? [] : [index]) : [],
      freed: shut.filter(card => !kept.has(card.id)).length,
      markLoss: now.boss ? Math.min(row.health - loss, battle.danger?.(left) ?? 0) : 0,
      heal: moves.flatMap(move => move.steps).reduce((sum, step) => sum + (step.kind === 'boss-heal' ? step.points : 0), 0),
      ...lunar && now.boss ? { moon: lunar } : {}, ...roar ? { roar: Math.min(row.health, roar) } : {},
      ...more > 0 && !had.full && now.boss ? { gathered: { cards: more, full: got.full } } : {},
      ...now.boss && moves.some(move => move.act === 'linked') ? { linked: moves.filter(move => move.act === 'linked').map(move => {
        const cuts = move.steps.filter(step => step.kind === 'hit');
        return { seat: move.seat, chain: cuts.length, cards: cuts.flatMap(cut => cut.cards.map(card => card.id)) };
      }) } : {},
      linkedSeats: moves.filter(move => move.act === 'linked').map(move => move.seat), defeats: !now.boss,
    };
  }
  function previewPair(seat: number, a: number, b: number): PairPreview | null {
    return refusal({ kind: 'pair', seat, indices: [a, b] }) ? null : preview(snapshotSource(), seat, a, b);
  }
  function previewPartners(seat: number, first: number): PairPartner[] {
    const partners = (players[seat]?.row ?? []).flatMap((_, index) =>
      refusal({ kind: 'pair', seat, indices: [first, index] }) ? [] : [index]);
    if (!partners.length) return [];
    const from = snapshotSource();
    return partners.map(index => ({ index, ...preview(from, seat, first, index) }));
  }

  // ── 對外 ──
  function flush() {
    runJobs();
    const show = entries;
    entries = [];
    return show;
  }
  function state(): BattleState {
    const next = nextSpell();
    return {
      wave, phase, boss, total, aid, paid, settled, flawless, rival: dragonCards.length,
      attack: { id: action.id, title: action.title, form: action.form, size: action.size, bonus: action.bonus },
      next: { id: next.id, form: next.form, size: next.size },
      manualSeats: players.filter(p => !p.auto).map(p => p.id), busySeats: players.filter(p => p.shows.length).map(p => p.id),
      best, brokenBy, moonHits: [...landed.keys()], scattered, burnt, teamHit, roarLoss,
      rivalCards: dragonCards.slice(), rivalKept: oldCount, drawn: huntWave.drawn,
      encounter: { form: encounter.form, wave: encounter.wave, pairs: encounter.pairs.slice(), counts: encounter.counts.slice(),
        pending: encounter.pending.slice(), flags: { ...encounter.flags } },
      rows: players.map(p => ({ cards: p.row.slice(), marks: encounter.rows[p.id].map(card => card.mark?.label ?? null),
        health: p.health, charge: p.charge, defense: p.defense, power: p.power, counter: p.counter, ward: p.ward,
        state: p.state, pairs: p.left, loss: p.loss, cpuStyle: p.cpuStyle,
        hand: encounter.rows[p.id].map(({ id, color, mark }) => ({ id, color, mark: mark ? { ...mark } : null })),
        continuing: p.continuing, chain: p.chain, peak: p.peak, line: p.line, moves: p.moves.length,
        enraged: p.enraged, chances: p.chances, progress: p.progress, effective: p.effective, healed: p.healed,
        frostIce: p.frostIce, fireRemoved: p.fireRemoved, broken: p.broken, extraLoss: p.extraLoss, blocked: p.blocked,
        shellUsed: p.shellUsed, blessingStreak: p.blessingStreak, blessingHealed: p.blessingHealed,
        resonanceGain: p.resonanceGain, carry: p.damageWave.carry.slice() })),
    };
  }
  function checkpoint(): string | null {
    if (settled) return null;
    return writeCheckpoint({ time, paid, start, rolls, setup: {
      boss: enemyId, seed: setup.seed, autoFollow, freeControl: !!setup.freeControl,
      seats: players.map(p => ({ hero: p.hero, weapon: p.weapon, passive: p.passive, style: p.cpuStyle, cpu: p.auto, name: p.name })),
    } });
  }
  // 只供同步預覽借用。openBattle 會為每種配法複製所有可寫狀態。
  function snapshotSource(): BattleSnapshot {
    return {
      version: snapshotVersion, setup, autoFollow, time, tasks, lastTask, start, rolls, rolled, drawn: huntWave.drawn,
      team: { wave, phase, boss, total, aid, best, bestOpening, flawless, paid, settled, teamHit, roarLoss, brokenBy,
        landed: [...landed], dragonCards, scattered, burnt, oldCount },
      encounter, seats: players,
    };
  }
  function snapshot(): BattleSnapshot {
    return structuredClone(snapshotSource());
  }

  if (saved) {
    // 牌堆與首領出招由波初狀態重算，再把抽牌與技能抽選推進到存下的位置。
    start = structuredClone(saved.start);
    if (supply) {
      huntWave = borrowWave(supply, saved.drawn);
      ({ deck } = supply); action = supply.plan.spell;
    } else {
      openWave();
      for (let i = 0; i < saved.rolls; i++) huntWave!.skillRoll();
      huntWave!.restore();
      for (let i = 0; i < saved.rolled; i++) huntWave!.skillRoll();
      huntWave!.drawCards(saved.drawn);
    }
    ({ rolls, rolled } = saved);
    const { landed: hits, ...team } = structuredClone(saved.team);
    ({ wave, phase, boss, total, aid, best, bestOpening, flawless, paid, settled, teamHit, roarLoss, brokenBy,
      dragonCards, scattered, burnt, oldCount } = team);
    landed = new Map(hits);
    encounter = structuredClone(saved.encounter);
    seen = state();
  } else if (resume) {
    start = structuredClone(resume.start);
    ({ wave } = start); ({ paid } = resume); settled = false;
    openWave();
    // 這一波用掉的技能抽選照樣算數，續打才不能拿來重抽下一波。
    for (let i = 0; i < resume.rolls; i++) huntWave!.skillRoll();
    ({ rolls } = resume);
    prepare(true);
  } else {
    wave = 1; boss = healthAtForm(0); best = 0; aid = true; flawless = true; bestOpening = null; paid = 0; settled = false;
    dragonCards = dice.draw(30 * crew);
    prepare();
  }

  return {
    /** 目前的規則時間（毫秒），從這一場開始起算。 */
    get time() { return time; },
    /** 開場的演出清單，還原的戰況則是空的。 */
    opening: flush() as Show,
    /** 下達指令。不成立時戰況不變。 */
    command(command: Command): { accepted: boolean; show: Show } {
      const accepted = perform(command);
      return { accepted, show: flush() };
    },
    /**
     * 連線：照房主排好的順序套用一道指令。只看規則，這一席上一招還在播也會成立，演出接在後面。
     * 每個人的演出快慢不同，結果才會一樣。
     */
    order(command: SeatMove): { accepted: boolean; show: Show } {
      const accepted = perform(command, true);
      return { accepted, show: flush() };
    },
    /** 連線：還有預演沒被房主確認時先不收招結算，免得被推翻時已經收尾。放行時該結算就馬上結算。 */
    holdSettle(on: boolean): Show {
      waiting = on;
      if (!on) settle();
      return flush();
    },
    advise,
    /** 這一波的波初狀態，交給 `joinBattle` 就能從這一波接上。 */
    waveStart(): WaveSnapshot {
      const { dice: _, ...rest } = start;
      return structuredClone(rest);
    },
    /**
     * 推進規則時間，傳回這段期間發生的事。不給長度就推進到下一件排定的事。
     * 同一時刻到期的一次做完，指令才一定排在它們之後，只憑時刻就能重播。
     */
    advance(ms?: number): Show {
      if (ms !== undefined && !Number.isFinite(ms)) throw RangeError('推進的時間須為有限的數字');
      const end = ms === undefined ? nextTask()?.at ?? time : time + Math.max(0, ms);
      for (let task = nextTask(); task && task.at <= end; task = nextTask()) runTask(task);
      time = end;
      return flush();
    },
    /** 距離下一件排定的事還有幾毫秒。null 表示要等玩家下指令。 */
    get nextIn() {
      const task = nextTask();
      return task ? task.at - time : null;
    },
    state,
    /** 這道指令現在不能用的原因，null 是可以用。command 會不會成立一律和這裡相同。 */
    refusal,
    /** 一席現在的每項操作能不能用。主動技只回答能不能用，不透露會抽中哪張牌。 */
    options,
    /** 這兩張配下去的結果。不能配就是 null，原因用 refusal 問。 */
    previewPair,
    /** 選了第一張之後，每張能配的牌各會打出什麼結果。 */
    previewPartners,
    snapshot,
    /**
     * 這一波開頭的續打文字，交給 resumeBattle。每波開始時存一次，發動主動技後再存一次。打到一半或倒下後呼叫也是回到波初，
     * 但保留已領的報酬、用掉的技能抽選、目前的操作者與自動追擊設定。已經打贏則是 null。
     */
    checkpoint,
    /** 給港口的回報內容。離開戰鬥時用 finish。 */
    report,
  };
}
export type Battle = ReturnType<typeof openBattle>;

/** 建立一場討伐，立即開始第一波。 */
export function createBattle(setup: BattleSetup, watch: Watch = {}): Battle {
  return openBattle(structuredClone(setup) as BattleSetup, null, watch);
}

/** 從快照接續。commands 是快照之後的指令與時刻，會依序重做一遍。 */
export function restoreBattle(snapshot: BattleSnapshot, commands: readonly TimedCommand[] = [], watch: Watch = {}): Battle {
  if (snapshot.version !== snapshotVersion) throw Error('戰況快照的版本不符');
  const battle = openBattle(structuredClone(snapshot.setup) as BattleSetup, snapshot, watch);
  for (const { at, ...command } of commands) {
    battle.advance(at - battle.time);
    battle.command(command);
  }
  return battle;
}

/** 從續打文字接著打，回到那一波的開頭。opening 是重新開波的演出。文字不能用時傳回原因，不會丟出錯誤。 */
export function resumeBattle(text: unknown, watch: Watch = {}): { battle: Battle; failure: null } | { battle: null; failure: ResumeFailure } {
  const point = readCheckpoint(text);
  if (typeof point === 'string') return { battle: null, failure: point };
  try {
    return { battle: openBattle(point.setup, null, watch, { resume: point }), failure: null };
  } catch { return { battle: null, failure: 'damaged' }; }
}

/** 連線：從房主給的波初狀態接上，開始那一波。資料不對時傳回 null。paid 是這一場已經領到第幾階。 */
export function joinBattle(setup: BattleSetup, wave: unknown, paid = 0, watch: Watch = {}): Battle | null {
  const point = readWave(setup, wave, paid);
  return point && openBattle(structuredClone(setup) as BattleSetup, null, watch, { resume: point });
}
