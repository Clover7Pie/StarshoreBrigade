// 暫停：選單和設定都是疊在戰鬥上的面板，只要最上面不是戰鬥，規則時間就停住。返回鍵和瀏覽器上一頁自然關掉最上面那層。
import type { Navigator } from '../shell/navigator';
import type { BattleSession, End } from './session';

/** 暫停選單需要知道和能做的事。 */
export interface PauseHost {
  readonly title: string;
  readonly practice: boolean;
  /** 連線：戰鬥不會停，只有房主能讓全隊重試。離開是退出房間。 */
  readonly online: { readonly host: boolean } | null;
  canRetry(): boolean;
  /** 回到這一波開頭。選單收掉後才生效。 */
  retry(): void;
  /** 結束這一場，回港口；練習回到原本的畫面。 */
  leave(): void;
}
let booked: PauseHost | null = null;
export const bookedPause = () => booked;

export interface PauseOptions {
  title(): string;
  /** 重試前先收掉自動戰鬥和做到一半的操作。 */
  clear(): void;
  readonly practice: boolean;
  readonly online?: { readonly host: boolean; retry(): void; leave(): void } | null;
  /** 重試時略過沒演的波末回報，照樣要記帳。 */
  missed(entry: End): void;
  /** 戰鬥不在畫面堆疊裡了。quit 是玩家在選單確認離開的。 */
  gone(quit: boolean): void;
  /** 選單收掉後。byKeyboard 時把焦點放回暫停鈕。 */
  closed(byKeyboard: boolean): void;
}

export class Pause {
  private readonly off: () => void;
  private again = false;
  private quit = false;
  private keyboard = false;
  /** 連線：選單正疊在戰鬥上。 */
  private above = false;

  constructor(private readonly nav: Navigator, private readonly session: BattleSession, private readonly options: PauseOptions) {
    booked = {
      get title() { return options.title(); },
      practice: options.practice,
      online: options.online ?? null,
      canRetry: () => ['busy', 'settling', null].includes(session.battle.refusal({ kind: 'retry' })),
      retry: () => { this.again = true; nav.back(); },
      leave: () => {
        // 連線：回大廳時會把選單和戰場一起收掉。這裡先退一步的話，兩邊各退各的，會退過頭到港口或標題。
        if (options.online) return options.online.leave();
        this.quit = true;
        const { path } = nav, to = options.practice ? path[path.lastIndexOf('battle') - 1]! : 'port';
        // 第一戰底下還沒有港口：先收掉選單，再把戰鬥換成港口，返回才不會又走進戰鬥。
        if (path.includes(to)) nav.backTo(to); else nav.back();
      },
    };
    this.off = nav.onChange(() => this.sync());
  }

  get paused() { return this.session.holding('menu'); }

  open(byKeyboard: boolean) {
    if (this.nav.path.at(-1) !== 'battle') return;
    this.keyboard = byKeyboard;
    this.nav.open('pause');
  }

  /** 畫面堆疊變了：戰鬥上面還疊著東西就停住。 */
  sync() {
    const { path } = this.nav, { online } = this.options;
    if (online) {
      if (path.at(-1) !== 'battle' || !this.above) { this.above = path.at(-1) !== 'battle'; return; }
      this.above = false;
      if (this.again) { this.again = false; this.options.clear(); online.retry(); }
      const byKeyboard = this.keyboard;
      this.keyboard = false;
      requestAnimationFrame(() => this.options.closed(byKeyboard));
      return;
    }
    if (!path.includes('battle')) return this.options.gone(this.quit);
    if (path.at(-1) !== 'battle') { this.session.hold('menu'); return; }
    if (this.quit) return void queueMicrotask(() => this.nav.backTo('port'));
    if (!this.paused) return;
    if (this.again) { this.again = false; this.options.clear(); this.session.rewind(entry => this.options.missed(entry)); }
    this.session.resume('menu');
    const byKeyboard = this.keyboard;
    this.keyboard = false;
    requestAnimationFrame(() => this.options.closed(byKeyboard));
  }

  dispose() { this.off(); booked = null; }
}
