import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的洞窟。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 發光的部分（菌菇、霧、青苔）換色：暗、中、亮。 */
  glowDark: Color; glowMid: Color; glowLight: Color;
  /** 岩石、石板和絲換色：暗、中、亮。keep 是兩邊換掉之後還留多少原本的顏色，amber 是橘色小菌菇另外多留多少。 */
  dark: Color; mid: Color; light: Color; keep: number; amber: number;
  /** 新長出來的網有多少（0～3 張）和顏色。 */
  webs: number; thread: Color;
  /** 菌菇一亮一暗的幅度。 */
  breath: number;
  /** 飄上來的孢子：多少（1 是全部）和顏色。 */
  spores: number; spore: Color;
  /** 貼著地飄的薄霧。 */
  mist: number; mistTint: Color;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number;
  /** 孢子和霧動多快。 */
  pace: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}
const c = (value: string) => new Color(value);

// 蛛后是酒紅配象牙白，所以牠背後的霧四階都比牠亮，而且不用紅、不用桃紅；桃紅只留給新長出來的絲。
// 菌菇的綠光只照在石板和霧上。角色身上的反光用石板的淡紫，雪乃的白靴子才不會變成薄荷綠。
/** 首領四階：翡翠綠、青綠、蜂蜜金、日蝕的冷白綠。 */
export const moods: readonly Mood[] = [
  { glowDark: c('#0f5a5c'), glowMid: c('#3fd6a4'), glowLight: c('#e2fac4'), dark: c('#2a1c44'), mid: c('#6d4a78'), light: c('#e0a090'), keep: .42, amber: .8, webs: 0, thread: c('#fff6ea'), breath: .10, spores: .3, spore: c('#e8ffc8'),
    mist: .20, mistTint: c('#8fe0bc'), haze: c('#5fb89a'), fog: .004, key: c('#fffaf0'), bounce: c('#cbb8d8'), rim: c('#d8ffd8'), rimPower: .8, shadeTint: c('#2e2050'), shadow: .42, pace: 1, baked: 0 },
  { glowDark: c('#0c4a66'), glowMid: c('#2fc4b8'), glowLight: c('#d2f8e4'), dark: c('#1e1c4a'), mid: c('#54508c'), light: c('#b8a4d0'), keep: .16, amber: .8, webs: 2, thread: c('#ffffff'), breath: .12, spores: .5, spore: c('#d8fff4'),
    mist: .26, mistTint: c('#7cd0d0'), haze: c('#4fa4b0'), fog: .005, key: c('#f8f8ff'), bounce: c('#b4b0dc'), rim: c('#d4fbff'), rimPower: .85, shadeTint: c('#201c4c'), shadow: .42, pace: 1.2, baked: 0 },
  { glowDark: c('#6a3a2c'), glowMid: c('#f0a040'), glowLight: c('#ffe9a8'), dark: c('#2e1638'), mid: c('#6c3a62'), light: c('#e09a80'), keep: .06, amber: .8, webs: 3, thread: c('#ffb0d8'), breath: .16, spores: .85, spore: c('#ffe6a0'),
    mist: .28, mistTint: c('#f0bc78'), haze: c('#c88858'), fog: .005, key: c('#fff2dc'), bounce: c('#d0a0a8'), rim: c('#ffe6ac'), rimPower: .95, shadeTint: c('#321a44'), shadow: .4, pace: 1.7, baked: 0 },
  { glowDark: c('#10305c'), glowMid: c('#46b0c4'), glowLight: c('#ecfff6'), dark: c('#100c34'), mid: c('#3c2e74'), light: c('#a888d8'), keep: .06, amber: .55, webs: 3, thread: c('#ff9ed2'), breath: .14, spores: .7, spore: c('#e6f4ff'),
    mist: .22, mistTint: c('#7a9cd0'), haze: c('#4c6cac'), fog: .005, key: c('#f6f0ff'), bounce: c('#9a90d4'), rim: c('#ffe8f0'), rimPower: 1.2, shadeTint: c('#161036'), shadow: .32, pace: 1.3, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, 0, 1] as const;

const dimmed = c('#8480c4'), white = c('#ffffff'), corona = c('#ffe8f0'), shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['glowDark', 'glowMid', 'glowLight', 'dark', 'mid', 'light', 'mistTint', 'haze', 'bounce'] as const;
/** 把日蝕疊到階段的顏色上。第四階的顏色本來就是全蝕的樣子（`baked`），不再加暗；月亮移開以後調亮。 */
export function lit(mood: Mood, amount: number): Mood {
  const more = Math.max(0, amount - mood.baked), less = Math.max(0, mood.baked - amount);
  blend(full, mood, mood, 0);
  for (const key of tinted) full[key].multiply(dimmed);
  full.keep = mood.keep * .4; full.rim.copy(corona); full.rimPower = 1.2; full.shadow = mood.shadow * .75;
  blend(shown, mood, full, more);
  if (less) { for (const key of tinted) shown[key].multiplyScalar(1 + .3 * less); shown.key.lerp(white, .7 * less); }
  return shown;
}
const side = new Vector2(-.62, .78), top = new Vector2(-.1, 1);
/** 讓平面角色和立牌用上同一份光。 */
export function shine({ uniforms: u }: Air, mood: Mood, eclipse: number) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower;
  u.rimFrom.value.lerpVectors(side, top, eclipse).normalize();
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog; u.shadeTint.value.copy(mood.shadeTint); u.shadow.value = mood.shadow;
}

/** 著色器用，顏色都先換到接近螢幕的明暗（開根號）再算。`toned` 把發光的和岩石分開換色，順便留下 `lush`：這一點有多像發光的東西。`breathe` 是菌菇一亮一暗，左右的節奏錯開。 */
export const toned = `
  uniform vec3 glowDark, glowMid, glowLight, dark, mid, light; uniform float keep, amber, breath; float lush;
  vec3 ramp(vec3 a, vec3 b, vec3 c, float t) { return t < .5 ? mix(sqrt(a), sqrt(b), t * 2.) : mix(sqrt(b), sqrt(c), t * 2. - 1.); }
  vec3 toned(vec3 raw) {
    vec3 s = sqrt(raw); float l = dot(s, vec3(.3, .59, .11)); lush = smoothstep(-.02, .10, s.g - s.r);
    float lamp = smoothstep(.12, .30, s.r - s.b) * smoothstep(.45, .70, s.r) * (1. - lush);
    vec3 v = mix(ramp(dark, mid, light, smoothstep(.10, .72, l)), ramp(glowDark, glowMid, glowLight, smoothstep(.12, .94, l)), lush);
    v = mix(v, s, max(keep, amber * lamp)); lush = max(lush * smoothstep(.30, .75, l), lamp);
    return v * v;
  }
  float breathe(float x, float now) { return 1. + breath * (sin(now * 1.05 + x * .55) * .7 + sin(now * .43 - x * .31) * .3); }`;
