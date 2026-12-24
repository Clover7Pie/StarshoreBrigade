// 音量偏好。用自己的設定鍵，不碰遊戲存檔。
export interface AudioSettings { readonly music: number; readonly sfx: number; readonly muted: boolean }

export const settingsKey = 'starshore.audio';
export const defaults: AudioSettings = { music: .6, sfx: .8, muted: false };

export const volume = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;

export type Disk = Pick<Storage, 'getItem' | 'setItem'>;

export function loadSettings(disk: () => Disk): AudioSettings {
  try {
    const saved = JSON.parse(disk().getItem(settingsKey) ?? 'null') as Partial<AudioSettings> | null;
    return { music: volume(saved?.music, defaults.music), sfx: volume(saved?.sfx, defaults.sfx), muted: saved?.muted === true };
  } catch { return defaults; }
}

export function saveSettings(disk: () => Disk, settings: AudioSettings) {
  try { disk().setItem(settingsKey, JSON.stringify(settings)); } catch { /* 存不了就只有這次有效 */ }
}
