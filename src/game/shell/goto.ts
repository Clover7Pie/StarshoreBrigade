// 重新載入後直接走到某個畫面，例如匯入進度後回港口、連線時重新整理回到大廳。
import type { Navigator } from './navigator';

const key = 'starshore.goto';

export function gotoAfterReload(screen: string) {
  try { sessionStorage.setItem(key, screen); } catch { /* 記不住就停在標題 */ }
  location.reload();
}

/** 預看目的地；還要先載入標題時，保留到載入完成再取出。 */
export function peekArrival() {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

/** 取出並清掉要去的畫面。 */
export function arrival(): string | null {
  try {
    const screen = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return screen;
  } catch { return null; }
}

/** 人在連線房間（含房間裡的戰鬥）時記著：重新整理或分頁被系統收掉再開，直接回大廳接著重連，不用重走一遍劇情和港口。要在 arrival 之後呼叫。 */
export function rememberRoom(nav: Navigator) {
  nav.onChange(() => {
    try {
      if (nav.path.includes('room')) sessionStorage.setItem(key, 'room');
      else if (sessionStorage.getItem(key) === 'room') sessionStorage.removeItem(key);
    } catch { /* 記不住就停在標題 */ }
  });
}
