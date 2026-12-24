import type { Battle, BattleState, Command } from '../core';
import { html, icon } from '../ui/dom';
import type { Standing } from './facts';

/** 右下角「現在最該按的那一顆」。票 16 把主動技、護符、援護斬加進同一欄。 */
export class Actions {
  readonly el = html(`<div class="acts"></div>`);
  private key = '';

  constructor(private readonly battle: Battle, private readonly seat: number, private readonly send: (command: Command) => void, private readonly leave: () => void) {}

  render(state: BattleState, now: Standing, ended: boolean) {
    const pick = this.choose(state, now, ended), key = pick ? pick.name + pick.tone + pick.icon : '';
    if (key === this.key) return;
    this.key = key;
    this.el.replaceChildren();
    if (!pick) return;
    const button = html<HTMLButtonElement>(pick.tone === 'go'
      ? `<button class="go next-go" autofocus><span class="ol">${pick.name}</span></button>`
      : `<button class="medal main ready end-turn" data-tone="${pick.tone}"><svg class="frame"><use href="#f-medal"/></svg>${icon(pick.icon)}<span class="name ol">${pick.name}</span></button>`);
    button.ariaLabel = pick.label;
    button.onclick = pick.run;
    this.el.append(button);
  }

  /** 播完、可以操作才出現，出招途中點不到。 */
  private choose(state: BattleState, now: Standing, ended: boolean) {
    const { seat, send } = this;
    if (ended) {
      if (!state.boss) return { tone: 'go', icon: '', name: '回港口', label: '打贏了，回港口', run: this.leave };
      const onward = !this.battle.refusal({ kind: 'next' });
      return onward ? { tone: 'go', icon: '', name: '下一波', label: '下一波', run: () => send({ kind: 'next' }) }
        : { tone: 'go', icon: '', name: '再試一次', label: '有人倒下了，這一波再試一次', run: () => send({ kind: 'retry' }) };
    }
    const { finish, settle, follow } = this.battle.options(seat);
    if (finish && settle) return null;
    const kind = finish ? 'settle' as const : 'finish' as const, loss = now.loss + now.markLoss;
    if (!follow) return { tone: 'safe', icon: 'chase', name: '追擊', label: '守住了，追擊並收招', run: () => send({ kind, seat }) };
    return loss ? { tone: 'hurt', icon: 'end', name: `收招 −${loss}`, label: `收招，會扣 ${loss} 血`, run: () => send({ kind, seat }) }
      : { tone: 'safe', icon: 'end', name: '收招', label: '收招', run: () => send({ kind, seat }) };
  }
}
