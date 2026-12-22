import { version } from '../../package.json';

// 本機測試站可用 sessionStorage 假裝成別的版本，驗證版本不同時的擋下流程。
// 只有帶本機配對服務設定的測試建置才認這個設定，正式版不受影響。
export function gameVersion(): string {
  if (import.meta.env.VITE_SIGNAL_PORT) {
    try {
      const fake = sessionStorage.getItem('starshore-version');
      if (fake) return fake;
    } catch { /* 無法讀取就用真實版本 */ }
  }
  return version;
}
