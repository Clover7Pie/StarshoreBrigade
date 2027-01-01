import type { Hero } from '../../hunt/heroes';
import type { Tip } from '../bosses/battle';
import type { BattleState } from '../core';
import { html } from '../ui/dom';
import { heroes } from './facts';
import { face, tint } from './faces';

/** 一句話停多久；至少看了多久才算說過，中途被別的事蓋掉就下次再說（毫秒）。 */
const stay = 4200, enough = 1500;

/** 夥伴說明首領的特殊打法：頭像加一句話，在手牌上緣，不收點擊。每一句整個存檔只說一次。 */
export class Whisper {
  readonly el = html(`<div class="whisper" hidden><span class="pic"></span><p class="note"></p></div>`);
  private tip: Tip | null = null;
  private shown = 0;

  constructor(private readonly tips: readonly Tip[], private readonly crew: readonly Hero[], private readonly memory: { knows(id: string): boolean; learned(id: string): void }, private readonly say: (text: string) => void) {}

  get showing() { return this.tip !== null; }
  /** 現在有空位可以說話時每格呼叫。 */
  look(state: BattleState, seat: number) {
    if (this.tip || !this.tips.length) return;
    const tip = this.tips.find(tip => !this.memory.knows(tip.id) && tip.when(state, seat, this.crew[seat]!));
    if (!tip) return;
    // 站著的夥伴來說，一個人出戰就自己說。
    const who = state.rows.findIndex((row, id) => id !== seat && row.health > 0), hero = this.crew[who < 0 ? seat : who]!, text = tip.say[hero];
    this.tip = tip; this.shown = 0;
    this.el.querySelector('.pic')!.innerHTML = face(hero);
    this.el.querySelector('.note')!.textContent = text;
    this.el.style.setProperty('--tint', `var(--${tint(hero)})`);
    this.el.hidden = false;
    this.say(`${heroes[hero].name}：${text}`);
  }
  step(gap: number) { if (this.tip && (this.shown += gap) >= stay) this.hide(); }
  hide() {
    const { tip } = this;
    if (!tip) return;
    this.tip = null; this.el.hidden = true;
    if (this.shown >= enough) this.memory.learned(tip.id);
  }
}
