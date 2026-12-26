import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的火山。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 岩石、天空和煙換色：把畫面的明暗對到暗、中、亮三個顏色。wash 換掉多少（0 是原圖），keep 換掉之後還留多少原本的顏色。熔岩不跟著換。 */
  wash: number; dark: Color; mid: Color; light: Color; keep: number;
  /** 熔岩多亮（1 是原圖）、地上的裂縫多亮、從熔岩暈出來照亮旁邊的光。 */
  heat: number; seam: number; halo: number;
  /** 火山口噴得多高，0 是沒有噴。超過 .55 上面張開的弧會躲到血條後面。 */
  erupt: number;
  /** 火山灰雲蓋住多少天空；煙和雲的底被照成什麼顏色。 */
  ash: number; ember: Color;
  /** 往上飄的火星、往下落的火山灰各多少。 */
  sparks: number; flakes: number;
  /** 貼著地飄的熱氣。 */
  mist: number; mistTint: Color;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number;
  /** 煙、熔岩和火星動多快。 */
  pace: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}
const c = (value: string) => new Color(value);

/** 首領四階：清晨的活火山、火山灰的薄暮、大噴發、日蝕夜。岩石和天空四階都是冷色，暖色只給熔岩，橘色的首領才跳得出來。 */
export const moods: readonly Mood[] = [
  { wash: 0, dark: c('#2b2a58'), mid: c('#7d78b8'), light: c('#ffe6dc'), keep: 1, heat: 1, seam: .85, halo: .25, erupt: 0, ash: 0, ember: c('#ffb27a'), sparks: .35, flakes: 0,
    mist: .10, mistTint: c('#ffd9c0'), haze: c('#cfc0ee'), fog: .006, key: c('#ffffff'), bounce: c('#ffd9c2'), rim: c('#ffdcae'), rimPower: .75, shadeTint: c('#3a3f78'), shadow: .40, pace: 1, baked: 0 },
  { wash: 1, dark: c('#2a2350'), mid: c('#7f6d9e'), light: c('#f3cfc6'), keep: .45, heat: 1.04, seam: 1, halo: .40, erupt: .24, ash: .55, ember: c('#ff9c66'), sparks: .6, flakes: .6,
    mist: .22, mistTint: c('#f0b9a6'), haze: c('#b9a0c8'), fog: .010, key: c('#fff3ec'), bounce: c('#ffc4a2'), rim: c('#ffd0a0'), rimPower: .85, shadeTint: c('#3a2c5c'), shadow: .36, pace: 1.4, baked: 0 },
  { wash: 1, dark: c('#1d1742'), mid: c('#64497c'), light: c('#e8a394'), keep: .36, heat: 1.10, seam: 1.15, halo: .80, erupt: .52, ash: 1, ember: c('#ff7f42'), sparks: 1, flakes: 1,
    mist: .26, mistTint: c('#e08f80'), haze: c('#8c74a6'), fog: .010, key: c('#fbeaea'), bounce: c('#ffab84'), rim: c('#ffc08a'), rimPower: 1, shadeTint: c('#241c48'), shadow: .32, pace: 2.2, baked: 0 },
  { wash: 1, dark: c('#0d0d34'), mid: c('#3b4088'), light: c('#8f94d6'), keep: .16, heat: 1.12, seam: 1.3, halo: .90, erupt: .42, ash: .6, ember: c('#e0657a'), sparks: 1, flakes: .5,
    mist: .24, mistTint: c('#8a78c8'), haze: c('#5f67b0'), fog: .011, key: c('#e4e4fa'), bounce: c('#e89a8c'), rim: c('#ffd2a0'), rimPower: 1.05, shadeTint: c('#10103a'), shadow: .30, pace: 1.8, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, 0, 1] as const;

const dimmed = c('#8f9ad0'), white = c('#ffffff'), corona = c('#ffeec4'), shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['dark', 'mid', 'light', 'mistTint', 'haze', 'bounce'] as const;
/** 把日蝕疊到階段的顏色上：越蝕越暗、越偏藍紫，熔岩反而更亮。第四階的顏色本來就是全蝕的樣子（`baked`），不再加暗。 */
export function lit(mood: Mood, amount: number): Mood {
  const more = Math.max(0, amount - mood.baked), less = Math.max(0, mood.baked - amount);
  blend(full, mood, mood, 0);
  for (const key of tinted) full[key].multiply(dimmed);
  full.wash = 1; full.keep = mood.keep * .5; full.halo = Math.max(mood.halo, .7); full.rim.copy(corona); full.rimPower = 1; full.shadow = mood.shadow * .7; full.sparks = Math.max(mood.sparks, .7);
  blend(shown, mood, full, more);
  if (less) { for (const key of tinted) shown[key].multiplyScalar(1 + .35 * less); shown.key.lerp(white, .7 * less); }
  return shown;
}
const side = new Vector2(-.62, .78), top = new Vector2(-.1, 1);
/** 讓平面角色和立牌用上同一份光。 */
export function shine({ uniforms: u }: Air, mood: Mood, eclipse: number) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower;
  u.rimFrom.value.lerpVectors(side, top, eclipse).normalize();
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog; u.shadeTint.value.copy(mood.shadeTint); u.shadow.value = mood.shadow;
}

/** 著色器用：`molten` 從圖上認出熔岩（很亮的黃到橘），`toned` 把熔岩以外的地方換色。 */
export const toned = `
  uniform vec3 dark, mid, light; uniform float wash, keep, heat;
  float molten(vec3 c) { vec3 s = sqrt(c); return smoothstep(.40, .58, s.r - s.b) * smoothstep(.70, .90, s.r); }
  vec3 toned(vec3 c) {
    float l = clamp((dot(sqrt(c), vec3(.3, .59, .11)) - .16) / .72, 0., 1.);
    vec3 m = l < .5 ? mix(dark, mid, l / .5) : mix(mid, light, (l - .5) / .5);
    return mix(mix(c, mix(m, m * .3 + c * (m * .95 + .15), keep), wash), c * heat, molten(c));
  }`;
