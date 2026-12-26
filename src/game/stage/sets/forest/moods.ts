import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的林間空地。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 整個場景換色：把畫面的明暗對到暗、中、亮三個顏色。wash 換掉多少（0 是原圖），keep 換掉之後還留多少原本的顏色。 */
  wash: number; dark: Color; mid: Color; light: Color; keep: number;
  /** 正中央林間透進來的亮光。 */
  gate: Color; open: number;
  /** 斜射的陽光和地上的光斑。日蝕的夜裡一點都沒有。 */
  beam: number; sunTint: Color;
  /** 青苔和蘑菇自己發的光；飛來飛去的光點、落葉各多少。 */
  moss: number; lume: Color; motes: number; leaves: number;
  /** 貼著地飄的霧。 */
  mist: number; mistTint: Color;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number;
  /** 風多大：枝葉、霧和落葉動多快。 */
  pace: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}
const c = (value: string) => new Color(value);

/** 首領四階：早晨、午後、翠綠的霧、日蝕夜裡的螢光。 */
export const moods: readonly Mood[] = [
  { wash: 0, dark: c('#1d3a22'), mid: c('#7f9a55'), light: c('#f2ffe0'), keep: 1, gate: c('#eafff0'), open: .10, beam: .85, sunTint: c('#fff2b4'), moss: 0, lume: c('#7dffc4'), motes: .25, leaves: .6,
    mist: .16, mistTint: c('#eafff4'), haze: c('#d8f4e4'), fog: .006, key: c('#ffffff'), bounce: c('#eef6d2'), rim: c('#fff8d0'), rimPower: .60, shadeTint: c('#3d4a6a'), shadow: .38, pace: 1, baked: 0 },
  { wash: 1, dark: c('#34481c'), mid: c('#b3a04a'), light: c('#ffeab4'), keep: .58, gate: c('#ffcf94'), open: .22, beam: 1, sunTint: c('#ffd98a'), moss: 0, lume: c('#fff0a8'), motes: .5, leaves: 1,
    mist: .14, mistTint: c('#ffeccb'), haze: c('#ffe9c0'), fog: .008, key: c('#fff6e2'), bounce: c('#f2dfae'), rim: c('#ffe6a4'), rimPower: .70, shadeTint: c('#4a3f5c'), shadow: .36, pace: 1.6, baked: 0 },
  { wash: 1, dark: c('#0e2f3a'), mid: c('#3f7f6c'), light: c('#c4ead0'), keep: .36, gate: c('#a8f0cc'), open: .30, beam: .30, sunTint: c('#bff7dc'), moss: .55, lume: c('#5dffb4'), motes: .75, leaves: .7,
    mist: .55, mistTint: c('#bff2da'), haze: c('#a9e2c8'), fog: .014, key: c('#e6f6ea'), bounce: c('#b4d8bc'), rim: c('#c8ffdc'), rimPower: .78, shadeTint: c('#1f3a52'), shadow: .26, pace: 2.2, baked: 0 },
  { wash: 1, dark: c('#10123a'), mid: c('#3a4a86'), light: c('#8fb4cc'), keep: .20, gate: c('#6fe8c0'), open: .20, beam: 0, sunTint: c('#bff7dc'), moss: 1, lume: c('#5dffb8'), motes: 1, leaves: .4,
    mist: .40, mistTint: c('#7f9cd8'), haze: c('#6f8cc0'), fog: .012, key: c('#d8dcf4'), bounce: c('#8fc4c4'), rim: c('#bfeedd'), rimPower: .95, shadeTint: c('#141640'), shadow: .28, pace: 1.7, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, 0, 1] as const;

const dimmed = c('#8f9ad0'), white = c('#ffffff'), corona = c('#ffeec4'), shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['dark', 'mid', 'light', 'gate', 'mistTint', 'haze', 'bounce'] as const;
/** 把日蝕疊到階段的顏色上：越蝕越暗、越偏藍紫，陽光收掉。第四階的顏色本來就是全蝕的樣子（`baked`），不再加暗。 */
export function lit(mood: Mood, amount: number): Mood {
  const more = Math.max(0, amount - mood.baked), less = Math.max(0, mood.baked - amount);
  blend(full, mood, mood, 0);
  for (const key of tinted) full[key].multiply(dimmed);
  full.wash = 1; full.keep = mood.keep * .5; full.beam = 0; full.rim.copy(corona); full.rimPower = .95; full.shadow = mood.shadow * .6; full.motes = Math.max(mood.motes, .7);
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

/** 著色器用：整個場景共用的換色，以及從圖上認出青苔（偏黃的綠）。 */
export const toned = `
  uniform vec3 dark, mid, light, lume; uniform float wash, keep, moss;
  vec3 toned(vec3 c) {
    float l = clamp((dot(sqrt(c), vec3(.3, .59, .11)) - .12) / .85, 0., 1.);
    vec3 m = l < .55 ? mix(dark, mid, l / .55) : mix(mid, light, (l - .55) / .45);
    return mix(c, mix(m, m * .3 + c * (m * .95 + .15), keep), wash);
  }
  float mossy(vec3 c) { vec3 s = sqrt(c); return smoothstep(.22, .40, s.g - s.b) * smoothstep(.42, .66, s.g) * smoothstep(1.08, .92, s.r / s.g); }`;
