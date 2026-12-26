import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的雪原。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 山、樹、天空和冰面換色：把畫面的明暗對到暗、中、亮三個顏色，keep 是換掉之後還留多少原本的顏色。 */
  dark: Color; mid: Color; light: Color; keep: number;
  /** 極光換成什麼顏色、換掉多少（0 是原圖的綠和紫）、多亮、飄得多快由 pace 決定。 */
  aurora: Color; swap: number; glow: number;
  /** 冰瀑和冰晶多亮。 */
  fall: number;
  /** 地平線上的晨光。 */
  dawn: number;
  /** 風雪：遠景被雪霧蓋住多少、一道一道橫掃過去的雪有多少。 */
  veil: number; veilTint: Color; gust: number;
  /** 飄雪多少，1 是全部。 */
  flakes: number;
  /** 貼著冰面飄的雪霧。 */
  mist: number; mistTint: Color;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number;
  /** 雪、極光和冰瀑的光動多快。 */
  pace: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}
const c = (value: string) => new Color(value);

/** 首領四階：清冷的極光夜、紫色的鏡夜、暴風雪、日蝕夜。九尾狐是淺紫白，所以四階的山、樹、天和冰面都比牠深，白色只留給雪帽、冰緣和雪花。 */
export const moods: readonly Mood[] = [
  { dark: c('#1c2c66'), mid: c('#4a78c4'), light: c('#e6f2ff'), keep: .86, aurora: c('#58ffc8'), swap: 0, glow: 1.08, fall: 1.05, dawn: .55, veil: 0, veilTint: c('#9eaee6'), gust: 0, flakes: .22,
    mist: .16, mistTint: c('#a9c6f4'), haze: c('#7fa0e0'), fog: .006, key: c('#ffffff'), bounce: c('#8fb4ee'), rim: c('#b8fff0'), rimPower: .9, shadeTint: c('#20306e'), shadow: .40, pace: 1, baked: 0 },
  { dark: c('#1a1a52'), mid: c('#5250b4'), light: c('#ded4ff'), keep: .50, aurora: c('#d274ff'), swap: .85, glow: 1.06, fall: 1.10, dawn: .25, veil: 0, veilTint: c('#9a92dc'), gust: 0, flakes: .34,
    mist: .20, mistTint: c('#a79ae8'), haze: c('#8078c8'), fog: .007, key: c('#f6f0ff'), bounce: c('#8f86de'), rim: c('#e6bcff'), rimPower: .95, shadeTint: c('#241e62'), shadow: .40, pace: 1.3, baked: 0 },
  { dark: c('#232a5c'), mid: c('#5a6cae'), light: c('#dfe8ff'), keep: .34, aurora: c('#6fe6ff'), swap: .5, glow: .92, fall: .95, dawn: 0, veil: .55, veilTint: c('#93a2d6'), gust: 1, flakes: 1,
    mist: .52, mistTint: c('#c4d2f6'), haze: c('#8b98cc'), fog: .012, key: c('#eef4ff'), bounce: c('#8b9ad2'), rim: c('#c8f2ff'), rimPower: .95, shadeTint: c('#262c60'), shadow: .34, pace: 2.4, baked: 0 },
  { dark: c('#0a0d30'), mid: c('#263a86'), light: c('#9db8ee'), keep: .30, aurora: c('#8f6bff'), swap: .75, glow: .96, fall: 1.15, dawn: 0, veil: .06, veilTint: c('#4a62b0'), gust: .42, flakes: .6,
    mist: .26, mistTint: c('#6f86d6'), haze: c('#4a62b0'), fog: .009, key: c('#f0f4ff'), bounce: c('#7480d4'), rim: c('#b4d4ff'), rimPower: 1.2, shadeTint: c('#141a50'), shadow: .30, pace: 1.6, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, 0, 1] as const;

const dimmed = c('#7f8cc8'), white = c('#ffffff'), corona = c('#dcecff'), shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['dark', 'mid', 'light', 'mistTint', 'haze', 'bounce'] as const;
/** 把日蝕疊到階段的顏色上：越蝕越暗、越偏藍紫，冰反而更亮。第四階的顏色本來就是全蝕的樣子（`baked`），不再加暗。 */
export function lit(mood: Mood, amount: number): Mood {
  const more = Math.max(0, amount - mood.baked), less = Math.max(0, mood.baked - amount);
  blend(full, mood, mood, 0);
  for (const key of tinted) full[key].multiply(dimmed);
  full.keep = mood.keep * .4; full.dawn = 0; full.fall = Math.max(mood.fall, 1.1); full.rim.copy(corona); full.rimPower = 1.1; full.shadow = mood.shadow * .75;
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

/** 著色器用，顏色都先換到接近螢幕的明暗（開根號）再算。`icy` 從圖上認出冰瀑和冰晶，`curtain` 認出極光的綠，`toned` 換色。 */
export const toned = `
  uniform vec3 dark, mid, light, aurora; uniform float keep, swap, fall, glow;
  float icy(vec3 s) { return smoothstep(.12, .40, min(s.g, s.b) - s.r) * smoothstep(.42, .62, s.g); }
  float curtain(vec3 s) { return smoothstep(-.20, .08, s.g - s.b) * smoothstep(.30, .50, s.g); }
  // ice：這裡是冰（不是極光）的程度，green：這裡是極光的程度
  vec3 toned(vec3 raw, float ice, float green) {
    vec3 s = sqrt(raw); float l = dot(s, vec3(.3, .59, .11)), t = smoothstep(.03, .92, l);
    vec3 m = t < .5 ? mix(sqrt(dark), sqrt(mid), t / .5) : mix(sqrt(mid), sqrt(light), (t - .5) / .5), v = mix(m, s, keep);
    v = mix(v, min(mix(l, 1., .12) * sqrt(aurora) * 1.25, 1.), green * swap) * mix(1., glow, green);
    v = mix(v, min(s * fall, 1.), ice * .85);
    return v * v;
  }`;
