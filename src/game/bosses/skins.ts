// 每一層圖怎麼跟著骨架走。綁定時算好網格，之後每格只算位置。
import { rad, smooth, type Spot } from '../puppet/skeleton';
import { apply, type BossPosture, type BossSkeleton } from './skeleton';
import type { BossLayout, PartArt } from './types';

/** 每格共用的東西：姿勢、各階段現在佔多少（加起來是 1）、水面動到哪裡（秒）、水的動作幅度。 */
export interface Scene { readonly posture: BossPosture; readonly forms: readonly number[]; readonly time: number; readonly stir: number; readonly loose?: ReadonlyMap<string, Loose> }
/** 可以打掉的零件現在怎樣：掉下來幾秒了（沒掉是 null）、長回來多少（0～1）。 */
export interface Loose { readonly fell: number | null; readonly grown: number }
/** 第 i 個點在哪裡，以及透明度；整層看不到時回傳 false。 */
export interface Skin {
  readonly art: PartArt; readonly count: number; readonly uv: Float32Array; readonly quads: readonly (readonly [number, number, number, number])[];
  place(scene: Scene, spots: Float32Array, cover: Float32Array, from: number): void;
}

/** 會變形的層才切網格：身體約 40 像素一格，水面橫向一格、縱向兩格。 */
const cell = 40;
/** 零件掉下來的加速度，每秒每秒幾像素；鬆脫時往上彈的速度，每秒幾像素。 */
const gravity = 2600, kick = 460;
const share = (art: PartArt, { forms }: Scene) => art.forms ? art.forms.reduce((sum, form) => sum + forms[form]!, 0) : 1;
const pop = (k: number) => k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

export function skins(layout: BossLayout, skeleton: BossSkeleton): Skin[] {
  const { rig } = skeleton, body = skeleton.bone(rig.body.part), out: Spot = [0, 0];
  return layout.parts.flatMap(art => art.kind === 'feet' ? skeleton.limbs.map((_, i) => footprint(art, skeleton, i)) : [layer(art)]);

  function layer(art: PartArt): Skin {
    const { rect: [rx, ry, rw, rh], map, kind, pivot: [px, py] } = art, bone = skeleton.bone(art.skin || art.forms || kind ? art.parent ?? '' : art.id), water = kind === 'water';
    const soft = bone === body && (art.skin || !art.forms), nx = soft ? Math.max(1, Math.ceil(rw / cell)) : water ? 24 : 1, ny = soft ? Math.max(1, Math.ceil(rh / cell)) : water ? 4 : 1;
    const count = (nx + 1) * (ny + 1), x = new Float32Array(count), y = new Float32Array(count), uv = new Float32Array(count * 2), depth = new Float32Array(count), quads: [number, number, number, number][] = [];
    for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k <= nx; k++, i++) {
      const u = k / nx, v = j / ny, qx = rx + rw * u, qy = ry + rh * v;
      x[i] = map ? map[0] * qx + map[2] * qy + map[4] : qx; y[i] = map ? map[1] * qx + map[3] * qy + map[5] : qy;
      uv[i * 2] = art.at[0] + art.at[2] * u; uv[i * 2 + 1] = 1 - art.at[1] - art.at[3] * v;
      depth[i] = skeleton.bulge(x[i]!, y[i]!);
      if (k < nx && j < ny) quads.push([i, i + 1, i + nx + 2, i + nx + 1]);
    }
    const phase = px * .013, order = Math.abs(Math.sin(px * 12.9898 + py * 78.233)) * 43758.5453 % 1, attached = bone >= 0 && !!art.forms && !water, plate = !!rig.plates?.includes(art.id), top = Math.min(...y), tall = Math.max(...y) - top;
    /** 附加零件掉下來的樣子：每個晚一點點，先往外彈開，翻著掉到地上跳一下，躺一會兒再散掉。 */
    const tumble = (posture: BossPosture, t: number) => {
      if (!t) return null;
      const [cx, cy] = posture.at(plate ? art.id : art.parent!, [px, py]), high = Math.max(1, rig.ground - 24 - cy), down = (kick + Math.sqrt(kick * kick + high * 2 * gravity)) / gravity, after = t - down, hop = after > 0 && after < .32 ? 60 * (1 - (after / .16 - 1) ** 2) : 0;
      const move = Math.min(t, down + .3), roll = (order - .45) * 150 * move * rad;
      const c = Math.cos(roll), s = Math.sin(roll);
      // 翻過來之後最低的一角貼著地，不會插進沙裡
      let reach = 0;
      for (let i = 0; i < count; i++) reach = Math.max(reach, (x[i]! - px) * s + (y[i]! - py) * c);
      return { cx, cy, c, s, slide: ((px - rig.body.center[0]) * .32 + (order - .5) * 160) * move, drop: Math.min(after < 0 ? gravity * t * t / 2 - kick * t : high - hop, rig.ground + 12 - reach - cy - hop), left: 1 - smooth(.4, .58, after) };
    };
    const fill = (scene: Scene, spots: Float32Array, cover: Float32Array, from: number, alpha: number) => {
      const { posture } = scene, shed = attached ? posture.value('shed') : 0, loose = plate ? scene.loose?.get(art.id) : undefined, fell = loose?.fell ?? null, fall = fell !== null ? tumble(posture, Math.max(.001, fell)) : shed && !art.skin ? tumble(posture, Math.max(0, shed - order * .6)) : null;
      // 裂縫先淡掉，尖刺落地後才散；換成平靜的樣子時，平靜圖先蓋上來，再拿掉原本的零件
      const veil = (fell !== null ? fall!.left : loose ? smooth(0, .3, loose.grown) : shed ? art.skin ? Math.max(0, 1 - shed / .5) : fall?.left ?? 1 : 1) * (water ? 1 : 1 - smooth(.6, 1, posture.value('calm')));
      for (let i = 0; i < count; i++) {
        if (alpha > 0 && veil > 0) {
          if (water) sea(scene, i, alpha);
          else if (soft) { skeleton.warp(posture.pose, x[i]!, y[i]!, depth[i]!, out); apply(posture.frames, bone, out[0], out[1], out); }
          else {
            // 附加零件從根部長出來
            const grow = loose ? pop(loose.grown) : art.forms ? pop(alpha) : 1, gx = px + (x[i]! - px) * grow, gy = py + (y[i]! - py) * grow;
            if (bone === body) { skeleton.warp(posture.pose, px, py, -.35, out); apply(posture.frames, bone, out[0] + gx - px, out[1] + gy - py, out); } else apply(posture.frames, bone, gx, gy, out);
            if (fall) { const { cx, cy, c, s, slide, drop } = fall, dx = out[0] - cx, dy = out[1] - cy; out[0] = cx + dx * c - dy * s + slide; out[1] = cy + dx * s + dy * c + drop; }
          }
        } else { out[0] = px; out[1] = py; }
        spots[(from + i) * 3] = out[0]; spots[(from + i) * 3 + 1] = out[1];
        cover[from + i] = (art.skin && art.forms ? alpha : Math.min(1, alpha * 4)) * veil;
      }
    };
    /** 水面：整片輕輕起伏，高的浪頂端多晃一點；`tide` 決定水漲到多高。 */
    const sea = ({ time: t, stir }: Scene, i: number, k: number) => {
      const up = tall ? (top + tall - y[i]!) / tall : 0, qx = x[i]!, sway = Math.sin(t * 1.15 + phase), swell = Math.sin(qx * .011 - t * 2.1 + phase);
      if (art.flat) { out[0] = px + (qx - px) * (.35 + .65 * k) * (1 + .014 * stir * Math.sin(t * 1.3)); out[1] = py + (y[i]! - py) * k * (1 + stir * (.05 * Math.sin(t * 1.3 - .5) + .025 * swell)); return; }
      out[0] = qx + stir * (sway * 7 + up * Math.min(16, tall * .05) * Math.sin(t * 1.7 + phase + up));
      out[1] = top + tall - (top + tall - y[i]!) * k * (1 + stir * .05 * Math.sin(t * 1.9 + phase * 2)) + stir * (4 * swell + 3);
    };
    return { art, count, uv, quads, place(scene, spots, cover, from) { fill(scene, spots, cover, from, share(art, scene) * (water ? scene.posture.value('tide') : 1)); } };
  }
}

/** 腳下的影子：腳抬高就變小變淡。 */
function footprint(art: PartArt, skeleton: BossSkeleton, limb: number): Skin {
  const { at: [u, v, w, h], rect: [, , rw, rh] } = art, { shade, tip } = skeleton.limbs[limb]!;
  return {
    art, count: 4, uv: Float32Array.from([u, 1 - v, u + w, 1 - v, u + w, 1 - v - h, u, 1 - v - h]), quads: [[0, 1, 2, 3]],
    place({ posture }, spots, cover, from) {
      const [x, y] = posture.feet[limb]!, high = Math.max(0, tip[1] - y + posture.value('lift')), k = Math.max(0, 1 - high / 170) * (1 - posture.value('calm')), sx = rw / 2 * shade * (.6 + .4 * k), sy = rh / 2 * shade * (.6 + .4 * k);
      for (const [i, [dx, dy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) { spots[(from + i) * 3] = x + dx * sx + 6; spots[(from + i) * 3 + 1] = tip[1] + dy * sy - 2; cover[from + i] = k; }
    },
  };
}
