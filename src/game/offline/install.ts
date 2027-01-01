// 「加到主畫面」和備份提醒的判斷。只有蘋果手機與平板需要：瀏覽器版和主畫面版的存檔分開，太久沒開還可能被清掉。
import { bossIds } from '../../hunt/roster';
import type { CampaignSave } from '../campaign/save';

export const browserKey = 'starshore.install.browser';
export const backupKey = 'starshore.install.backup';
type Disk = Pick<Storage, 'getItem' | 'setItem'>;

const memory = new Map<string, string>();
const fallback: Disk = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => void memory.set(key, value) };
/** 封鎖儲存時，光是讀 `localStorage` 就會丟例外：改記在記憶體裡。 */
export function disk(): Disk {
  try { return localStorage; } catch { return fallback; }
}

/** 從主畫面打開的。按「開始」進的全螢幕也會符合 display-mode: fullscreen，那種不算。 */
export function standalone(): boolean {
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
    || matchMedia('(display-mode: standalone)').matches || !document.fullscreenElement && matchMedia('(display-mode: fullscreen)').matches;
}

export const hasProgress = (save: CampaignSave) => save.scene !== 'prologue' || save.story.length > 0 || bossIds.some(id => save[id].seen);

export function needsGuide(apple: boolean, installed: boolean, disk: Disk): boolean {
  if (!apple || installed) return false;
  try { return disk.getItem(browserKey) === null; } catch { return true; }
}

/** 瀏覽器（安卓的 Chrome、Edge 等）說「現在可以安裝」時給的東西，每一個只能問一次。 */
interface InstallOffer extends Event { prompt(): Promise<unknown>; readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }> }
let offer: InstallOffer | null = null;
const offered = new Set<() => void>();
const setOffer = (next: InstallOffer | null) => { offer = next; for (const listener of offered) listener(); };
// 可能在遊戲載入途中就來，所以一開始就聽著。攔下來是為了不讓瀏覽器自己跳出安裝列蓋住畫面，由設定裡的按鈕決定什麼時候問。
globalThis.addEventListener?.('beforeinstallprompt', event => { event.preventDefault(); setOffer(event as InstallOffer); });
globalThis.addEventListener?.('appinstalled', () => setOffer(null));

/** 現在能不能請瀏覽器安裝。 */
export const installable = () => offer !== null;
/** 能不能安裝改變時通知，回傳取消用的函式。 */
export function onInstallable(listener: () => void) { offered.add(listener); return () => { offered.delete(listener); }; }
/** 請瀏覽器問玩家要不要安裝，要在點擊當下呼叫。回傳有沒有裝。 */
export async function install(): Promise<boolean> {
  const now = offer;
  if (!now) return false;
  setOffer(null);
  await now.prompt();
  return (await now.userChoice).outcome === 'accepted';
}

interface Backup { readonly off?: boolean; readonly count?: number }
export function readBackup(disk: Disk): Backup {
  try { const value = JSON.parse(disk.getItem(backupKey) ?? '{}') as Backup; return typeof value === 'object' && value ? value : {}; } catch { return {}; }
}
export function writeBackup(disk: Disk, change: Backup) {
  try { disk.setItem(backupKey, JSON.stringify({ ...readBackup(disk), ...change })); } catch { /* 記不住就下次再提醒 */ }
}

export const beatenCount = (save: CampaignSave) => bossIds.filter(id => save[id].wins > 0).length;

/** 打贏了新的首領、還沒提醒過。 */
export function backupDue(apple: boolean, installed: boolean, save: CampaignSave, disk: Disk): boolean {
  const { off, count = 0 } = readBackup(disk);
  return apple && !installed && !off && beatenCount(save) > count;
}
