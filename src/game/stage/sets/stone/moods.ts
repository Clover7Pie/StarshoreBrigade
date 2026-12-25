import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的天色、雲海和平台。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 惡劣天蓋過晴天多少、整片天的染色、最上方的顏色、雲飄多快。 */
  storm: number; skyTint: Color; skyTop: Color; drift: number;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光。 */
  key: Color; bounce: Color; rim: Color; rimPower: number;
  /** 立牌的染色，影子的顏色與濃度。 */
  land: Color; shadeTint: Color; shadow: number;
  /** 石板亮處、暗處，石縫，草亮處、暗處。 */
  slab: Color; slabDark: Color; joint: Color; grass: Color; grassDark: Color;
  /** 雲海受光面、背光面、深處。 */
  cloudLit: Color; cloudShade: Color; cloudDeep: Color;
  /** 風多大（雲和草動多快）、浮島漂動多明顯、隨風飛的沙、陽光裡的光點。 */
  pace: number; heave: number; grit: number; glint: number;
  /** 石縫裡的琥珀光。 */
  amber: Color; ember: number;
  /** 閃電平均一分鐘幾次。 */
  lightning: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}

const c = (value: string) => new Color(value);

/** 首領四階：晴空高台、起風揚沙、土黃色的雷雲、日蝕下整座岩島發光。 */
export const moods: readonly Mood[] = [
  { storm: 0, skyTint: c('#ffffff'), skyTop: c('#6ea9fb'), drift: .0014, haze: c('#dff1fb'), fog: .0070,
    key: c('#ffffff'), bounce: c('#f1f2dc'), rim: c('#fffbe8'), rimPower: .60, land: c('#fffdf6'), shadeTint: c('#5a4c7e'), shadow: .38,
    slab: c('#ebdccb'), slabDark: c('#c6b9b8'), joint: c('#8b7f86'), grass: c('#a9cf56'), grassDark: c('#7fae44'),
    cloudLit: c('#ffffff'), cloudShade: c('#cfdcfa'), cloudDeep: c('#bcd3f6'), pace: 1, heave: 0, grit: 0, glint: 1, amber: c('#ffb84a'), ember: 0, lightning: 0, baked: 0 },
  { storm: .22, skyTint: c('#fff3e2'), skyTop: c('#6b93d8'), drift: .0040, haze: c('#f0e6d6'), fog: .0095,
    key: c('#fff8ea'), bounce: c('#f0e4c4'), rim: c('#fff0c4'), rimPower: .66, land: c('#f8ead6'), shadeTint: c('#574469'), shadow: .35,
    slab: c('#e4cfb2'), slabDark: c('#bba698'), joint: c('#7e6e70'), grass: c('#a8bb52'), grassDark: c('#7d9640'),
    cloudLit: c('#fff6e6'), cloudShade: c('#d9cfe0'), cloudDeep: c('#bdbcdc'), pace: 1.9, heave: .3, grit: .55, glint: .4, amber: c('#ffb84a'), ember: .10, lightning: 0, baked: 0 },
  { storm: 1, skyTint: c('#efe4e2'), skyTop: c('#4a4272'), drift: .0075, haze: c('#b9a3a8'), fog: .0125,
    key: c('#f0e6dc'), bounce: c('#c9b49c'), rim: c('#ffe6b4'), rimPower: .74, land: c('#c0aeb2'), shadeTint: c('#352c56'), shadow: .22,
    slab: c('#bba79a'), slabDark: c('#8c7c86'), joint: c('#574a5c'), grass: c('#8c9560'), grassDark: c('#66724e'),
    cloudLit: c('#e6cdb6'), cloudShade: c('#98879e'), cloudDeep: c('#6d6288'), pace: 2.8, heave: .7, grit: 1, glint: 0, amber: c('#ffae3c'), ember: .45, lightning: 6, baked: 0 },
  { storm: 1, skyTint: c('#c6b6e4'), skyTop: c('#352f66'), drift: .0060, haze: c('#8a7db4'), fog: .0120,
    key: c('#e6dcf0'), bounce: c('#d9b084'), rim: c('#ffdf9e'), rimPower: .95, land: c('#a090c0'), shadeTint: c('#221b48'), shadow: .26,
    slab: c('#a090b2'), slabDark: c('#72658f'), joint: c('#40365e'), grass: c('#71758a'), grassDark: c('#535878'),
    cloudLit: c('#d8c4e2'), cloudShade: c('#7a6ca4'), cloudDeep: c('#4d4480'), pace: 2.4, heave: 1.2, grit: .5, glint: 0, amber: c('#ffa92e'), ember: 1, lightning: 0, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, .28, 1] as const;

const dimmed = c('#8b83c2'), night = c('#4d4a92'), corona = c('#ffe0a8');
const shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['skyTint', 'haze', 'land', 'slab', 'slabDark', 'joint', 'grass', 'grassDark', 'cloudLit', 'cloudShade', 'cloudDeep', 'bounce'] as const;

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
/** 讓平面角色和立牌用上同一份光。 */
export function shine({ uniforms: u }: Air, mood: Mood, eclipse: number) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower;
  u.rimFrom.value.lerpVectors(side, top, eclipse).normalize();
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog;
  u.shadeTint.value.copy(mood.shadeTint); u.shadow.value = mood.shadow;
}
