import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的天色、海色和海況。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 暴風天空蓋過晴天多少、整片天的染色、最上方的顏色、雲飄多快。 */
  storm: number; skyTint: Color; skyTop: Color; drift: number;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光。 */
  key: Color; bounce: Color; rim: Color; rimPower: number;
  /** 礁石和小東西的染色，影子的顏色與濃度。 */
  land: Color; shadeTint: Color; shadow: number;
  /** 沙灘亮處與暗處。 */
  sand: Color; sandDark: Color;
  /** 海水由岸邊到遠方，以及浪頂透光與泡沫。 */
  shallow: Color; mid: Color; deep: Color; crest: Color; foam: Color;
  /** 起伏多高（公尺）、流動多快、浪花多少、海水比平時多淹上來幾公尺、灘上積水多少。 */
  swell: number; pace: number; froth: number; surge: number; flood: number;
  /** 三種浪各出現多少。 */
  roll: number; breaker: number; surf: number;
  /** 雨、飛沫、陽光在水面的閃光。 */
  rain: number; spray: number; glint: number;
  /** 閃電平均一分鐘幾次。 */
  lightning: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}

const c = (value: string) => new Color(value);

/** 首領四階：晴朗淺灘、起浪、陰沉大浪、日蝕下的怒海。 */
export const moods: readonly Mood[] = [
  { storm: 0, skyTint: c('#ffffff'), skyTop: c('#6cb6fb'), drift: .0022, haze: c('#d6f1f0'), fog: .0085,
    key: c('#ffffff'), bounce: c('#fff0d2'), rim: c('#fffbe8'), rimPower: .62, land: c('#fff4ee'), shadeTint: c('#6a4a78'), shadow: .40,
    sand: c('#fce3b6'), sandDark: c('#eebf8c'), shallow: c('#93ecd9'), mid: c('#3cc9d6'), deep: c('#2f93e0'), crest: c('#b9fbea'), foam: c('#ffffff'),
    swell: .16, pace: 1, froth: .30, surge: 0, flood: .30, roll: 1, breaker: 0, surf: 0, rain: 0, spray: .12, glint: 1, lightning: 0, baked: 0 },
  { storm: .16, skyTint: c('#fbeef0'), skyTop: c('#5b9be8'), drift: .0048, haze: c('#cfe6ea'), fog: .0100,
    key: c('#fffaf2'), bounce: c('#dff3ee'), rim: c('#fff3cf'), rimPower: .66, land: c('#f3e6ea'), shadeTint: c('#5b4675'), shadow: .36,
    sand: c('#f1d8ae'), sandDark: c('#d6ab86'), shallow: c('#74dccf'), mid: c('#26aac8'), deep: c('#2673c6'), crest: c('#a4f5e4'), foam: c('#fbffff'),
    swell: .42, pace: 1.5, froth: .56, surge: 1.6, flood: .48, roll: .55, breaker: 1, surf: 0, rain: 0, spray: .5, glint: .5, lightning: 0, baked: 0 },
  { storm: 1, skyTint: c('#dfe9f2'), skyTop: c('#3f5c93'), drift: .0085, haze: c('#a6c3cb'), fog: .0135,
    key: c('#e4edf6'), bounce: c('#bcd8dc'), rim: c('#d8f4ff'), rimPower: .72, land: c('#b9b8d0'), shadeTint: c('#39365f'), shadow: .20,
    sand: c('#c5b9a6'), sandDark: c('#94899a'), shallow: c('#62b7b6'), mid: c('#237f9c'), deep: c('#27568c'), crest: c('#8fe4da'), foam: c('#eef7fb'),
    swell: .85, pace: 2.0, froth: .86, surge: 3.0, flood: .70, roll: .3, breaker: .8, surf: 1, rain: 1, spray: 1, glint: 0, lightning: 7, baked: 0 },
  { storm: 1, skyTint: c('#c9c1ee'), skyTop: c('#3a3672'), drift: .0065, haze: c('#8f8fc4'), fog: .0125,
    key: c('#ded8f4'), bounce: c('#9ec4e6'), rim: c('#ffe2b0'), rimPower: .95, land: c('#a094c8'), shadeTint: c('#221c4c'), shadow: .26,
    sand: c('#a79bbd'), sandDark: c('#75699c'), shallow: c('#5a9fc8'), mid: c('#2e62a8'), deep: c('#2a3d86'), crest: c('#7fe0f0'), foam: c('#e4ecff'),
    swell: 1.0, pace: 2.2, froth: .95, surge: 3.6, flood: .85, roll: .3, breaker: .7, surf: 1, rain: 0, spray: .9, glint: 0, lightning: 0, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, .28, 1] as const;

const dimmed = c('#8b83c2'), night = c('#4d4a92'), corona = c('#ffe0a8');
const shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['skyTint', 'haze', 'land', 'sand', 'sandDark', 'shallow', 'mid', 'deep', 'crest', 'foam', 'bounce'] as const;

/** 把日蝕疊到階段的天色上：越蝕越暗、越偏紫，角色背後的光圈越明顯。第四階的顏色本來就是全蝕的樣子（`baked`），不再加暗。 */
export function lit(mood: Mood, amount: number): Mood {
  const more = Math.max(0, amount - mood.baked), less = Math.max(0, mood.baked - amount);
  blend(full, mood, mood, 0);
  for (const key of tinted) (full[key] as Color).multiply(dimmed).multiplyScalar(1.12);
  full.skyTop.lerp(night, .8);
  full.key.multiply(c1.set('#d5cdf2'));
  full.rim.copy(corona);
  full.rimPower = .95; full.shadow = mood.shadow * .55; full.glint = 0;
  blend(shown, mood, full, more);
  // 往回調：第四階在日蝕比較輕時亮回來一些。
  if (less) { for (const key of tinted) (shown[key] as Color).multiplyScalar(1 + .28 * less); shown.key.lerp(white, .7 * less); }
  return shown;
}
const c1 = new Color(), white = new Color('#ffffff');

const side = new Vector2(-.62, .78), top = new Vector2(-.1, 1);
/** 讓平面角色和礁石用上同一份光。 */
export function shine({ uniforms: u }: Air, mood: Mood, eclipse: number) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower;
  u.rimFrom.value.lerpVectors(side, top, eclipse).normalize();
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog;
  u.shadeTint.value.copy(mood.shadeTint); u.shadow.value = mood.shadow;
}
