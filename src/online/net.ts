// 房主權威式連線：房主持有房間狀態機，訪客只與房主相連。
// 這一層只搬運指令與狀態並登記大廳，房間規則全在 room.ts。
import { Peer, type DataConnection, type PeerOptions } from 'peerjs';
import { findHost, writeRoom, type Listing } from './directory';
import { knownBoss, knownBosses, knownLoadout, knownRoom } from './guard';
import { apply, createRoom, heirs, paused, view, type Choice, type Command, type Loadout, type Profile, type Room } from './room';
import { gameVersion } from './version';

// 戰鬥中的一道玩家指令。種類與牌的位置由戰鬥畫面檢查，這一層只負責搬運。
// round 是訪客送出指令時所在的那一波的編號，房主用它擋掉上一波留下來的指令。
export type Act = { kind: string; indices: number[]; round?: number };
const actKinds = ['pair', 'aid', 'active', 'ward', 'finish', 'settle', 'continue'];
// 換波與重試只有房主能下，由房主的指令廣播給大家，訪客不能送。
const hostKinds = ['advance', 'retry'];
const validAct = (value: unknown, fromGuest: boolean): value is Act => {
  const act = value as Act | null;
  return !!act && typeof act.kind === 'string' && (actKinds.includes(act.kind) || !fromGuest && hostKinds.includes(act.kind))
    && Array.isArray(act.indices) && act.indices.length <= 2 && act.indices.every(n => Number.isInteger(n) && n >= 0 && n < 100)
    && (fromGuest ? Number.isInteger(act.round) : act.round === undefined || Number.isInteger(act.round));
};

// 房主離開時接手所需的一切：完整的房間狀態（含各席位的重連憑證）與大廳的更新權杖。
// 房主只交給順位最前面的兩位玩家，他們本來就是同一場戰鬥的隊友。
export type Heir = { room: Room; token: string };
// 接手房主時自己的大廳權杖。大廳可能收下了、回覆卻沒送到，再試要用同一張，不然會被自己擋下來。
export type Claim = { token: string; seq: number };
export const newClaim = (): Claim => ({ token: hex(24), seq: 0 });
const heirCount = 2;

export type Callbacks = {
  update(room: Room, me: number): void;
  // 建房或加入沒成功，或房間已經結束。
  // taken：想接手房主，但已經有別人先登記了。
  failed(reason: string, taken?: boolean): void;
  // 不影響連線的提醒，例如改選的顏色被別人先選走。
  notice(text: string): void;
  // 其他成員的游標位置（畫面比例 0～1）；離開畫面時 x、y 為 null。
  cursor(id: number, x: number | null, y: number | null, lane?: number): void;
  // 戰鬥指令。房主收到訪客的指令時交給戰鬥裁決；訪客收到房主排好順序的指令時照做。
  act(from: number, act: Act, seq: number): void;
  // 訪客：房主沒有採用自己送出的指令，預演要收回。
  /** round 是被拒絕的指令當時所在的波；換波之前送出的舊指令被拒，不該收回新一波的預演。 */
  refused(round?: number): void;
  // 訪客：房主在每波開始時廣播的波初狀態。
  wave(snapshot: unknown): void;
  // 訪客：拿到席位，附上重連憑證（只存在這個瀏覽器）。
  // code 是房主自己的房間代碼；訪客傳空字串（他加入時已經知道）。
  seat(credential: string, code: string): void;
  // 訪客：戰鬥中房主不見了。順位在前的人帶著 heir 接手，其他人自動重連到新房主；沒有提供就當成房間解散。
  lost?(info: { room: Room; me: number; heir?: Heir }): void;
  // 房主：有人重連，要一份目前這一波的戰況補給他。
  catchupRequest(id: number): void;
  // 訪客：房主補給的戰況（波初狀態與這一波已排定的指令）。
  catchup(dump: unknown): void;
};

type ToHost =
  | { type: 'hello'; version: string; profile: Profile; password?: string; client?: string; credential?: string } | { type: 'bye' } | { type: 'ping' }
  | { type: 'catchup' }
  | { type: 'vote'; seat: number; choice: Choice } | { type: 'force'; seat: number; choice: 'ai' | 'open' }
  | { type: 'rename'; name: string } | { type: 'color'; color: number }
  | { type: 'ready' } | { type: 'unready' }
  | { type: 'loadout'; loadout: Loadout } | { type: 'target'; boss: string } | { type: 'unlocked'; bosses: string[] } | { type: 'chat'; text: string }
  | { type: 'cursor'; x: number | null; y: number | null; lane?: number }
  | { type: 'act'; act: Act };
type ToGuest =
  | { type: 'welcome'; id: number; credential?: string } | { type: 'reject'; message: string }
  | { type: 'state'; room: Room } | { type: 'bye' } | { type: 'ping' } | { type: 'denied'; message: string }
  | { type: 'cursor'; id: number; x: number | null; y: number | null; lane?: number }
  | { type: 'act'; id: number; seq: number; act: Act } | { type: 'refused'; round?: number }
  | { type: 'wave'; snapshot: unknown } | { type: 'catchup'; dump: unknown } | { type: 'heir'; pkg: Heir };

const connectTimeout = 15_000;
const staleAfter = 15_000;
const heartbeatEvery = 2_000;
const lobbyRefresh = 25_000;
// 游標每人每秒最多傳 15 次；送出端留一點餘裕，接收端再擋一次。
const cursorGap = 70;
const cursorLimit = 15;
// 戰鬥指令每人每秒最多 30 道，真人操作遠低於此。
const actLimit = 30;

// 同一個瀏覽器的固定代號，讓房主能把「連錯密碼」算在同一個人身上（每次連線的配對 ID 都會換）。
function clientId() {
  try {
    let id = localStorage.getItem('starshore-online-client');
    if (!id) localStorage.setItem('starshore-online-client', id = hex(8));
    return id;
  } catch { return hex(8); }
}

const hex = (bytes: number) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)),
  n => n.toString(16).padStart(2, '0')).join('');

// 測試站使用本機配對服務；正式版用 PeerJS 公共配對與公共 STUN。
function peerOptions(): PeerOptions {
  const port = import.meta.env.VITE_SIGNAL_PORT;
  return port ? { host: location.hostname || '127.0.0.1', port: Number(port), secure: location.protocol === 'https:',
    config: { iceServers: [] } } : {};
}

export function describeError(type: string): string {
  if (type === 'peer-unavailable') return '找不到房間，請重整大廳。';
  if (type === 'webrtc') return '無法與房主建立連線，可能是網路環境限制（防火牆或公司網路）。';
  return '無法連上配對服務，請檢查網路後再試。';
}

const send = (conn: DataConnection | undefined, message: ToHost | ToGuest) => {
  if (conn?.open) conn.send(message);
};

export class RoomLink {
  private peer?: Peer;
  private room?: Room;
  private me = 0;
  private closed = false;
  // 房主登記完成、訪客拿到席位之後，配對服務的小問題不再中斷已建立的連線。
  private ready = false;
  private role: 'host' | 'guest' = 'guest';
  private wait?: ReturnType<typeof setTimeout>;
  private pulse = setInterval(() => this.heartbeat(), heartbeatEvery);
  private seen = new WeakMap<DataConnection, number>();
  private countdown?: ReturnType<typeof setInterval>;
  private edits = new WeakMap<DataConnection, number[]>();
  private talks = new WeakMap<DataConnection, number[]>();
  private moves = new WeakMap<DataConnection, number[]>();
  private acts = new WeakMap<DataConnection, number[]>();
  private order = 0;
  private cursorLatest?: { x: number | null; y: number | null; lane?: number };
  private cursorTimer?: ReturnType<typeof setTimeout>;
  private cursorSentAt = 0;
  // 訪客在拿到席位前改的身分，拿到席位後補送。
  private want: { name?: string; color?: number } = {};
  // 房主專用
  private guests = new Map<number, DataConnection>();
  private token = hex(24);
  private seq = 0;
  // 房主轉移後第一次登記要帶著舊房主的權杖，成功後清掉。
  private previous = '';
  private heirSent = new Map<number, { conn: DataConnection; digest: string }>();
  private announcedKey = '';
  private announcedAt = 0;
  private peerId = '';
  // 訪客專用
  private host?: DataConnection;
  private password = '';
  private credential = '';
  private heir?: Heir;

  private claim?: Claim;

  /** version 是這一端的連線版本，和房主不同就不能進房。 */
  constructor(private ui: Callbacks, private readonly version = gameVersion()) {}

  /** 建立房間：向配對服務註冊、登記大廳後才算成功。 */
  open(host: Profile, setup: { name: string; capacity: number; password?: string; target?: string }) {
    this.role = 'host';
    this.peerId = 'ss-' + hex(16);
    this.room = createRoom({ code: hex(24), name: setup.name, host, capacity: setup.capacity, version: this.version, password: setup.password,
      target: setup.target });
    this.me = this.room.host;
    // 房主也有重連憑證：被轉移掉房主之後，他像一般成員一樣用它回來。
    const credential = hex(24);
    this.room.credentials[this.me] = credential;
    this.start(this.peerId, '連線逾時。可能是網路環境限制，請檢查網路後再試。', async () => {
      try {
        await this.announce(true);
      } catch {
        return this.fail('無法在大廳登記房間，請稍後再試。');
      }
      if (this.closed) return;
      clearTimeout(this.wait);
      this.ready = true;
      this.ui.seat(credential, this.room!.code);
      this.ui.update(this.room!, this.me);
    });
    this.peer!.on('connection', conn => this.accept(conn));
  }

  /**
   * 房主不見了，順位在前的人接手：沿用房間代碼與房間狀態，換新的連線識別碼與大廳權杖。
   * 其他成員一律當成斷線席位，等他們用憑證自動回來（回來的流程與戰鬥中斷線重連相同）。
   */
  resume(heir: Heir, me: number, claim: Claim) {
    this.role = 'host';
    this.me = me;
    const room = this.room = structuredClone(heir.room);
    room.host = me;
    room.attempts = {};
    room.resume = 0;
    for (const member of room.members) {
      if (member.id === me) continue;
      member.away = true;
      member.ready = false;
    }
    this.previous = heir.token;
    this.claim = claim;
    this.token = claim.token;
    this.seq = Math.max(1, claim.seq);
    this.peerId = 'ss-' + hex(16);
    this.start(this.peerId, '連線逾時。可能是網路環境限制，請檢查網路後再試。', async () => {
      try {
        await this.announce(true);
      } catch (error) {
        // 另一位接手者先登記了，或大廳暫時連不上：這次接手不成立。
        return this.fail('房主轉移沒有成功。', (error as { status?: number }).status === 403);
      }
      if (this.closed) return;
      clearTimeout(this.wait);
      this.ready = true;
      this.previous = '';
      this.ui.update(this.room!, this.me);
    });
    this.peer!.on('connection', conn => this.accept(conn));
  }

  /** 加入大廳裡的房間：先向大廳取得房主的連線識別碼。 */
  async join(profile: Profile, roomId: string, password = '', credential = '') {
    this.password = password;
    this.credential = credential;
    const timedOut = '連線逾時。可能是網路環境限制，或房主已離線，請重整大廳再試。';
    this.wait = setTimeout(() => this.fail(timedOut), connectTimeout);
    let hostPeer: string | null;
    try {
      hostPeer = await findHost(roomId);
    } catch {
      return this.fail('無法載入大廳，請檢查網路後再試。');
    }
    if (this.closed) return;
    if (!hostPeer) return this.fail('找不到房間，請重整大廳。');
    this.start('ss-' + hex(16), timedOut, () => this.connect(hostPeer, profile));
  }

  private start(id: string, timedOut: string, opened: () => void) {
    if (!this.wait) this.wait = setTimeout(() => this.fail(timedOut), connectTimeout);
    const peer = this.peer = new Peer(id, peerOptions());
    peer.on('error', error => {
      if (this.closed) return;
      if (this.ready && !peer.destroyed) return;
      this.fail(describeError(error.type));
    });
    peer.on('disconnected', () => {
      if (this.closed || peer.destroyed) return;
      setTimeout(() => { if (!this.closed && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1800);
    });
    peer.on('open', () => { if (!this.closed) opened(); });
  }

  private isHost() { return this.role === 'host'; }

  // ── 房主 ──
  private accept(conn: DataConnection) {
    let id = 0;
    this.seen.set(conn, performance.now());
    const deadline = setTimeout(() => { if (!id) conn.close(); }, 12_000);
    const reject = (message: string) => {
      send(conn, { type: 'reject', message });
      setTimeout(() => conn.close(), 400);
    };
    conn.on('data', data => {
      const message = data as ToHost;
      if (this.closed || !this.room || !message) return;
      this.seen.set(conn, performance.now());
      if (!id) {
        const profile = message.type === 'hello' ? message.profile : undefined;
        if (message.type !== 'hello' || !profile || typeof profile.name !== 'string'
          || typeof message.version !== 'string') return;
        clearTimeout(deadline);
        // 帶著重連憑證的是戰鬥中回來的原玩家，不走加入流程；其他人拿到新發的憑證。
        const returning = typeof message.credential === 'string' && message.credential !== '';
        const credential = returning ? message.credential! : hex(24);
        const result = returning
          ? apply(this.room, { type: 'rejoin', credential, version: message.version })
          : apply(this.room, { type: 'join', version: message.version,
            profile: { name: profile.name, color: typeof profile.color === 'number' ? profile.color : undefined, loadout: profile.loadout ? knownLoadout(profile.loadout) : undefined,
              unlocked: knownBosses(profile.unlocked) },
            password: typeof message.password === 'string' ? message.password : undefined,
            from: typeof message.client === 'string' ? message.client.slice(0, 64) : conn.peer, now: Date.now(), credential });
        if (!result.ok) return reject(result.message);
        id = result.id;
        // 舊連線可能還沒被發現中斷：換成新連線，舊的關掉時不再算斷線。
        const stale = this.guests.get(id);
        this.guests.set(id, conn);
        if (stale && stale !== conn) stale.close();
        send(conn, { type: 'welcome', id, credential });
        this.publish();
      } else if (this.guests.get(id) !== conn) return;
      else if (message.type === 'bye') this.drop(id, conn);
      else if (message.type === 'rename' && typeof message.name === 'string' && this.allow(conn)) {
        this.edit(id, { type: 'rename', id, name: message.name }, conn);
      } else if (message.type === 'color' && typeof message.color === 'number' && this.allow(conn)) {
        this.edit(id, { type: 'color', id, color: message.color }, conn);
      } else if (message.type === 'cursor') {
        this.relayCursor(id, message.x, message.y, message.lane, conn);
      } else if (message.type === 'vote' && Number.isInteger(message.seat) && typeof message.choice === 'string' && this.allow(conn)) {
        this.edit(id, { type: 'vote', id, seat: message.seat, choice: message.choice }, conn);
      } else if (message.type === 'force' && Number.isInteger(message.seat) && this.allow(conn)) {
        this.edit(id, { type: 'force', id, seat: message.seat, choice: message.choice === 'open' ? 'open' : 'ai' }, conn);
      } else if (message.type === 'catchup') {
        this.ui.catchupRequest(id);
      } else if (message.type === 'act') {
        this.takeAct(id, message.act, conn);
      } else if (message.type === 'chat' && typeof message.text === 'string' && this.allow(conn, true)) {
        this.edit(id, { type: 'chat', id, text: message.text }, conn);
      } else if (message.type === 'loadout' && this.allow(conn)) {
        this.edit(id, { type: 'loadout', id, loadout: knownLoadout(message.loadout) }, conn);
      } else if (message.type === 'target' && typeof message.boss === 'string' && this.allow(conn)) {
        this.edit(id, { type: 'target', id, boss: knownBoss(message.boss) }, conn);
      } else if (message.type === 'unlocked' && this.allow(conn)) {
        this.edit(id, { type: 'unlocked', id, bosses: knownBosses(message.bosses) ?? [] }, conn);
      } else if ((message.type === 'ready' || message.type === 'unready') && this.allow(conn)) {
        this.edit(id, { type: message.type, id }, conn);
      }
    });
    conn.on('close', () => { clearTimeout(deadline); this.drop(id, conn); });
    conn.on('error', () => this.drop(id, conn));
  }

  // 每個訪客每秒最多改 10 次、說 3 句話，避免灌爆房主的廣播（聊天紀錄讓每次廣播更大，額度另計）。
  private allow(conn: DataConnection, chat = false) {
    const now = performance.now();
    const book = chat ? this.talks : this.edits;
    const recent = (book.get(conn) ?? []).filter(at => now - at < 1000);
    book.set(conn, recent);
    if (recent.length >= (chat ? 3 : 10)) {
      send(conn, { type: 'denied', message: '操作太快了，請稍後再試。' });
      return false;
    }
    recent.push(now);
    return true;
  }

  // 身分永遠取自連線本身，不採信訪客自己寫的編號。
  private edit(id: number, command: Command, conn?: DataConnection) {
    if (this.closed || !this.room) return;
    const result = apply(this.room, command);
    if (result.ok) this.publish();
    else if (conn) send(conn, { type: 'denied', message: result.message });
    else this.ui.notice(result.message);
  }

  /** 改 ID。房主直接生效，訪客由房主裁決。 */
  rename(name: string) {
    if (this.isHost()) this.edit(this.me, { type: 'rename', id: this.me, name });
    else if (this.ready) send(this.host, { type: 'rename', name });
    else this.want.name = name;
  }

  // 游標是暫時的位置，不進房間狀態：房主收到後直接轉給其他人。
  private relayCursor(id: number, x: unknown, y: unknown, on: unknown, from?: DataConnection) {
    if (this.closed) return;
    const hidden = x === null && y === null;
    const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (!hidden && !(ok(x) && ok(y))) return;
    if (from) {
      const now = performance.now();
      const recent = (this.moves.get(from) ?? []).filter(at => now - at < 1000);
      this.moves.set(from, recent);
      // 「離開畫面」的訊息比較重要，額度放寬，免得被丟掉後游標一直留在原地。
      if (recent.length >= (hidden ? cursorLimit * 2 : cursorLimit)) return;
      recent.push(now);
    }
    const sx = hidden ? null : Math.min(1, Math.max(0, x as number));
    const sy = hidden ? null : Math.min(1, Math.max(0, y as number));
    const lane = typeof on === 'number' && Number.isInteger(on) && on >= 0 && on < 4 ? on : undefined;
    for (const [other, conn] of this.guests) if (conn !== from) send(conn, { type: 'cursor', id, x: sx, y: sy, lane });
    if (from) this.ui.cursor(id, sx, sy, lane);
  }

  // 房主依到達順序處理訪客的戰鬥指令：先交給戰鬥裁決，成立才排進順序並廣播。
  private takeAct(id: number, act: unknown, from: DataConnection) {
    if (this.closed) return;
    // 不採用的指令一律回覆，訪客才能收回預演。
    const round = Number.isInteger((act as Act | null)?.round) ? (act as Act).round : undefined;
    // 暫停中（有人斷線或恢復倒數）不收指令，訪客的預演會收回。
    if (this.room?.phase !== 'started' || paused(this.room) || !validAct(act, true)) return void send(from, { type: 'refused', round });
    const now = performance.now();
    const recent = (this.acts.get(from) ?? []).filter(at => now - at < 1000);
    this.acts.set(from, recent);
    if (recent.length >= actLimit) return void send(from, { type: 'refused', round });
    recent.push(now);
    this.ui.act(id, { kind: act.kind, indices: act.indices.slice(), round: act.round }, 0);
  }

  /** 房主：討伐結束，帶全員回到房間（只清除準備狀態）。 */
  finishBattle() {
    if (this.isHost()) this.edit(this.me, { type: 'finish', id: this.me });
  }

  /** 房主：把目前這一波的戰況補給剛重連的人。 */
  sendCatchup(id: number, dump: unknown) {
    if (!this.closed && this.isHost()) send(this.guests.get(id), { type: 'catchup', dump });
  }

  /** 訪客：重連後向房主要目前這一波的戰況。 */
  requestCatchup() {
    if (!this.closed && !this.isHost() && this.ready) send(this.host, { type: 'catchup' });
  }

  /** 房主：戰鬥已裁決成立的指令，編上順序號後廣播給所有訪客。 */
  relayAct(id: number, act: Act) {
    if (this.closed || !this.isHost() || this.room?.phase !== 'started') return;
    const seq = ++this.order;
    for (const conn of this.guests.values()) send(conn, { type: 'act', id, seq, act });
  }

  /** 房主：把這一波的波初狀態廣播給所有訪客。 */
  relayWave(snapshot: unknown) {
    if (this.closed || !this.isHost() || this.room?.phase !== 'started') return;
    for (const conn of this.guests.values()) send(conn, { type: 'wave', snapshot });
  }

  /** 房主：戰鬥判定某位訪客的指令不成立，通知他收回預演。 */
  refuse(id: number, round?: number) {
    if (!this.closed && this.isHost()) send(this.guests.get(id), { type: 'refused', round });
  }

  /** 訪客：把自己的戰鬥指令交給房主排順序。 */
  sendAct(act: Act) {
    if (this.closed || this.isHost() || !this.ready || this.room?.phase !== 'started') return false;
    send(this.host, { type: 'act', act });
    return true;
  }

  /**
   * 回報自己的游標位置（畫面比例）。送出端自己限速，最後一個位置一定會送到。
   * 指著某一席的手牌列時帶上席位 lane，y 改成在那一列裡的比例：每個人的手牌列順序不同，不能只傳畫面高度。
   */
  moveCursor(x: number | null, y: number | null, lane?: number) {
    if (this.closed || !this.room || !(this.isHost() || this.ready)) return;
    this.cursorLatest = { x, y, lane };
    if (this.cursorTimer) return;
    const wait = Math.max(0, this.cursorSentAt + cursorGap - performance.now());
    this.cursorTimer = setTimeout(() => {
      this.cursorTimer = undefined;
      const latest = this.cursorLatest;
      if (this.closed || !latest) return;
      this.cursorSentAt = performance.now();
      if (this.isHost()) this.relayCursor(this.me, latest.x, latest.y, latest.lane);
      else send(this.host, { type: 'cursor', x: latest.x, y: latest.y, lane: latest.lane });
    }, wait);
  }

  /** 在房間聊天室說話。 */
  say(text: string) {
    if (this.closed) return false;
    if (this.isHost()) this.edit(this.me, { type: 'chat', id: this.me, text });
    else if (this.ready && this.host?.open) send(this.host, { type: 'chat', text });
    else return false;
    return true;
  }

  /** 為斷線的席位投票（等待、AI 代理、開放席位），隨時可改。 */
  vote(seat: number, choice: Choice) {
    if (this.isHost()) this.edit(this.me, { type: 'vote', id: this.me, seat, choice });
    else if (this.ready && this.host?.open) send(this.host, { type: 'vote', seat, choice });
  }

  /** 房主：不管別人怎麼選，直接讓斷線的席位由 AI 代理，或開放給新玩家。 */
  force(seat: number, choice: 'ai' | 'open') {
    if (this.isHost()) this.edit(this.me, { type: 'force', id: this.me, seat, choice });
    else if (this.ready && this.host?.open) send(this.host, { type: 'force', seat, choice });
  }

  /** 更換自己的英雄、武器與被動。 */
  setLoadout(loadout: Loadout) {
    if (this.isHost()) this.edit(this.me, { type: 'loadout', id: this.me, loadout });
    else if (this.ready) send(this.host, { type: 'loadout', loadout });
  }

  /** 房主選這次討伐的委託。 */
  setTarget(boss: string) {
    if (this.isHost()) this.edit(this.me, { type: 'target', id: this.me, boss });
  }

  /** 打贏後開放了新的首領：告訴房主，大家才選得到。 */
  tellUnlocked(bosses: string[]) {
    if (this.isHost()) this.edit(this.me, { type: 'unlocked', id: this.me, bosses });
    else if (this.ready) send(this.host, { type: 'unlocked', bosses });
  }

  /** 準備或取消準備。全員準備後房主開始倒數。 */
  setReady(on: boolean) {
    const type = on ? 'ready' : 'unready';
    if (this.isHost()) this.edit(this.me, { type, id: this.me });
    else if (this.ready) send(this.host, { type });
  }

  /** 改選顏色，被別人先選走時會收到提醒。 */
  pickColor(color: number) {
    if (this.isHost()) this.edit(this.me, { type: 'color', id: this.me, color });
    else if (this.ready) send(this.host, { type: 'color', color });
    else this.want.color = color;
  }

  private drop(id: number, conn: DataConnection) {
    if (this.closed || !id || this.guests.get(id) !== conn || !this.room) return;
    this.guests.delete(id);
    apply(this.room, { type: 'disconnect', id });
    conn.close();
    this.publish();
  }

  private publish() {
    this.runCountdown();
    const room = view(this.room!);
    // 先讓大家知道開戰了，再動自己的畫面：房主一進場就會送出波初狀態，不能比開戰的消息早到。
    for (const conn of this.guests.values()) send(conn, { type: 'state', room });
    this.ui.update(room, this.me);
    this.syncHeirs();
    this.syncLobby();
  }

  // 把接手所需的資料交給順位最前面的兩位；內容沒變就不重送。
  private syncHeirs() {
    const room = this.room;
    if (!room || room.phase !== 'started') return;
    const targets = heirs(room).slice(0, heirCount);
    for (const id of [...this.heirSent.keys()]) if (!targets.includes(id)) this.heirSent.delete(id);
    if (!targets.length) return;
    const pkg: Heir = { room: { ...room, attempts: {} }, token: this.token };
    const digest = JSON.stringify(pkg);
    for (const id of targets) {
      const conn = this.guests.get(id);
      const sent = this.heirSent.get(id);
      if (!conn?.open || sent?.conn === conn && sent.digest === digest) continue;
      this.heirSent.set(id, { conn, digest });
      send(conn, { type: 'heir', pkg });
    }
  }

  // 倒數由房主計時，每秒推進一格；倒數被取消或結束就停。
  private runCountdown() {
    // 開局倒數與暫停後的恢復倒數都由房主每秒推進一格。
    const counting = this.room?.phase === 'countdown' || this.room?.phase === 'started' && this.room.resume > 0;
    if (counting && !this.countdown) {
      this.countdown = setInterval(() => {
        if (this.room?.phase === 'countdown' || this.room?.phase === 'started' && this.room.resume > 0) this.edit(0, { type: 'tick', seed: crypto.getRandomValues(new Uint32Array(1))[0] });
      }, 1000);
    } else if (!counting && this.countdown) {
      clearInterval(this.countdown);
      this.countdown = undefined;
    }
  }

  private listing(seq: number): Listing {
    const room = this.room!;
    // 戰鬥中有開放席位的房間會出現在公開大廳，新玩家免密碼接手；沒有就只對持憑證的原玩家顯示。
    const open = room.phase === 'started' ? room.members.filter(m => m.open).length : 0;
    return {
      id: room.code, token: this.token, seq, peer: this.peerId, name: room.name, ...(this.previous ? { previous: this.previous } : {}),
      occupied: room.members.length - open, capacity: room.capacity, locked: open === 0 && room.password !== '',
      // 滿員與倒數中的房間不再出現在大廳；開始後算進行中。
      status: room.phase === 'started' ? (open > 0 ? 'replacement' : 'playing')
        : room.phase === 'countdown' || room.members.length >= room.capacity ? 'hidden' : 'waiting',
    };
  }

  // 內容沒變時，只在快過期前補一次心跳。
  private announce(force = false) {
    const room = this.room!;
    const key = room.members.length + '/' + room.capacity + room.phase + room.members.filter(m => m.open).length;
    const now = Date.now();
    if (!force && key === this.announcedKey && now - this.announcedAt < lobbyRefresh) return;
    this.announcedKey = key;
    this.announcedAt = now;
    const seq = ++this.seq;
    if (this.claim) this.claim.seq = seq;
    return writeRoom(this.listing(seq));
  }

  private syncLobby() {
    if (this.closed || !this.room || !this.isHost()) return;
    this.announce()?.catch(error => {
      // 大廳說更新權杖已換人：有人接手了房主（例如繼承人誤判我斷線）。這裡不再是房主，改用憑證回到新房主那邊。
      if ((error as { status?: number }).status === 403) return this.superseded();
      this.announcedAt -= lobbyRefresh - 5_000;
    });
  }

  // ── 訪客 ──
  private connect(hostPeer: string, profile: Profile) {
    const conn = this.host = this.peer!.connect(hostPeer, { reliable: true });
    this.seen.set(conn, performance.now());
    conn.on('open', () => send(conn, { type: 'hello', version: this.version, profile, password: this.password, client: clientId(),
      credential: this.credential || undefined }));
    conn.on('data', data => {
      const message = data as ToGuest;
      if (this.closed || !message) return;
      this.seen.set(conn, performance.now());
      if (message.type === 'reject') this.fail(message.message);
      else if (message.type === 'welcome') {
        clearTimeout(this.wait);
        this.ready = true;
        this.me = message.id;
        if (typeof message.credential === 'string') this.ui.seat(message.credential, '');
        if (this.want.name !== undefined) send(conn, { type: 'rename', name: this.want.name });
        if (this.want.color !== undefined) send(conn, { type: 'color', color: this.want.color });
        this.want = {};
      } else if (message.type === 'state') {
        const room = knownRoom(message.room);
        if (!room) return;
        this.room = room;
        this.ui.update(room, this.me);
      } else if (message.type === 'denied') this.ui.notice(message.message);
      else if (message.type === 'cursor') this.ui.cursor(message.id, message.x, message.y, message.lane ?? undefined); // 傳輸層會把 undefined 變成 null
      else if (message.type === 'act' && validAct(message.act, false) && Number.isInteger(message.seq)) {
        this.ui.act(message.id, message.act, message.seq);
      } else if (message.type === 'refused') this.ui.refused(Number.isInteger(message.round) ? message.round : undefined);
      else if (message.type === 'catchup' && message.dump && typeof message.dump === 'object'
        && JSON.stringify(message.dump).length <= 400_000) this.ui.catchup(message.dump);
      else if (message.type === 'wave' && message.snapshot && typeof message.snapshot === 'object'
        && JSON.stringify(message.snapshot).length <= 200_000) this.ui.wave(message.snapshot);
      else if (message.type === 'heir' && message.pkg && typeof message.pkg === 'object' && Array.isArray(message.pkg.room?.members)
        && typeof message.pkg.token === 'string' && JSON.stringify(message.pkg).length <= 400_000) {
        const room = knownRoom(message.pkg.room);
        if (room) this.heir = { room, token: message.pkg.token };
      }
      else if (message.type === 'bye') this.fail('房主已離開，房間已解散。');
    });
    conn.on('close', () => this.hostGone('與房主的連線中斷，房間已解散。'));
    conn.on('error', () => this.fail(describeError('webrtc')));
  }

  // ── 共通 ──
  private heartbeat() {
    if (this.closed) return;
    const stale = (conn: DataConnection) => performance.now() - (this.seen.get(conn) ?? 0) > staleAfter;
    if (this.isHost()) {
      this.syncLobby();
      for (const [id, conn] of this.guests) {
        if (stale(conn)) this.drop(id, conn);
        else send(conn, { type: 'ping' });
      }
    } else if (this.host && this.room) {
      if (stale(this.host)) this.hostGone('與房主的連線中斷，房間已解散。');
      else send(this.host, { type: 'ping' });
    }
  }

  private superseded() {
    if (this.closed || !this.room || !this.ui.lost || this.room.phase !== 'started') return;
    const info = { room: view(this.room), me: this.me };
    this.shutdown();
    this.ui.lost(info);
  }

  // 戰鬥進行中房主不見了：交給頁面做房主轉移；其他情況照舊視為房間解散。
  private hostGone(reason: string) {
    if (this.closed) return;
    const room = this.room;
    if (!room || !this.ready || room.phase !== 'started' || !this.ui.lost) return this.fail(room ? reason : '無法與房主建立連線。');
    const info = { room, me: this.me, heir: this.heir };
    this.shutdown();
    this.ui.lost(info);
  }

  private fail(reason: string, taken = false) {
    if (this.closed) return;
    this.shutdown();
    this.ui.failed(reason, taken);
  }

  /** 退出房間或關閉頁面。房主離開時房間解散。 */
  leave() { this.shutdown(); }

  private shutdown() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.wait);
    clearInterval(this.pulse);
    clearInterval(this.countdown);
    clearTimeout(this.cursorTimer);
    this.cursorTimer = undefined;
    // 戰鬥中還有人在線時，房主離開不是解散：房間交給下一位，大廳登記留給他接手，所以不寫關閉也不通知解散。
    const handover = this.room?.phase === 'started' && !this.room.closed && heirs(this.room).length > 0;
    // 接手還沒登記成功（previous 還在）就失敗，房間仍屬於舊房主那條線，不能寫關閉。
    if (this.isHost() && this.seq && !handover && !this.previous) {
      writeRoom({ ...this.listing(++this.seq), status: 'closed' }, true).catch(() => {});
      for (const conn of this.guests.values()) send(conn, { type: 'bye' });
    }
    send(this.host, { type: 'bye' });
    setTimeout(() => this.peer?.destroy(), 150);
  }
}
