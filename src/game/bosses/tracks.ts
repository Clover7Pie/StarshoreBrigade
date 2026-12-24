// 關鍵影格：動作和特效共用同一套讀法。
import type { Easing, Key } from './types';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const curves: Record<Easing, (k: number) => number> = {
  lin: k => k, io: k => k * k * (3 - 2 * k), in: k => k * k, out: k => 1 - (1 - k) ** 2, in3: k => k ** 3, out3: k => 1 - (1 - k) ** 3,
  heave: k => .12 * k + .88 * k ** 4, over: k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, fall: k => k ** 1.9,
};
export type Track = readonly { readonly t: number; readonly v: number; readonly ease: (k: number) => number }[];

/** 把一串關鍵影格整理好；寫錯就說是哪裡。 */
export function track(name: string, keys: readonly Key[], seconds: number, wrong: (what: string) => Error): Track {
  keys.forEach(([t], i) => { if (i && t <= keys[i - 1]![0]) throw wrong(`${name} 的時間沒有遞增（${t}）`); if (t < 0 || t > seconds + 1e-9) throw wrong(`${name} 的時間 ${t} 超出動作長度`); });
  return keys.map(([t, v, easing = 'io']) => { if (!curves[easing]) throw wrong(`${name} 沒有「${easing}」這種緩動`); return { t, v, ease: curves[easing] }; });
}
export function read(track: Track, t: number) {
  if (t <= track[0]!.t) return track[0]!.v;
  for (let i = 1; i < track.length; i++) { const a = track[i - 1]!, b = track[i]!; if (t < b.t) return a.v + (b.v - a.v) * b.ease(clamp((t - a.t) / (b.t - a.t))); }
  return track.at(-1)!.v;
}
