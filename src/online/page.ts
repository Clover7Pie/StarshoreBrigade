import './room-page.css';
import { listRooms, lobbyAvailable, type RoomEntry } from './directory';
import { RoomLink } from './net';
import type { Room } from './room';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let link: RoomLink | undefined;
let refreshing = 0;

function alertText(text: string) {
  $('alert').textContent = text;
  $('alert').hidden = text === '';
}

// 回到大廳；沒有原因就是自己退出。
function showLobby(reason = '') {
  link = undefined;
  $('inside').hidden = true;
  $('lobby').hidden = false;
  $<HTMLButtonElement>('open').disabled = false;
  alertText(reason);
  if (lobbyAvailable) void refresh();
}

function showRoom(room: Room, _me?: number) {
  $('lobby').hidden = true;
  $('inside').hidden = false;
  $('title').textContent = room.name;
  $('count').textContent = `${room.members.length} / ${room.capacity} 人`;
  $('members').replaceChildren(...room.members.map(member => {
    const item = document.createElement('li');
    item.textContent = member.name;
    if (member.id === room.host) item.append(Object.assign(document.createElement('small'), { textContent: '房主' }));
    return item;
  }));
}

// 一次只留一條連線：換新的之前先結束舊的，舊連線遲來的通知不能影響新的。
function begin() {
  link?.leave();
  const mine: RoomLink = new RoomLink({
    update: (room, me) => { if (link === mine) showRoom(room, me); },
    failed: reason => { if (link === mine) showLobby(reason); },
  });
  return link = mine;
}

const profile = () => ({ name: $<HTMLInputElement>('player').value.trim() || '冒險者' });

function row(entry: RoomEntry) {
  const item = document.createElement('li');
  const name = document.createElement('span');
  name.textContent = entry.name;
  const count = document.createElement('small');
  count.textContent = `${entry.occupied} / ${entry.capacity}`;
  const join = document.createElement('button');
  join.type = 'button';
  join.textContent = '加入';
  join.setAttribute('aria-label', '加入');
  join.addEventListener('click', () => {
    alertText('');
    void begin().join(profile(), entry.id);
  });
  item.append(name, count, join);
  return item;
}

async function refresh() {
  const ticket = ++refreshing;
  $('rooms').setAttribute('aria-busy', 'true');
  try {
    const entries = await listRooms();
    if (ticket !== refreshing) return;
    $('rooms').replaceChildren(...entries.map(row));
    $('empty').hidden = entries.length > 0;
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
  $<HTMLButtonElement>('open').disabled = true;
  const me = profile();
  const name = $<HTMLInputElement>('roomName').value.trim() || me.name + '的房間';
  begin().open(me, { name, capacity: Number($<HTMLSelectElement>('capacity').value) });
});
$('leave').addEventListener('click', () => { link?.leave(); showLobby(); });
// 離開頁面等同退出房間；房主離開時要通知大廳與其他玩家。
addEventListener('pagehide', () => link?.leave());

if (lobbyAvailable) void refresh();
else {
  $('lobby').hidden = true;
  alertText('連線共鬥尚未開放。');
}
