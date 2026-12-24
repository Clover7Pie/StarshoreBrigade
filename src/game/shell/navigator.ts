/**
 * 畫面堆疊，和瀏覽器的上一頁綁在一起：系統返回手勢、返回鍵、Esc 和畫面上的返回都走同一條路。
 *
 * 最底下墊一筆「守門」紀錄。返回到守門時立刻回到遊戲，所以在標題按返回也不會離開。
 * 瀏覽器會跳過玩家沒碰過就新增的紀錄，因此守門要等第一次操作才墊。
 */
export class Navigator {
  private readonly session = Math.random().toString(36).slice(2);
  private stack: string[] = [];
  private guarded = false;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly root: string, private readonly known: (id: string) => boolean) {
    this.stack = [root];
    history.replaceState(this.state(0), '');
    addEventListener('popstate', this.pop);
    addEventListener('click', this.guard, { capture: true });
    addEventListener('keydown', this.guard, { capture: true });
  }

  /** 由下到上的畫面代號。 */
  get path(): readonly string[] { return this.stack; }
  has(id: string) { return this.known(id); }

  /** 往上疊一層。已經在最上面就不動，連點兩下不會開兩次。 */
  open(id: string) {
    if (!this.known(id)) throw Error('沒有這個畫面：' + id);
    if (this.stack.at(-1) === id) return;
    this.guard();
    this.stack = [...this.stack, id];
    history.pushState(this.state(this.stack.length - 1), '');
    this.tell();
  }

  /** 換掉最上面一層，返回時不會再經過它。例如戰鬥換成結算。 */
  replace(id: string) {
    if (!this.known(id)) throw Error('沒有這個畫面：' + id);
    this.stack = [...this.stack.slice(0, -1), id];
    history.replaceState(this.state(this.stack.length - 1), '');
    this.tell();
  }

  /** 回上一層。在最底層不做事。 */
  back() { if (this.stack.length > 1) history.back(); }

  /** 一次回到下面的某一層，例如從任何畫面回港口。不在堆疊裡就換過去。 */
  backTo(id: string) {
    const at = this.stack.lastIndexOf(id);
    if (at < 0) this.replace(id);
    else if (at < this.stack.length - 1) history.go(at - this.stack.length + 1);
  }

  onChange(listener: () => void) { this.listeners.add(listener); return () => this.listeners.delete(listener); }

  private state(depth: number) { return { session: this.session, depth, stack: this.stack }; }
  private tell() { for (const listener of this.listeners) listener(); }

  private readonly guard = () => {
    if (this.guarded) return;
    this.guarded = true;
    history.replaceState({ session: this.session, depth: -1 }, '');
    history.pushState(this.state(0), '');
    removeEventListener('click', this.guard, { capture: true });
    removeEventListener('keydown', this.guard, { capture: true });
  };

  private readonly pop = (event: PopStateEvent) => {
    const state = event.state as { session?: string; depth?: number; stack?: string[] } | null;
    // 守門，或重新整理前留下的紀錄：回到原本的位置。
    if (state?.session !== this.session || state.depth === -1 || !state.stack) return history.forward();
    if (state.stack.join() === this.stack.join()) return;
    this.stack = state.stack;
    this.tell();
  };
}
