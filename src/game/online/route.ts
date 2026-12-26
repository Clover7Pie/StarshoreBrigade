// 連線時的導覽。戰鬥疊在房間上面；人還在房間裡或戰鬥中，返回手勢和上一頁不會悄悄把他帶走，改成先問一聲。
import type { Navigator } from '../shell/navigator';

/** 房間畫面的代號。大廳和房間是同一個畫面。 */
export const roomScreen = 'room';

export class Route {
  /** 正在等瀏覽器走完的那一步。 */
  private moving: Promise<void> | null = null;
  /** 攔下來、正在走回去。 */
  private returning = false;
  private turn = 0;

  /** held 是現在不能離開哪一層；null 是可以自由走。ask 是攔下來之後要問的事。 */
  constructor(private readonly nav: Navigator, private readonly held: () => 'battle' | 'room' | null, private readonly ask: (where: 'battle' | 'room') => void) {
    // 要比 Navigator 先看到才攔得住。popstate 直接發在 window 上，瀏覽器只照登記的先後叫，capture 不會提前，所以把它的那一個重新排到後面。
    const theirs = nav['pop'];
    removeEventListener('popstate', theirs);
    addEventListener('popstate', this.pop);
    addEventListener('popstate', theirs);
  }

  private get floor() { return this.nav.path.lastIndexOf(roomScreen) + 1; }
  /** 戰鬥那一層現在是哪個畫面：戰場，或還在等戰況的空場景。 */
  get ground(): string | undefined { return this.nav.path[this.floor]; }

  private readonly pop = (event: PopStateEvent) => {
    const where = this.held(), { path } = this.nav, state = event.state as { depth?: number; stack?: string[] } | null;
    if (!where) { this.returning = false; return; }
    const keep = where === 'battle' && this.ground || roomScreen;
    if (state?.stack && state.depth !== -1 && state.stack.includes(keep)) {
      // 還在該待的那一層，或已經走回來了：交給 Navigator 收掉疊在上面的面板，之後再問。
      if (this.returning) setTimeout(() => this.ask(where));
      this.returning = false;
      return;
    }
    // 退過頭了（連按好幾下、或剛好和程式自己的換頁撞在一起也一樣）：走回那一層。
    event.stopImmediatePropagation();
    this.returning = true;
    const steps = path.lastIndexOf(keep) - (state?.depth ?? 0);
    if (steps > 0) history.go(steps); else history.forward();
  };

  private retreat(id: string): Promise<void> {
    const at = this.nav.path.lastIndexOf(id);
    if (at === this.nav.path.length - 1) return Promise.resolve();
    const settled = new Promise<void>(done => { const off = this.nav.onChange(() => { off(); done(); }); });
    this.nav.backTo(id);
    return this.moving = settled.then(() => { this.moving = null; });
  }

  /** 換到戰場或等戰況的空場景。選單還開著時先收掉。 */
  async stand(id: string) {
    const mine = ++this.turn;
    if (this.moving) await this.moving;
    if (mine === this.turn && this.nav.path.length > this.floor + 1 && this.ground) await this.retreat(this.ground);
    if (mine !== this.turn) return;
    if (this.nav.path.length > this.floor) this.nav.replace(id); else this.nav.open(id);
  }
  /** 回到大廳或房間，收掉戰場和疊在上面的面板。 */
  async home() {
    const mine = ++this.turn;
    if (this.moving) await this.moving;
    // 人已經走去別的畫面，就不把他拉回來。
    if (mine === this.turn && this.nav.path.includes(roomScreen)) await this.retreat(roomScreen);
  }
}
