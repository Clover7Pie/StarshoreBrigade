// 連線共鬥的主控：大廳、進房、開戰、斷線重連、房主轉移。畫面（大廳、房間、選首領）只讀這裡的狀態，按了什麼就呼叫這裡。
// 一頁只有一份：打一場回來、關掉房間畫面再開，連線都還在。
import type { Hero } from '../../hunt/heroes';
import type { BossId } from '../../hunt/roster';
import type { Arena, OpenArena, Order, Player, Report, SeatTrip } from '../../online/arena';
import { listRooms, lobbyAvailable, type Reconnect, type RoomEntry } from '../../online/directory';
import { clampName, displayNames, seatTags } from '../../online/identity';
import { forgetSeat, heldSeats, keepTrip, loadMine, loadSeat, newTrip, saveMine, saveSeat } from '../../online/memory';
import { type Act, type Claim, type Heir, newClaim, RoomLink } from '../../online/net';
import { heirs, type Loadout, lockedFor, paused, type Room } from '../../online/room';
import { beep, unlockAudio } from '../../online/sound';
import { openCampaign } from '../campaign/store';
import { markReplay } from '../screens/results/flow';
import type { Navigator } from '../shell/navigator';
import type { Stage } from '../stage/stage';
import { mountField } from './field';
import { Hud } from './hud';
import { type Kit, kitOf } from './kit';
import { Route, roomScreen } from './route';

type Fight = {
  /** 戰鬥畫面。正在打開的那一瞬間還沒有，先到的訊息壓在 backlog。 */
  arena?: Arena; readonly backlog: Order[]; readonly seats: number[]; readonly host: boolean;
  readonly code: string; readonly seed: number; readonly boss: string; trip: SeatTrip;
  /** 已經打完（獲勝或有人倒下），而且這個畫面把最後的結果交出來了。 */
  over: boolean;
  /** 房主已經帶大家回房間，正在等自己的結算寫完。 */
  leaving?: ReturnType<typeof setTimeout>;
  /** 重連的人在收到房主補的戰況之前，先到的指令都已包含在裡面，要丟掉。 */
  catching: boolean;
};
// 房主轉移：順位前兩名帶著房主交給他們的房間資料接手，其他人用重連憑證自動連到新房主。
// 每個人的戰鬥都重開，從最近一波的波初狀態接上（本波進度作廢）。
type Transfer = {
  readonly room: Room; readonly me: number; readonly heir?: Heir; readonly code: string; readonly at: number; readonly wave?: string;
  /** 這一次正在試著接手，不是去找新房主。 */
  hosting: boolean;
  /** 別人先接手了，改成連過去。 */
  taken: boolean;
  readonly claim: Claim; timer?: ReturnType<typeof setTimeout>;
};
const transferSeconds = 45;
/** 順位第二的人先等第一順位這麼久（毫秒），沒接手才換他。 */
const heirPatience = 8000;
const passwordPattern = /^[A-Za-z0-9]{4}$/;
const copy = (text: string) => navigator.clipboard?.writeText(text).then(() => true, () => false) ?? Promise.resolve(false);

export class Club {
  readonly mine = loadMine();
  /** 給玩家看的一句話：連不上、密碼錯誤、房間解散等。 */
  alert = '';
  /** 正在建房或加入。值是加入的房間代碼，建房是 'new'。 */
  busy = '';
  lobby: { readonly rooms: readonly RoomEntry[]; readonly reconnect: readonly Reconnect[]; loading: boolean; loaded: boolean } = { rooms: [], reconnect: [], loading: false, loaded: false };
  current: { readonly room: Room; readonly me: number } | null = null;
  kit!: Kit;
  /** 現在的配裝。房間裡以房主確認過的為準。 */
  pick!: Loadout;
  /** 複製密碼的結果。 */
  copied = '';
  private copyShown: ReturnType<typeof setTimeout> | undefined;
  /** 最近一場的收穫有沒有真的寫進存檔；還沒打過是 null。 */
  stored: boolean | null = null;
  readonly hud: Hud;

  private link: RoomLink | undefined;
  private battle: Fight | undefined;
  private transfer: Transfer | undefined;
  /** 畫面上的戰場。轉移房主時先停在原地，等新的一場接上。 */
  private shown: Arena | undefined;
  /** 最近一波的波初狀態。寫在介面的節點上，測試才核對得到每一端是不是同一份。 */
  private get wave(): string | undefined { return this.hud.el.dataset.wave; }
  private set wave(value: string | undefined) { if (value === undefined) delete this.hud.el.dataset.wave; else this.hud.el.dataset.wave = value; }
  private joining = '';
  private rejoining = false;
  /** 接手別人開放的席位：像新加入一樣領自己的收穫，但戰況要從房主那裡補。 */
  private taking = false;
  private refreshing = 0;
  private pausedNow = false;
  private lastResume = 0;
  private seatsNow = '';
  private proxiesNow = '';
  private copying: Promise<boolean> | undefined;
  private readonly route: Route;
  private readonly open: OpenArena;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly nav: Navigator, stage: Stage, ui: HTMLElement) {
    this.route = new Route(nav, () => this.battle || this.transfer ? 'battle' : this.current ? 'room' : null, where => {
      // 轉移房主時戰場停在原地，沒有選單可以開，畫面上有退出鈕。
      if (this.transfer) return;
      const id = where === 'battle' ? 'pause' : 'room-quit', top = nav.path.at(-1);
      if (where === 'battle' ? top === 'battle' : top === roomScreen) nav.open(id);
    });
    this.hud = new Hud(ui, {
      say: words => this.say(words), vote: (seat, choice) => this.link?.vote(seat, choice), force: (seat, choice) => this.link?.force(seat, choice),
      exit: () => this.exitBattle(), refocus: () => this.battle?.arena?.focus(),
    });
    this.open = mountField(this.route, stage, this.hud);
    this.readSave();
    // 還在連線就離開大廳：不等了，免得接上之後把人從別的畫面拉回來。
    nav.onChange(() => { if (this.busy && !nav.path.includes(roomScreen)) this.cancel(); });
    addEventListener('pointermove', event => { if (this.current && !this.battle && !this.transfer) this.link?.moveCursor(event.clientX / innerWidth, event.clientY / innerHeight); });
    document.documentElement.addEventListener('pointerleave', () => { if (this.current) this.link?.moveCursor(null, null); });
    // 離開頁面等同退出房間；房主離開時要通知大廳與其他玩家。
    addEventListener('pagehide', () => this.link?.leave());
  }

  on(listener: () => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  private tell() { for (const listener of this.listeners) listener(); }
  private warn(text: string) { this.alert = text; this.tell(); }
  hush() { if (this.alert) this.warn(''); }

  get member() { return this.current?.room.members.find(({ id }) => id === this.current!.me); }
  get hosting() { return !!this.current && this.current.room.host === this.current.me; }
  /** 還在等人、可以改東西。 */
  get idle() { return this.current?.room.phase === 'room'; }

  /** 進房時的配裝和首領都重新照存檔。 */
  private readSave() { this.kit = kitOf(openCampaign().save); this.pick = this.kit.loadout; }
  private get profile() { return { name: this.mine.name, color: this.mine.color, loadout: this.pick, unlocked: [...this.kit.bosses] }; }

  // ── 自己 ──
  /** 改 ID。空白不算，先留著原本的。 */
  rename(name: string) {
    if (!name) return;
    this.mine.name = name;
    saveMine(this.mine);
    this.link?.rename(name);
  }
  pickColor(index: number) {
    // 在房間裡要等房主確認才算數；還沒進房就直接記下。
    if (this.link && this.current) return this.link.pickColor(index);
    this.mine.color = index;
    saveMine(this.mine);
    this.tell();
  }
  /** 換配裝。準備好之後、倒數中都不能換。 */
  wear(change: Partial<Loadout>) {
    if (!this.current || !this.idle || this.member?.ready) return;
    const next = { ...this.pick, ...change };
    if (change.hero && change.hero !== this.pick.hero) next.costume = this.kit.worn(change.hero as Hero);
    this.pick = next;
    this.link?.setLoadout(next);
    this.tell();
  }

  // ── 大廳 ──
  /** 大廳開著時由畫面呼叫。 */
  arrive() {
    if (this.current || this.link) return;
    this.readSave();
    if (lobbyAvailable) void this.refresh();
  }
  async refresh() {
    const ticket = ++this.refreshing;
    this.lobby = { ...this.lobby, loading: true };
    this.tell();
    try {
      const { rooms, reconnect } = await listRooms(heldSeats());
      if (ticket !== this.refreshing) return;
      this.lobby = { rooms, reconnect: reconnect.filter(({ id }) => loadSeat(id)), loading: false, loaded: true };
    } catch {
      if (ticket !== this.refreshing) return;
      this.lobby = { ...this.lobby, loading: false };
      this.alert = '無法載入大廳，請檢查網路後再試。';
    }
    this.tell();
  }
  /** 建房。傳回要先改正的事；沒問題是空字串。 */
  create({ name, capacity, password }: { readonly name: string; readonly capacity: number; readonly password: string }): string {
    if (password !== '' && !passwordPattern.test(password)) return '密碼要是 4 位英文或數字，或留空建立公開房。';
    unlockAudio();
    this.alert = ''; this.busy = 'new';
    this.joining = ''; this.rejoining = this.taking = false;
    // 設了密碼就在按下的當下複製，之後的連線過程可能超過瀏覽器允許複製的時限。
    this.copying = password ? copy(password) : undefined;
    this.begin().open(this.profile, { name: clampName(name, 32) || this.mine.name + '的房間', capacity, password, target: this.kit.target });
    this.tell();
    return '';
  }
  join(entry: RoomEntry, password = '') {
    // 沒輸入就不送出，免得白白消耗一次錯誤機會。
    if (entry.locked && !password) return this.warn('這間房有密碼，請先輸入密碼。');
    this.enter(entry.id, password, '', entry.status === 'replacement');
  }
  /** 用這個瀏覽器的憑證回到進行中的房間，不必密碼。 */
  comeBack(id: string) {
    const seat = loadSeat(id);
    if (seat) this.enter(id, '', seat.credential, false);
  }
  private enter(id: string, password: string, credential: string, taking: boolean) {
    unlockAudio();
    this.alert = ''; this.busy = id;
    this.joining = id; this.rejoining = !!credential; this.taking = taking;
    void this.begin().join(this.profile, id, password, credential);
    this.tell();
  }
  /** 不等了：放棄正在建立或加入的房間。 */
  cancel() {
    if (this.current) return;
    this.link?.leave();
    this.lobbyAgain();
  }

  // ── 房間 ──
  choose(boss: BossId) { this.link?.setTarget(boss); }
  /** 還沒解鎖這隻首領的人，同名的已經加上編號。 */
  lacking(boss: BossId): string[] {
    if (!this.current) return [];
    const { room } = this.current, locked = lockedFor(room, boss).map(({ id }) => id);
    return displayNames(room.members).filter(({ id }) => locked.includes(id)).map(({ name, suffix }) => name + suffix);
  }
  ready() {
    unlockAudio();
    this.link?.setReady(!this.member?.ready);
  }
  say(words: string): boolean {
    if (this.link?.say(words)) return true;
    this.warn('目前無法送出訊息。');
    return false;
  }
  copyPassword() { if (this.current) { this.copying = copy(this.current.room.password); this.reportCopy(); } }
  private reportCopy() {
    const attempt = this.copying;
    this.copying = undefined;
    // 晚一點點再寫，房間畫面出來之後朗讀器才讀得到；成功的留 2 秒，要自己記的留久一點。
    void attempt?.then(async ok => {
      clearTimeout(this.copyShown);
      await new Promise(done => setTimeout(done, 120));
      if (!this.current) return;
      this.copied = ok ? '已複製密碼' : '無法自動複製，請手動記下密碼';
      this.tell();
      this.copyShown = setTimeout(() => { this.copied = ''; this.tell(); }, ok ? 2000 : 6000);
    });
  }
  /** 在房間裡主動離開，席位就釋出了，不留憑證。 */
  leaveRoom() {
    if (this.current) forgetSeat(this.current.room.code);
    this.link?.leave();
    this.lobbyAgain();
  }
  /** 戰鬥中退出房間與斷線同樣處理：席位保留，原玩家可以用憑證回來。 */
  private exitBattle() { this.link?.leave(); this.lobbyAgain(); }

  /** 回到大廳；沒有原因就是自己退出。 */
  private lobbyAgain(reason = '') {
    this.link = undefined;
    this.current = null;
    if (this.transfer) { clearTimeout(this.transfer.timer); this.transfer = undefined; }
    this.busy = ''; this.copied = ''; this.copying = undefined;
    this.rejoining = this.taking = false;
    this.closeArena();
    this.hud.clear();
    this.readSave();
    this.alert = reason;
    this.tell();
    if (lobbyAvailable) void this.refresh();
  }

  // ── 連線 ──
  // 一次只留一條連線：換新的之前先結束舊的，舊連線遲來的通知不能影響新的。
  private begin(): RoomLink {
    this.link?.leave();
    const link: RoomLink = new RoomLink({
      update: (room, me) => { if (this.link === link) this.update(room, me); },
      failed: (reason, taken) => { if (this.link === link) this.failed(reason, taken === true); },
      notice: text => { if (this.link === link) this.warn(text); },
      cursor: (id, x, y) => { if (this.link === link && this.current && id !== this.current.me && this.current.room.members.some(member => member.id === id)) this.hud.cursor(this.current.room, id, x, y); },
      act: (from, act) => { if (this.link === link) this.toBattle(from, act); },
      wave: snapshot => { if (this.link === link) this.heldWave(snapshot); },
      seat: (credential, code) => {
        const room = code || this.joining;
        if (this.link !== link || !room || loadSeat(room)?.credential === credential) return;
        saveSeat(room, { credential, trip: this.battle?.trip ?? null, seed: this.battle?.seed ?? 0, at: Date.now() });
      },
      lost: info => { if (this.link === link) this.startTransfer(info); },
      catchupRequest: id => { if (this.link === link) this.post({ type: 'online-dump-request', to: id }); },
      catchup: dump => {
        if (this.link !== link) return;
        // 房主依順序先送指令、再送這份戰況；這份之後到的指令才是接上去的。
        if (this.battle) this.battle.catching = false;
        // 這一波的波初狀態也留一份，之後輪到我接手房主時才有東西可以還原。
        const snapshot = (dump as { snapshot?: unknown } | null)?.snapshot;
        if (snapshot && typeof snapshot === 'object') this.wave = JSON.stringify(snapshot);
        this.post({ type: 'online-restore', dump });
      },
      refused: round => { if (this.link === link) this.post({ type: 'online-denied', round }); },
    });
    return this.link = link;
  }

  private failed(reason: string, taken: boolean) {
    const { transfer } = this;
    // 房主轉移中：這一次沒接上（大廳暫時連不上、新房主還沒登記、或另一位先接手），稍後再試。
    if (transfer && !reason.includes('憑證已失效')) {
      if (transfer.hosting && taken) transfer.taken = true;
      transfer.hosting = false;
      transfer.timer = setTimeout(() => this.tryTransfer(), 1500);
      return;
    }
    // 憑證被房主拒絕，代表席位已經不在了。
    if (this.rejoining && reason.includes('憑證已失效') && this.joining) forgetSeat(this.joining);
    // 房間解散或關閉了，憑證也跟著沒用。回房間再戰時憑證要留著，下一場斷線才回得來。
    else if (/已解散|已關閉/.test(reason)) { const code = this.current?.room.code ?? this.joining; if (code) forgetSeat(code); }
    this.lobbyAgain(reason);
  }

  private update(room: Room, me: number) {
    const before = this.current?.room, entering = !this.current;
    this.current = { room, me };
    this.busy = '';
    // 房間不在戰鬥中：舊列表上的「接手席位」或重連其實是一般加入，旗標不能留到下一場全新的戰鬥。
    if (room.phase !== 'started') this.taking = this.rejoining = false;
    // 房主帶大家回到房間：各自把結算寫完再換畫面。
    if (room.phase === 'room' && this.battle) this.returnToRoom();
    if (room.phase === 'started' && this.battle?.leaving) this.endBattle();
    if (room.phase === 'started') { this.startBattle(room, me); this.syncSeats(room); }
    if (entering) {
      this.copied = '';
      // 建房的面板還開著就收掉。
      if (room.phase !== 'started') void this.route.home();
      // 房主設好密碼時已經在送出的當下複製，這裡只回報結果。
      this.reportCopy();
      // 先在背景下載戰鬥，開戰時不用等。
      void import('../battle/view').catch(() => { /* 開戰時會再試一次 */ });
    }
    // 倒數開始就收起選首領和退出的確認。
    if (room.phase === 'countdown' && before?.phase !== 'countdown') void this.route.home();
    this.countdown(room, before);
    this.paintPause(room, me);
    this.hud.paintChat(room, me);
    this.hud.syncCursors(room);
    // 以房主確認的為準：更換被拒絕（例如剛好開始倒數）時回到實際內容，被別人搶先選走的顏色也不會記下來。
    const member = this.member;
    if (member) {
      this.pick = member.loadout;
      if (member.color !== this.mine.color) { this.mine.color = member.color; saveMine(this.mine); }
    }
    this.tell();
  }

  /** 倒數的數字與「嘟」聲；每格推進、開始時各響一次。 */
  private countdown(room: Room, before?: Room) {
    // 「開始！」只給一路倒數過來的人；重連和接手的人直接進場。
    const begins = room.phase === 'started' && before?.phase === 'countdown';
    if (begins || before?.phase !== 'started' || room.phase !== 'started') this.hud.count(room.phase === 'countdown' ? String(room.count) : begins ? '開始！' : '');
    if (room.phase === 'countdown' && (before?.phase !== 'countdown' || before.count !== room.count)) beep(660);
    else if (begins) beep(990, 450);
  }

  // ── 戰鬥：戰場自己算規則、自己演，這裡只負責在它與房間之間傳指令（arena.ts） ──
  private post(order: Order) {
    if (!this.battle) return;
    if (this.battle.arena) this.battle.arena.post(order); else this.battle.backlog.push(order);
  }
  /** 每一席現在是誰。 */
  private playersOf(room: Room): Player[] { return seatTags(room.members).map((tag, seat) => ({ ...tag, away: room.members[seat]!.away })); }
  /** 席位中途斷線、換人接手或改由 AI 代理時，戰場上的隊友跟著換。 */
  private syncSeats(room: Room) {
    const seats = this.playersOf(room), now = JSON.stringify(seats);
    if (!this.battle || now === this.seatsNow) return;
    this.seatsNow = now;
    this.post({ type: 'online-seats', seats });
  }

  private startBattle(room: Room, me: number) {
    if (this.battle) return;
    const seats = room.members.map(({ id }) => id), host = me === room.host, returning = this.rejoining, { taking, transfer: moved } = this;
    this.transfer = undefined;
    this.rejoining = this.taking = false;
    // 房主轉移後，新房主自己從最近一波的波初狀態開始；沒有波初狀態（還沒開打）就從頭開始。
    const snapshot = moved?.wave ? JSON.parse(moved.wave) as unknown : undefined, restoring = moved && host ? !!snapshot : returning || taking;
    // 重連和接手房主沿用原本那一場的行程，同一場的收穫才不會再領一次。
    const held = returning ? loadSeat(room.code) : undefined, saved = held?.seed === room.seed ? held.trip : null;
    const players = this.playersOf(room), mine: Fight = { seats, host, backlog: [], code: room.code, seed: room.seed, boss: room.target, trip: saved ?? newTrip(), over: false, catching: restoring && !host };
    if (!saved) keepTrip(room.code, room.seed, mine.trip);
    if (restoring && !host) this.link?.requestCatchup();
    // 房間裡的游標停在開戰那一刻，不帶進戰鬥。
    this.hud.clearCursors();
    this.battle = mine;
    this.proxiesNow = '';
    if (moved) {
      const name = (from: Room, id: number) => from.members.find(member => member.id === id)?.name ?? '房主';
      this.hud.told(`房主 ${name(moved.room, moved.room.host)} 斷線了，由 ${name(room, room.host)} 接手房主。這一波的進度作廢，回到本波開頭。`);
    }
    this.seatsNow = JSON.stringify(players);
    mine.arena = this.shown = this.open({ boss: room.target, seed: room.seed, seats: room.members.map(({ loadout }) => loadout), players, me: seats.indexOf(me), host, restoring, fresh: !saved, trip: mine.trip }, message => {
      // 轉移房主時停在原地的畫面，也能從選單退出。
      if (message.type === 'online-leave' && this.transfer) { this.exitBattle(); return true; }
      return this.battle === mine && this.hear(message);
    });
    if (moved && host && snapshot) mine.arena.post({ type: 'online-restore', dump: { snapshot, round: 1, log: [] } });
    for (const order of mine.backlog.splice(0)) mine.arena.post(order);
  }

  /** 收掉戰場，回到房間或大廳。 */
  private closeArena() {
    if (this.battle) { clearTimeout(this.battle.leaving); this.battle = undefined; }
    this.wave = undefined;
    this.pausedNow = false;
    this.lastResume = 0;
    if (!this.shown) return void this.route.home();
    this.shown.close(false);
    this.shown = undefined;
  }

  // ── 暫停 ──
  /** 有人斷線或補齊後的恢復倒數：蓋上說明並通知戰場停止收操作；倒數用嘟聲提示。 */
  private paintPause(room: Room, me: number) {
    const stopped = !!this.battle && paused(room), away = room.members.filter(member => member.away && !member.proxy), proxied = room.members.filter(member => member.away && member.proxy);
    const names = new Map(displayNames(room.members).map(row => [row.id, row.name])), nameOf = (members: Room['members']) => members.map(({ id, name }) => names.get(id) ?? name);
    this.hud.pause(!stopped ? null : away.length ? nameOf(away).join('、') + ' 斷線了，戰鬥暫停，等待重連…' : '大家都回來了，準備繼續', room.resume);
    this.hud.votes(room, me, stopped ? away : []);
    // 被 AI 代理的席位不擋戰鬥，只留一行提醒。
    this.hud.proxy(this.battle ? nameOf(proxied) : []);
    // 房主的戰場負責替被代理的席位出招。
    if (this.battle?.host) {
      const seats = proxied.map(({ id }) => this.battle!.seats.indexOf(id)).filter(seat => seat >= 0), now = JSON.stringify(seats);
      if (now !== this.proxiesNow) { this.proxiesNow = now; this.post({ type: 'online-proxy', seats }); }
    }
    if (room.resume > 0 && room.resume !== this.lastResume) beep(660);
    if (this.lastResume > 0 && room.resume === 0 && !away.length && this.battle) beep(990, 260);
    this.lastResume = room.resume;
    if (stopped !== this.pausedNow) { this.pausedNow = stopped; this.post({ type: 'online-pause', on: stopped }); }
  }

  // ── 房主轉移 ──
  private startTransfer(info: { readonly room: Room; readonly me: number; readonly heir?: Heir }) {
    const { code } = info.room;
    if (!loadSeat(code)) return this.lobbyAgain('與房主的連線中斷，房間已解散。');
    // 討伐已經打完（收穫早在結算時寫進各自的存檔）：房主走了就不再重打，直接收場。
    if (this.battle?.over) {
      forgetSeat(code);
      return this.lobbyAgain('房主離開了，房間已解散。這場討伐的獎勵已存入你的存檔。');
    }
    const { wave } = this;
    if (this.battle) { clearTimeout(this.battle.leaving); this.battle = undefined; }
    this.shown?.close(true);
    this.wave = undefined;
    this.pausedNow = false;
    this.hud.clearCursors();
    this.hud.proxy([]);
    this.hud.votes(info.room, info.me, []);
    this.hud.pause('房主斷線了，正在轉移房主…');
    this.transfer = { ...info, code, at: Date.now(), wave, hosting: false, taken: false, claim: newClaim() };
    this.tryTransfer();
  }
  private tryTransfer() {
    const { transfer } = this;
    if (!transfer) return;
    const elapsed = Date.now() - transfer.at, seat = loadSeat(transfer.code), rank = heirs(transfer.room).indexOf(transfer.me);
    if (elapsed > transferSeconds * 1000 || !seat) return this.lobbyAgain('房主轉移沒有成功。可以稍後從大廳用「等待重連」回來。');
    this.joining = transfer.code;
    this.rejoining = true;
    this.taking = false;
    if (transfer.heir && rank >= 0 && rank < 2 && !transfer.taken && elapsed >= rank * heirPatience) {
      transfer.hosting = true;
      this.begin().resume(transfer.heir, transfer.me, transfer.claim);
    } else void this.begin().join(this.profile, transfer.code, '', seat.credential);
  }

  // ── 打完回房間 ──
  /** 房主帶大家回房間後，等自己的結算寫完才換畫面；最多等 8 秒。 */
  private returnToRoom() {
    if (!this.battle || this.battle.leaving) return;
    this.battle.leaving = setTimeout(() => this.endBattle(), 8000);
    if (this.battle.over) this.endBattle();
  }
  private endBattle() {
    if (!this.battle) return;
    this.closeArena();
    this.hud.pause(null);
    this.hud.proxy([]);
    this.proxiesNow = '';
    this.hud.clearCursors();
    // 打贏可能學會新的被動、開放新的首領；目前選的配裝留著，只更新可以選的。
    this.kit = kitOf(openCampaign().save);
    this.link?.tellUnlocked([...this.kit.bosses]);
    this.tell();
  }

  /** 每一波開始時全員都持有同一份波初狀態（之後斷線重連與房主轉移要靠它還原）。 */
  private heldWave(snapshot: unknown) {
    this.wave = JSON.stringify(snapshot);
    if (!this.battle?.host) this.post({ type: 'online-wave-host', snapshot });
  }
  /** 房主收到訪客的指令，或訪客收到房主排好順序的指令：交給自己的戰場照做。 */
  private toBattle(from: number, { kind, indices, round }: Act) {
    if (this.battle?.catching) return;
    const seat = this.battle?.seats.indexOf(from) ?? -1;
    if (seat < 0) return void this.link?.refuse(from);
    this.post({ type: 'online-apply', seat, kind, indices, round });
  }
  /** 戰場回報的事。傳回 false 是沒送出去。 */
  private hear(m: Report): boolean {
    const { battle, link } = this;
    if (!battle) return false;
    const kind = typeof m.kind === 'string' ? m.kind : '', indices = Array.isArray(m.indices) ? m.indices as number[] : [];
    const round = typeof m.round === 'number' ? m.round : undefined, id = Number.isInteger(m.seat) ? battle.seats[m.seat as number] : undefined;
    switch (m.type) {
      case 'online-command': return !!kind && !!link?.sendAct({ kind, indices, round });
      case 'online-applied': if (battle.host && kind && id !== undefined) link?.relayAct(id, { kind, indices }); break;
      case 'online-rejected': if (battle.host && id !== undefined) link?.refuse(id, round); break;
      // 房主自己算出來的波初狀態：存一份，並廣播給所有訪客。
      case 'online-wave': if (battle.host) { this.heldWave(m.snapshot); link?.relayWave(m.snapshot); } break;
      case 'online-dump': if (battle.host && Number.isInteger(m.to)) link?.sendCatchup(m.to as number, m.dump); break;
      // 這個畫面是否已完整打完（含房主排的指令都處理完）；回房間時要等它結算寫完。
      case 'online-over': battle.over = m.over === true; if (battle.leaving && battle.over) this.endBattle(); break;
      case 'online-finish': if (battle.host) link?.finishBattle(); break;
      case 'online-saved':
        battle.trip = m.trip as SeatTrip;
        keepTrip(battle.code, battle.seed, battle.trip);
        this.stored = m.lasting === true;
        // 打贏了：戰後對話、解鎖和夥伴加入，等回到港口再播。
        if (battle.trip.won) markReplay(openCampaign());
        break;
      case 'online-leave': this.exitBattle(); break;
    }
    return true;
  }

  /** 回港口。連線打贏留下的劇情、解鎖和夥伴加入，由結算那邊看到走進港口就接著播。 */
  goHome() {
    this.cancel();
    this.nav.backTo('port');
  }
}

let club: Club | null = null;
/** 同一頁都用同一份。 */
export const openClub = (nav: Navigator, stage: Stage): Club => club ??= new Club(nav, stage, document.querySelector<HTMLElement>('#ui')!);
/** 已經開過的那一份，給疊在房間上的面板用。 */
export const theClub = () => club!;
