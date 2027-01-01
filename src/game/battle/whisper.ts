import type { Hero } from '../../hunt/heroes';
import type { Tip, Touch } from '../bosses/battle';
import type { BattleState } from '../core';
import { assets, assetUrl } from '../shell/catalog';
import { html } from '../ui/dom';
import { heroes } from './facts';
import { face, tint } from './faces';

/** 一句話停多久；前後加起來至少看了多久才算說過，中途被別的事蓋掉就下次再說（毫秒）。 */
const stay = 4200, enough = 1500;

/** 夥伴說明首領的特殊打法：頭像加一句話，在手牌上緣，不收點擊。每一句整個存檔只說一次。 */
export class Whisper {
  readonly el = html(`<div class="whisper" hidden><span class="pic"></span><p class="note"></p></div>`);
  private tip: Pick<Tip, 'id' | 'say'> | null = null;
  private shown = 0;
  /** 每一句之前看了多久就被蓋掉。 */
  private readonly glimpsed = new Map<string, number>();

  constructor(private readonly tips: readonly Tip[], private readonly crew: readonly Hero[], private readonly memory: { knows(id: string): boolean; learned(id: string): void }, private readonly say: (text: string) => void) {}

  get showing() { return this.tip !== null; }
  /** 正在說的是不是這一句。 */
  about(id: string) { return this.tip?.id === id; }
  /** 現在有空位可以說話時每格呼叫。 */
  look(state: BattleState, seat: number) {
    if (this.tip || !this.tips.length) return;
    const tip = this.tips.find(tip => !this.memory.knows(tip.id) && tip.when(state, seat, this.crew[seat]!));
    if (tip) this.tell(tip, state, seat);
  }
  /** 現在就說這一句。 */
  tell(tip: Pick<Tip, 'id' | 'say'>, state: BattleState, seat: number) {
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
    const seen = this.shown + (this.glimpsed.get(tip.id) ?? 0);
    this.glimpsed.set(tip.id, seen);
    if (seen >= enough) this.memory.learned(tip.id);
  }
}

/**
 * 玩家選起有標記的牌：第一次由夥伴說這張會怎樣，之後只在手牌上方寫幾個字。不收點擊，放下牌就收掉。
 * 標記的名稱和效果本來就在牌的朗讀文字裡，所以短標籤不另外唸。
 */
export class TouchNote {
  readonly el = html(`<p class="note touch" aria-hidden="true" hidden></p>`);
  private card: number | null = null;
  private now: Touch | null = null;
  /** 這一張要請夥伴說，還在等空檔。 */
  private asking = false;

  constructor(private readonly touch: readonly Touch[], private readonly whisper: Whisper, private readonly knows: (id: string) => boolean) {}

  /** 每次畫面更新時呼叫。card 是選起來的牌，沒選是 null；room 是手牌上方那個位置現在能不能寫字。 */
  render(card: BattleState['rows'][number]['hand'][number] | null, state: BattleState, seat: number, room: boolean) {
    const now = card && this.touch.find(touch => touch.when(card, state, seat)) || null;
    if ((card?.id ?? null) !== this.card) {
      // 說到一半換了牌：那一句講的已經不是手上這張。
      if (this.now && this.whisper.about(this.now.id) && now?.id !== this.now.id) this.whisper.hide();
      this.card = card?.id ?? null;
      // 夥伴正在說別的（多半就是同一個標記），這次只寫短標籤，不接連說兩句。
      this.asking = !!now && !this.whisper.showing && !this.knows(now.id);
    }
    if (now !== this.now) {
      this.now = now;
      if (now) this.el.innerHTML = `${now.chip ? `<img src="${assetUrl(assets.get(now.chip)!, 'full')}" alt="">` : ''}<b>${now.tag}</b>`;
    }
    this.el.hidden = !now || !room || this.asking || this.whisper.showing;
  }
  /** 有空位可以說話時每格呼叫。傳回這次有沒有說。 */
  look(state: BattleState, seat: number): boolean {
    if (!this.asking || !this.now) return false;
    this.asking = false;
    this.whisper.tell(this.now, state, seat);
    return true;
  }
}
