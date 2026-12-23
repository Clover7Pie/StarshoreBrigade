import { backupKey as legacyBackupKey, legacyKeys, progressKey } from '../../hunt/progress';
import { effectsKey, followKey, isHuntEffects, isSaveObject, normalizeBattlePreferences, parseSaveObject } from '../../hunt/progress-settings';
import { bossIds } from '../../hunt/roster';
import { importProgress } from '../../hunt/save-transfer';
import { campaignVersion, newCampaign, restoreCampaign, type CampaignSave } from './save';
import { mend } from './mend';

export const campaignKey = 'starshore.hunt.port.26';
/** 上一次成功寫入前的內容。 */
const backupKey = campaignKey + '.backup';
/** 升級前的舊版原文。 */
const upgradeKey = campaignKey + '.upgrade';
/** 讀不懂或缺損的主檔原文。 */
const damagedKey = campaignKey + '.damaged';
/** 主檔缺損當時的備份原文。備份位置之後會繼續輪替，所以另存。 */
const rescueKey = campaignKey + '.rescue';
/** 最近一次匯入前的進度。 */
const replacedKey = campaignKey + '.replaced';
// 舊版位置只讀不寫。最後一個是舊版升到第 25 版時自己留的備份。
const olderKeys = [progressKey, ...legacyKeys, legacyBackupKey];
const legacyVersion = 25;

const messages = {
  damaged: '目前的存檔已損毀，原檔會另外保留。',
  restored: '已改用上一份備份，最後一次的變更可能沒有包含在內。',
  repaired: '存檔有部分欄位損毀。能從備份找回的已經補上，其餘使用預設值，原檔會另外保留。',
  legacyDamaged: '有一份舊版存檔已損毀，無法讀取，原檔沒有更動。',
  legacyRepaired: '舊版存檔有部分欄位損毀，已用預設值補上，原檔沒有更動。',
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

// 較早的版本把戰鬥偏好放在存檔外面，還沒有存檔的人也可能改過。
function outsidePreferences(disk: Disk) {
  const effects = disk.getItem(effectsKey);
  return { autoFollow: disk.getItem(followKey) !== 'false', effects: isHuntEffects(effects) ? effects : null };
}

function upgrade(disk: Disk, value: Data) {
  const inside = isSaveObject(value.preferences) ? value.preferences : {};
  return restoreCampaign({ ...value, preferences: { ...inside, ...normalizeBattlePreferences(inside, outsidePreferences(disk)) } });
}

// 舊版轉移檔的檢查剛好能分辨欄位型別是否正確。
function soundLegacy(raw: string) {
  try { return !!importProgress(raw, bossIds); } catch { return false; }
}

/** 主檔缺損時可以拿來補的內容，必須是同一份進度的較早版本。 */
function spareFor(disk: Disk): Data | undefined {
  const raw = disk.getItem(backupKey);
  const backup = inspect(raw, campaignVersion);
  if (backup.state === 'ready') return backup.value;
  // 從沒輪替過備份，表示主檔就是升級後寫下的第一份。
  const origin = inspect(raw === null ? disk.getItem(upgradeKey) : null, legacyVersion);
  if (origin.state === 'ready') return upgrade(disk, origin.value);
}

/** 讀取本機存檔，必要時由備份或舊版升級。開啟時只讀，第一次更新才寫入。 */
export function openCampaign(access: () => Disk = () => localStorage) {
  const issues: SaveIssue[] = [];
  const report = (code: SaveIssue['code']) => {
    if (!issues.some(item => item.code === code)) issues.push(issue(code));
  };
  let save: CampaignSave | undefined;
  let known: string | null = null;       // 最後一次讀到或寫入的主檔原文
  let knownBackup: string | null = null; // 當時的備份原文，不同就表示別的分頁寫過
  let original: string | null = null;    // 升級來源，寫入新位置前要先留存
  let blocked: 'newer' | 'unreadable' | null = null;
  let unsaved = false;

  try {
    const disk = access();
    known = disk.getItem(campaignKey);
    knownBackup = disk.getItem(backupKey);
    const main = inspect(known, campaignVersion);
    if (main.state === 'ready') {
      const mended = mend(main.value, spareFor(disk));
      save = mended.save;
      if (mended.repaired) report('repaired');
    } else {
      if (main.state === 'newer') blocked = 'newer';
      if (main.state !== 'missing') report(main.state);
      const spare = inspect(knownBackup, campaignVersion);
      if (spare.state === 'ready') {
        const mended = mend(spare.value);
        save = mended.save;
        report('restored');
        if (mended.repaired) report('repaired');
      } else if (spare.state === 'newer') {
        blocked = 'newer';
        report('newer');
      }
    }
    for (const key of save ? [] : olderKeys) {
      const raw = disk.getItem(key);
      const older = inspect(raw, legacyVersion);
      if (older.state === 'ready') {
        save = upgrade(disk, older.value);
        original = raw;
        if (!soundLegacy(raw!)) report('legacyRepaired');
        break;
      }
      if (older.state !== 'missing') report('legacyDamaged');
    }
    save ??= newCampaign(outsidePreferences(disk));
  } catch {
    // 不確定原本有什麼內容時，整場都不寫入。
    blocked = 'unreadable';
    report('unreadable');
  }
  let active = save ?? newCampaign();

  // 其他分頁可能已經寫過，先接上最新內容再套用這次的變更。
  function sync(): SaveIssue['code'] | null {
    if (blocked) return blocked;
    try {
      const disk = access();
      const raw = disk.getItem(campaignKey);
      if (raw === known) return null;
      const latest = inspect(raw, campaignVersion);
      if (latest.state === 'newer') return blocked = 'newer';
      if (latest.state === 'ready' && unsaved) return 'conflict';
      if (latest.state !== 'missing') {
        // 沒有別的分頁寫過時，使用中的進度比備份新。
        const spare = disk.getItem(backupKey) === knownBackup || unsaved ? undefined : spareFor(disk);
        const mended = latest.state === 'ready' ? mend(latest.value, spare ?? active) : { save: spare ? mend(spare).save : active, repaired: false };
        active = mended.save;
        if (latest.state === 'damaged') report('damaged');
        if (mended.repaired) report('repaired');
        if (latest.state === 'ready') original = null;
      }
      known = raw;
      return null;
    } catch {
      return 'unwritable';
    }
  }

  function commit(next: CampaignSave, replacing = false): SaveIssue['code'] | null {
    try {
      const disk = access();
      const raw = disk.getItem(campaignKey), text = JSON.stringify(next);
      const main = inspect(raw, campaignVersion);
      if (main.state === 'newer') return 'newer';
      // 空間不夠兩份時，先保住最新進度。
      const spare = (key: string, value: string) => {
        try { disk.setItem(key, value); return true; } catch { return false; }
      };
      if (raw !== text) {
        if (original !== null) stash(disk, upgradeKey, original);
        if (main.state === 'ready' && !mend(main.value).repaired) spare(replacing ? replacedKey : backupKey, raw!);
        else {
          // 任何一份原文留不下來就整個不寫，主檔和備份都維持原樣。
          const backup = disk.getItem(backupKey);
          if (backup) stash(disk, rescueKey, backup);
          if (raw !== null) stash(disk, damagedKey, raw);
        }
        disk.setItem(campaignKey, text);
      }
      // 匯入後的備份必須是同一份進度，不能留著匯入前的內容日後拿來補欄位。
      if (replacing && !spare(backupKey, text)) spare(backupKey, '');
      known = text;
      knownBackup = disk.getItem(backupKey);
      original = null;
      return null;
    } catch {
      return 'unwritable';
    }
  }

  return {
    get save() { return active; },
    /** 遇到的狀況，依序顯示給玩家。多半在開啟時發生，遊玩途中發現主檔損毀也會加進來。 */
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
      const code = blocked === 'newer' ? blocked : commit(incoming, true);
      if (code) return issue(code);
      active = incoming;
      blocked = null;
      unsaved = false;
      return null;
    },
  };
}
