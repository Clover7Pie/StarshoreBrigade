// 重新載入後直接走到某個畫面，例如匯入進度後回港口。
const key = 'starshore.goto';

export function gotoAfterReload(screen: string) {
  try { sessionStorage.setItem(key, screen); } catch { /* 記不住就停在標題 */ }
  location.reload();
}

/** 取出並清掉要去的畫面。 */
export function arrival(): string | null {
  try {
    const screen = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return screen;
  } catch { return null; }
}
