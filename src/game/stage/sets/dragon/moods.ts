import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { blend, copyTones, type Tones } from '../../dial';

/** 一個階段的海崖。改氣氛只改這裡的數字。 */
export interface Mood extends Tones {
  /** 換色：月光沒照到的那一面（天、海、岩石的影子）和照到的那一面，各把明暗對到暗、中、亮三個顏色。keep 是換掉之後還留多少原本的顏色，gain 是整體多亮。 */
  cool0: Color; cool1: Color; cool2: Color; warm0: Color; warm1: Color; warm2: Color; keep: number; gain: number;
  /** 海面和地上那條月光大道多亮。 */
  road: number;
  /** 月亮：寬螢幕往右多少、往上多少（正切），多大（半徑的正切）。三種樣子各佔多少，crescent 是缺成弦月的程度。 */
  moonX: number; moonY: number; moonR: number; full: number; frost: number; dark: number; crescent: number;
  /** 月亮四周的光：顏色和多強。 */
  halo: Color; shine: number;
  /** 飄在空中的光點：多少、顏色、往下掉多快（負的往上飄）、是不是六角霜花。 */
  motes: number; moteTint: Color; sink: number; flake: number;
  /** 地上和海面結的霜。 */
  rime: number;
  /** 海面上的薄霧。 */
  mist: number; mistTint: Color;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number;
  /** 海浪、雲、光點動多快。 */
  pace: number;
}
const c = (value: string) => new Color(value);

/** 首領四階：初月、霜月、滿月、月蝕。白龍是珍珠白，所以四階的天和海都比牠深；第四階是暗紅，不走紫色，和天鵬的第四階分開。 */
export const moods: readonly Mood[] = [
  { cool0: c('#07185c'), cool1: c('#2c5cc0'), cool2: c('#c4d6f8'), warm0: c('#5a5a90'), warm1: c('#e8cc9c'), warm2: c('#fff8e0'), keep: .72, gain: 1, road: .86,
    moonX: .036, moonY: .078, moonR: .047, full: 1, frost: 0, dark: 0, crescent: 1, halo: c('#cfe0ff'), shine: .42,
    motes: .16, moteTint: c('#fff2c4'), sink: -.05, flake: 0, rime: 0, mist: .16, mistTint: c('#9db6ee'),
    haze: c('#8fa8e0'), fog: .004, key: c('#ffffff'), bounce: c('#f0f1fb'), rim: c('#ffe9b0'), rimPower: 1.3, shadeTint: c('#1a1f5c'), shadow: .36, pace: 1 },
  { cool0: c('#0a2a5c'), cool1: c('#3a78b0'), cool2: c('#dceefa'), warm0: c('#5a7ca4'), warm1: c('#cfe0ec'), warm2: c('#ffffff'), keep: .30, gain: 1.03, road: .92,
    moonX: .036, moonY: .078, moonR: .051, full: 0, frost: 1, dark: 0, crescent: 0, halo: c('#e4f2ff'), shine: .62,
    motes: .75, moteTint: c('#eef8ff'), sink: .34, flake: 1, rime: 1, mist: .36, mistTint: c('#c8e2f6'),
    haze: c('#a0c4e4'), fog: .005, key: c('#ffffff'), bounce: c('#eef4fc'), rim: c('#e4f2ff'), rimPower: 1.35, shadeTint: c('#14285c'), shadow: .36, pace: 1.2 },
  { cool0: c('#101c6c'), cool1: c('#3f62cc'), cool2: c('#e6e2fa'), warm0: c('#8a6a78'), warm1: c('#ffd48c'), warm2: c('#fffbe4'), keep: .34, gain: 1.06, road: 1,
    moonX: .044, moonY: .068, moonR: .074, full: 1, frost: 0, dark: 0, crescent: 0, halo: c('#ffeab0'), shine: .85,
    motes: .5, moteTint: c('#ffe9a8'), sink: -.22, flake: 0, rime: 0, mist: .18, mistTint: c('#c8caf6'),
    haze: c('#a4b4f0'), fog: .004, key: c('#fffdf6'), bounce: c('#f3f2fd'), rim: c('#ffeab0'), rimPower: 1.45, shadeTint: c('#1c1f68'), shadow: .34, pace: 1.35 },
  { cool0: c('#1e0824'), cool1: c('#722648'), cool2: c('#e8a0a4'), warm0: c('#4c0c2c'), warm1: c('#d8303f'), warm2: c('#f8967e'), keep: .04, gain: .97, road: 1,
    moonX: .044, moonY: .068, moonR: .078, full: 0, frost: 0, dark: 1, crescent: 0, halo: c('#ff4440'), shine: .82,
    motes: .62, moteTint: c('#ff8a6a'), sink: -.42, flake: 0, rime: 0, mist: .22, mistTint: c('#b4506a'),
    haze: c('#b05070'), fog: .004, key: c('#fff6f0'), bounce: c('#f2d8dc'), rim: c('#ff9080'), rimPower: 1.45, shadeTint: c('#2c0c34'), shadow: .34, pace: 1.7 },
];
/** 每一階原本的月蝕程度。劇情可以另外指定。 */
export const eclipses = [0, 0, 0, 1] as const;

const shown = copyTones(moods[0]!), moon = ['moonX', 'moonY', 'moonR'] as const;
/** 把月蝕疊到階段的顏色上：越蝕越接近第四階的暗紅，月亮的位置和大小不變。第四階往回調就越接近滿月。 */
export function lit(mood: Mood, amount: number, baked: number): Mood {
  const more = Math.max(0, amount - baked), less = Math.max(0, baked - amount);
  blend(shown, mood, more ? moods[3]! : moods[2]!, more || less);
  for (const key of moon) shown[key] = mood[key];
  return shown;
}
const side = new Vector2(-.42, .90);
/** 讓平面角色和立牌用上同一份光。月亮在左後方，邊緣光從左上來。 */
export function light({ uniforms: u }: Air, mood: Mood) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower;
  u.rimFrom.value.copy(side).normalize();
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog; u.shadeTint.value.copy(mood.shadeTint); u.shadow.value = mood.shadow;
}

/** 著色器用，顏色都先換到接近螢幕的明暗（開根號）再算。`warmth` 是月光照到的程度，`toned` 換色。 */
export const toned = `
  uniform vec3 cool0, cool1, cool2, warm0, warm1, warm2; uniform float keep, gain;
  float warmth(vec3 s) { return smoothstep(-.16, .10, s.r - s.b); }
  vec3 ramp(vec3 a, vec3 b, vec3 c, float t) { return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.); }
  vec3 toned(vec3 raw, float lit) {
    vec3 s = pow(raw, vec3(.4545)); float t = smoothstep(.03, .93, dot(s, vec3(.3, .59, .11)));
    vec3 a = ramp(pow(cool0, vec3(.4545)), pow(cool1, vec3(.4545)), pow(cool2, vec3(.4545)), t), b = ramp(pow(warm0, vec3(.4545)), pow(warm1, vec3(.4545)), pow(warm2, vec3(.4545)), t);
    return pow(clamp(mix(mix(a, b, lit), s, keep) * gain, 0., 1.), vec3(2.2));
  }`;
