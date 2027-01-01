import type { BattleSetup, BattleState } from '../core';
import { maxCharge } from '../../hunt/balance';
import { html, icon } from '../ui/dom';
import { heroes, standing } from './facts';
import { face, tint } from './faces';
import { blastIcon, blastIn } from './show/bombs';
import { moonOf } from './show/lunar';

export interface MatesHost {
  /** 玩家點了頭像。需要援護的是 aid，其他是 take（接手）。 */
  aid(seat: number): void;
  take(seat: number): void;
  notice(text: string): void;
}
export interface MatesView {
  readonly state: BattleState;
  /** 可以援護的席位。 */
  readonly needs: ReadonlySet<number>;
  readonly acting: ReadonlySet<number>;
  /** 正在幫誰選牌。 */
  readonly aiding: number | null;
}

/** 連點時第二下不算，才不會剛接手又換回去。 */
const settleTime = 400;

/** 左邊一排隊友頭像。每一格的位置固定，接手之後原本的角色補進同一格。 */
export class Mates {
  readonly el = html(`<div class="mates" role="group" aria-label="隊友"></div>`);
  private readonly slots: { seat: number; key: string; button: HTMLButtonElement }[];
  private view: MatesView | null = null;
  /** 手指按下時這一格代表的動作。放開時變了就不算數。 */
  private armed: string | null = null;
  private swapped = -1e9;

  constructor(private readonly setup: BattleSetup, me: number, private readonly host: MatesHost) {
    this.slots = setup.seats.flatMap((_, seat) => {
      if (seat === me) return [];
      const button = html<HTMLButtonElement>(`<button class="mate-card"><span class="pic"></span><b class="ol who"></b><span class="cry">求援！</span>
        <span class="vital">${icon('heart')}<em></em><i class="charge"><i></i></i></span><span class="guarded"></span><span class="struck" hidden></span><span class="swing">${icon('swords')}</span></button>`);
      const slot = { seat, key: '', button };
      button.onpointerdown = () => { this.armed = this.meaning(slot.seat); };
      button.onpointercancel = () => { this.armed = null; };
      button.onclick = event => this.press(slot.seat, event);
      this.el.append(button);
      return [slot];
    });
  }

  private meaning(seat: number) {
    const { state, needs } = this.view!;
    return [seat, needs.has(seat) ? 'aid' : 'take', state.wave, state.phase === 'play'].join();
  }
  private press(seat: number, event: MouseEvent) {
    const { armed } = this;
    this.armed = null;
    if (!this.view || event.detail && performance.now() - this.swapped < settleTime) return;
    // 鍵盤沒有按下的那一刻，前一次拖開沒點成的不能算在它頭上。
    if (event.detail && armed !== null && armed !== this.meaning(seat)) return this.host.notice('戰況變了，再點一次');
    if (this.view.needs.has(seat)) this.host.aid(seat); else this.host.take(seat);
  }

  /** 接手 to，原本的 from 補到她的格子。 */
  swap(from: number, to: number) {
    const slot = this.slots.find(item => item.seat === to);
    if (!slot) return;
    slot.seat = from;
    this.swapped = performance.now();
  }
  /** room 是畫面上緣到戰況列的高度。矮的手機把頭像壓扁一點，不擠到手牌，但仍按得到。 */
  fit(room: number) { this.el.style.setProperty('--mh', Math.max(44.1, Math.min(57, (room - 5 * (this.slots.length - 1)) / this.slots.length)).toFixed(1) + 'px'); }
  focus(seat: number) { this.slots.find(slot => slot.seat === seat)?.button.focus({ preventScroll: true }); }

  render(view: MatesView) {
    this.view = view;
    const { state, needs, acting, aiding } = view;
    for (const slot of this.slots) {
      const { seat, button } = slot, row = state.rows[seat]!, now = standing(this.setup, state, seat), bomb = now.safe && now.markLoss && state.phase === 'play' ? blastIn(this.setup.boss) : undefined, { hero } = this.setup.seats[seat]!;
      const need = needs.has(seat), busy = acting.has(seat), down = row.health === 0, full = row.charge >= maxCharge, done = row.state === 'ready' && state.phase === 'play', moon = moonOf(this.setup.boss), struck = !!moon && state.moonHits.includes(seat);
      const key = [seat, row.health, row.charge, now.safe, now.outside, !!bomb, need, busy, done, struck, aiding === seat, aiding === null].join();
      if (key === slot.key) continue;
      const fresh = !slot.key.startsWith(seat + ',');
      slot.key = key;
      const part = (name: string) => button.querySelector<HTMLElement>('.' + name)!;
      if (fresh) { button.dataset.seat = String(seat); part('pic').innerHTML = face(hero); part('who').textContent = heroes[hero].name; button.style.setProperty('--tint', `var(--${tint(hero)})`); }
      button.className = ['mate-card', need && 'need', busy && 'busy', down && 'down', aiding === seat && 'open', now.safe && 'safe', bomb && 'armed'].filter(Boolean).join(' ');
      part('vital').querySelector('em')!.textContent = String(row.health);
      part('charge').classList.toggle('full', full);
      part('charge').style.setProperty('--full', String(row.charge / maxCharge));
      // 框內守住了，但留著的炸彈還會扣血：盾牌換成炸彈。
      part('guarded').innerHTML = bomb ? blastIcon(bomb) : icon('shield');
      // 已經打中月亮的人，頭像旁邊有一塊月亮。
      part('struck').hidden = !struck; if (struck && !part('struck').innerHTML) part('struck').innerHTML = icon(moon!.icon);
      button.ariaLabel = [need ? `${heroes[hero].name}求援` : heroes[hero].name, down ? '倒下了' : `血量 ${row.health}`, full ? '充能滿了' : `充能 ${row.charge}／${maxCharge}`,
        bomb ? `守住了，但還有${bomb.name}` : now.safe ? '守住了' : `還差 ${now.outside} 張守住`, struck && '打中月亮了', busy ? '正在出招' : done && '已經收招',
        aiding === seat ? '點一下取消援護' : need ? '點一下幫忙斬一張' : '點一下接手'].filter(Boolean).join('，');
    }
  }
}
