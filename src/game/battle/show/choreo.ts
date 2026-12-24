// 動作怎麼配合規則時間：核心說第幾毫秒命中，這裡決定那之前和之後各播動作的哪一段。只有數字，不碰畫面。
import { actions } from '../../puppet/actions';
import type { Entry } from '../../core';

/** 連數分八級，八連以上都是最高級。五連以後很少打得到，每多一連都要看得出還在往上。 */
export type Tier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const tierOf = (depth: number) => Math.min(8, Math.max(1, Math.round(depth))) as Tier;

/** 規則時間的第 at 毫秒打中。 */
export interface Blow { readonly at: number; readonly depth: number; /** 五連以上的收尾：整串裡最重的一下。 */ readonly crown?: boolean }

/** 一刀怎麼揮：哪個動作、命中前要看清楚的那一段有多長（毫秒，自然速度）、跳多高（公尺）、命中後停多久才接下一刀。 */
export interface Swing { readonly id: string; readonly lead: number; readonly hop: number; readonly rest: number }
const swings: readonly Swing[] = [
  { id: 'slash', lead: 102, hop: 0, rest: 150 },
  { id: 'chop', lead: 97, hop: 0, rest: 150 },
  { id: 'heavy', lead: 250, hop: .55, rest: 150 },
  { id: 'skill', lead: 190, hop: 0, rest: 135 },
  { id: 'heavy', lead: 235, hop: 1.75, rest: 150 },
];
/** 六連以後輪流：上撩、劈下、橫掃、跳斬。 */
const loop = [0, 1, 3, 4] as const;
export const swingFor = (depth: number): Swing => swings[depth <= 5 ? Math.max(0, depth - 1) : loop[(depth - 6) % loop.length]!]!;

/** 這個動作命中的時刻，毫秒，自然速度。 */
export const hitOf = (id: string) => { const at = actions.get(id)!.moments.find(({ name }) => name === 'hit' || name === 'block')?.at; if (at === undefined) throw Error(`動作 ${id} 沒有命中的時刻`); return at * 1000; };

/** 一段：從第幾毫秒到第幾毫秒，動作從哪裡播到哪裡。 */
export interface Beat {
  readonly from: number; readonly to: number;
  /** 進到這一段時換成這個動作。沒寫就接著播。 */
  readonly play?: string;
  /** 走到幾成時，動作播到第幾毫秒。 */
  clock(done: number): number;
  /** 這一段打中第幾刀（在結尾）。 */
  readonly blow?: number;
  /** 往前衝的那一段。 */
  readonly rush?: boolean;
  /** 起跳到落下。 */
  readonly hop?: number;
}

/** 衝到面前最多花多久，毫秒。 */
export const rushTime = 78;
/** 離命中不到這麼久就來不及揮，直接出現在最後一格，用一道殘光交代衝過去的路。 */
const instant = 40;
/** 跳劈至少要這麼久才看得懂。更急的接招（例如追擊）改用同樣有力的下劈。 */
const leapTime = 130;

/** 命中前：蓄力很快帶過，揮下去的那一段用看得清楚的速度，結尾剛好是命中的那一格。 */
export function windup(id: string, lead: number): (done: number) => number {
  const hit = hitOf(id), seen = Math.min(lead, hit), skip = hit > seen + 1 ? .16 : 0;
  return done => done < skip ? (hit - seen) * done / skip : hit - seen + seen * (done - skip) / (1 - skip);
}

/** 從 start 開始，照每一刀的命中時刻排好整串動作。away 是還沒站到首領面前。 */
export function choreograph(start: number, blows: readonly Blow[], away: boolean): Beat[] {
  const beats: Beat[] = [];
  let at = start, before: Swing | null = null;
  blows.forEach(({ at: hit, depth, crown }, i) => {
    if (before) {
      // 前一刀的停頓和收勢，留至少一半時間給下一刀。
      const to = Math.max(at, Math.min(at + before.rest, at + (hit - at) * .5)), from = at, base = hitOf(before.id);
      if (to > from) beats.push({ from, to, clock: done => base + (to - from) * done });
      at = to;
    } else if (away && hit - at > instant) {
      const to = at + Math.min(rushTime, (hit - at) * .6), from = at;
      // 衝刺的蓄力只閃一格，馬上離地。
      beats.push({ from, to, play: 'dash', rush: true, clock: done => done < .12 ? 200 * done / .12 : 200 + 128 * (done - .12) / .88 });
      at = to;
    }
    // 收尾一定是跳起來的重劈，不照輪流的順序。
    const wanted = crown ? swings[4]! : swingFor(depth), swing = wanted.hop && hit - at < leapTime ? swings[1]! : wanted, { id, lead, hop } = swing;
    beats.push({ from: Math.min(at, hit), to: hit, play: id, blow: i, hop: hit - at > instant ? hop : 0, clock: windup(id, lead) });
    at = hit; before = swing;
  });
  return beats;
}

/** 主動技的那一刀不算連數（0 連），力道和四連一樣。 */
export const forceOf = (depth: number) => depth || 4;

/** 五連以上的那一串，收尾的是哪一步。沒有就是 -1。追擊接在後面，不算收尾。 */
export function crownOf(entry: Entry): number {
  if (entry.type !== 'move') return -1;
  const last = entry.steps.reduce((found, step, i) => step.kind === 'hit' ? i : found, -1), step = entry.steps[last];
  return step?.kind === 'hit' && step.depth >= 5 ? last : -1;
}

/** 這一次行動裡，誰在什麼時候打中首領。不是揮劍打中的（放火、護盾）傳回空的。 */
export function blowsOf(entry: Extract<Entry, { type: 'move' }>): (Blow & { readonly step: number })[] {
  const blows: (Blow & { step: number })[] = [];
  const crown = crownOf(entry);
  let depth = 0;
  entry.steps.forEach((step, i) => {
    if (step.kind === 'hit') blows.push({ at: step.at + step.impact, depth: depth = forceOf(step.depth), step: i, ...i === crown ? { crown: true } : {} });
    // 追擊接在連消後面，至少有三連的力道。
    else if (step.kind === 'pursuit') blows.push({ at: step.at, depth: Math.max(3, Math.min(5, depth + 1)), step: i });
    else if (step.kind === 'flames') blows.push({ at: step.at, depth: 4, step: i });
  });
  return blows;
}
