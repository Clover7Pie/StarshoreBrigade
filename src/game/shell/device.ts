/** 這台裝置能做什麼。只在這裡問瀏覽器，其他地方不自己判斷機型。 */
export interface Device {
  readonly touch: boolean;
  readonly apple: boolean;
  /** 貼圖大小：手機用小的。 */
  readonly textures: 'full' | 'small';
  /** 玩家要求減少動態。 */
  readonly calm: boolean;
}

export function readDevice(): Device {
  const touch = matchMedia('(pointer: coarse)').matches;
  return {
    touch,
    // iPadOS 會自稱 Mac，用觸控點數分辨。
    apple: /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
    textures: Math.min(screen.width, screen.height) <= 540 ? 'small' : 'full',
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

/** 直接在舞台開 WebGL 2，讓 Stage 的 WebGLRenderer 沿用同一個繪圖環境。 */
export function open3D(canvas: HTMLCanvasElement): WebGL2RenderingContext | 'unsupported' | 'blocked' {
  try {
    // 第一次開啟時決定抗鋸齒與顯示卡選擇，須和 Stage 一致。其他屬性沿用 WebGL 2 預設值。
    const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    return context ?? ('WebGL2RenderingContext' in window ? 'blocked' : 'unsupported');
  } catch { return 'blocked'; }
}

/**
 * 觸控裝置按開始時進全螢幕並鎖橫向，要在點擊當下呼叫。
 * iPhone 不支援、玩家拒絕、內嵌瀏覽器禁止都很正常，一律安靜略過。
 */
export async function goLandscape(device: Device): Promise<void> {
  if (!device.touch) return;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?(to: string): Promise<void> } | undefined)?.lock?.('landscape');
  } catch { /* 維持原樣就能玩 */ }
}
