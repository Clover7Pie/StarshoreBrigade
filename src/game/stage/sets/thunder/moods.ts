import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的山巔。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 整張圖換色：把畫面的明暗對到暗、中、亮三個顏色，keep 是換掉之後還留多少原本的顏色。 */
  dark: Color; mid: Color; light: Color; keep: number;
  /** 遠方多久打一道雷（每秒幾道）、雷多亮。 */
  bolts: number; power: number;
  /** 雨、橫掃過去的風。 */
  rain: number; gust: number;
  /** 遠景被雨霧蓋住多少。 */
  veil: number; veilTint: Color;
  /** 貼著岩台邊湧上來的雲霧。 */
  mist: number; mistTint: Color;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number;
  /** 雲和風動多快。 */
  pace: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}
const c = (value: string) => new Color(value);

/** 首領四階：雷雨前的黃昏、雨夜、暴風、日蝕。天鵬是深藍配白，所以牠背後的雲四階都比牠亮、比牠暖；雷是白配紫，和千鳥的黃雷分開。 */
export const moods: readonly Mood[] = [
  { dark: c('#1a2140'), mid: c('#8a5a86'), light: c('#ffe2b4'), keep: 1, bolts: .13, power: .8, rain: 0, gust: .2, veil: 0, veilTint: c('#b48ab0'),
    mist: .5, mistTint: c('#f3c3a8'), haze: c('#d8a0a8'), fog: .004, key: c('#fff0e2'), bounce: c('#b88ab8'), rim: c('#ffd9a8'), rimPower: 1.05, shadeTint: c('#2c2050'), shadow: .4, pace: 1, baked: 0 },
  { dark: c('#141c44'), mid: c('#5f5c9c'), light: c('#f0c8d8'), keep: .34, bolts: .2, power: .95, rain: .4, gust: .45, veil: .05, veilTint: c('#8580b8'),
    mist: .55, mistTint: c('#c0a8cc'), haze: c('#8c84b8'), fog: .005, key: c('#f4eeff'), bounce: c('#8088c8'), rim: c('#e4d4ff'), rimPower: 1.1, shadeTint: c('#1c1c4c'), shadow: .38, pace: 1.6, baked: 0 },
  { dark: c('#12143c'), mid: c('#5546a0'), light: c('#c8d4ff'), keep: .16, bolts: .3, power: 1.05, rain: 1, gust: 1, veil: .2, veilTint: c('#6660b0'),
    mist: .7, mistTint: c('#9a9ad8'), haze: c('#7068b8'), fog: .007, key: c('#eef0ff'), bounce: c('#7278cc'), rim: c('#d6dcff'), rimPower: 1.2, shadeTint: c('#181848'), shadow: .36, pace: 2.4, baked: 0 },
  { dark: c('#0b0a2c'), mid: c('#43307c'), light: c('#d59ad2'), keep: .1, bolts: .22, power: 1, rain: .32, gust: .5, veil: 0, veilTint: c('#4a3a80'),
    mist: .45, mistTint: c('#8a62a8'), haze: c('#5c4290'), fog: .006, key: c('#fff0f4'), bounce: c('#7a68c0'), rim: c('#ffdcc4'), rimPower: 1.3, shadeTint: c('#141038'), shadow: .3, pace: 1.6, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, 0, 1] as const;

const dimmed = c('#7a78c0'), white = c('#ffffff'), corona = c('#ffe6d6'), shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['dark', 'mid', 'light', 'mistTint', 'veilTint', 'haze', 'bounce'] as const;
/** 把日蝕疊到階段的顏色上：越蝕越暗、越偏藍紫。第四階的顏色本來就是全蝕的樣子（`baked`），不再加暗。 */
export function lit(mood: Mood, amount: number): Mood {
  const more = Math.max(0, amount - mood.baked), less = Math.max(0, mood.baked - amount);
  blend(full, mood, mood, 0);
  for (const key of tinted) full[key].multiply(dimmed);
  full.keep = mood.keep * .35; full.rim.copy(corona); full.rimPower = 1.2; full.shadow = mood.shadow * .75;
  blend(shown, mood, full, more);
  if (less) { for (const key of tinted) shown[key].multiplyScalar(1 + .45 * less); shown.key.lerp(white, .7 * less); }
  return shown;
}
const side = new Vector2(-.62, .78), top = new Vector2(-.1, 1);
/** 讓平面角色和立牌用上同一份光。 */
export function shine({ uniforms: u }: Air, mood: Mood, eclipse: number) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower;
  u.rimFrom.value.lerpVectors(side, top, eclipse).normalize();
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog; u.shadeTint.value.copy(mood.shadeTint); u.shadow.value = mood.shadow;
}

/** 著色器用：換成這個階段的顏色。先換到接近螢幕的明暗（開根號）再算。 */
export const toned = `
  uniform vec3 dark, mid, light; uniform float keep;
  vec3 toned(vec3 raw) {
    vec3 s = sqrt(raw); float t = smoothstep(.06, .90, dot(s, vec3(.3, .59, .11)));
    vec3 v = mix(t < .5 ? mix(sqrt(dark), sqrt(mid), t / .5) : mix(sqrt(mid), sqrt(light), (t - .5) / .5), s, keep);
    return v * v;
  }`;
