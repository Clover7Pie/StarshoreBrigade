import { formHP, maxCharge } from '../../hunt/balance';
import { commissions } from '../../hunt/commissions';
import { cpuStyles } from '../../hunt/cpu-styles';
import { healthLimit } from '../../hunt/guard-passives';
import { drainThreshold, heroes } from '../../hunt/heroes';
import { passiveFor } from '../../hunt/passives';
import { swords } from '../../hunt/rules';
import type { BattleSetup, Opening, WaveStart } from './battle';

const checkpointVersion = 1;
/** 從某一波的開頭續打所需的全部資料。setup 記的是匯出當下的操作者與自動追擊。 */
export type Checkpoint = { setup: BattleSetup; time: number; paid: number; start: WaveStart; rolls: number };
/** damaged 是損壞或被改過，version 是其他版本留下的。 */
export type ResumeFailure = 'damaged' | 'version';

// 檢查碼只用來發現損壞和隨手修改，不是防偽。重算過檢查碼的文字仍要逐欄檢查，才不會讓戰鬥當掉。
function checksum(text: string) {
  let hash = 0x811C9DC5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}
export function seal(data: object) {
  return JSON.stringify({ check: checksum(JSON.stringify(data)), data });
}
export const writeCheckpoint = (point: Checkpoint) => seal({ version: checkpointVersion, ...point });

type Fields = Record<string, unknown>;
function fail(): never { throw Error('續打資料不符'); }
function fields(value: unknown): Fields {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Fields : fail();
}
function list<T>(value: unknown, min: number, max: number, read: (item: unknown) => T): T[] {
  return Array.isArray(value) && value.length >= min && value.length <= max ? Array.from(value, read) : fail();
}
function number(value: unknown, min = 0, max = 1e12) {
  return typeof value === 'number' && value >= min && value <= max ? value : fail();
}
const whole = (value: unknown, min: number, max: number) => Number.isInteger(value) ? number(value, min, max) : fail();
const flag = (value: unknown) => typeof value === 'boolean' ? value : fail();
const key = <T extends object>(value: unknown, table: T) =>
  typeof value === 'string' && Object.hasOwn(table, value) ? value as keyof T & string : fail();
const passive = (value: unknown) => value === null ? null : typeof value === 'string' && passiveFor(value)?.id || fail();
const color = (value: unknown) => whole(value, 0, 4);

// 上限取自規則：每席一波最多 28 張，牌堆一次備妥 28 × 28 張，另加補抽。讀到更大的數字就不必重抽。
const waveLimit = 999, handLimit = 28, rivalLimit = 10_000, openingRival = 30;
const cardsPerWave = handLimit ** 2 + handLimit, rollsPerWave = 200;

/** 只有數字與真假值的資料，用在最佳一手的逐連傷害。 */
function figures(value: unknown): unknown {
  if (typeof value === 'number') return number(value);
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return list(value, 0, 100, figures);
  return Object.fromEntries(Object.entries(fields(value)).map(([name, item]) => [name, figures(item)]));
}
function readOpening(value: unknown, wave: number): Opening | null {
  if (value === null) return null;
  const from = fields(value), damage = fields(from.damageWave);
  const row = list(from.row, 2, handLimit, color), slot = (item: unknown) => whole(item, 0, row.length - 1);
  const amounts = ['health', 'chances', 'progress', 'fireRemoved', 'bossLife', 'power', 'fixed', 'bossHeal'] as const;
  return {
    wave: whole(from.wave, 1, wave), weapon: key(from.weapon, swords), hero: key(from.hero, heroes),
    enraged: flag(from.enraged), passive: passive(from.passive),
    damageWave: { rates: list(damage.rates, 5, 5, item => number(item)), carry: list(damage.carry, 5, 5, item => number(item)) },
    row, locked: list(from.locked, 0, row.length, slot), pair: list(from.pair, 2, 2, slot),
    hits: list(from.hits, 1, handLimit, item => figures(fields(item))), chain: whole(from.chain, 1, handLimit),
    ...Object.fromEntries(amounts.map(name => [name, number(from[name])])) as Record<typeof amounts[number], number>,
    ...from.pursuit === undefined ? {} : { pursuit: number(from.pursuit) },
  };
}

function readData(data: Fields): Checkpoint {
  const from = fields(data.setup), enemy = typeof from.boss === 'string' && commissions.get(from.boss) || fail();
  const seats = list(from.seats, 1, 4, item => {
    const seat = fields(item);
    return { hero: key(seat.hero, heroes), weapon: key(seat.weapon, swords), passive: passive(seat.passive),
      style: key(seat.style, cpuStyles), cpu: flag(seat.cpu), name: typeof seat.name === 'string' ? seat.name : fail() };
  });
  const crew = seats.length, start = fields(data.start), wave = whole(start.wave, 1, waveLimit);
  const dice = fields(start.dice), passed = (wave - 1) * crew;
  return {
    setup: { boss: enemy.id, seed: number(from.seed, -Number.MAX_VALUE, Number.MAX_VALUE), seats, autoFollow: flag(from.autoFollow), freeControl: flag(from.freeControl) },
    time: number(data.time), paid: whole(data.paid, 0, enemy.forms.length - 1), rolls: whole(data.rolls, 0, rollsPerWave),
    start: readStart(start, enemy.id, seats, {
      cards: whole(dice.cards, openingRival * crew, openingRival * crew + passed * cardsPerWave), skills: whole(dice.skills, 0, passed * rollsPerWave),
    }),
  };
}
function readStart(start: Fields, boss: BattleSetup['boss'], seats: BattleSetup['seats'], dice: WaveStart['dice']): WaveStart {
  const crew = seats.length, wave = whole(start.wave, 1, waveLimit), progress = fields(start.progress);
  let seat = 0;
  return {
    wave, rivalCards: list(start.rivalCards, 0, rivalLimit, color), dice,
    progress: { boss: whole(progress.boss, 1, formHP(0, crew, boss)), aid: flag(progress.aid), best: whole(progress.best, 0, 999),
      bestOpening: readOpening(progress.bestOpening, wave), flawless: flag(progress.flawless) },
    seats: list(start.seats, crew, crew, item => {
      const from = fields(item);
      return { health: whole(from.health, 1, healthLimit(seats[seat++].passive)), charge: whole(from.charge, 0, maxCharge), ward: flag(from.ward),
        chances: whole(from.chances, 0, 1e6), progress: whole(from.progress, 0, drainThreshold - 1),
        shellUsed: flag(from.shellUsed), blessingStreak: whole(from.blessingStreak, 0, 1) };
    }),
  };
}
/** 連線時別人傳來的波初狀態。任何一處不對就是 null。 */
export function readWave(setup: BattleSetup, wave: unknown, paid: number): Checkpoint | null {
  try {
    return { setup, time: 0, paid, rolls: 0, start: readStart(fields(wave), setup.boss, setup.seats, { cards: 0, skills: 0 }) };
  } catch { return null; }
}

const textLimit = 1_000_000;
/** 讀回續打文字。內容可能損壞或被改過，任何一處不對就拒絕，不會丟出錯誤。 */
export function readCheckpoint(text: unknown): Checkpoint | ResumeFailure {
  if (typeof text !== 'string' || text.length > textLimit) return 'damaged';
  try {
    const data = fields(fields(JSON.parse(text)).data);
    if (seal(data) !== text) return 'damaged';
    return data.version === checkpointVersion ? readData(data) : 'version';
  } catch { return 'damaged'; }
}
