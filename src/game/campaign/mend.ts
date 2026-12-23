import { heroIds } from '../../hunt/heroes';
import { isSaveObject } from '../../hunt/progress-settings';
import { bossIds } from '../../hunt/roster';
import { partnerOrder } from './road';
import { campaignVersion, restoreCampaign, type CampaignSave } from './save';

type Data = Record<string, unknown>;

/** 原本有的每一項，整理後是否都還在。新增的欄位不算差異。 */
export function keeps(original: unknown, restored: unknown): boolean {
  if (Array.isArray(original)) {
    return Array.isArray(restored) && original.length === restored.length && original.every((item, i) => keeps(item, restored[i]));
  }
  if (!isSaveObject(original)) return Object.is(original, restored);
  return isSaveObject(restored) && Object.entries(original).every(([key, value]) => keeps(value, restored[key]));
}

// 第 26 版發布後才新增的欄位，寫成 preferences.speed 這種路徑，清單和席位的編號寫成 *。
// 先前的完好存檔沒有這些欄位，沒列進來會被當成缺損。tests/fixtures/saves/v26.json 用來檢查這件事。
const addedLater = new Set<string>([]);

function isComplete(value: unknown, restored: unknown, path = ''): boolean {
  if (Array.isArray(restored)) {
    return Array.isArray(value) && restored.every((item, i) => isComplete(value[i], item, path + '.*'));
  }
  if (!isSaveObject(restored)) return value !== undefined;
  return isSaveObject(value) && Object.entries(restored).every(([key, item]) => {
    const at = path ? path + '.' + key : key;
    return value[key] === undefined ? addedLater.has(at) : isComplete(value[key], item, at);
  });
}

/** 每一項都在，而且整理時不需要更動。 */
export const isIntact = (value: Data, restored: CampaignSave) => keeps(value, restored) && isComplete(value, restored);

// 只增不減的清單。壞掉時兩份合併，寧可多播一次也不漏掉。
const growing = /^(partners|story|pending|hints|claims|costumes\.owned\..+)$/;
const whole = new Set(['interrupted', 'notices']);
const items = (value: unknown): unknown[] => Array.isArray(value) ? value : [];

// 主檔裡有效的席位不動，壞掉的席位先看備份，再補還沒上場的人。
function mendParty(raw: unknown, spare: unknown) {
  const own = items(raw), seats = Array.from({ length: 4 }, (_, i) =>
    heroIds.find(id => id === own[i] && own.indexOf(id) === i));
  return seats.map((hero, i) => {
    if (hero) return hero;
    const from = heroIds.find(id => id === items(spare)[i]);
    return seats[i] = from && !seats.includes(from) ? from : partnerOrder.find(id => !seats.includes(id));
  });
}

// raw 是主檔的原值，restored 是單靠主檔整理出的結果，兩者不同就代表這個值壞了。
function patch(path: string, raw: unknown, restored: unknown, spare: unknown): unknown {
  if (spare === undefined) return raw;
  if (raw === undefined) return spare;
  const key = path.slice(path.lastIndexOf('.') + 1);
  if (key === 'party') return mendParty(raw, spare);
  if (!whole.has(path) && isSaveObject(raw) && isSaveObject(restored)) {
    if (!isSaveObject(spare)) return raw;
    return Object.fromEntries([...new Set([...Object.keys(raw), ...Object.keys(spare)])]
      .map(name => [name, patch(path + '.' + name, raw[name], restored[name], spare[name])]));
  }
  if (growing.test(path)) return keeps(raw, restored) ? raw : [...items(spare), ...items(raw)];
  if (!whole.has(path) && Array.isArray(raw) && Array.isArray(spare)) {
    return Array.from({ length: Math.max(raw.length, spare.length) }, (_, i) =>
      patch(path + '.' + i, raw[i], items(restored)[i], spare[i]));
  }
  return keeps(raw, restored) ? raw : spare;
}

const restore = (value: Data) => restoreCampaign({ ...value, version: campaignVersion });

/**
 * 整理新版主檔。缺損的欄位由較舊的 spare 補，完好的欄位維持主檔內容；spare 也沒有時才用預設值。
 * 劍、夥伴和造型會影響其他欄位是否有效，所以先補紀錄，再補夥伴與造型，最後才是其餘欄位。
 */
export function mend(value: Data, spare?: Data): { save: CampaignSave; repaired: boolean } {
  const plain = restore(value);
  if (isIntact(value, plain)) return { save: plain, repaired: false };
  const mended = { ...value };
  if (spare) {
    const fix = (keys: readonly string[]) => {
      const restored: Data = restore(mended);
      for (const key of keys) mended[key] = patch(key, mended[key], restored[key], spare[key]);
    };
    fix(bossIds);
    fix(['partners', 'claims']);
    const { costumes } = mended;
    if (isSaveObject(costumes) && isSaveObject(spare.costumes)) {
      mended.costumes = { ...costumes, owned: patch('costumes.owned', costumes.owned, restore(mended).costumes.owned, spare.costumes.owned) };
    }
    fix([...new Set([...Object.keys(value), ...Object.keys(spare)])].filter(key => key !== 'version'));
  }
  return { save: restore(mended), repaired: true };
}
