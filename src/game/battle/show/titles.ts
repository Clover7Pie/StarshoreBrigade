import './show.css';
import { html } from '../../ui/dom';

/** 一個字一個字砸下來。 */
const letters = (text: string) => [...text].map((letter, i) => `<i style="--i:${i}">${letter}</i>`).join('');

/** 大場面的大字：首領名牌、換階、討伐成功。一次只有一個，蓋在整個戰場上。 */
export class Titles {
  readonly el = html(`<div class="titles" aria-hidden="true"></div>`);

  /** 首領登場的名牌。form 是第一階的名字。 */
  name(name: string, form: string, calm: boolean) {
    this.put('name', calm, `<span class="band"></span><span class="edge"></span><span class="edge low"></span><b class="ghost">${name}</b><b class="big">${letters(name)}</b><b class="tag">${form}</b>`);
  }
  /** 換階：第幾階、叫什麼。 */
  form(step: number, form: string, name: string, calm: boolean) {
    this.put('form', calm, `<span class="band"></span><span class="edge"></span><span class="edge low"></span><b class="big">${letters(form)}</b><b class="tag">${name}　第 ${step} 階</b>`);
    (this.el.firstElementChild as HTMLElement).dataset.step = String(step);
  }
  /** 最後一擊的傷害。鏡頭衝進去了，數字放在固定的位置。 */
  last(points: number, calm: boolean) { this.put('last', calm, points ? `<b class="big"><i style="--i:0">${points}</i></b>` : ''); }
  /** 討伐成功，會一直留著。still 是不演進場。 */
  win(name: string, calm: boolean, still = false) {
    this.put('win', calm, `<span class="shine"></span><span class="band"></span><b class="big">${letters('討伐成功！')}</b><b class="tag">${name}</b>`);
    if (still) this.el.firstElementChild!.classList.add('still');
  }
  /** 先在看不見的地方把整段動畫演一次。放大的字第一次畫，顯示卡要準備三百毫秒，不能等到要用的那一格。 */
  rehearse(name: string, form: string) { this.name(name, form, false); this.el.firstElementChild!.classList.add('faint'); }
  /** 收起來。now 是馬上不見，不演退場。 */
  leave(now = false) { const plate = this.el.firstElementChild; if (now || !plate) this.el.replaceChildren(); else plate.classList.add('leave'); }

  private put(kind: string, calm: boolean, inside: string) { this.el.replaceChildren(html(`<div class="title ${calm ? 'calm' : ''}" data-kind="${kind}">${inside}</div>`)); }
}
