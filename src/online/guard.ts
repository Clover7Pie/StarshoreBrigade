// 別的玩家傳來的房間資料：格式不對的不收，不認得的代號換成預設，之後的畫面和規則才不必各自再查一次。
import { heroIds } from '../hunt/heroes';
import { passiveIds } from '../hunt/passives';
import { bossIds } from '../hunt/roster';
import { swords } from '../hunt/rules';
import { clampName, clampText, colorNames, fallbackName, maxChatLines } from './identity';
import type { Loadout, Member, Room } from './room';

const known = <T>(all: readonly T[], value: unknown, fallback: T): T => all.find(id => id === value) ?? fallback;
const weapons = Object.keys(swords);
const costumeName = /^[A-Za-z][A-Za-z0-9]{0,23}$/;
const whole = (value: unknown, fallback = 0) => Number.isSafeInteger(value) && value as number >= 0 ? value as number : fallback;
const color = (value: unknown) => { const at = whole(value); return at < colorNames.length ? at : 0; };
const name = (value: unknown, width?: number) => typeof value === 'string' && clampName(value, width) || fallbackName;
const record = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

/** 不認得的角色、劍、被動換成預設。造型只看格式：這一端有沒有那套衣服，由戰鬥和房間畫面決定，沒有就穿平常的。 */
export function knownLoadout(value: unknown): Loadout {
  const { hero, weapon, passive, costume } = record(value);
  return {
    hero: known(heroIds as readonly string[], hero, 'chidori'), weapon: known(weapons, weapon, 'basic'), passive: known(passiveIds as readonly string[] as readonly (string | null)[], passive, null),
    ...typeof costume === 'string' && costumeName.test(costume) ? { costume } : {},
  };
}
export const knownBoss = (value: unknown): string => known(bossIds as readonly string[], value, 'crab');
export const knownBosses = (value: unknown): string[] | undefined => Array.isArray(value) ? bossIds.filter(id => value.includes(id)) : undefined;

function knownMember(value: unknown): Member | null {
  const item = record(value), id = whole(item.id);
  if (!id) return null;
  return { id, name: name(item.name), color: color(item.color), ready: item.ready === true, loadout: knownLoadout(item.loadout),
    away: item.away === true, proxy: item.proxy === true, open: item.open === true, unlocked: knownBosses(item.unlocked) ?? null };
}

const phases = ['room', 'countdown', 'started'] as const;
/** 房主傳來的房間。看不懂的傳回 null，沿用上一份。 */
export function knownRoom(value: unknown): Room | null {
  const room = record(value), members = Array.isArray(room.members) ? room.members.slice(0, 4).map(knownMember) : [];
  if (typeof room.code !== 'string' || !members.length || members.some(member => !member) || new Set(members.map(member => member!.id)).size !== members.length) return null;
  const phase = phases.find(id => id === room.phase);
  if (!phase) return null;
  const swap = record(room.swap), votes: Room['votes'] = {};
  for (const [seat, ballots] of Object.entries(record(room.votes))) {
    votes[seat] = Object.fromEntries(Object.entries(record(ballots)).filter((entry): entry is [string, 'wait' | 'ai' | 'open'] => ['wait', 'ai', 'open'].includes(entry[1] as string)));
  }
  return {
    code: room.code, name: name(room.name, 40), version: String(room.version ?? '').slice(0, 20), capacity: Math.min(4, Math.max(2, whole(room.capacity, 4))),
    host: whole(room.host), members: members as Member[], nextId: whole(room.nextId, 99), closed: room.closed === true,
    password: typeof room.password === 'string' ? room.password.slice(0, 4) : '', phase,
    chat: (Array.isArray(room.chat) ? room.chat.slice(-maxChatLines) : []).map(record).map(line => ({ from: whole(line.from), name: name(line.name), color: color(line.color), text: clampText(String(line.text ?? '')) })),
    target: knownBoss(room.target), swap: room.swap ? { from: knownBoss(swap.from), to: knownBoss(swap.to), who: whole(swap.who) } : null,
    count: whole(room.count), seed: whole(room.seed), resume: whole(room.resume),
    // 接手房主的人才會收到這三項，其他人收到的是空的。
    credentials: Object.fromEntries(Object.entries(record(room.credentials)).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
    retired: (Array.isArray(room.retired) ? room.retired : []).filter((one): one is string => typeof one === 'string'),
    votes, attempts: {},
  };
}
