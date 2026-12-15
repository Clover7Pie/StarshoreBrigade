import { balance, type ElementName } from '../data/balance';
import { archive, playback } from './replay';
import { verifyReplay } from './verify';
import {
  canCharge, normalEffect, openBattle, payable, preview, resolve,
  type BattleCommand, type BattleEvent, type BattleState, type Opening,
} from '../core/battle';

export type { BattleCommand, Opening };

type Receipt = { ok: true; state: BattleState; events: BattleEvent[] };

export function createBattle(options: Opening, data = balance) {
  const rules = structuredClone(data);
  const opening = structuredClone(options);
  const initial = openBattle(opening, rules);
  let state = initial;
  const applied = new Map<string, { command: BattleCommand; receipt: Receipt }>();
  const history: BattleEvent[] = [];
  const read = () => structuredClone(state);
  const record = () => archive(opening, initial, Array.from(applied.values(), a => a.command), history, state);

  function submit(command: BattleCommand) {
    const reject = (reason: string) => ({
      ok: false as const, reason, state: read(), preview: preview(state, [], rules),
    });
    if (command.battleId !== state.battleId || command.term !== state.term ||
        command.seat !== state.player.seat || command.playerId !== state.player.id) {
      return reject('戰鬥或席位不符');
    }
    if (typeof command.id !== 'string' || !command.id.trim() || !Array.isArray(command.cards)) {
      return reject('缺少指令編號或付款資料');
    }
    // 先辨認已完成的相同指令，避免把網路重送當作過期的新動作。
    const previous = applied.get(command.id);
    if (previous) {
      const old = previous.command;
      const same = old.version === command.version && old.action === command.action && old.upgrade === command.upgrade &&
        old.cards.length === command.cards.length && old.cards.every((id, i) => id === command.cards[i]);
      return same ? structuredClone(previous.receipt) : reject('指令編號已使用');
    }
    if (command.version !== state.version) return reject('戰況已更新，請重新選牌');
    const result = resolve(state, command, history.length + 1, rules);
    if (typeof result === 'string') return reject(result);
    state = result.state;
    history.push(...result.events);
    const receipt: Receipt = { ok: true, ...result };
    applied.set(command.id, { command: structuredClone(command), receipt });
    return structuredClone(receipt);
  }

  return {
    read, submit,
    exportReplay: () => JSON.stringify(record()),
    replay: () => playback(record()),
    canCharge: () => canCharge(state, rules),
    normalEffect: (element: ElementName) => normalEffect(state, element, rules),
    payable: (cards: number[]) => payable(state, cards).map(c => c.id),
    preview: (cards: number[]) => preview(state, cards, rules),
    events: (after = 0) => structuredClone(history.slice(after)),
  };
}

export type LocalBattle = ReturnType<typeof createBattle>;

export function importReplay(text: string, data = balance) {
  return verifyReplay(text, data, opening => createBattle(opening, data));
}
