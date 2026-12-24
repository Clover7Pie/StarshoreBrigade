import { html, icon } from './dom';

/** 載入畫面：開場和換到不同場景時蓋住畫布，載入失敗時提供重試。 */
export class Loading {
  private readonly bar: HTMLElement;
  private readonly text: HTMLElement;
  private readonly retry: HTMLButtonElement;
  private value = 0;

  constructor(private readonly root: HTMLElement) {
    root.append(html(`<div class="loading-box">
      <span class="loading-wheel">${icon('wheel')}</span>
      <p class="loading-text ol">出航準備中 <b>0%</b></p>
      <div class="loading-bar"><i></i></div>
      <button class="go loading-retry" hidden><span class="ol">再試一次</span></button>
    </div>`));
    this.bar = root.querySelector('.loading-bar i')!;
    this.text = root.querySelector('.loading-text')!;
    this.retry = root.querySelector('button')!;
  }

  /** 只會往前，不會倒退。 */
  progress(value: number) {
    this.value = Math.max(this.value, Math.min(1, value));
    const percent = Math.round(this.value * 100);
    this.bar.style.scale = `${this.value} 1`;
    this.root.setAttribute('aria-valuenow', String(percent));
    const number = this.text.querySelector('b');
    if (number) number.textContent = percent + '%';
  }

  /** 蓋住畫面，等到完全看不到底下才完成。 */
  async show(fade: boolean) {
    this.reset();
    if (!this.root.hidden && !this.root.dataset.out) return;
    this.root.hidden = false;
    void this.root.offsetWidth;
    delete this.root.dataset.out;
    if (fade) await new Promise(done => setTimeout(done, 300));
  }

  hide() {
    this.progress(1);
    this.root.dataset.out = '1';
    setTimeout(() => { if (this.root.dataset.out) this.root.hidden = true; }, 450);
  }

  fail(again: () => void) {
    this.root.hidden = false;
    delete this.root.dataset.out;
    this.text.textContent = '載入中斷了，請確認網路';
    this.retry.hidden = false;
    this.retry.onclick = () => { this.reset(); again(); };
  }

  private reset() {
    this.value = 0;
    this.retry.hidden = true;
    this.text.innerHTML = '出航準備中 <b>0%</b>';
    this.progress(0);
  }
}
