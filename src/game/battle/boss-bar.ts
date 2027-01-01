import type { BattleState } from '../core';
import { html, icon } from '../ui/dom';
import { battleOf } from '../bosses/battle';
import type { Told } from './explain';
import { cardImage } from './faces';
import { bosses, bossHealth, cardName, kindIcon, kinds, nextMove } from './facts';

import { SkyBar } from './show/weather';

type Boss = keyof typeof bosses;

/** 上方的首領資訊：血條與四階門檻、下一招、牌陣。 */
export class BossBar {
  readonly el: HTMLElement;
  /** 名字右邊的天象。沒有天象的首領一直是收起來的。 */
  readonly sky: SkyBar;
  private readonly full: number;
  private key = '';
  private state!: BattleState;

  constructor(private readonly boss: Boss, private readonly crew: number, private readonly opened: (now: boolean) => void) {
    const { full, gates } = bossHealth(boss, crew), { name, weak } = bosses[boss], kind = kinds[weak]!;
    this.full = full;
    this.el = html(`<div class="foe">
      <div class="foe-bar" role="meter" aria-label="${name}的血量" aria-valuemin="0" aria-valuemax="${full}">
        <span class="foe-weak" style="--m:var(--${kind});--m-lo:var(--${kind}-lo)"><svg class="frame"><use href="#f-medal"/></svg>${icon(kindIcon[kind])}<b class="ol">弱點</b></span>
        <span class="foe-name ol">${name}<small></small></span>
        <span class="foe-track"><i class="lag"></i><i class="now" style="--g1:${gates[0]! / full * 100}%;--g2:${gates[1]! / full * 100}%;--g3:${gates[2]! / full * 100}%"></i></span>
        ${gates.map((gate, i) => `<span class="gate" style="--at:${gate / full}"><b>${i + 2}</b></span>`).join('')}
      </div>
      <div class="foe-next" role="img"><span class="big"></span><b class="move-name"></b><b class="deal-size"></b></div>
      <button class="foe-deck">${icon('deck')}<b class="ol"></b></button>
      <div class="deck-view" role="dialog" aria-label="首領的牌陣" hidden><div class="deck-sheet"><h2></h2><div class="deck-count"></div><div class="deck-cards"></div>
        <button class="deck-close plate" aria-label="關閉">${icon('close')}</button></div></div></div>`);
    this.sky = new SkyBar(boss);
    this.find('.foe-bar').after(this.sky.el);
    this.find('.foe-deck').onclick = () => this.open();
    this.find('.deck-view').onclick = event => { if (!(event.target as Element).closest('.deck-sheet') || (event.target as Element).closest('.deck-close')) this.close(); };
  }
  private find(selector: string) { return this.el.querySelector<HTMLElement>(selector)!; }

  /** short 是手牌排成三排、戰場剩很矮：「下一招」只留圖示和張數，首領的頭才露得出來。招式名稱在開場的大字、按住的說明和朗讀文字裡。 */
  render(state: BattleState, form: number, short = false) {
    this.state = state;
    this.find('.foe-next').classList.toggle('short', short);
    if (this.sky.render(state)) this.place();
    const next = nextMove(this.boss, state, this.crew);
    const key = [state.boss, state.rivalCards.length, form, next.title, next.size].join();
    if (key === this.key) return;
    this.key = key;
    const bar = this.find('.foe-bar'), { name, forms } = bosses[this.boss], left = 1 - state.boss / this.full;
    bar.style.setProperty('--gone', left * 100 + '%');
    bar.ariaValueNow = String(state.boss);
    bar.ariaValueText = `${state.boss}，第 ${form + 1} 階，共 4 階`;
    this.find('.foe-name small').textContent = battleOf(this.boss).mechanic?.weather ? `第${'一二三四'[form]}階` : forms[form]!;
    this.place();
    this.el.querySelectorAll('.gate').forEach((gate, i) => gate.classList.toggle('past', form > i));
    const flag = this.find('.foe-next');
    flag.ariaLabel = `${name}下一招：${next.title}，每人 ${next.size} 張牌${next.bonus ? `，含追加 ${next.bonus} 張` : ''}`;
    this.find('.big').innerHTML = icon(battleOf(this.boss).strikes[next.id]?.icon ?? 'swords');
    this.find('.move-name').textContent = next.title;
    this.find('.deal-size').innerHTML = `<i></i>${next.size}${next.bonus ? `<span class="more">${icon('chase')}追加</span>` : ''}`;
    this.find('.foe-deck b').textContent = String(state.rivalCards.length);
    this.find('.foe-deck').ariaLabel = `首領的牌陣，存了 ${state.rivalCards.length} 張，點開來看`;
  }

  /** 天象緊接在名字後面。名字多長要等字畫出來才知道。 */
  private place() {
    if (this.sky.el.hidden) return;
    const bar = this.find('.foe-bar'), name = this.find('.foe-name');
    this.sky.el.style.left = bar.offsetLeft + name.offsetLeft + name.offsetWidth + 10 + 'px';
  }

  /** 按住「下一招」時的說明。 */
  told(): Told {
    const { title, size, bonus } = nextMove(this.boss, this.state, this.crew);
    return { name: title, what: `下一招，每人 ${size} 張牌${bonus ? `，含追加 ${bonus} 張` : ''}` };
  }
  get showing() { return !this.find('.deck-view').hidden; }
  open() {
    const cards = this.state.rivalCards, image = (color: number) => `<img src="${cardImage(this.boss, color)}" alt="">`;
    this.find('h2').textContent = `${bosses[this.boss].short}存了 ${cards.length} 張`;
    this.find('.deck-count').innerHTML = kinds.map((_, color) => [color, cards.filter(card => card === color).length] as const).filter(([color, n]) => n || color < 4)
      .map(([color, n]) => `<span role="img" aria-label="${cardName(this.boss, color)} ${n} 張">${image(color)}<b>${n}</b></span>`).join('');
    this.find('.deck-cards').innerHTML = cards.map(image).join('');
    this.find('.deck-view').hidden = false;
    this.opened(true);
    this.find('.deck-close').focus({ preventScroll: true });
  }
  close() {
    if (!this.showing) return;
    this.find('.deck-view').hidden = true;
    this.opened(false);
    this.find('.foe-deck').focus({ preventScroll: true });
  }
}
