// 玩家偏好的唯一接口：戰鬥、港口和其他畫面都從這裡讀取與監聽。
//
//     settings.speed                                    // 1 或 2
//     const off = settings.on(now => { session.speed = now.speed; });
//
// 速度、演出、自動追擊和畫質寫在戰役存檔的偏好裡。音量不在這裡：唯一的來源是 `audio`
// （它自己的設定鍵 `starshore.audio`），用 `audio.settings`、`audio.setVolume`、`audio.onChange`。
import { openCampaign, type SaveIssue } from '../campaign/store';
import type { Quality } from '../stage/quality';

export interface Settings {
  /** 戰鬥速度。 */
  readonly speed: 1 | 2;
  /** 簡化演出，等於減少動態。玩家沒選過時跟著系統的「減少動態」。 */
  readonly calm: boolean;
  /** 第一對就守住時自動追擊；關掉是讓玩家自己選。 */
  readonly autoFollow: boolean;
  readonly quality: Quality;
}

const qualities: readonly unknown[] = ['auto', 'high', 'mid', 'low'] satisfies Quality[];

type Campaign = Pick<ReturnType<typeof openCampaign>, 'save' | 'update'>;

export function createSettings(open: () => Campaign, reduced: () => boolean) {
  let campaign: Campaign | undefined, now: Settings | undefined;
  const listeners = new Set<(settings: Settings) => void>();

  function read(): Settings {
    const { speed, effects, autoFollow, quality } = (campaign ??= open()).save.preferences;
    return {
      speed, autoFollow,
      calm: effects === null ? reduced() : effects === 'simple',
      quality: qualities.includes(quality) ? quality as Quality : 'auto',
    };
  }
  const current = () => now ??= read();

  return {
    get speed() { return current().speed; },
    get calm() { return current().calm; },
    get autoFollow() { return current().autoFollow; },
    get quality() { return current().quality; },
    /** 改了立即通知並寫進存檔。寫不進去時本次仍有效，回傳原因。 */
    set({ calm, ...change }: Partial<Settings>): SaveIssue | null {
      current();
      const patch = { ...change, ...calm === undefined ? {} : { effects: calm ? 'simple' as const : 'full' as const } };
      const { problem } = campaign!.update(save => ({ save: { ...save, preferences: { ...save.preferences, ...patch } } }));
      now = read();
      for (const listener of listeners) listener(now);
      return problem;
    },
    /** 偏好改變時呼叫，回傳取消用的函式。 */
    on(listener: (settings: Settings) => void): () => void { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

// 第一次用到才讀存檔，單純載入這個檔案不碰瀏覽器。
export const settings = createSettings(() => openCampaign(), () => matchMedia('(prefers-reduced-motion: reduce)').matches);
