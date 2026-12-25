// 連線時的導覽。戰鬥疊在房間上面；人還在房間裡或戰鬥中，返回手勢和上一頁不會悄悄把他帶走，改成先問一聲。
import type { Navigator } from '../shell/navigator';

/** 房間畫面的代號。大廳和房間是同一個畫面。 */
export const roomScreen = 'room';

export class Route {
  /** 正在等瀏覽器走完的那一步。 */
  private moving: Promise<void> | null = null;
  /** 這一次換頁是程式自己要的，不用攔。 */
  private expected = false;
  /** 攔下來、正在走回去。 */
  private returning = false;
  private turn = 0;

  /** held 是現在不能離開哪一層；null 是可以自由走。ask 是攔下來之後要問的事。 */
  constructor(private readonly nav: Navigator, private readonly held: () => 'battle' | 'room' | null, private readonly ask: (where: 'battle' | 'room') => void) {
    // 要比 Navigator 先看到，才攔得住。
    addEventListener('popstate', this.pop, { capture: true });
  }

  private get floor() { return this.nav.path.lastIndexOf(roomScreen) + 1; }
  /** 戰鬥那一層現在是哪個畫面：戰場，或還在等戰況的空場景。 */
  get ground(): string | undefined { return this.nav.path[this.floor]; }

  private readonly pop = (event: PopStateEvent) => {
    if (this.expected) { this.expected = false; return; }
    const where = this.held(), { path } = this.nav;
    if (this.returning) {
      this.returning = false;
      if (where) this.ask(where);
      return;
    }
    if (!where) return;
    const state = event.state as { depth?: number; stack?: string[] } | null, keep = where === 'battle' && this.ground || roomScreen;
    if (state?.stack && state.depth !== -1 && state.stack.includes(keep)) return;
    event.stopImmediatePropagation();
    this.returning = true;
    history.go(path.length - 1 - (state?.depth ?? path.length - 2));
  };

  private retreat(id: string): Promise<void> {
    const at = this.nav.path.lastIndexOf(id);
    if (at === this.nav.path.length - 1) return Promise.resolve();
    this.expected = at >= 0;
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
    if (mine === this.turn) await this.retreat(roomScreen);
  }
}
