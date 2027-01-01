import { battleOf, type Part, type Teamwork } from '../bosses/battle';
import type { Hero } from '../../hunt/heroes';
import type { BattleSetup, BattleState } from '../core';
import { html, icon } from '../ui/dom';
import { cardName, heroes } from './facts';
import { cardImage, face, tint } from './faces';
import { Steady } from './show/gather';
import { canSkipFinal } from './teamwork';

/**
 * 首領血條下面的一條：「打倒就跳過第四階」或全隊合力的進度。兩件事同時成立時先講前者，因為打倒了就什麼都不用管。
 * 換文字時螢幕閱讀器會自動唸，所以元素一直都在，沒事時是空的。
 */
export class Banner {
  readonly el = html(`<div class="banner" role="status"></div>`);
  private key = '';
  /** 每種顏色湊到幾張了、最近是誰出手的。用來看出這一下是誰補的。 */
  private had = new Map<number, number>();
  private last = -1;
  private me = 0;
  /** 已經填上幾格。 */
  private filled = 0;
  private readonly steady: Steady;

  constructor(private readonly setup: BattleSetup) { this.steady = new Steady(setup.boss); }

  /** 誰剛打出一下。接著畫的時候，補到的那幾格會跳一下，旁邊貼上這個人的頭像。 */
  credit(seat: number) { this.last = seat; if (seat < 0) this.steady.reset(); }
  /** 哪幾種顏色剛剛變多。換波、重來時是變少，不算。 */
  private grown(team: Teamwork) {
    const now = new Map(team.parts.flatMap(part => part.kind === 'card' ? [[part.color, part.have] as const] : [])), same = now.size === this.had.size && [...now.keys()].every(color => this.had.has(color));
    const more = same ? [...now].filter(([color, have]) => have > this.had.get(color)!).map(([color]) => color) : [];
    this.had = now;
    return this.last < 0 ? [] : more;
  }
  /** quiet 是月亮剛裂、剛碎的那一刻：「跳過第四階」晚一點再出來，先讓人看見填上哪一格。 */
  render(now: BattleState, seat = 0, quiet = false) {
    const state = this.steady.read(now);
    this.me = seat;
    const skip = canSkipFinal(this.setup, state) && !(quiet && state.phase === 'play'), own = battleOf(this.setup.boss).mechanic?.progress?.(state, seat), team = skip || state.phase !== 'play' ? null : own ?? null;
    const key = skip ? 'skip' : JSON.stringify(team);
    if (key === this.key) return;
    this.key = key;
    this.el.dataset.kind = skip ? 'skip' : team ? team.done ? 'done' : 'team' : '';
    this.el.classList.toggle('explained', !!own && !skip && own.lead === undefined);
    this.el.classList.toggle('gathers', !skip && team?.lead !== undefined);
    // 有全隊橫條的首領，「下一招」常常多寫「追加」、天上還有月亮，最窄的手機要讓出位置。
    this.el.classList.toggle('lunar', !!battleOf(this.setup.boss).mechanic?.moon);
    this.el.classList.toggle('brief', skip && !!(battleOf(this.setup.boss).mechanic?.gather ?? battleOf(this.setup.boss).mechanic?.moon));
    if (skip) this.el.innerHTML = `${icon('skip')}<b><span class="pre">這波打倒，</span>跳過第四階！</b>`;
    else if (team?.lead !== undefined) this.gather(team);
    else if (team) {
      // 剛填上的那一格跳一下，玩家自己填的跳得大一點。
      const filled = team.parts.filter(part => part.kind === 'slot' && part.seat !== null).length, jump = filled > this.filled && this.last >= 0 ? filled - 1 : -1;
      this.filled = filled;
      this.el.innerHTML = `${icon(team.icon)}<span class="parts">${team.parts.map((part, i) => this.part(part, i === jump)).join('')}</span><b>${team.text}</b>${team.brief ? `<u class="tail" aria-hidden="true">${team.brief.text}${team.brief.icon ? icon(team.brief.icon) : ''}</u>` : ''}`;
    } else { this.filled = 0; this.el.replaceChildren(); }
  }

  /** 全隊湊顏色的一條：每種顏色一格，還差幾張寫數字，湊滿打勾；湊滿之後先點名最後補上的人，再寫收招會怎樣。 */
  private gather(team: Teamwork) {
    const more = this.grown(team), by = this.setup.seats[this.last], mine = this.last === this.me;
    const who = (hero: Hero) => `<em class="by ${mine ? 'mine' : ''}" style="--tint:var(--${tint(hero)})">${face(hero)}</em>`;
    if (team.done) {
      this.el.innerHTML = `${icon(team.icon)}${more.length && by ? `<span class="last ${mine ? 'mine' : ''}" aria-label="${heroes[by.hero].name}湊滿了">${who(by.hero)}</span>` : ''}<b>${team.text.replace(/^(.+)　/, '<span class="pre">$1　</span>')}</b>`;
      return;
    }
    this.el.innerHTML = `${icon(team.icon)}${team.lead ? `<b class="lead">${team.lead}</b>` : ''}<span class="parts">${team.parts.map(part => {
      if (part.kind !== 'card') return this.part(part);
      const left = Math.max(0, part.goal - part.have), name = cardName(this.setup.boss, part.color), jump = more.includes(part.color) && by;
      return `<i class="part need ${left ? '' : 'ok'} ${jump ? mine ? 'jump mine' : 'jump' : ''}" role="img" aria-label="${name}${left ? `還差 ${left} 張` : '湊滿了'}${jump ? `，${heroes[by.hero].name}補的` : ''}"><img src="${cardImage(this.setup.boss, part.color)}" alt=""><u>${left || icon('end')}</u>${jump ? who(by.hero) : ''}</i>`;
    }).join('')}</span><b class="rest">${team.text}</b>`;
  }

  private part(part: Part, jump = false) {
    if (part.kind === 'slot') {
      if (part.seat === null) return '<i class="part slot" role="img" aria-label="還差一個人"><span></span></i>';
      const { hero } = this.setup.seats[part.seat]!;
      return `<i class="part slot ok ${jump ? part.seat === this.me ? 'jump mine' : 'jump' : ''}" role="img" aria-label="${heroes[hero].name}打中了" style="--tint:var(--${tint(hero)})"><span>${face(hero)}</span></i>`;
    }
    if (part.kind === 'seat') {
      const { hero } = this.setup.seats[part.seat]!;
      return `<i class="part who ${part.done ? 'ok' : ''}" role="img" aria-label="${heroes[hero].name}${part.done ? '完成了' : '還沒'}" style="--tint:var(--${tint(hero)})"><span>${face(hero)}</span>${part.done ? icon('end') : ''}</i>`;
    }
    const { color, goal } = part, have = Math.min(part.have, goal), ok = have >= goal, name = cardName(this.setup.boss, color);
    return `<i class="part suit ${ok ? 'ok' : ''}" role="img" aria-label="${name}${ok ? '消齊了' : `還差 ${goal - have} 張`}">${Array.from({ length: goal }, (_, n) =>
      `<span class="${n < have ? 'got' : ''}"><img src="${cardImage(this.setup.boss, color)}" alt=""></span>`).join('')}${ok ? icon('end') : ''}</i>`;
  }
}
