import { battleOf } from '../bosses/battle';
import type { BattleSetup, BattleState } from '../core';
import { html, icon } from '../ui/dom';
import { cardName, heroes } from './facts';
import { cardImage, face, tint } from './faces';
import { canSkipFinal, type Part, teamwork } from './teamwork';

/**
 * 首領血條下面的一條：「打倒就跳過第四階」或全隊合力的進度。兩件事同時成立時先講前者，因為打倒了就什麼都不用管。
 * 換文字時螢幕閱讀器會自動唸，所以元素一直都在，沒事時是空的。
 */
export class Banner {
  readonly el = html(`<div class="banner" role="status"></div>`);
  private key = '';

  constructor(private readonly setup: BattleSetup) {}

  render(state: BattleState, seat = 0) {
    const skip = canSkipFinal(this.setup, state), own = battleOf(this.setup.boss).mechanic?.progress?.(state, seat), team = skip || state.phase !== 'play' ? null : (own ?? teamwork(this.setup.boss, state));
    const key = skip ? 'skip' : JSON.stringify(team);
    if (key === this.key) return;
    this.key = key;
    this.el.dataset.kind = skip ? 'skip' : team ? team.done ? 'done' : 'team' : '';
    this.el.classList.toggle('explained', !!own && !skip);
    if (skip) this.el.innerHTML = `${icon('skip')}<b>這波打倒，跳過第四階！</b>`;
    else if (team) this.el.innerHTML = `${icon(team.icon)}<span class="parts">${team.parts.map(part => this.part(part)).join('')}</span><b>${team.text}</b>`;
    else this.el.replaceChildren();
  }

  private part(part: Part) {
    if (part.kind === 'seat') {
      const { hero } = this.setup.seats[part.seat]!;
      return `<i class="part who ${part.done ? 'ok' : ''}" role="img" aria-label="${heroes[hero].name}${part.done ? '完成了' : '還沒'}" style="--tint:var(--${tint(hero)})"><span>${face(hero)}</span>${part.done ? icon('end') : ''}</i>`;
    }
    const { color, goal } = part, have = Math.min(part.have, goal), ok = have >= goal, name = cardName(this.setup.boss, color);
    return `<i class="part suit ${ok ? 'ok' : ''}" role="img" aria-label="${name}${ok ? '消齊了' : `還差 ${goal - have} 張`}">${Array.from({ length: goal }, (_, n) =>
      `<span class="${n < have ? 'got' : ''}"><img src="${cardImage(this.setup.boss, color)}" alt=""></span>`).join('')}${ok ? icon('end') : ''}</i>`;
  }
}
