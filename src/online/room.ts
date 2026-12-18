// 連線共鬥的房間狀態機：純資料，不碰網路、畫面與計時器。
// 房主把玩家指令交給 apply，再把房間狀態廣播給所有人。

import { clampName, colorNames, fallbackName } from './identity';

export type Profile = { name: string; color?: number };
export type Member = { id: number; name: string; color: number };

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
};

export type Command =
  | { type: 'join'; profile: Profile; version: string }
  | { type: 'rename'; id: number; name: string }
  | { type: 'color'; id: number; color: number }
  | { type: 'leave'; id: number }
  | { type: 'disconnect'; id: number };

export type Failure = {
  ok: false;
  reason: 'full' | 'version' | 'closed' | 'unknown' | 'color' | 'name';
  message: string;
};
export type Result = { ok: true; id: number } | Failure;

export function createRoom(setup: {
  code: string; name: string; host: Profile; capacity: number; version: string;
}): Room {
  if (!Number.isInteger(setup.capacity) || setup.capacity < 2 || setup.capacity > 4) {
    throw new RangeError('房間人數上限要在 2 到 4 人之間');
  }
  const host: Member = { id: 1, name: clampName(setup.host.name) || fallbackName, color: validColor(setup.host.color) ? setup.host.color : 0 };
  return {
    code: setup.code, name: setup.name, version: setup.version, capacity: setup.capacity,
    host: host.id, members: [host], nextId: 2, closed: false,
  };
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

function join(room: Room, command: Extract<Command, { type: 'join' }>): Result {
  if (room.closed) return { ok: false, reason: 'closed', message: '房間已關閉。' };
  const mismatch = versionProblem(room, command.version);
  if (mismatch) return { ok: false, reason: 'version', message: mismatch };
  if (room.members.length >= room.capacity) return { ok: false, reason: 'full', message: '房間已滿。' };
  // 想要的顏色被選走了，就給第一個沒人用的。
  const used = taken(room);
  const wanted = command.profile.color;
  const color = validColor(wanted) && !used.has(wanted) ? wanted : colorNames.findIndex((_, i) => !used.has(i));
  const member: Member = { id: room.nextId++, name: clampName(command.profile.name) || fallbackName, color };
  room.members.push(member);
  return { ok: true, id: member.id };
}

// 離開與斷線在房間看來是同一件事，座位立即釋出。
function leave(room: Room, id: number): Result {
  const index = room.members.findIndex(member => member.id === id);
  if (index < 0) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  room.members.splice(index, 1);
  if (id === room.host) room.closed = true;
  return { ok: true, id };
}

function edit(room: Room, command: Extract<Command, { type: 'rename' | 'color' }>): Result {
  const member = room.members.find(m => m.id === command.id);
  if (!member) return { ok: false, reason: 'unknown', message: '不在這個房間裡。' };
  if (command.type === 'rename') {
    const name = clampName(String(command.name));
    if (!name) return { ok: false, reason: 'name', message: 'ID 不能是空白。' };
    member.name = name;
  } else {
    if (!validColor(command.color) || taken(room, member.id).has(command.color)) {
      return { ok: false, reason: 'color', message: '這個顏色已經有人選了。' };
    }
    member.color = command.color;
  }
  return { ok: true, id: member.id };
}

export function apply(room: Room, command: Command): Result {
  if (command.type === 'join') return join(room, command);
  if (command.type === 'rename' || command.type === 'color') return edit(room, command);
  return leave(room, command.id);
}
