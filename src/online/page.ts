import './room-page.css';
import { listRooms, lobbyAvailable, type Reconnect, type RoomEntry } from './directory';
import type { Arena, OpenArena, Order, Player, Report, SeatTrip } from './arena';
import { clampName, clampText, colorNames, displayNames, randomName, seatTags } from './identity';
import { RoomLink, type Act, type Heir } from './net';
import { heirs, paused, type Room } from './room';
import { commissions } from '../hunt/commissions';
import { openProgress, type HuntRecord } from '../hunt/progress';
import { recordHunt, startHunt } from '../hunt/records';
import { frameArena } from './frame';
import { describeBoss, describeLoadout, loadKit, type Choice } from './kit';
import type { Loadout } from './room';
import { beep, unlockAudio } from './sound';
import { limitInput, shieldTyping } from './typing';

// 離線單檔版：舊的戰鬥畫面內嵌在檔案裡，用 iframe 開。
const embeddedBattle = document.getElementById('embeddedBattle');
const offline = !!embeddedBattle;
// 網站用新的戰鬥畫面。單檔建置的根目錄是「/」、模式是 production，這個條件會在建置時算掉，遊戲的程式和素材不會被包進單檔。
const modern = import.meta.env.MODE === 'development' || import.meta.env.BASE_URL === './';
document.documentElement.classList.add('lobby', modern ? 'modern' : 'old');
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let link: RoomLink | undefined;
let refreshing = 0;
let current: { room: Room; me: number } | undefined;

// ── 本機記住的 ID 與顏色 ──
const storeKey = 'starshore-online-profile';
type Mine = { name: string; color: number };
function loadMine(): Mine {
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) ?? 'null');
    const name = typeof saved?.name === 'string' ? clampName(saved.name) : '';
    if (name && Number.isInteger(saved.color) && saved.color >= 0 && saved.color < colorNames.length) {
      return { name, color: saved.color };
    }
  } catch { /* 沒有可用的紀錄就當作第一次進來 */ }
  // 第一次進來：隨機動物名與顏色，讓玩家不必先想名字。
  const fresh = { name: randomName(), color: Math.floor(Math.random() * colorNames.length) };
  saveMine(fresh);
  return fresh;
}
function saveMine(mine: Mine) {
  try { localStorage.setItem(storeKey, JSON.stringify(mine)); } catch { /* 無法儲存就只用這一次 */ }
}
const mine = loadMine();
// 房內更換的配裝只在這次房間有效，不會寫回存檔；每次回到大廳都重新讀存檔。
let pick: Loadout;
let boss = '';

function alertText(text: string) {
  $('alert').textContent = text;
  $('alert').hidden = text === '';
}

// ── 顏色 ──
const swatches = colorNames.map((name, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'swatch c' + index;
  button.setAttribute('aria-label', name);
  button.append(Object.assign(document.createElement('span'), { className: 'ban', ariaHidden: 'true' }));
  button.addEventListener('click', () => {
    // 在房間裡要等房主確認才算數；還沒進房就直接記下。
    if (link) link.pickColor(index);
    else {
      mine.color = index;
      saveMine(mine);
      paintColors();
    }
  });
  return button;
});
$('colors').append(...swatches);

function paintColors() {
  const others = new Set(current?.room.members.filter(m => m.id !== current!.me).map(m => m.color));
  const chosen = current?.room.members.find(m => m.id === current!.me)?.color ?? mine.color;
  swatches.forEach((button, index) => {
    const banned = others.has(index);
    button.disabled = banned || (current !== undefined && current.room.phase !== 'room');
    button.classList.toggle('banned', banned);
    button.setAttribute('aria-pressed', String(index === chosen));
    button.title = colorNames[index] + (banned ? '（已有人選了）' : '');
  });
}

// ── ID ──
const field = $<HTMLInputElement>('player');
field.value = mine.name;
// 輸入法選字期間不動文字，選字完成後才套用長度限制。
const composingName = limitInput(field, clampName, name => {
  if (!name) return;
  mine.name = name;
  saveMine(mine);
  link?.rename(name);
});
field.addEventListener('change', () => { if (!composingName() && !clampName(field.value)) field.value = mine.name; });

// ── 聊天室 ──
const chatInput = $<HTMLInputElement>('chatText');
limitInput(chatInput, clampText);
$('chatForm').addEventListener('submit', event => {
  event.preventDefault();
  const text = clampText(chatInput.value);
  if (!text) return;
  // 沒送出去（還沒進房、連線中斷）就保留輸入，不讓打好的字消失。
  if (link?.say(text)) chatInput.value = '';
  else alertText('目前無法送出訊息。');
});
// 戰鬥中聊天預設摺疊成小圖示；摺疊時收到別人的新訊息，圖示閃一下。
let chatOpen = false;
let chatSeen = { length: 0, key: '' };
function paintChatMode() {
  // 新畫面在轉移房主時停在原地，聊天照戰鬥中的樣子。
  const fighting = !!battle || modern && !!transfer;
  const folded = fighting && !chatOpen;
  const box = $('chat');
  box.hidden = !current;
  box.dataset.mode = fighting ? 'battle' : 'room';
  box.dataset.open = String(!folded);
  $('chatPanel').hidden = folded;
  $('chatToggle').hidden = !fighting;
  // 新畫面平常從戰鬥選單退出；轉移房主時戰鬥停住了，才需要這一顆。
  $('exitBattle').hidden = !fighting || modern && !transfer;
  $('chatToggle').setAttribute('aria-expanded', String(!folded));
  $('chatToggle').setAttribute('aria-label', folded ? '展開聊天室' : '收合聊天室');
  if (!folded) $('chatToggle').classList.remove('flash');
}
function noticeChat(room: Room, me: number) {
  const last = room.chat.at(-1);
  const key = last ? last.from + '\n' + last.text : '';
  const fresh = !!last && last.from !== me
    && (room.chat.length > chatSeen.length || room.chat.length === chatSeen.length && key !== chatSeen.key);
  chatSeen = { length: room.chat.length, key };
  if (fresh && battle && !chatOpen) {
    // 先移除再重新加上，動畫跑完後的下一則新訊息才會再閃一次。
    const icon = $('chatToggle');
    icon.classList.remove('flash');
    void icon.offsetWidth;
    icon.classList.add('flash');
  }
}
$('chatToggle').addEventListener('click', () => {
  chatOpen = !chatOpen;
  paintChatMode();
  // 收合後把鍵盤焦點還給戰鬥畫面，快捷鍵才繼續有效。
  if (chatOpen) $<HTMLInputElement>('chatText').focus();
  else battle?.arena?.focus();
});
// 戰鬥中在聊天按 Esc 是收起聊天，不是打開選單。要比下面的 shieldTyping 先掛上。
addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !battle || !chatOpen || !$('chat').contains(event.target as Node)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  $('chatToggle').click();
}, true);
let chatSignature = '';
function paintChat(room: Room) {
  const log = $('chatLog');
  // 內容沒變就不重畫，倒數期間才不會每秒取消選取或打斷捲動。
  const signature = JSON.stringify([room.chat, displayNames(room.members).map(row => row.suffix)]);
  if (signature === chatSignature) return;
  chatSignature = signature;
  const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  const suffix = new Map(displayNames(room.members).map(row => [row.id, row.suffix]));
  log.replaceChildren(...room.chat.map(line => {
    const item = document.createElement('li');
    const dot = Object.assign(document.createElement('i'), { className: 'dot c' + line.color });
    const who = Object.assign(document.createElement('b'), { textContent: line.name });
    const twin = suffix.get(line.from);
    item.append(dot, who);
    if (twin) item.append(Object.assign(document.createElement('small'), { className: 'twin', textContent: twin }));
    item.append(Object.assign(document.createElement('span'), { textContent: line.text }));
    return item;
  }));
  if (stuck) log.scrollTop = log.scrollHeight;
}

// ── 其他玩家的游標 ──
const cursorLayer = $('cursors');
const cursors = new Map<number, HTMLElement>();
function showCursor(id: number, x: number | null, y: number | null) {
  const member = current?.room.members.find(m => m.id === id);
  if (!current || !member || id === current.me) return;
  let item = cursors.get(id);
  // 戰鬥中看不到隊友的牌，游標沒有意義，改由頭像顯示「正在選牌」。
  if (battle) x = y = null;
  if (x === null || y === null) {
    if (item) item.hidden = true;
    return;
  }
  if (!item) {
    item = document.createElement('div');
    item.className = 'cursor';
    item.append(Object.assign(document.createElement('i'), { className: 'arrow' }), document.createElement('span'));
    item.dataset.moves = '0';
    cursors.set(id, item);
    cursorLayer.append(item);
    syncCursors(current.room);
  }
  item.hidden = false;
  item.style.left = x * 100 + '%';
  item.style.top = y * 100 + '%';
  item.dataset.moves = String(Number(item.dataset.moves) + 1);
}
// 名字與顏色跟著房間狀態更新；離開的人游標消失。
function syncCursors(room: Room) {
  const names = new Map(displayNames(room.members).map(row => [row.id, row.name]));
  for (const [id, item] of cursors) {
    const member = room.members.find(m => m.id === id);
    if (!member) {
      item.remove();
      cursors.delete(id);
      continue;
    }
    if (member.away) item.hidden = true;
    item.querySelector('.arrow')!.className = 'arrow c' + member.color;
    item.querySelector('span')!.textContent = names.get(id) ?? member.name;
  }
}
function clearCursors() {
  for (const item of cursors.values()) item.remove();
  cursors.clear();
}
// 位置用畫面比例表示，不同大小的視窗看到的相對位置一致。
addEventListener('pointermove', event => {
  if (current && !battle) link?.moveCursor(event.clientX / innerWidth, event.clientY / innerHeight);
});
document.documentElement.addEventListener('pointerleave', () => { if (current) link?.moveCursor(null, null); });

// ── 配裝與委託 ──
function fill(select: HTMLSelectElement, choices: Choice[], value: string | null, none?: string) {
  const options = choices.map(c => new Option(c.name, c.id, false, c.id === value));
  if (none !== undefined) options.unshift(new Option(none, '', false, !value));
  select.replaceChildren(...options);
  // 存檔裡的選擇不在清單內時，維持第一個選項，避免送出自己沒有的東西。
  if (value && !choices.some(c => c.id === value)) select.selectedIndex = 0;
}
const heroSelect = $<HTMLSelectElement>('hero'), weaponSelect = $<HTMLSelectElement>('weapon');
const passiveSelect = $<HTMLSelectElement>('passive'), bossSelect = $<HTMLSelectElement>('boss');
function readSave() {
  const kit = loadKit();
  boss = kit.bosses.some(c => c.id === kit.target) ? kit.target : kit.bosses[0]?.id ?? '';
  fill(heroSelect, kit.heroes, kit.loadout.hero);
  fill(weaponSelect, kit.weapons, kit.loadout.weapon);
  fill(passiveSelect, kit.passives, kit.loadout.passive, '未裝備');
  fill(bossSelect, kit.bosses, boss);
  pick = { hero: heroSelect.value, weapon: weaponSelect.value, passive: passiveSelect.value || null };
}
readSave();
for (const select of [heroSelect, weaponSelect, passiveSelect]) {
  select.addEventListener('change', () => {
    pick = { hero: heroSelect.value, weapon: weaponSelect.value, passive: passiveSelect.value || null };
    link?.setLoadout(pick);
  });
}
bossSelect.addEventListener('change', () => { boss = bossSelect.value; link?.setTarget(boss); });

// ── 畫面切換 ──
// 回到大廳；沒有原因就是自己退出。
function showLobby(reason = '') {
  link = undefined;
  current = undefined;
  if (transfer) { clearTimeout(transfer.timer); transfer = undefined; }
  closeArena();
  $('pause').hidden = true;
  pausedNow = false;
  votesSignature = '';
  proxySignature = '';
  $('proxyNote').hidden = true;
  lastResume = 0;
  clearCursors();
  chatSignature = '';
  chatOpen = false;
  chatSeen = { length: 0, key: '' };
  paintChatMode();
  pendingCopy = undefined;
  $('inside').hidden = true;
  $('lobby').hidden = false;
  $<HTMLButtonElement>('open').disabled = false;
  $('player').removeAttribute('disabled');
  readSave();
  alertText(reason);
  paintColors();
  if (lobbyAvailable) void refresh();
}

// ── 密碼 ──
const passwordPattern = /^[A-Za-z0-9]{4}$/;
const copy = (text: string) => navigator.clipboard?.writeText(text).then(() => true, () => false) ?? Promise.resolve(false);
let revealed = false;
let pendingCopy: Promise<boolean> | undefined;
async function copyPassword(text: string) {
  $('copied').textContent = (await copy(text)) ? '已複製密碼' : '無法自動複製，請手動記下密碼';
}
function paintPassword(password: string) {
  $('passwordBox').hidden = password === '';
  $('password').textContent = revealed ? password : '＊＊＊＊';
  $('eye').setAttribute('aria-pressed', String(revealed));
  $('eye').setAttribute('aria-label', revealed ? '隱藏密碼' : '顯示密碼');
}
$('eye').addEventListener('click', () => {
  revealed = !revealed;
  if (current) paintPassword(current.room.password);
});
$('password').addEventListener('click', () => { if (current) void copyPassword(current.room.password); });

// ── 戰鬥 ──
// 戰鬥畫面自己算規則、自己演，這一頁只負責在它與房間之間傳指令（arena.ts）。
type Hunt = { boss: string; code: string; seed: number; trip: SeatTrip };

// ── 重連憑證 ──
// 只存在這個瀏覽器，以房間為單位；席位被別人接手或房間結束後作廢。討伐收穫的進度一併記著，
// 重連回來才不會把已經領過的素材再領一次。
const seatPrefix = 'starshore-online-seat:';
type Seat = { credential: string; trip: SeatTrip | null; /** trip 是哪一場的。房間可以連打好幾場。 */ seed: number; at: number };
function loadSeat(code: string): Seat | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(seatPrefix + code) ?? 'null');
    if (value && typeof value.credential === 'string' && value.credential) {
      const { trip } = value, known = trip && typeof trip.id === 'string' && trip.id && Number.isInteger(trip.paid);
      return { credential: value.credential, trip: known ? { id: trip.id, paid: trip.paid, won: trip.won === true, skip: trip.skip === true } : null, seed: Number(value.seed), at: Number(value.at) || 0 };
    }
  } catch { /* 讀不到就當作沒有憑證 */ }
  return undefined;
}
function saveSeat(code: string, seat: Seat) {
  try { localStorage.setItem(seatPrefix + code, JSON.stringify(seat)); } catch { /* 存不了就只有這一次連線有效 */ }
}
function forgetSeat(code: string) {
  try { localStorage.removeItem(seatPrefix + code); } catch { /* 沒有可清的 */ }
}
function heldSeats(): string[] {
  const found: [string, number][] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? '';
      if (!key.startsWith(seatPrefix)) continue;
      const seat = loadSeat(key.slice(seatPrefix.length));
      if (seat) found.push([key.slice(seatPrefix.length), seat.at]);
    }
  } catch { /* 沒有可讀的 */ }
  return found.sort((a, b) => b[1] - a[1]).slice(0, 10).map(([code]) => code);
}
// 正在加入的房間；重連時要記得是回來接席位，不是新加入。
let joining = '';
let rejoining = false;
// 接手別人開放的席位：像新加入一樣領自己的討伐進度，但戰況要從房主那裡補。
let takingOver = false;
type Fight = {
  /** 戰鬥畫面。還在下載時沒有，先到的訊息壓在 backlog。 */
  arena?: Arena; seats: number[]; host: boolean; backlog: Order[];
  hunt: Hunt;
  // 討伐已經打完（獲勝或有人倒下），並且這個畫面把最後的結果交給房間頁了。
  over: boolean;
  // 房主已經帶大家回房間，正在等自己的結算寫完。
  leaving?: ReturnType<typeof setTimeout>;
  /** 重連的人在收到房主補的戰況之前，先到的指令都已包含在裡面，要丟掉。 */
  catching?: boolean;
};
let battle: Fight | undefined;
// 送給戰鬥畫面；它還在載入時先壓著。
function post(order: Order) {
  if (!battle) return;
  if (battle.arena) battle.arena.post(order);
  else battle.backlog.push(order);
}
/** 現在畫面上的戰場。轉移房主時先停在原地，等新的一場接上。 */
let shown: Arena | undefined;
let ground: Promise<OpenArena> | undefined;
/** 進房就先在背景下載戰鬥畫面，開戰時不用等。失敗的話下一次再試。 */
function openField(): Promise<OpenArena> {
  if (!modern) return Promise.resolve(frameArena($('battle'), embeddedBattle));
  return ground ??= import('../game/online/field').then(({ mountField }) => mountField($('battle'), ['chat', 'pause', 'proxyNote', 'transferNote'].map($)))
    .catch(error => { ground = undefined; throw error; });
}
/** 收掉戰場，回到房間或大廳的版面。 */
function closeArena() {
  if (battle) { clearTimeout(battle.leaving); battle = undefined; }
  shown?.close(false);
  shown = undefined;
  $('battle').hidden = true;
  delete $('battle').dataset.wave;
  $('app').hidden = false;
  document.documentElement.classList.add('lobby');
}

/** 每一席現在是誰。 */
const playersOf = (room: Room): Player[] => seatTags(room.members).map((tag, seat) => ({ ...tag, away: room.members[seat]!.away }));
// 席位中途斷線、換人接手或改由 AI 代理時，戰鬥畫面上的隊友跟著換。
let seatsSignature = '';
function syncSeats(room: Room) {
  if (!battle || room.phase !== 'started') return;
  const seats = playersOf(room);
  if (JSON.stringify(seats) === seatsSignature) return;
  seatsSignature = JSON.stringify(seats);
  post({ type: 'online-seats', seats });
}

function startBattle(room: Room, me: number) {
  if (battle) return;
  const seats = room.members.map(m => m.id);
  const host = me === room.host;
  const returning = rejoining;
  const taking = takingOver;
  const moved = transfer;
  transfer = undefined;
  rejoining = false;
  takingOver = false;
  // 房主轉移後，新房主自己從最近一波的波初狀態開始；沒有波初狀態（還沒開打）就從頭開始。
  const snapshot = moved?.wave ? JSON.parse(moved.wave) : undefined;
  // 房主轉移後的新房主只在手上有波初狀態時才還原，否則從頭開始；其他人向新房主要戰況。
  const restoring = moved && host ? !!snapshot : returning || taking;
  // 重連和接手房主沿用原本那一場的行程，同一場的收穫才不會再領一次。
  const held = returning ? loadSeat(room.code) : undefined, saved = held?.seed === room.seed ? held.trip : null;
  const hunt: Hunt = { boss: room.target, code: room.code, seed: room.seed, trip: saved ?? newTrip() };
  if (!saved) {
    // 舊畫面的收穫由這一頁記進舊存檔；新畫面自己記進新存檔。
    if (!modern) writeHunt(hunt, record => { Object.assign(hunt.trip, startHunt(record)); });
    keepTrip(hunt);
  }
  // 訪客向房主要戰況；房主轉移後的新房主則用自己手上最近一波的波初狀態，本波進度作廢。
  if (restoring && !host) link?.requestCatchup();
  // 房間裡的游標停在開戰那一刻，不帶進戰鬥。
  clearCursors();
  const mine: Fight = { seats, host, backlog: [], hunt, over: false, catching: restoring && !host };
  battle = mine;
  if (moved && host && snapshot) post({ type: 'online-restore', dump: { snapshot, round: 1, log: [] } });
  if (moved) noteTransfer(moved.room, room);
  const players = playersOf(room);
  seatsSignature = JSON.stringify(players);
  $('app').hidden = true;
  $('battle').hidden = false;
  document.documentElement.classList.remove('lobby');
  chatOpen = false;
  paintChatMode();
  const plan = { boss: room.target, seed: room.seed, seats: room.members.map(m => m.loadout), players, me: seats.indexOf(me), host, restoring: !!restoring, fresh: !saved, trip: hunt.trip };
  openField().then(open => {
    if (battle !== mine) return;
    mine.arena = shown = open(plan, message => {
      // 轉移房主時停在原地的畫面，也能從選單退出。
      if (message.type === 'online-leave' && transfer) { exitBattle(); return true; }
      return battle === mine && hear(message);
    });
    for (const order of mine.backlog.splice(0)) mine.arena.post(order);
  }).catch(error => {
    if (battle !== mine) return;
    console.error(error);
    // 席位和憑證都留著，回大廳可以再連一次。
    link?.leave();
    showLobby(error?.constructor?.name === 'FieldProblem' ? error.message : '戰鬥畫面沒有載入成功，請檢查網路後從大廳重新連線。');
  });
}
const newTrip = (): SeatTrip => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), paid: 0, won: false, skip: false });

// 把這一場的行程記在憑證旁邊，重連回來才接得上。
function keepTrip(hunt: Hunt) {
  const seat = loadSeat(hunt.code);
  if (seat) saveSeat(hunt.code, { ...seat, trip: hunt.trip, seed: hunt.seed });
}

// 存檔狀態沿用單機的說法：寫不進去時這一場的收穫只在本次有效。
function showSaved(lasting: boolean) {
  const note = $('saveState');
  note.hidden = false;
  note.textContent = lasting ? '本機共用存檔' : '無法存檔，僅本次有效';
  note.classList.toggle('error', !lasting);
}

// 每次寫入都重新讀存檔再寫回，免得蓋掉同一台機器上其他分頁在這段時間做的變更。
function writeHunt(hunt: Hunt, change: (record: HuntRecord) => void) {
  const progress = openProgress(commissions.ids);
  const record = (progress.save as unknown as Record<string, HuntRecord | undefined>)[hunt.boss];
  if (!record) return;
  change(record);
  showSaved(progress.persist());
}

// 戰鬥畫面回報這一場的進度（素材、通關、紀錄）；格式與單機相同。
function takeProgress(m: Record<string, unknown>) {
  if (!battle || m.boss !== battle.hunt.boss) return;
  const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
  if (!whole(m.paid) || m.paid > 3 || !whole(m.peak) || !whole(m.wave)) return;
  const { paid, peak, wave } = m;
  writeHunt(battle.hunt, record => {
    recordHunt(record, battle!.hunt.trip, { paid, won: !!m.won, skip: !!m.skip, wave, peak, flawless: !!m.flawless });
  });
  keepTrip(battle.hunt);
}

// ── 暫停 ──
// 有人斷線或補齊後的恢復倒數：畫面蓋上遮罩並通知戰鬥畫面停止收操作；倒數用嘟聲提示。
let pausedNow = false;
let lastResume = 0;
let votesSignature = '';
let proxySignature = '';
function paintPause(room: Room, me: number) {
  const stopped = !!battle && paused(room);
  const away = room.members.filter(m => m.away && !m.proxy);
  const proxied = room.members.filter(m => m.away && m.proxy);
  const names = new Map(displayNames(room.members).map(row => [row.id, row.name]));
  $('pause').hidden = !stopped;
  if (stopped) {
    $('pauseText').textContent = away.length
      ? away.map(m => names.get(m.id) ?? m.name).join('、') + ' 斷線了，戰鬥暫停，等待重連…'
      : '大家都回來了，準備繼續';
    $('pauseCount').textContent = room.resume > 0 ? String(room.resume) : '';
  }
  paintVotes(room, me, stopped ? away : [], names);
  // 被 AI 代理的席位不擋戰鬥，只留一行提醒。
  $('proxyNote').hidden = !battle || proxied.length === 0;
  $('proxyNote').textContent = proxied.map(m => names.get(m.id) ?? m.name).join('、') + ' 由 AI 代理中，可隨時用憑證回來接手';
  // 房主的戰鬥畫面負責替被代理的席位出招。
  const seats = battle ? proxied.map(m => battle!.seats.indexOf(m.id)).filter(i => i >= 0) : [];
  if (battle?.host && JSON.stringify(seats) !== proxySignature) {
    proxySignature = JSON.stringify(seats);
    post({ type: 'online-proxy', seats });
  }
  if (room.resume > 0 && room.resume !== lastResume) beep(660);
  if (lastResume > 0 && room.resume === 0 && !away.length && !!battle) beep(990, 260);
  lastResume = room.resume;
  if (stopped !== pausedNow) {
    pausedNow = stopped;
    post({ type: 'online-pause', on: stopped });
  }
}

// ── 房主轉移 ──
// 戰鬥中房主不見了：順位前兩名帶著房主交給他們的房間資料接手，其他人用重連憑證自動連到新房主。
// 每個人的戰鬥畫面都關掉重開，從最近一波的波初狀態接上（本波進度作廢）。
type Transfer = {
  room: Room; me: number; heir?: Heir; code: string; at: number; wave?: string;
  hosting: boolean; lostRace: boolean; timer?: ReturnType<typeof setTimeout>;
};
let transfer: Transfer | undefined;
const transferSeconds = 45;
// 順位第二的人先等房主第一順位 8 秒，沒接手才換他。
const heirPatience = 8000;
function startTransfer(info: { room: Room; me: number; heir?: Heir }) {
  const code = info.room.code;
  if (!loadSeat(code)) { showLobby('與房主的連線中斷，房間已解散。'); return; }
  // 討伐已經打完（獎勵早在結算時寫進各自的存檔）：房主走了就不再重打，直接收場。
  if (battle?.over) {
    endBattle();
    forgetSeat(code);
    showLobby('房主離開了，房間已解散。這場討伐的獎勵已存入你的存檔。');
    return;
  }
  const wave = $('battle').dataset.wave;
  if (battle) {
    clearTimeout(battle.leaving);
    battle = undefined;
    shown?.close(true);
    delete $('battle').dataset.wave;
    if (!modern) closeArena();
  }
  clearCursors();
  chatOpen = false;
  paintChatMode();
  votesSignature = '';
  proxySignature = '';
  $('proxyNote').hidden = true;
  $('votes').replaceChildren();
  pausedNow = false;
  $('pauseText').textContent = '房主斷線了，正在轉移房主…';
  $('pauseCount').textContent = '';
  $('pause').hidden = false;
  transfer = { room: info.room, me: info.me, heir: info.heir, code, at: Date.now(), wave, hosting: false, lostRace: false };
  paintChatMode();
  tryTransfer();
}
function tryTransfer() {
  const t = transfer;
  if (!t) return;
  const elapsed = Date.now() - t.at;
  const seat = loadSeat(t.code);
  if (elapsed > transferSeconds * 1000 || !seat) {
    transfer = undefined;
    showLobby('房主轉移沒有成功。可以稍後從大廳用「等待重連」回來。');
    return;
  }
  const rank = heirs(t.room).indexOf(t.me);
  joining = t.code;
  rejoining = true;
  takingOver = false;
  if (t.heir && rank >= 0 && rank < 2 && !t.lostRace && elapsed >= rank * heirPatience) {
    t.hosting = true;
    begin().resume(t.heir, t.me);
  } else void begin().join(profile(), t.code, '', seat.credential);
}
// 說明發生了什麼事：原房主、新房主，以及這一波回到開頭。
let noteTimer: ReturnType<typeof setTimeout> | undefined;
function noteTransfer(before: Room, now: Room) {
  const name = (room: Room, id: number) => room.members.find(m => m.id === id)?.name ?? '房主';
  const note = $('transferNote');
  note.textContent = `房主 ${name(before, before.host)} 斷線了，由 ${name(now, now.host)} 接手房主。這一波的進度作廢，回到本波開頭。`;
  note.hidden = false;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { note.hidden = true; }, 9000);
}

// 每個斷線的席位各自一份投票：在線的人選等待或 AI 代理，房主另有強制。
function paintVotes(room: Room, me: number, away: Room['members'], names: Map<number, string>) {
  const voters = room.members.filter(m => !m.away);
  const mine = (seat: number) => room.votes[seat]?.[me] ?? 'wait';
  const count = (seat: number, choice: string) => voters.filter(v => room.votes[seat]?.[v.id] === choice).length;
  const signature = JSON.stringify([away.map(m => [m.id, m.open, mine(m.id), count(m.id, 'ai'), count(m.id, 'open')]), voters.length, me === room.host]);
  if (signature === votesSignature) return;
  votesSignature = signature;
  $('votes').replaceChildren(...away.map(seat => {
    const item = document.createElement('li');
    const label = names.get(seat.id) ?? seat.name;
    const who = Object.assign(document.createElement('span'), { className: 'who', textContent: label });
    item.append(who);
    if (seat.open) {
      // 已開放：不能再選，等新玩家接手（原玩家仍可用憑證回來）。
      item.append(Object.assign(document.createElement('span'), { className: 'tally', textContent: '已開放，等待新玩家加入' }));
      return item;
    }
    const tally = Object.assign(document.createElement('span'), { className: 'tally',
      textContent: `AI 代理 ${count(seat.id, 'ai')}／${voters.length} 人、開放席位 ${count(seat.id, 'open')}／${voters.length} 人；要全部在線的人選同一項才成立` });
    const row = Object.assign(document.createElement('span'), { className: 'choices' });
    for (const [choice, text] of [['wait', '等待'], ['ai', 'AI 代理'], ['open', '開放席位']] as const) {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: text, className: 'plate' });
      button.setAttribute('aria-pressed', String(mine(seat.id) === choice));
      button.setAttribute('aria-label', `${text}（${label}）`);
      button.addEventListener('click', () => link?.vote(seat.id, choice));
      row.append(button);
    }
    if (me === room.host) {
      for (const [choice, text] of [['ai', '強制 AI 代理'], ['open', '強制開放席位']] as const) {
        const force = Object.assign(document.createElement('button'), { type: 'button', textContent: text, className: 'plate force' });
        force.setAttribute('aria-label', `${text}（${label}）`);
        force.addEventListener('click', () => link?.force(seat.id, choice));
        row.append(force);
      }
    }
    item.append(tally, row);
    return item;
  }));
}

// 房主帶大家回房間後，等自己的結算寫完才換畫面；最多等 8 秒。
function leaveWhenSettled() {
  if (!battle?.leaving) return;
  if (battle.over) endBattle();
}
function endBattle() {
  if (!battle) return;
  $('pause').hidden = true;
  pausedNow = false;
  votesSignature = '';
  proxySignature = '';
  $('proxyNote').hidden = true;
  lastResume = 0;
  closeArena();
  // 戰鬥畫面關掉就不會再送「游標離開」，隊友在戰鬥裡的最後位置要自己清掉。
  clearCursors();
  chatOpen = false;
  paintChatMode();
  // 打贏可能解鎖了新的被動；保留目前選的配裝，只更新可選的清單。
  const kit = loadKit();
  fill(passiveSelect, kit.passives, passiveSelect.value || null, '未裝備');
  fill(weaponSelect, kit.weapons, weaponSelect.value);
}
function returnToRoom() {
  if (!battle || battle.leaving) return;
  battle.leaving = setTimeout(endBattle, 8000);
  leaveWhenSettled();
}

// 每一波開始時全員都持有同一份波初狀態（之後斷線重連與房主轉移要靠它還原）。
function heldWave(snapshot: unknown) {
  $('battle').dataset.wave = JSON.stringify(snapshot);
  if (!battle?.host) post({ type: 'online-wave-host', snapshot });
}

// 房主收到訪客的指令，或訪客收到房主排好順序的指令：交給自己的戰鬥照做。
function toBattle(from: number, act: Act) {
  if (battle?.catching) return;
  const seat = battle?.seats.indexOf(from) ?? -1;
  if (seat < 0) { link?.refuse(from); return; }
  post({ type: 'online-apply', seat, kind: act.kind, indices: act.indices, round: act.round });
}

// 戰鬥畫面回報的事。傳回 false 是沒送出去。
function hear(m: Report): boolean {
  if (!battle) return false;
  const kind = typeof m.kind === 'string' ? m.kind : '', indices = Array.isArray(m.indices) ? m.indices as number[] : [];
  const round = typeof m.round === 'number' ? m.round : undefined, id = Number.isInteger(m.seat) ? battle.seats[m.seat as number] : undefined;
  if (m.event === 'progress' || m.event === 'finish') { takeProgress(m); return true; }
  switch (m.type) {
    case 'online-command': return !!kind && !!link?.sendAct({ kind, indices, round });
    case 'online-applied': if (battle.host && kind && id !== undefined) link?.relayAct(id, { kind, indices }); break;
    case 'online-rejected': if (battle.host && id !== undefined) link?.refuse(id, round); break;
    // 房主自己算出來的波初狀態：存一份，並廣播給所有訪客。
    case 'online-wave': if (battle.host) { heldWave(m.snapshot); link?.relayWave(m.snapshot); } break;
    case 'online-dump': if (battle.host && Number.isInteger(m.to)) link?.sendCatchup(m.to as number, m.dump); break;
    // 這個畫面是否已完整打完（含房主排的指令都處理完）；回房間時要等它結算寫完。
    case 'online-over': battle.over = m.over === true; leaveWhenSettled(); break;
    case 'online-finish': if (battle.host) link?.finishBattle(); break;
    case 'online-saved': battle.hunt.trip = m.trip as SeatTrip; keepTrip(battle.hunt); showSaved(m.lasting === true); break;
    case 'online-leave': exitBattle(); break;
  }
  return true;
}

function showRoom(room: Room, me: number) {
  const entering = !current;
  const before = current?.room;
  current = { room, me };
  // 房間不在戰鬥中：舊列表上的「接手席位」或重連其實是一般加入，旗標不能留到下一場全新的戰鬥。
  if (room.phase !== 'started') { takingOver = false; rejoining = false; }
  // 房主帶大家回到房間：各自把結算寫完再換畫面。
  if (room.phase === 'room' && battle) returnToRoom();
  if (room.phase === 'started' && battle?.leaving) endBattle();
  if (room.phase === 'started') {
    startBattle(room, me);
    syncSeats(room);
  }
  if (entering) {
    void openField().catch(() => { /* 開戰時會再試一次，失敗才告訴玩家 */ });
    revealed = false;
    $('copied').textContent = '';
    // 房主設好密碼時已經在送出的當下複製，這裡只回報結果。
    const attempt = pendingCopy;
    pendingCopy = undefined;
    void attempt?.then(ok => { $('copied').textContent = ok ? '已複製密碼' : '無法自動複製，請手動記下密碼'; });
  }
  paintPassword(room.password);
  paintCountdown(room, before);
  paintPause(room, me);
  noticeChat(room, me);
  paintChat(room);
  paintChatMode();
  syncCursors(room);
  const me2 = room.members.find(m => m.id === me);
  const idle = room.phase === 'room';
  for (const select of [heroSelect, weaponSelect, passiveSelect]) select.disabled = !idle || !!me2?.ready;
  // 以房主確認的配裝為準：更換被拒絕（例如剛好開始倒數）時，選單跟著回到實際內容。
  if (me2 && me2.loadout.hero) {
    heroSelect.value = me2.loadout.hero;
    weaponSelect.value = me2.loadout.weapon;
    passiveSelect.value = me2.loadout.passive ?? '';
    pick = { hero: heroSelect.value, weapon: weaponSelect.value, passive: passiveSelect.value || null };
  }
  $('targetText').textContent = '討伐委託：' + describeBoss(room.target);
  $('bossPick').hidden = me !== room.host;
  bossSelect.disabled = !idle;
  if (room.target) bossSelect.value = room.target;
  $('player').toggleAttribute('disabled', room.phase !== 'room');
  // 房主確認後的顏色才記到本機，被搶先選走的不會留下。
  const mineNow = room.members.find(m => m.id === me);
  if (mineNow && mineNow.color !== mine.color) {
    mine.color = mineNow.color;
    saveMine(mine);
  }
  $('lobby').hidden = true;
  $('inside').hidden = false;
  $('title').textContent = room.name;
  $('count').textContent = `${room.members.length} / ${room.capacity} 人`;
  const labels = new Map(displayNames(room.members).map(row => [row.id, row.suffix]));
  const mineReady = room.members.find(m => m.id === me)?.ready ?? false;
  const readyButton = $<HTMLButtonElement>('ready');
  readyButton.textContent = mineReady ? '按下取消準備' : '準備開始';
  readyButton.classList.toggle('dim', mineReady);
  readyButton.disabled = room.phase === 'started';
  $('members').replaceChildren(...room.members.map(member => {
    const item = document.createElement('li');
    const dot = Object.assign(document.createElement('i'), { className: 'dot c' + member.color });
    const name = document.createElement('span');
    name.textContent = member.name;
    const gear = Object.assign(document.createElement('small'), { className: 'gear', textContent: describeLoadout(member.loadout) });
    item.append(dot, name, gear);
    if (labels.get(member.id)) item.append(Object.assign(document.createElement('small'),
      { className: 'twin', textContent: labels.get(member.id) }));
    if (member.id === room.host) item.append(Object.assign(document.createElement('small'), { textContent: '房主' }));
    item.append(Object.assign(document.createElement('small'), {
      className: 'state' + (member.ready ? ' on' : ''), textContent: member.ready ? '準備' : '未準備' }));
    return item;
  }));
  paintColors();
}

// 倒數的數字與「嘟」聲；每格推進、開始時各響一次。
function paintCountdown(room: Room, before?: Room) {
  $('countdown').textContent = room.phase === 'countdown' ? String(room.count)
    : room.phase === 'started' ? '開始！' : '';
  if (room.phase === 'countdown' && (before?.phase !== 'countdown' || before.count !== room.count)) beep(660);
  else if (room.phase === 'started' && before?.phase !== 'started') beep(990, 450);
}

// 一次只留一條連線：換新的之前先結束舊的，舊連線遲來的通知不能影響新的。
function begin() {
  link?.leave();
  const mineLink: RoomLink = new RoomLink({
    update: (room, me) => { if (link === mineLink) showRoom(room, me); },
    failed: reason => {
      if (link !== mineLink) return;
      // 房主轉移中：這一次沒接上（新房主還沒登記、或另一位先接手），稍後再試。
      if (transfer && !reason.includes('憑證已失效')) {
        if (transfer.hosting) { transfer.hosting = false; transfer.lostRace = true; }
        transfer.timer = setTimeout(tryTransfer, 1500);
        return;
      }
      transfer = undefined;
      // 憑證被房主拒絕，代表席位已經不在了。
      if (rejoining && reason.includes('憑證已失效') && joining) forgetSeat(joining);
      // 房間解散或關閉了，憑證也跟著沒用。回房間再戰時憑證要留著，下一場斷線才回得來。
      else if (/已解散|已關閉/.test(reason)) { const code = current?.room.code ?? joining; if (code) forgetSeat(code); }
      rejoining = false;
      takingOver = false;
      showLobby(reason);
    },
    notice: text => { if (link === mineLink) alertText(text); },
    cursor: (id, x, y) => { if (link === mineLink) showCursor(id, x, y); },
    act: (from, act) => { if (link === mineLink) toBattle(from, act); },
    wave: snapshot => { if (link === mineLink) heldWave(snapshot); },
    seat: (credential, code) => {
      const room = code || joining;
      if (link !== mineLink || !room) return;
      const old = loadSeat(room);
      if (old?.credential !== credential) saveSeat(room, { credential, trip: battle?.hunt.trip ?? null, seed: battle?.hunt.seed ?? 0, at: Date.now() });
    },
    lost: info => { if (link === mineLink) startTransfer(info); },
    catchupRequest: id => { if (link === mineLink) post({ type: 'online-dump-request', to: id }); },
    catchup: dump => {
      if (link !== mineLink) return;
      // 房主依順序先送指令、再送這份戰況；這份之後到的指令才是接上去的。
      if (battle) battle.catching = false;
      // 這一波的波初狀態也留一份，之後輪到我接手房主時才有東西可以還原。
      const snapshot = (dump as { snapshot?: unknown } | null)?.snapshot;
      if (snapshot && typeof snapshot === 'object') $('battle').dataset.wave = JSON.stringify(snapshot);
      post({ type: 'online-restore', dump });
    },
    refused: round => { if (link === mineLink) post({ type: 'online-denied', round }); },
  });
  return link = mineLink;
}

const profile = () => ({ name: mine.name, color: mine.color, loadout: pick });

function row(entry: RoomEntry) {
  const item = document.createElement('li');
  const name = document.createElement('span');
  name.textContent = entry.name;
  const count = document.createElement('small');
  count.textContent = `${entry.occupied} / ${entry.capacity}`;
  const join = document.createElement('button');
  join.type = 'button';
  const open = entry.status === 'replacement';
  join.textContent = open ? '接手席位' : '加入';
  const typed = document.createElement('input');
  typed.type = 'password';
  typed.autocomplete = 'off';
  typed.setAttribute('aria-label', '房間密碼');
  join.addEventListener('click', () => {
    alertText('');
    const password = typed.value.trim();
    if (entry.locked && !password) {
      // 沒輸入就不送出，免得白白消耗一次錯誤機會。
      alertText('這間房有密碼，請先輸入密碼。');
      return;
    }
    joining = entry.id;
    rejoining = false;
    takingOver = entry.status === 'replacement';
    void begin().join(profile(), entry.id, password);
  });
  if (open) {
    // 戰鬥中開放的席位：免密碼，接手那個席位目前的狀態。
    const note = Object.assign(document.createElement('small'), { className: 'open', textContent: '開放席位' });
    item.append(name, note, count, join);
  } else if (entry.locked) {
    const lock = Object.assign(document.createElement('span'), { className: 'lock', textContent: '🔒' });
    lock.setAttribute('role', 'img');
    lock.setAttribute('aria-label', '有密碼');
    item.append(name, lock, count, typed, join);
  } else item.append(name, count, join);
  return item;
}

// 這個瀏覽器曾在這間進行中的房間斷線或退出：顯示「等待重連」，憑證直接加入，不必密碼。
function reconnectRow(entry: Reconnect) {
  const seat = loadSeat(entry.id);
  const item = document.createElement('li');
  const name = Object.assign(document.createElement('span'), { textContent: entry.name });
  const note = Object.assign(document.createElement('small'), { textContent: '等待重連' });
  const back = Object.assign(document.createElement('button'), { type: 'button', textContent: '重新連線' });
  back.addEventListener('click', () => {
    if (!seat) return;
    alertText('');
    joining = entry.id;
    rejoining = true;
    takingOver = false;
    void begin().join(profile(), entry.id, '', seat.credential);
  });
  item.append(name, note, back);
  return item;
}

async function refresh() {
  const ticket = ++refreshing;
  $('rooms').setAttribute('aria-busy', 'true');
  try {
    const { rooms, reconnect } = await listRooms(heldSeats());
    if (ticket !== refreshing) return;
    $('rooms').replaceChildren(...reconnect.filter(entry => loadSeat(entry.id)).map(reconnectRow), ...rooms.map(row));
    $('empty').hidden = rooms.length + reconnect.length > 0;
  } catch {
    if (ticket === refreshing) alertText('無法載入大廳，請檢查網路後再試。');
  } finally {
    if (ticket === refreshing) $('rooms').setAttribute('aria-busy', 'false');
  }
}

$('refresh').addEventListener('click', () => { alertText(''); void refresh(); });
$('create').addEventListener('submit', event => {
  event.preventDefault();
  alertText('');
  const password = $<HTMLInputElement>('roomPassword').value.trim();
  if (password !== '' && !passwordPattern.test(password)) {
    alertText('密碼要是 4 位英文或數字，或留空建立公開房。');
    return;
  }
  $<HTMLButtonElement>('open').disabled = true;
  // 設了密碼就在按下的當下複製，之後的連線過程可能超過瀏覽器允許複製的時限。
  pendingCopy = password ? copy(password) : undefined;
  const name = $<HTMLInputElement>('roomName').value.trim() || mine.name + '的房間';
  begin().open(profile(), { name, capacity: Number($<HTMLSelectElement>('capacity').value), password, target: boss });
});
$('ready').addEventListener('click', () => {
  unlockAudio();
  const mineReady = current?.room.members.find(m => m.id === current!.me)?.ready ?? false;
  link?.setReady(!mineReady);
});
$('leave').addEventListener('click', () => {
  // 在房間裡主動離開，席位就釋出了，不留憑證。
  if (current) forgetSeat(current.room.code);
  link?.leave();
  showLobby();
});
// 戰鬥中退出房間與斷線同樣處理：席位保留，原玩家可以用憑證回來。房主退出則房間解散。
function exitBattle() {
  link?.leave();
  showLobby();
}
$('exitBattle').addEventListener('click', () => {
  if (battle?.host && !confirm('你是房主，退出後房主會交給下一位玩家，你之後可以用憑證回來。確定要退出嗎？')) return;
  exitBattle();
});
// 離開頁面等同退出房間；房主離開時要通知大廳與其他玩家。
addEventListener('pagehide', () => link?.leave());
shieldTyping();
paintColors();
if (offline) {
  // 離線檔沒有相鄰的 index.html：回港口就是重新載入這個檔案。
  $('home').addEventListener('click', event => { event.preventDefault(); location.reload(); });
  // 重連憑證存在這個檔案所在位置的瀏覽器儲存，換個位置開同一份檔案就拿不到了。
  $('offlineNote').hidden = false;
}

if (lobbyAvailable) void refresh();
else {
  $('lobby').hidden = true;
  alertText('連線共鬥尚未開放。');
}
