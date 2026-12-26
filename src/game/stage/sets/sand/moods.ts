import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的遺跡。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 石頭和沙換色：把畫面的明暗對到暗、中、亮三個顏色，keep 是換掉之後還留多少原本的顏色。 */
  dark: Color; mid: Color; light: Color; keep: number;
  /** 天空由上到下三個顏色，和留多少原本的顏色。 */
  skyTop: Color; skyMid: Color; skyLow: Color; skyKeep: number;
  /** 沙瀑多亮、照亮旁邊多少。 */
  fall: number; glow: number;
  /** 沙暴：遠景被沙塵蓋住多少、一道一道橫掃過去的沙有多少。 */
  veil: number; veilTint: Color; gust: number;
  /** 飛沙多少，1 是全部。 */
  sparks: number;
  /** 貼著地飄的沙塵。 */
  mist: number; mistTint: Color;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number;
  /** 沙瀑和飛沙動多快。 */
  pace: number;
  /** 上面的顏色已經算進多少日蝕。日蝕程度和它不同時，`lit` 才再加暗或調亮。 */
  baked: number;
}
const c = (value: string) => new Color(value);

/** 首領四階：傍晚的藍綠天、紫紅黃昏、暗紅沙暴、日蝕夜。帝蠍是亮金色，所以崖壁和地面四階都比牠深、比牠不黃，亮金只留給沙瀑和沙的邊。 */
export const moods: readonly Mood[] = [
  { dark: c('#4a2c58'), mid: c('#c0705a'), light: c('#ffd890'), keep: .9, skyTop: c('#0b5b86'), skyMid: c('#2f9aa8'), skyLow: c('#ffc190'), skyKeep: .95, fall: 1, glow: .16, veil: 0, veilTint: c('#ffc58a'), gust: 0, sparks: .16,
    mist: .16, mistTint: c('#f0bd8c'), haze: c('#d8a890'), fog: .004, key: c('#fff2dc'), bounce: c('#e0a088'), rim: c('#ffe0a0'), rimPower: 1.05, shadeTint: c('#4a2a5e'), shadow: .4, pace: 1, baked: 0 },
  { dark: c('#3c1f54'), mid: c('#a4506a'), light: c('#ffc27c'), keep: .52, skyTop: c('#3b2a78'), skyMid: c('#c2527e'), skyLow: c('#ffb06a'), skyKeep: .16, fall: 1.06, glow: .16, veil: .04, veilTint: c('#e08a70'), gust: .22, sparks: .34,
    mist: .24, mistTint: c('#e0927c'), haze: c('#b87a90'), fog: .005, key: c('#ffe6d4'), bounce: c('#c07a96'), rim: c('#ffc48a'), rimPower: 1.1, shadeTint: c('#3c2058'), shadow: .4, pace: 1.3, baked: 0 },
  { dark: c('#2c1436'), mid: c('#8c3f38'), light: c('#ffc562'), keep: .3, skyTop: c('#3d1838'), skyMid: c('#a03c30'), skyLow: c('#ffae3e'), skyKeep: .06, fall: 1.04, glow: .16, veil: .42, veilTint: c('#a24a2c'), gust: 1, sparks: 1,
    mist: .46, mistTint: c('#d08648'), haze: c('#a86a4c'), fog: .008, key: c('#ffeacb'), bounce: c('#b8684a'), rim: c('#ffcf70'), rimPower: 1.15, shadeTint: c('#34183c'), shadow: .38, pace: 2.3, baked: 0 },
  { dark: c('#0f0c34'), mid: c('#3c2f7c'), light: c('#b48cc8'), keep: .16, skyTop: c('#0a0a30'), skyMid: c('#241c60'), skyLow: c('#6a3a86'), skyKeep: .06, fall: 1.1, glow: .34, veil: 0, veilTint: c('#3a2a70'), gust: .34, sparks: .46,
    mist: .2, mistTint: c('#7a5ca0'), haze: c('#4c3c86'), fog: .006, key: c('#fff0e0'), bounce: c('#7a68c0'), rim: c('#ffd88c'), rimPower: 1.3, shadeTint: c('#181238'), shadow: .3, pace: 1.5, baked: 1 },
];
/** 每一階原本的日蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, 0, 1] as const;

const dimmed = c('#7a78c0'), white = c('#ffffff'), corona = c('#ffe2a6'), shown = copyTones(moods[0]!), full = copyTones(moods[0]!);
const tinted = ['dark', 'mid', 'light', 'skyTop', 'skyMid', 'skyLow', 'mistTint', 'haze', 'bounce'] as const;
/** 把日蝕疊到階段的顏色上：越蝕越暗、越偏藍紫，沙瀑反而更亮。第四階的顏色本來就是全蝕的樣子（`baked`），不再加暗。 */
export function lit(mood: Mood, amount: number): Mood {
  const more = Math.max(0, amount - mood.baked), less = Math.max(0, mood.baked - amount);
  blend(full, mood, mood, 0);
  for (const key of tinted) full[key].multiply(dimmed);
  full.keep = mood.keep * .4; full.skyKeep = mood.skyKeep * .3; full.fall = Math.max(mood.fall, 1.1); full.glow = .34; full.rim.copy(corona); full.rimPower = 1.2; full.shadow = mood.shadow * .75;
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

/** 著色器用，顏色都先換到接近螢幕的明暗（開根號）再算。`toned` 換石頭和沙的顏色，`skied` 換天空的顏色（high 0 是最上面、1 是地平線），`poured` 換沙瀑的顏色。 */
export const toned = `
  uniform vec3 dark, mid, light, skyTop, skyMid, skyLow; uniform float keep, skyKeep, fall;
  vec3 toned(vec3 raw) {
    vec3 s = sqrt(raw); float t = smoothstep(.08, .86, dot(s, vec3(.3, .59, .11)));
    vec3 v = mix(t < .5 ? mix(sqrt(dark), sqrt(mid), t / .5) : mix(sqrt(mid), sqrt(light), (t - .5) / .5), s, keep);
    return v * v;
  }
  vec3 skied(vec3 raw, float high) {
    vec3 s = sqrt(raw); float cloud = smoothstep(.0, .2, s.r - s.b - smoothstep(.55, .62, high) * .3);
    vec3 v = high < .55 ? mix(sqrt(skyTop), sqrt(skyMid), high / .55) : mix(sqrt(skyMid), sqrt(skyLow), min((high - .55) / .45, 1.));
    v = mix(mix(v, sqrt(skyLow), cloud * .34), s, skyKeep);
    return v * v;
  }
  vec3 poured(vec3 raw) { vec3 v = min(sqrt(raw) * fall * vec3(.95, .82, .8), 1.); return v * v; }`;
