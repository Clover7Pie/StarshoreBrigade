import { backupKey as legacyBackupKey, legacyKeys, progressKey } from '../../hunt/progress';
import { effectsKey, followKey, isHuntEffects, isSaveObject, normalizeBattlePreferences, parseSaveObject } from '../../hunt/progress-settings';
import { bossIds } from '../../hunt/roster';
import { campaignVersion, newCampaign, restoreCampaign, type CampaignSave } from './save';
import { keeps } from './transfer';

export const campaignKey = 'starshore.hunt.port.26';
/** 上一次成功寫入前的內容。 */
const backupKey = campaignKey + '.backup';
/** 升級前的舊版原文。 */
const upgradeKey = campaignKey + '.upgrade';
/** 讀不懂或缺損的原文。 */
const damagedKey = campaignKey + '.damaged';
// 舊版位置只讀不寫。最後一個是舊版升到第 25 版時自己留的備份。
const olderKeys = [progressKey, ...legacyKeys, legacyBackupKey];
const legacyVersion = 25;

const messages = {
  damaged: '目前的存檔已損毀，原檔會另外保留。',
  restored: '已改用上一份備份，最後一次的變更可能沒有包含在內。',
  repaired: '存檔有部分欄位損毀，已用預設值補上，原檔會另外保留。',
  legacyDamaged: '有一份舊版存檔已損毀，無法讀取，原檔沒有更動。',
  newer: '這份存檔來自更新的版本，請先更新遊戲。原檔沒有更動，這次的進度不會保留。',
  unreadable: '瀏覽器不允許讀取存檔，這次的進度不會保留。',
  unwritable: '無法寫入存檔，原有進度已保留，這次的變更僅本次有效。',
  conflict: '另一個分頁已更新存檔，這一頁的變更沒有寫入。請重新整理。',
} as const;
export type SaveIssue = { code: keyof typeof messages; message: string };
const issue = (code: SaveIssue['code']): SaveIssue => ({ code, message: messages[code] });

type Disk = Pick<Storage, 'getItem' | 'setItem'>;
type Data = Record<string, unknown>;

function inspect(raw: string | null, version: number): { state: 'missing' | 'damaged' | 'newer' } | { state: 'ready'; value: Data } {
  if (raw === null) return { state: 'missing' };
  const value = parseSaveObject(raw);
  if (!value) return { state: 'damaged' };
  if (typeof value.version === 'number' && value.version > version) return { state: 'newer' };
  // 讀得出來但完全沒有存檔內容的，不能當成空白進度覆寫。
  return ['team', 'party', ...bossIds].some(key => Object.hasOwn(value, key)) ? { state: 'ready', value } : { state: 'damaged' };
}

// 同名位置已有別的內容時換下一個編號，不蓋掉先前留下的原文。
function stash(disk: Disk, key: string, raw: string) {
  for (let i = 1; ; i++) {
    const slot = i === 1 ? key : key + '.' + i;
    const kept = disk.getItem(slot);
    if (kept === raw) return;
    if (kept === null) return disk.setItem(slot, raw);
  }
}

const current = (value: Data) => restoreCampaign({ ...value, version: campaignVersion });

function upgrade(disk: Disk, value: Data) {
  // 較早的版本把戰鬥偏好放在存檔外面。
  const effects = disk.getItem(effectsKey);
  const outside = { autoFollow: disk.getItem(followKey) !== 'false', effects: isHuntEffects(effects) ? effects : null };
  const inside = isSaveObject(value.preferences) ? value.preferences : {};
  return restoreCampaign({ ...value, preferences: { ...inside, ...normalizeBattlePreferences(inside, outside) } });
}

/** 讀取本機存檔，必要時由備份或舊版升級。開啟時只讀，第一次更新才寫入。 */
export function openCampaign(access: () => Disk = () => localStorage) {
  const issues: SaveIssue[] = [];
  let save: CampaignSave | undefined;
  let known: string | null = null;     // 最後一次讀到或寫入的主檔原文
  let original: string | null = null;  // 升級來源，寫入新位置前要先留存
  let patched: string | null = null;   // 補過欄位的主檔原文
  let blocked: 'newer' | 'unreadable' | null = null;
  let unsaved = false;

  try {
    const disk = access();
    known = disk.getItem(campaignKey);
    const main = inspect(known, campaignVersion);
    if (main.state === 'ready') {
      save = current(main.value);
      if (!keeps(main.value, save)) {
        patched = known;
        issues.push(issue('repaired'));
      }
    } else {
      if (main.state === 'newer') blocked = 'newer';
      if (main.state !== 'missing') issues.push(issue(main.state));
      const spare = inspect(disk.getItem(backupKey), campaignVersion);
      if (spare.state === 'ready') {
        save = current(spare.value);
        issues.push(issue('restored'));
      } else if (spare.state === 'newer' && !blocked) {
        blocked = 'newer';
        issues.push(issue('newer'));
      }
    }
    for (const key of save ? [] : olderKeys) {
      const raw = disk.getItem(key);
      const older = inspect(raw, legacyVersion);
      if (older.state === 'ready') {
        save = upgrade(disk, older.value);
        original = raw;
        break;
      }
      if (older.state !== 'missing' && !issues.some(({ code }) => code === 'legacyDamaged')) issues.push(issue('legacyDamaged'));
    }
  } catch {
    // 不確定原本有什麼內容時，整場都不寫入。
    blocked = 'unreadable';
    issues.push(issue('unreadable'));
  }
  let active = save ?? newCampaign();

  // 其他分頁可能已經寫過，先接上最新內容再套用這次的變更。
  function sync(): SaveIssue['code'] | null {
    if (blocked) return blocked;
    try {
      const raw = access().getItem(campaignKey);
      if (raw === known) return null;
      const latest = inspect(raw, campaignVersion);
      if (latest.state === 'newer') return blocked = 'newer';
      if (latest.state === 'ready') {
        if (unsaved) return 'conflict';
        active = current(latest.value);
        patched = keeps(latest.value, active) ? null : raw;
        original = null;
      }
      known = raw;
      return null;
    } catch {
      return 'unwritable';
    }
  }

  function commit(next: CampaignSave): SaveIssue['code'] | null {
    try {
      const disk = access();
      const raw = disk.getItem(campaignKey), text = JSON.stringify(next);
      if (raw !== text) {
        const { state } = inspect(raw, campaignVersion);
        if (state === 'newer') return 'newer';
        if (original !== null) stash(disk, upgradeKey, original);
        if (raw !== null && (state === 'damaged' || raw === patched)) stash(disk, damagedKey, raw);
        else if (raw !== null) {
          try { disk.setItem(backupKey, raw); } catch { /* 空間不夠兩份時，先保住最新進度。 */ }
        }
        disk.setItem(campaignKey, text);
      }
      known = text;
      original = patched = null;
      return null;
    } catch {
      return 'unwritable';
    }
  }

  return {
    get save() { return active; },
    /** 開啟時遇到的狀況，依序顯示給玩家。 */
    issues: issues as readonly SaveIssue[],
    /** 套用一次變更並寫入。寫不進去時本次仍有效，problem 說明原因。 */
    update<R extends { save: CampaignSave }>(change: (save: CampaignSave) => R): { result: R; problem: SaveIssue | null } {
      const stopped = sync();
      const result = change(active);
      active = result.save;
      const code = stopped ?? commit(active);
      unsaved = code !== null;
      return { result, problem: code && issue(code) };
    },
    /** 玩家確認匯入後整份取代。失敗時使用中的進度不變。 */
    replace(incoming: CampaignSave): SaveIssue | null {
      const code = blocked === 'newer' ? blocked : commit(incoming);
      if (code) return issue(code);
      active = incoming;
      blocked = null;
      unsaved = false;
      return null;
    },
  };
}
