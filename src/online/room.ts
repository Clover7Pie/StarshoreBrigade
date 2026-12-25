// 連線共鬥的房間狀態機：純資料，不碰網路、畫面與計時器。
// 房主把玩家指令交給 apply，再把房間狀態廣播給所有人。

import { roadOrder } from '../game/campaign/road';
import { bosses } from '../hunt/roster';
import { clampName, clampText, colorNames, displayNames, fallbackName, maxChatLines } from './identity';

// 配裝只是玩家自己存檔裡的選擇宣告，房主不核對內容，只確認格式。
// costume 是造型代號；沒帶就照預設造型。
export type Loadout = { hero: string; weapon: string; passive: string | null; costume?: string };
// unlocked 是玩家自己存檔裡已開放的首領。舊版離線檔沒有這一項，不列入解鎖檢查。
export type Profile = { name: string; color?: number; loadout?: Loadout; unlocked?: string[] };
// away：戰鬥中斷線或退出，席位保留，等原玩家用重連憑證回來。
// proxy：斷線的席位已由 AI 代理，戰鬥不再等他；原玩家仍可用憑證回來接回。
// open：席位已開放，新玩家免密碼加入就接手這個席位；開放後不能再投票。
export type Member = { id: number; name: string; color: number; ready: boolean; loadout: Loadout; away: boolean; proxy: boolean; open: boolean;
  // 可以討伐的首領；null 是沒有回報。
  unlocked: string[] | null };
// 斷線席位的投票選項。等待是預設，什麼都不改。
export type Choice = 'wait' | 'ai' | 'open';
const choices: Choice[] = ['wait', 'ai', 'open'];
// 發話者的名字與顏色跟著改名、改色更新；離開的人留下最後的名字。
export type ChatLine = { from: number; name: string; color: number; text: string };

// 等待中 → 全員準備後倒數 → 倒數結束開始。倒數中有人取消或離開就回到等待。
export type Phase = 'room' | 'countdown' | 'started';

export type Room = {
  code: string;
  name: string;
  version: string;
  capacity: number;
  host: number;
  members: Member[];
  // 身分編號只增不減，離開的人留下的編號不會再發給別人。
  nextId: number;
  // 房主離開時房間解散：所有人都靠房主連線，沒有人能再加入。
  closed: boolean;
  // 空字串是公開房；有密碼時為 4 位英數字。
  password: string;
  phase: Phase;
  chat: ChatLine[];
  // 這次要討伐的委託，由房主選。
  target: string;
  // 有人加入後大家打不了原本的首領，自動換了一隻：從哪隻換到哪隻、因為誰。房主再選一次或開打後清掉。
  swap: { from: string; to: string; who: number } | null;
  // 倒數剩下幾秒；不在倒數時為 0。
  count: number;
  // 開始時由房主抽出的種子，所有人用它重現同一場戰鬥的牌與抽選。開始前為 0。
  seed: number;
  // 暫停後席位補齊、恢復前的倒數；不在恢復倒數時為 0。
  resume: number;
  // 各席位的重連憑證（成員編號 → 憑證），只留在房主這邊，不會廣播（見 view）。
  credentials: Record<string, string>;
  // 斷線席位的投票：席位編號 → 在線成員編號 → 選擇。沒投的人視為等待。
  votes: Record<string, Record<string, Choice>>;
  // 被新玩家接手而作廢的重連憑證，只留在房主這邊（見 view），原玩家再來時才說得出原因。
  retired: string[];
  // 各連線者的密碼錯誤紀錄，只留在房主這邊，不會廣播（見 view）。
  attempts: Record<string, { fails: number; until: number; at: number }>;
};

export type Command =
  | { type: 'join'; profile: Profile; version: string; password?: string; from?: string; now?: number; credential?: string }
  // 戰鬥中，原玩家用重連憑證回來接回席位，不必密碼。
  | { type: 'rejoin'; credential: string; version: string }
  | { type: 'ready'; id: number }
  | { type: 'unready'; id: number }
  // 房主每秒送一次，推進倒數；倒數結束時帶上這場戰鬥的種子。
  | { type: 'tick'; seed?: number }
  | { type: 'chat'; id: number; text: string }
  | { type: 'loadout'; id: number; loadout: Loadout }
  | { type: 'target'; id: number; boss: string }
  // 打贏後開放了新的首領。只會增加。
  | { type: 'unlocked'; id: number; bosses: string[] }
  | { type: 'rename'; id: number; name: string }
  | { type: 'color'; id: number; color: number }
  // 房主在討伐結束後帶大家回到房間；準備狀態清除，成員、顏色、配裝與密碼保留。
  | { type: 'finish'; id: number }
  // 在線成員替斷線的席位投票；隨時可改。
  | { type: 'vote'; id: number; seat: number; choice: Choice }
  // 房主不管別人怎麼選，直接讓斷線的席位由 AI 代理。
  | { type: 'force'; id: number; seat: number; choice: 'ai' | 'open' }
  | { type: 'leave'; id: number }
  | { type: 'disconnect'; id: number };

export type Failure = {
  ok: false;
  reason: 'full' | 'version' | 'closed' | 'unknown' | 'color' | 'name' | 'password' | 'locked' | 'countdown' | 'started' | 'busy' | 'loadout' | 'host' | 'target' | 'chat' | 'credential' | 'vote';
  message: string;
};
export type Result = { ok: true; id: number } | Failure;

export function createRoom(setup: {
  code: string; name: string; host: Profile; capacity: number; version: string; password?: string; target?: string;
}): Room {
  const password = setup.password ?? '';
  if (password !== '' && !/^[A-Za-z0-9]{4}$/.test(password)) {
    throw new RangeError('密碼要是 4 位英文或數字，或留空建立公開房');
  }
  if (!Number.isInteger(setup.capacity) || setup.capacity < 2 || setup.capacity > 4) {
    throw new RangeError('房間人數上限要在 2 到 4 人之間');
  }
  const host: Member = { id: 1, name: clampName(setup.host.name) || fallbackName, color: validColor(setup.host.color) ? setup.host.color : 0, ready: false,
    loadout: cleanLoadout(setup.host.loadout) ?? emptyLoadout(), away: false, proxy: false, open: false, unlocked: cleanUnlocked(setup.host.unlocked) };
  const wanted = token.test(setup.target ?? '') ? setup.target! : '';
  return {
    code: setup.code, name: setup.name, version: setup.version, capacity: setup.capacity,
    host: host.id, members: [host], nextId: 2, resume: 0, credentials: {}, votes: {}, retired: [], closed: false, password, target: wanted && !openTo(host, wanted) ? firstOpen([host]) : wanted, swap: null, phase: 'room', chat: [], count: 0, seed: 0, attempts: {},
  };
}

const token = /^[A-Za-z][A-Za-z0-9]{0,23}$/;
const emptyLoadout = (): Loadout => ({ hero: '', weapon: '', passive: null });
function cleanLoadout(value: unknown): Loadout | null {
  const item = value as Partial<Loadout> | null | undefined;
  if (!item || typeof item !== 'object') return null;
  const passive = item.passive ?? null;
  if (typeof item.hero !== 'string' || !token.test(item.hero)) return null;
  if (typeof item.weapon !== 'string' || !token.test(item.weapon)) return null;
  if (passive !== null && (typeof passive !== 'string' || !token.test(passive))) return null;
  const { costume } = item;
  return { hero: item.hero, weapon: item.weapon, passive, ...typeof costume === 'string' && token.test(costume) ? { costume } : {} };
}

// ── 解鎖 ──
const cleanUnlocked = (value: unknown): string[] | null =>
  Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && token.test(id)))].slice(0, 30) : null;
/** 第一隻首領對所有人都開放，不必回報。 */
const openTo = (member: Pick<Member, 'unlocked'>, boss: string) => member.unlocked === null || boss === roadOrder[0] || member.unlocked.includes(boss);
/** 章節最前面、這些人都能打的一隻。 */
const firstOpen = (members: readonly Pick<Member, 'unlocked'>[]) => roadOrder.find(id => members.every(member => openTo(member, id)))!;
/** 還沒解鎖這隻首領的成員。空陣列表示大家都能打。 */
export const lockedFor = (room: Pick<Room, 'members'>, boss: string): Member[] => room.members.filter(member => !openTo(member, boss));
const bossName = (id: string) => (bosses as Record<string, { short: string } | undefined>)[id]?.short ?? '這隻首領';
/** 有人加入後，目前的首領不是每個人都能打：換成大家都能打、章節最前面的一隻，準備清掉重來。 */
function settleTarget(room: Room, who: number) {
  if (!room.target || !lockedFor(room, room.target).length) return;
  const from = room.swap?.from ?? room.target;
  room.target = firstOpen(room.members);
  room.swap = { from, to: room.target, who };
  for (const each of room.members) each.ready = false;
}

const validColor = (color: unknown): color is number =>
  Number.isInteger(color) && (color as number) >= 0 && (color as number) < colorNames.length;
const taken = (room: Room, except = 0) => new Set(room.members.filter(m => m.id !== except).map(m => m.color));

const parts = (version: string) => /^\d+(\.\d+){2}$/.test(version) ? version.split('.').map(Number) : null;

// 逐段比大小，較舊的一方請它更新。寫法無法判讀的版本一律視為訪客需要更新。
function versionProblem(room: Room, guest: string) {
  if (guest === room.version) return null;
  const host = parts(room.version), other = parts(guest);
  const first = host && other ? host.findIndex((part, i) => part !== other[i]) : -1;
  const hostOlder = first >= 0 && host![first] < other![first];
  const text = guest.slice(0, 20);
  return `版本不同。房主 v${room.version}，訪客 v${text}。請${hostOlder ? '房主' : '訪客'}更新遊戲。`;
}

const maxFails = 5;
const lockMs = 60_000;
const forgetAfter = 10 * 60_000;

// 密碼檢查：同一個連線者連錯 5 次就拒絕 60 秒，被擋期間的嘗試不延長懲罰。
function checkPassword(room: Room, command: Extract<Command, { type: 'join' }>): Failure | null {
  if (room.password === '') return null;
  const now = command.now ?? 0;
  for (const [key, entry] of Object.entries(room.attempts)) {
    if (entry.until <= now && now - entry.at >= forgetAfter) delete room.attempts[key];
  }
  // 加前綴：連線者代號是訪客自己寫的，不能撞上 __proto__ 之類的物件內建名稱。
  const key = 'client:' + (command.from ?? '');
  const entry = room.attempts[key] ?? (room.attempts[key] = { fails: 0, until: 0, at: now });
  if (entry.until > now) {
    const seconds = Math.ceil((entry.until - now) / 1000);
    return { ok: false, reason: 'locked', message: `密碼錯誤次數過多，請 ${seconds} 秒後再試。` };
  }
  if (command.password === room.password) {
    delete room.attempts[key];
    return null;
  }
  entry.at = now;
  if (++entry.fails >= maxFails) {
    entry.fails = 0;
    entry.until = now + lockMs;
    return { ok: false, reason: 'locked', message: `密碼連錯 ${maxFails} 次，請 ${lockMs / 1000} 秒後再試。` };
  }
  return { ok: false, reason: 'password', message: `密碼錯誤，還有 ${maxFails - entry.fails} 次機會。` };
}

/** 給成員看的房間狀態：去掉只有房主需要的錯誤紀錄。 */
export function view(room: Room): Room {
  return { ...room, attempts: {}, credentials: {}, retired: [] };
}

/** 房主離開時依序接手的人：房間裡順序在後面、還在線的成員。 */
export const heirs = (room: Room): number[] => room.members.filter(m => m.id !== room.host && !m.away).map(m => m.id);

/** 戰鬥是否暫停：有席位斷線，或補齊後還在恢復倒數。 */
export const paused = (room: Room) => room.phase === 'started' && (room.resume > 0 || room.members.some(m => m.away && !m.proxy));

function join(room: Room, command: Extract<Command, { type: 'join' }>): Result {
  if (room.closed) return { ok: false, reason: 'closed', message: '房間已關閉。' };
  const mismatch = versionProblem(room, command.version);
  if (mismatch) return { ok: false, reason: 'version', message: mismatch };
  if (room.phase === 'countdown') return { ok: false, reason: 'countdown', message: '倒數中，暫時不能加入。' };
  if (room.phase === 'started') return takeSeat(room, command);
  const refused = checkPassword(room, command);
  if (refused) return refused;
  if (room.members.length >= room.capacity) return { ok: false, reason: 'full', message: '房間已滿。' };
  // 想要的顏色被選走了，就給第一個沒人用的。
  const used = taken(room);
  const wanted = command.profile.color;
  const color = validColor(wanted) && !used.has(wanted) ? wanted : colorNames.findIndex((_, i) => !used.has(i));
  const member: Member = { id: room.nextId++, name: clampName(command.profile.name) || fallbackName, color, ready: false,
    loadout: cleanLoadout(command.profile.loadout) ?? emptyLoadout(), away: false, proxy: false, open: false, unlocked: cleanUnlocked(command.profile.unlocked) };
  room.members.push(member);
  settleTarget(room, member.id);
  if (command.credential) room.credentials[member.id] = command.credential;
  return { ok: true, id: member.id };
}

// 戰鬥中新玩家加入：只有已開放的席位能接手，不需密碼；其他席位仍受原密碼保護，所以沒有開放就是「遊戲已經開始」。
// 新玩家沿用席位的編號、顏色與配裝（戰鬥裡的英雄、血量、牌陣都在席位上），原玩家的憑證作廢。
function takeSeat(room: Room, command: Extract<Command, { type: 'join' }>): Result {
  const seat = room.members.find(m => m.open);
  if (!seat) return { ok: false, reason: 'started', message: '遊戲已經開始。' };
  const unlocked = cleanUnlocked(command.profile.unlocked);
  if (!openTo({ unlocked }, room.target)) {
    return { ok: false, reason: 'target', message: `他們正在打${bossName(room.target)}，你還沒解鎖這隻首領，不能接手席位。` };
  }
  seat.unlocked = unlocked;
  seat.name = clampName(command.profile.name) || fallbackName;
  seat.away = false;
  seat.open = false;
  seat.proxy = false;
  seat.ready = false;
  const old = room.credentials[seat.id];
  if (old) room.retired.push(old);
  if (command.credential) room.credentials[seat.id] = command.credential;
  else delete room.credentials[seat.id];
  delete room.votes[seat.id];
  if (!room.members.some(m => m.away && !m.proxy)) room.resume = 3;
  return { ok: true, id: seat.id };
}

// 離開與斷線在房間看來是同一件事，座位立即釋出。
function leave(room: Room, id: number): Result {
  const index = room.members.findIndex(member => member.id === id);
  if (index < 0) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  room.members.splice(index, 1);
  delete room.credentials[id];
  delete room.votes[id];
  for (const ballots of Object.values(room.votes)) delete ballots[id];
  if (id === room.host) room.closed = true;
  // 有人離開或斷線，大家重新確認陣容。開始之後的局面由後續流程處理。
  if (room.phase !== 'started') stand(room);
  return { ok: true, id };
}

// 清除所有人的準備並停止倒數。
// 戰鬥中斷線或退出：席位保留，戰鬥暫停，等原玩家回來。房主不在了就沒有房間，照一般離開處理。
function drop(room: Room, id: number): Result {
  const member = room.members.find(m => m.id === id);
  if (!member) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  if (room.phase !== 'started' || id === room.host) return leave(room, id);
  member.away = true;
  member.ready = false;
  room.resume = 0;
  // 斷線的人不能再投票，剩下的人重新計算每個斷線席位。
  for (const ballots of Object.values(room.votes)) delete ballots[id];
  settle(room);
  return { ok: true, id };
}

// 原玩家用憑證回來。所有斷線席位都補齊後，先倒數 3、2、1 才恢復戰鬥。
function rejoin(room: Room, command: Extract<Command, { type: 'rejoin' }>): Result {
  if (room.closed) return { ok: false, reason: 'closed', message: '房間已關閉。' };
  const mismatch = versionProblem(room, command.version);
  if (mismatch) return { ok: false, reason: 'version', message: mismatch };
  const entry = typeof command.credential === 'string' && command.credential !== ''
    ? Object.entries(room.credentials).find(([, secret]) => secret === command.credential) : undefined;
  const member = entry && room.members.find(m => m.id === Number(entry[0]));
  if (room.phase !== 'started' || !member) {
    const taken = room.phase === 'started' && typeof command.credential === 'string' && room.retired.includes(command.credential);
    return { ok: false, reason: 'credential', message: taken
      ? '重連憑證已失效，這個席位已被新玩家接手。' : '重連憑證已失效，這個席位已不在了。' };
  }
  member.away = false;
  member.proxy = false;
  member.open = false;
  delete room.votes[member.id];
  // 房主還沒發現斷線就換了新連線（重新整理、網路閃斷）也要先暫停，重連者才接得上戰況。
  if (!room.members.some(m => m.away && !m.proxy)) room.resume = 3;
  return { ok: true, id: member.id };
}

// 每個斷線、還沒被代理的席位：所有在線真人同時選 AI 代理，就由 AI 接管。
function settle(room: Room) {
  if (room.phase !== 'started') return;
  const voters = room.members.filter(m => !m.away).map(m => m.id);
  for (const seat of room.members.filter(m => m.away && !m.proxy && !m.open)) {
    const ballots = room.votes[seat.id] ?? {};
    if (voters.length === 0) continue;
    if (voters.every(id => ballots[id] === 'ai')) takeOver(room, seat);
    else if (voters.every(id => ballots[id] === 'open')) release(room, seat);
  }
}
function takeOver(room: Room, seat: Member) {
  seat.proxy = true;
  delete room.votes[seat.id];
  // 不再有人要等的時候，同樣先倒數 3、2、1 再繼續。
  if (!room.members.some(m => m.away && !m.proxy)) room.resume = 3;
}

// 席位開放：等新玩家接手。席位仍算斷線，戰鬥照舊暫停。
function release(room: Room, seat: Member) {
  seat.open = true;
  delete room.votes[seat.id];
}

function vote(room: Room, command: Extract<Command, { type: 'vote' | 'force' }>): Result {
  const voter = room.members.find(m => m.id === command.id);
  if (!voter || voter.away) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  if (room.phase !== 'started') return { ok: false, reason: 'busy', message: '戰鬥還沒開始。' };
  const seat = room.members.find(m => m.id === command.seat);
  if (!seat || !seat.away || seat.proxy || seat.open) return { ok: false, reason: 'vote', message: '這個席位現在不需要投票。' };
  if (command.type === 'force') {
    if (command.id !== room.host) return { ok: false, reason: 'host', message: '只有房主能強制。' };
    if (command.choice === 'ai') takeOver(room, seat);
    else if (command.choice === 'open') release(room, seat);
    else return { ok: false, reason: 'vote', message: '不支援這個選項。' };
    return { ok: true, id: command.id };
  }
  if (!choices.includes(command.choice)) return { ok: false, reason: 'vote', message: '不支援這個選項。' };
  (room.votes[seat.id] ??= {})[voter.id] = command.choice;
  settle(room);
  return { ok: true, id: command.id };
}

function stand(room: Room) {
  for (const member of room.members) member.ready = false;
  room.phase = 'room';
  room.count = 0;
}

function prepare(room: Room, command: Extract<Command, { type: 'ready' | 'unready' }>): Result {
  const member = room.members.find(m => m.id === command.id);
  if (!member) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  if (room.phase === 'started') return { ok: false, reason: 'started', message: '遊戲已經開始。' };
  member.ready = command.type === 'ready';
  if (!member.ready && room.phase === 'countdown') {
    room.phase = 'room';
    room.count = 0;
  } else if (room.phase === 'room' && room.members.every(m => m.ready)) {
    room.phase = 'countdown';
    room.count = 3;
  }
  return { ok: true, id: member.id };
}

function choose(room: Room, command: Extract<Command, { type: 'loadout' | 'target' }>): Result {
  const member = room.members.find(m => m.id === command.id);
  if (!member) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  if (room.phase !== 'room') return { ok: false, reason: 'busy', message: room.phase === 'countdown' ? '倒數中，不能更改。' : '遊戲已經開始。' };
  if (command.type === 'loadout') {
    const loadout = cleanLoadout(command.loadout);
    if (!loadout) return { ok: false, reason: 'loadout', message: '配裝格式不正確。' };
    if (member.ready) return { ok: false, reason: 'busy', message: '請先取消準備再更換配裝。' };
    member.loadout = loadout;
    return { ok: true, id: member.id };
  }
  if (member.id !== room.host) return { ok: false, reason: 'host', message: '只有房主能選委託。' };
  if (typeof command.boss !== 'string' || !token.test(command.boss)) {
    return { ok: false, reason: 'target', message: '委託不正確。' };
  }
  const locked = new Set(lockedFor(room, command.boss).map(each => each.id));
  if (locked.size) {
    const names = displayNames(room.members).filter(each => locked.has(each.id)).map(each => each.name + each.suffix);
    return { ok: false, reason: 'target', message: `${names.join('、')}還沒解鎖${bossName(command.boss)}。` };
  }
  room.swap = null;
  // 換了首領，大家之前的準備不算數。
  if (command.boss !== room.target) {
    room.target = command.boss;
    for (const each of room.members) each.ready = false;
  }
  return { ok: true, id: member.id };
}

function unlock(room: Room, command: Extract<Command, { type: 'unlocked' }>): Result {
  const member = room.members.find(m => m.id === command.id);
  if (!member) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  member.unlocked = cleanUnlocked([...member.unlocked ?? [], ...cleanUnlocked(command.bosses) ?? []]);
  return { ok: true, id: member.id };
}

function chat(room: Room, command: Extract<Command, { type: 'chat' }>): Result {
  const member = room.members.find(m => m.id === command.id);
  if (!member) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  const text = clampText(String(command.text));
  if (!text) return { ok: false, reason: 'chat', message: '訊息不能是空白。' };
  room.chat.push({ from: member.id, name: member.name, color: member.color, text });
  if (room.chat.length > maxChatLines) room.chat.splice(0, room.chat.length - maxChatLines);
  return { ok: true, id: member.id };
}

function finish(room: Room, command: Extract<Command, { type: 'finish' }>): Result {
  if (!room.members.some(m => m.id === command.id)) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  if (command.id !== room.host) return { ok: false, reason: 'host', message: '只有房主能結束戰鬥。' };
  if (room.phase !== 'started') return { ok: false, reason: 'busy', message: '戰鬥還沒開始。' };
  // 沒有回來的席位到這裡釋出，憑證一併作廢。
  for (const gone of room.members.filter(m => m.away)) delete room.credentials[gone.id];
  room.members = room.members.filter(m => !m.away);
  room.votes = {};
  room.retired = [];
  stand(room);
  room.resume = 0;
  room.seed = 0;
  return { ok: true, id: command.id };
}

function tick(room: Room, seed?: number): Result {
  if (room.phase === 'started' && room.resume > 0) {
    if (room.members.some(m => m.away && !m.proxy)) room.resume = 0;
    else room.resume--;
    return { ok: true, id: 0 };
  }
  if (room.phase !== 'countdown') return { ok: false, reason: 'busy', message: '現在不在倒數。' };
  if (--room.count <= 0) {
    room.count = 0;
    room.phase = 'started';
    room.swap = null;
    room.seed = Number.isInteger(seed) ? (seed as number) >>> 0 || 1 : 1;
  }
  return { ok: true, id: 0 };
}

function edit(room: Room, command: Extract<Command, { type: 'rename' | 'color' }>): Result {
  const member = room.members.find(m => m.id === command.id);
  if (!member) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  if (room.phase !== 'room') return { ok: false, reason: 'busy', message: room.phase === 'countdown' ? '倒數中，不能更改。' : '遊戲已經開始。' };
  if (command.type === 'rename') {
    const name = clampName(String(command.name));
    if (!name) return { ok: false, reason: 'name', message: 'ID 不能是空白。' };
    member.name = name;
    for (const line of room.chat) if (line.from === member.id) line.name = name;
  } else {
    if (!validColor(command.color) || taken(room, member.id).has(command.color)) {
      return { ok: false, reason: 'color', message: '這個顏色已經有人選了。' };
    }
    member.color = command.color;
    for (const line of room.chat) if (line.from === member.id) line.color = command.color;
  }
  return { ok: true, id: member.id };
}

export function apply(room: Room, command: Command): Result {
  if (command.type === 'join') return join(room, command);
  if (command.type === 'rejoin') return rejoin(room, command);
  if (command.type === 'rename' || command.type === 'color') return edit(room, command);
  if (command.type === 'ready' || command.type === 'unready') return prepare(room, command);
  if (command.type === 'tick') return tick(room, command.seed);
  if (command.type === 'chat') return chat(room, command);
  if (command.type === 'unlocked') return unlock(room, command);
  if (command.type === 'finish') return finish(room, command);
  if (command.type === 'vote' || command.type === 'force') return vote(room, command);
  if (command.type === 'loadout' || command.type === 'target') return choose(room, command);
  if (command.type === 'disconnect') return drop(room, command.id);
  return leave(room, command.id);
}
