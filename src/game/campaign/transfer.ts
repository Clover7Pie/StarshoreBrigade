import { isSaveObject } from '../../hunt/progress-settings';
import { importProgress } from '../../hunt/save-transfer';
import { bossIds } from '../../hunt/roster';
import { campaignVersion, restoreCampaign, type CampaignSave } from './save';

const format = 'starshore.hunt.progress';
// 第 1 版裝第 25 版以前的進度。升到第 2 版，舊網頁讀到時會說明版本不受支援。
const fileVersion = 2;

type Data = Record<string, unknown>;

/** 原本有的每一項，整理後是否都還在。新增的欄位不算差異。 */
export function keeps(original: unknown, restored: unknown): boolean {
  if (Array.isArray(original)) {
    return Array.isArray(restored) && original.length === restored.length && original.every((item, i) => keeps(item, restored[i]));
  }
  if (!isSaveObject(original)) return Object.is(original, restored);
  return isSaveObject(restored) && Object.entries(original).every(([key, value]) => keeps(value, restored[key]));
}

export function exportCampaign(progress: CampaignSave) {
  return JSON.stringify({ format, version: fileVersion, progress }, null, 2);
}

/** 讀取轉移檔，新舊版皆可。內容有問題就丟出可直接顯示的原因，不回傳修補過的結果。 */
export function importCampaign(raw: string): CampaignSave {
  let file: unknown;
  try { file = JSON.parse(raw); } catch { /* 空白與損毀的說明由舊版讀取程式提供。 */ }
  const wrapped = isSaveObject(file) && file.format === format;
  const progress: unknown = wrapped ? (file as Data).progress : file;
  const newer = (value: unknown, limit: number) => typeof value === 'number' && value > limit;
  if (wrapped && newer((file as Data).version, fileVersion) || isSaveObject(progress) && newer(progress.version, campaignVersion)) {
    throw Error('這份進度來自更新的版本，請先更新遊戲再匯入。');
  }
  if (!isSaveObject(progress) || progress.version !== campaignVersion) return restoreCampaign(importProgress(raw, bossIds));
  // 沿用的欄位照舊版規則檢查，新增的欄位必須原樣通過整理。
  importProgress(JSON.stringify({ ...progress, version: 25 }), bossIds);
  const save = restoreCampaign(progress);
  if (!keeps(progress, save)) throw Error('存檔內容無效，請檢查進度檔案。');
  return save;
}
