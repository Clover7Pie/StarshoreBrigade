// 暫停：選單和設定都是疊在戰鬥上的面板，只要最上面不是戰鬥，規則時間就停住。返回鍵和瀏覽器上一頁自然關掉最上面那層。
import type { Navigator } from '../shell/navigator';
import type { BattleSession } from './session';

/** 暫停選單需要知道和能做的事。 */
export interface PauseHost {
  readonly title: string;
  canRetry(): boolean;
  /** 回到這一波開頭。選單收掉後才生效。 */
  retry(): void;
  /** 結束這一場，回港口。 */
  leave(): void;
}
let booked: PauseHost | null = null;
export const bookedPause = () => booked;

export interface PauseOptions {
  title(): string;
  /** 重試前先收掉自動戰鬥和做到一半的操作。 */
  clear(): void;
  /** 玩家確認離開。 */
  abandon(): void;
  /** 選單收掉後。byKeyboard 時把焦點放回暫停鈕。 */
  closed(byKeyboard: boolean): void;
}

export class Pause {
  private readonly off: () => void;
  private again = false;
  private keyboard = false;

  constructor(private readonly nav: Navigator, private readonly session: BattleSession, private readonly options: PauseOptions) {
    booked = {
      get title() { return options.title(); },
      canRetry: () => ['busy', 'settling', null].includes(session.battle.refusal({ kind: 'retry' })),
      retry: () => { this.again = true; nav.back(); },
      leave: () => { options.abandon(); nav.backTo('port'); },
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
    const { path } = this.nav;
    if (!path.includes('battle')) return;
    if (path.at(-1) !== 'battle') { this.session.hold('menu'); return; }
    if (!this.paused) return;
    if (this.again) { this.again = false; this.options.clear(); this.session.rewind(); }
    this.session.resume('menu');
    const byKeyboard = this.keyboard;
    this.keyboard = false;
    requestAnimationFrame(() => this.options.closed(byKeyboard));
  }

  dispose() { this.off(); booked = null; }
}
