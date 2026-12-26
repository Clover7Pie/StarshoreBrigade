import { version } from '../../package.json';

// 連線的版本號：房間規則、配裝欄位或戰鬥同步有改就往上加，版本不同的人不能進同一間房。
// 0.1.0：全員解鎖才能選首領、配裝加造型、收穫改記新存檔。
export const onlineVersion = '0.1.0';
/** 改版前的版本號。以前下載的離線版還停在這一號，不能和現在的遊戲進同一間房。 */
export const legacyVersion = version;

// 本機測試站可用 sessionStorage 假裝成別的版本，驗證版本不同時的擋下流程。
// 只有帶本機配對服務設定的測試建置才認這個設定，正式版不受影響。
export function gameVersion(own: string = onlineVersion): string {
  if (import.meta.env.VITE_SIGNAL_PORT) {
    try {
      const fake = sessionStorage.getItem('starshore-version');
      if (fake) return fake;
    } catch { /* 無法讀取就用真實版本 */ }
  }
  return own;
}
