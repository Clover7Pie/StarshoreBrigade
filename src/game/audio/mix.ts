// 一個音效由哪幾層疊成。連數越高，音越高、層越多。
import type { FileName, SoundName } from './names';

export interface Layer {
  readonly file: FileName;
  /** 播放速率，也就是音高。 */
  readonly rate: number;
  /** 晚幾秒出聲。 */
  readonly delay: number;
  readonly level: number;
}

/** 1 到 8 連的半音數（大調五聲音階往上爬），再高就停在最高音。 */
const steps = [0, 2, 4, 7, 9, 12, 14, 16];
const pitch = (semitones: number) => 2 ** (semitones / 12);
const layer = (file: FileName, semitones = 0, delay = 0, level = 1): Layer => ({ file, rate: pitch(semitones), delay, level });

export function layersFor(name: SoundName, chain = 1): Layer[] {
  if (name === 'forge') return [layer('forge'), layer('forge', 3, .22, .8)];
  if (name !== 'match') return [layer(name)];
  const n = Math.max(1, Math.floor(chain)), up = steps[Math.min(n, steps.length) - 1]!;
  const layers = [layer('match', up)];
  if (n >= 2) layers.push(layer('match', up + 7, .06, .55));
  if (n >= 3) layers.push(layer('sparkle', up, .03, .6));
  if (n >= 4) layers.push(layer('match', up + 12, .12, .45));
  if (n >= 5) layers.push(layer('bell', up - 12, 0, .8));
  return layers;
}
