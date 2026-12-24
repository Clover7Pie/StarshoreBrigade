// 特效：手繪的浪、漩渦、碎石，跟著動作的時間走。這裡只算每一片在哪裡、長什麼樣，同一時刻永遠算出同樣的結果。
import { rad } from '../puppet/skeleton';
import type { BossPosture, BossSkeleton } from './skeleton';
import { read, type Track, track } from './tracks';
import type { BossAction, EffectChannel, EffectSpec, ShowLayout } from './types';

const channels = { x: 0, y: 0, s: 1, sx: 1, sy: 1, r: 0, spin: 0, lean: 0, a: 1, cut: 0, white: 0 } as const satisfies Record<EffectChannel, number>;
/** 某一刻的一片特效：用哪張圖、對準點在定稿座標的哪裡，和各個數值。 */
export type EffectNow = Record<EffectChannel, number> & { art: string };

export class Effect {
  private readonly tracks: readonly (readonly [EffectChannel, Track])[];
  constructor(readonly spec: EffectSpec, index: number, action: BossAction, skeleton: BossSkeleton, wrong: (what: string) => Error) {
    const { from, seconds, keys, on, art } = spec, which = `第 ${index + 1} 個特效（${this.arts[0]}）`;
    if (!(from >= 0 && seconds > 0 && from + seconds <= action.seconds + 1e-9)) throw wrong(`${which}的時間超出動作長度`);
    if (on && !skeleton.rig.marks[on]) throw wrong(`${which}跟著不存在的點「${on}」`);
    if (typeof art !== 'string' && (!art.length || art[0]![0] !== 0)) throw wrong(`${which}換張的第一格要從 0 秒開始`);
    this.tracks = Object.entries(keys ?? {}).map(([name, list]) => {
      if (!(name in channels)) throw wrong(`${which}沒有「${name}」這個數值`);
      return [name as EffectChannel, track(`${which}的 ${name}`, list, seconds, wrong)];
    });
  }
  /** 會用到的每一張圖。 */
  get arts(): readonly string[] { const { art } = this.spec; return typeof art === 'string' ? [art] : art.map(([, name]) => name); }

  /** 動作第 t 秒的樣子。還沒出現或已經結束就是 null。 */
  at(t: number, posture: BossPosture): EffectNow | null {
    const { from, seconds, art, at, on, fly, orbit, half } = this.spec, past = t - from;
    if (past < 0 || past >= seconds) return null;
    const now: EffectNow = { ...channels, art: typeof art === 'string' ? art : art.filter(([start]) => past >= start - 1e-9).at(-1)![1] };
    for (const [name, list] of this.tracks) now[name] = read(list, past);
    const [ox, oy] = on ? posture.mark(on) : [0, 0];
    now.x += at[0] + ox; now.y += at[1] + oy;
    if (fly) { const [vx, vy, fall, turn] = fly; now.x += vx * past; now.y += vy * past + fall * past * past / 2; now.r += turn * past; }
    if (orbit) {
      const [rx, ry, speed, start] = orbit, angle = (start + speed * past) * rad, near = Math.sin(angle);
      // 轉到另一半時由另一層的那片來畫。
      if (half && (half === 'near') !== near >= 0) return null;
      now.x += Math.cos(angle) * rx * now.s; now.y += near * ry * now.s; now.s = 1 + near * .18;
    }
    return now;
  }
}

/** 每片都切成同樣的格子，才能共用一份索引。 */
export const cells = 6, corners = (cells + 1) ** 2;
/** 水面的晃動一秒換幾張，和手繪動畫一樣一格一格動。 */
const drawn = 12;

/**
 * 把一片特效攤成格子點：`spots` 是定稿座標的 x、y，`local` 是離對準點多遠（原圖像素）和靠近還是靠後。
 * stir 是水的晃動幅度。
 */
export function lay(now: EffectNow, { flat = 1, flip, half: part, orbit }: EffectSpec, { size: [w, h], pivot: [px, py], water }: ShowLayout['arts'][string], time: number, stir: number, spots: Float32Array, local: Float32Array, from: number) {
  const half = orbit ? undefined : part, { x, y, s, sx, sy, r, spin, lean } = now, cs = Math.cos(spin * rad), sn = Math.sin(spin * rad), cr = Math.cos(r * rad), sr = Math.sin(r * rad), kx = s * sx * (flip ? -1 : 1), ky = s * sy * flat, beat = Math.floor(time * drawn + 1e-6) / drawn, side = half === 'far' ? -1 : 1;
  for (let j = 0, i = from; j <= cells; j++) for (let k = 0; k <= cells; k++, i++) {
    const lx = (k / cells - px) * w, ly = (j / cells - py) * h, up = py > 0 ? Math.max(0, 1 - j / cells / py) : 0;
    const ax = (lx * cs - ly * sn) * kx, ay = (lx * sn + ly * cs) * ky;
    const wave = water ? stir * up * Math.min(14, h * .02) : 0, bx = ax + lean * up * up + wave * Math.sin(beat * 9 + j * .9 + x * .02), by = ay + wave * .6 * Math.sin(beat * 11 + k * 1.1 + x * .03);
    spots[i * 2] = x + bx * cr - by * sr; spots[i * 2 + 1] = y + bx * sr + by * cr;
    local[i * 3] = lx; local[i * 3 + 1] = ly; local[i * 3 + 2] = half ? side * (lx * sn + ly * cs) : 1;
  }
}
