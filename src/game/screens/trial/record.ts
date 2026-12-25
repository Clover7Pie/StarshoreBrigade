// 實戰裡連消最多的那一手。打完一場時記下，工坊的試劍拿出來重打。
import type { HuntReport } from '../../core';
import { heroIds, type Hero } from '../../../hunt/heroes';
import { bossIds, type BossId } from '../../../hunt/roster';
import { swords, type Weapon } from '../../../hunt/rules';

export interface Held {
  readonly boss: BossId;
  readonly wave: number;
  readonly weapon: Weapon;
  readonly hero: Hero;
  readonly enraged: boolean;
  readonly passive: string | null;
  readonly health: number;
  readonly chances: number;
  readonly progress: number;
  readonly fireRemoved: number;
  readonly bossLife: number;
  readonly damageWave: { rates: number[]; carry: number[] };
  readonly row: readonly number[];
  readonly locked: readonly number[];
  readonly pair: readonly number[];
  readonly chain: number;
  readonly power: number;
  readonly fixed: number;
  readonly hits: { depth: number; count: number; points: number; removed: number[]; damage: number[] }[];
  readonly bossHeal?: number;
  readonly pursuit?: number;
}

export const heldKey = 'starshore.hunt.trial.opening';
type Disk = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const whole = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
const numbers = (value: unknown, length?: number) => Array.isArray(value) && value.every(whole) && (length === undefined || value.length === length);

/** 讀回來的內容缺了什麼就整份不用，不猜。 */
function read(value: unknown): Held | null {
  const v = value as Held;
  if (!v || typeof v !== 'object') return null;
  const sound = bossIds.some(id => id === v.boss) && Object.hasOwn(swords, v.weapon) && heroIds.some(id => id === v.hero)
    && [v.wave, v.health, v.chances, v.progress, v.fireRemoved, v.bossLife, v.chain, v.power, v.fixed].every(whole)
    && numbers(v.row) && v.row.length >= 2 && v.row.length <= 40 && v.row.every(color => color <= 4)
    && numbers(v.locked) && numbers(v.pair, 2) && v.pair.every(i => i < v.row.length) && v.pair[0] !== v.pair[1]
    && !!v.damageWave && numbers(v.damageWave.rates, 5) && numbers(v.damageWave.carry, 5)
    && Array.isArray(v.hits) && v.hits.length > 0 && v.hits.every(hit => !!hit && [hit.depth, hit.count, hit.points].every(whole));
  return sound ? v : null;
}

/**
 * 記下一場的回報：只有打完（`finish`）才算，新的蓋掉舊的；這場沒有任何配對就清掉。
 * 寫不進去就只是沒有實戰試劍，不影響戰鬥。
 */
export function keepOpening(report: Pick<HuntReport, 'event' | 'boss' | 'opening'>, access: () => Disk = () => localStorage) {
  if (report.event !== 'finish') return;
  try {
    const found = report.opening ? read({ passive: null, ...report.opening as object, boss: report.boss }) : null;
    if (found) access().setItem(heldKey, JSON.stringify(found)); else access().removeItem(heldKey);
  } catch { /* 存不進去 */ }
}

export function heldOpening(access: () => Disk = () => localStorage): Held | null {
  try { return read(JSON.parse(access().getItem(heldKey) ?? 'null')); } catch { return null; }
}
