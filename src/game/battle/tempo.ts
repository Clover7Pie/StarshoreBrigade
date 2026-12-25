// 右上角的節奏控制：自動戰鬥、2 倍速、暫停鈕。速度和自動追擊跟著設定走；自動戰鬥只在這一場有效，不寫進存檔。
import { settings } from '../shell/settings';
import { html, icon } from '../ui/dom';
import type { BattleSession } from './session';

/** 自動戰鬥打完一波後，讓人看清楚結果多久才按下一波（毫秒，跟著倍速）。 */
const linger = 1400;
/** 全隊都是電腦、又沒有排定的事時，等多久才替她們保留援護（毫秒）。 */
const stuck = 600;

export interface TempoHost {
  /** 玩家現在操作的席位。 */
  seat(): number;
  /** 交給電腦之前，把做到一半的選牌和援護收掉。 */
  clear(): void;
  notice(text: string): void;
  pause(byKeyboard: boolean): void;
  changed(): void;
}
export interface TempoOptions {
  /** 這一場有沒有自動戰鬥可用。教學戰鬥關掉。 */
  readonly auto: boolean;
  /** 連線：只管自己看多快，規則固定守住就自動追擊，右邊那顆是選單。 */
  readonly online?: boolean;
  /** 打贏過這隻首領。 */
  readonly unlocked: boolean;
}

export class Tempo {
  readonly el = html(`<div class="tools">
    <button class="plate tool-auto" data-act="auto" aria-label="自動戰鬥" aria-pressed="false">${icon('auto')}<b>自動</b><i class="tool-lock">${icon('lock')}</i></button>
    <button class="plate tool-speed" data-act="speed" aria-label="兩倍速" aria-pressed="false"><b>×2</b></button>
    <button class="plate tool-pause" data-act="pause" aria-label="暫停">${icon('pause')}</button></div>`);
  /** 自動中蓋在手牌上的那一塊，點它收回操作。 */
  readonly veil = html<HTMLButtonElement>(`<button class="autopilot" hidden><span class="plate on">${icon('auto')}<b>自動戰鬥中，點一下收回</b></span></button>`);
  /** 電腦正在替玩家打。 */
  running = false;
  private waited = 0;
  private stalled = 0;
  private readonly off: () => void;
  private readonly button = (act: string) => this.el.querySelector<HTMLButtonElement>(`[data-act=${act}]`)!;

  constructor(private readonly session: BattleSession, private readonly host: TempoHost, private readonly options: TempoOptions) {
    let follow = settings.autoFollow;
    session.speed = settings.speed;
    this.off = settings.on(now => {
      session.speed = now.speed;
      // 只在設定真的改了才下指令，開戰時指定的選法（測試網址）不會被蓋掉。
      if (!options.online && now.autoFollow !== follow) { follow = now.autoFollow; session.command({ kind: 'auto-follow', on: follow }); host.changed(); }
      this.render();
    });
    this.button('speed').onclick = () => { settings.set({ speed: settings.speed === 2 ? 1 : 2 }); };
    this.button('pause').onclick = event => host.pause(!event.detail);
    this.button('auto').onclick = () => { if (this.running) this.stop(); else this.start(); };
    this.button('auto').hidden = !options.auto;
    if (options.online) { const menu = this.button('pause'); menu.innerHTML = icon('gear'); menu.ariaLabel = '選單'; }
    this.veil.onclick = () => this.stop();
    this.render();
  }

  private render() {
    this.button('speed').setAttribute('aria-pressed', String(settings.speed === 2));
    const auto = this.button('auto');
    auto.setAttribute('aria-pressed', String(this.running));
    auto.setAttribute('aria-disabled', String(!this.options.unlocked));
    auto.ariaLabel = !this.options.unlocked ? '自動戰鬥，打贏一次之後才能用' : this.running ? '自動戰鬥中，按一下收回' : '自動戰鬥';
    this.veil.hidden = !this.running;
  }

  start() {
    const { session, host } = this, { shown } = session;
    if (!this.options.auto) return;
    if (!this.options.unlocked) return host.notice('打贏一次之後才能自動');
    // 已經分出勝負，接下來是結算。
    if (!shown.boss || shown.rows.some(row => !row.health)) return;
    host.clear();
    if (!session.command({ kind: 'delegate', seat: host.seat() })) return host.notice('等這一招播完');
    this.running = true;
    this.waited = this.stalled = 0;
    this.render(); host.changed();
  }
  /** 收回操作，馬上可以打。 */
  stop() {
    if (!this.running) return;
    this.running = false;
    this.session.command({ kind: 'takeover', seat: this.host.seat() });
    this.render(); this.host.changed();
  }

  /** 每格呼叫。ready 是畫面已經演完、可以開下一波。 */
  step(gap: number, ready: boolean) {
    if (!this.running) return;
    const { session } = this, { battle } = session;
    if (session.shown.phase === 'end') {
      this.waited = ready && battle.refusal({ kind: 'next' }) === null ? this.waited + gap * session.speed : 0;
      if (this.waited >= linger) { this.waited = 0; session.command({ kind: 'next' }); }
      return;
    }
    this.waited = 0;
    // 沒有人操作時，隊友求援不停下來問；真的沒有下一步了就照「保留援護」走。
    this.stalled = battle.nextIn === null && battle.refusal({ kind: 'keep-aid' }) === null ? this.stalled + gap : 0;
    if (this.stalled >= stuck) { this.stalled = 0; session.command({ kind: 'keep-aid' }); }
  }

  dispose() { this.off(); }
}
