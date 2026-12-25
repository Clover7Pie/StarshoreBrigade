// 聲音素材的登記。一個檔案一個資料夾，格式是一般的素材登記再加 `sound` 一段。
// 這裡不引用瀏覽器或 Vite 的東西，測試和之後的製作名單都能直接用。
import type { AssetEntry } from '../shell/asset-rules';
import { fileKeys } from './names';

export interface AudioEntry extends AssetEntry {
  readonly sound: {
    /** 作品名。 */
    readonly title: string;
    /** 音量校正（分貝），讓不同來源聽起來一樣大。0 是原音量。 */
    readonly gainDb: number;
    /** 署名文字，製作名單照抄。改過的檔案要寫改了什麼。 */
    readonly credit: string;
    /** 授權條款的網址。 */
    readonly licenseUrl: string;
    /** 是否循環。 */
    readonly loop?: boolean;
    /** 循環起訖（秒）。前奏接循環段、或修掉 MP3 頭尾空白時填。 */
    readonly loopStart?: number;
    readonly loopEnd?: number;
    /** 升調段的起點（秒），第四階從這裡播。 */
    readonly high?: number;
  };
}

/** 能在公開專案裡重新散布又能商用的授權。 */
export const allowedLicenses = ['CC0 1.0', 'CC BY 3.0', 'CC BY 4.0'] as const;

/** 磁碟上的聲音登記有什麼問題。空陣列代表可以發布。 */
export function audioProblems(entries: readonly AudioEntry[]): string[] {
  const problems: string[] = [];
  const filled = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
  for (const entry of entries) {
    const at = entry.id, key = at.replace(/^audio\//, ''), sound = entry.sound;
    const need = (value: unknown, what: string) => { if (!filled(value)) problems.push(`${at} 缺${what}`); };
    if (!fileKeys.includes(key)) problems.push(`${at} 不是程式認得的聲音名稱`);
    if (entry.kind !== 'audio') problems.push(`${at} 的種類要寫 audio`);
    if (entry.scene === 'title') problems.push(`${at} 點擊後才下載，場景不要寫 title`);
    need(entry.source?.method, '來源');
    need(entry.source?.author, '作者');
    need(entry.source?.url, '網址');
    need(entry.license?.terms, '授權條文');
    need(sound?.title, '作品名');
    need(sound?.credit, '署名');
    need(sound?.licenseUrl, '授權網址');
    if (!allowedLicenses.includes(entry.license?.name as typeof allowedLicenses[number]))
      problems.push(`${at} 的授權要是 ${allowedLicenses.join('、')} 之一`);
    if (!Number.isFinite(sound?.gainDb)) problems.push(`${at} 缺音量校正`);
    if (key.startsWith('music-') && typeof sound?.loop !== 'boolean') problems.push(`${at} 沒寫是否循環`);
  }
  return problems;
}
