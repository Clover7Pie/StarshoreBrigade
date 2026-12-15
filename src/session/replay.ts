import type { BattleCommand, BattleEvent, BattleState, Opening } from '../core/battle';
import type { Upgrade } from '../data/balance';

export const format = 1;

type TimeEvent = Pick<BattleEvent,'seq'|'actor'|'from'|'to'> & { cause: '行動' | '換階' };

// 一般戰鬥沒有倒數。時間事件記錄實際走格，切階退後需另外保留。
export function timeline(events: BattleEvent[]) {
  const times: TimeEvent[] = [];
  for (const { seq, actor, from, to, transition } of events) {
    if (from !== to) times.push({ seq, actor, from, to, cause:'行動' });
    if (transition) times.push({ seq, actor:'dragon', from:transition.from, to:transition.to, cause:'換階' });
  }
  return times;
}

export function archive(opening: Opening, initial: BattleState, commands: BattleCommand[],
    events: BattleEvent[], final: BattleState) {
  return { format, opening, initial, commands, events, timeEvents: timeline(events), final };
}

export type ReplayFile = ReturnType<typeof archive>;

function summarize(initial: BattleState, events: BattleEvent[]) {
  const stats = {
    playerPaid: {} as Record<string,number>, dragonPaid: {} as Record<string,number>,
    casts:0, attacks:0, dragonCharges:0, charges:0, waits:0, blocked:0,
    overflow:{ player:0, dragon:0 }, damage:{ player:0, dragon:0 },
    revives:0, rerolls:0, upgrades:[] as Upgrade[],
    phaseTime:[] as { player:number; dragon:number }[],
  };
  let phase = initial.dragon.phase;
  for (const e of events) {
    if (e.actor === 'dragon') {
      if (e.name === '凝氣') stats.dragonCharges++;
      else stats.attacks++;
    } else if (e.name === '凝氣') stats.charges++;
    else if (e.name === '等待') stats.waits++;
    else if (e.name === '重抽') stats.rerolls++;
    else if (e.paid.length) stats.casts++;
    const counts = e.actor === 'player' ? stats.playerPaid : stats.dragonPaid;
    for (const c of e.paid) counts[c.element] = (counts[c.element] ?? 0) + 1;
    for (const draw of [e.self,e.draw]) {
      if (!draw) continue;
      stats.overflow[draw.target] += draw.overflow;
      stats.damage[draw.target] += draw.damage;
      stats.blocked += draw.blocked;
    }
    if (e.revived) stats.revives++;
    if (e.upgrade) stats.upgrades.push(e.upgrade);
    const time = stats.phaseTime[phase] ??= {player:0,dragon:0};
    time[e.actor] += e.to - e.from;
    if (e.transition) {
      time.dragon += e.transition.to - e.transition.from;
      phase = e.transition.phase;
    }
  }
  return stats;
}

// 不持有裁決入口，前進、後退與重播只讀取當時的快照。
export function playback(record: ReplayFile) {
  const { initial, events } = structuredClone(record);
  function at(step: number): BattleState {
    if (!Number.isInteger(step) || step < 0 || step > events.length) throw RangeError('戰報步驟超出範圍');
    if (step === 0) return structuredClone(initial);
    const { player, dragon, drawsLeft, ...state } = events[step-1].board;
    const { cards: playerCount, ...p } = player;
    const { cards: dragonCount, ...d } = dragon;
    return structuredClone({
      ...initial, ...state, player:p, dragon:d, draws:initial.draws.slice(initial.draws.length - drawsLeft),
    });
  }
  return { length:events.length, at, events: () => structuredClone(events), stats:summarize(initial,events) };
}

export type Replay = ReturnType<typeof playback>;
