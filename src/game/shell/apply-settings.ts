// 把偏好套到舞台和整個介面上。
import type { Stage } from '../stage/stage';
import type { Settings } from './settings';
import './calm.css';

type Source = Settings & { on(listener: (now: Settings) => void): () => void };

export function applySettings(settings: Source, stage: Pick<Stage, 'calm' | 'quality'>, root: { dataset: DOMStringMap }) {
  let calm: boolean | undefined, quality: Settings['quality'] | undefined;
  const apply = (now: Settings) => {
    // 只在真的改變時套用：重設同一個「自動」會把已經降下來的畫質拉回高。
    if (now.calm !== calm) { calm = stage.calm = now.calm; if (calm) root.dataset.calm = ''; else delete root.dataset.calm; }
    if (now.quality !== quality) quality = stage.quality = now.quality;
  };
  apply(settings);
  return settings.on(apply);
}
