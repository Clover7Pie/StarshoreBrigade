import { Color, Vector2 } from 'three';
import type { Air } from '../../air';
import { copyTones, type Tones } from '../../dial';

/** 一個階段、一種天象的荒原。改氣氛只改這裡的數字。畫背景的顏色直接在螢幕色彩下算，和 `moods.mjs` 的示意圖相同；角色身上的光是一般的線性顏色。 */
export interface Mood extends Tones {
  /** 天空由上到下、雲的亮面。 */
  sky0: Color; sky1: Color; sky2: Color; cloud: Color;
  /** 暗、中、亮：石碑和草的陰影面、照到光的長草、石板地。keep 是換色之後還留多少原本的顏色。 */
  cool0: Color; cool1: Color; cool2: Color; warm0: Color; warm1: Color; warm2: Color; floor0: Color; floor1: Color; floor2: Color; keep: number;
  /** 天體在哪裡：往右偏、離地平線多高、半徑，都是主景圖的像素。四周的光、多亮。 */
  orbX: number; orbUp: number; orbR: number; halo: Color; glare: number;
  /** 雲繞著天體轉多少、石碑的刻紋亮多少、是不是日蝕那塊亮。 */
  spin: number; mark: number; sunny: number;
  /** 另一半天的光色和暗色、佔多少。日月合一才有。 */
  half: number; other: Color; dusk: Color;
  /** 角色身上的光：主光、地面反光、邊緣光；影子的顏色與濃度；遠處融進去的顏色。主光和反光接近白色，臉才會保持原色。 */
  key: Color; bounce: Color; rim: Color; rimPower: number; shadeTint: Color; shadow: number; haze: Color; fog: number;
  /** 風裡的草屑、往上飄的火星、浮起來的石塊、風多快。 */
  seeds: number; sparks: number; rise: number; pace: number;
}
/** 天空和地面用的顏色：直接拿螢幕上的數值。 */
const s = (value: string) => { const color = new Color(value); return color.convertLinearToSRGB(); }, c = (value: string) => new Color(value);
type Three = readonly [string, string, string];
const three = <K extends string>(name: K, list: Three) => ({ [name + 0]: s(list[0]), [name + 1]: s(list[1]), [name + 2]: s(list[2]) }) as { [I in `${K}${0 | 1 | 2}`]: Color };
interface Paint { sky: Three; cloud: string; cool: Three; warm: Three; floor: Three; keep: number; orb: readonly [x: number, up: number, r: number]; halo: string; glare: number; spin: number; mark: number; other?: readonly [string, string]; key: string; bounce: string; rim: string; rimPower: number; shade: string; shadow: number; haze: string; air: readonly [seeds: number, sparks: number, rise: number, pace: number] }
const mood = (sunny: 0 | 1, p: Paint): Mood => ({
  ...three('sky', p.sky), cloud: s(p.cloud), ...three('cool', p.cool), ...three('warm', p.warm), ...three('floor', p.floor), keep: p.keep, orbX: p.orb[0], orbUp: p.orb[1], orbR: p.orb[2], halo: s(p.halo), glare: p.glare, spin: p.spin, mark: p.mark, sunny,
  half: p.other ? .5 : 0, other: s(p.other?.[0] ?? '#ffffff'), dusk: s(p.other?.[1] ?? '#404060'),
  key: c(p.key), bounce: c(p.bounce), rim: c(p.rim), rimPower: p.rimPower, shadeTint: c(p.shade), shadow: p.shadow, haze: c(p.haze), fog: .004, seeds: p.air[0], sparks: p.air[1], rise: p.air[2], pace: p.air[3],
});

/** 首領四階，每階先日蝕、再月蝕：黃昏／月夜、偏食的太陽／血月、金冕黑日／銀冕黑日、日月合一（換波時轉半圈）。魔狼是墨藍色，牠背後的草和地平線八種都比牠亮。 */
export const moods: readonly (readonly [sun: Mood, moon: Mood])[] = [
  [mood(1, { sky: ['#4a55a8', '#b584b8', '#ffdca0'], cloud: '#ffc98e', cool: ['#4d3d63', '#9a7288', '#e3b092'], warm: ['#7c5046', '#e8a860', '#fff0b8'], floor: ['#54405c', '#a07a7c', '#e8b88c'], keep: .62, orb: [0, 40, 54], halo: '#fff0bc', glare: .8, spin: 0, mark: 0, key: '#fff6ea', bounce: '#f0d8d0', rim: '#ffdc98', rimPower: 1.4, shade: '#4a2c5c', shadow: .34, haze: '#ecb8a8', air: [1, 0, 0, 1] }),
    mood(0, { sky: ['#3c4c9c', '#8f9fdc', '#e4e8fc'], cloud: '#dfe6ff', cool: ['#363e70', '#7480b4', '#bcc6ea'], warm: ['#585a86', '#b4b6cc', '#fff8e4'], floor: ['#30386a', '#6c78ae', '#c0c8ea'], keep: .06, orb: [0, 46, 60], halo: '#f0f4ff', glare: .62, spin: 0, mark: 0, key: '#fbfaff', bounce: '#e0def4', rim: '#e4ecff', rimPower: 1.5, shade: '#262e6c', shadow: .34, haze: '#b0bcec', air: [1, 0, 0, 1] })],
  [mood(1, { sky: ['#5c2c6c', '#e06a72', '#ffd08a'], cloud: '#ffb27a', cool: ['#4c2850', '#a4566a', '#ee9c7c'], warm: ['#7e3a3e', '#f08c54', '#ffe49a'], floor: ['#4a2850', '#9c5468', '#f0a078'], keep: .10, orb: [-26, 58, 82], halo: '#ffdf9c', glare: .85, spin: 0, mark: .7, key: '#fff4e6', bounce: '#f0d0cc', rim: '#ffc878', rimPower: 1.5, shade: '#4a1e50', shadow: .34, haze: '#f0947c', air: [.7, .3, 0, 1.4] }),
    mood(0, { sky: ['#33285e', '#a65088', '#ffc2c0'], cloud: '#f4a0b4', cool: ['#3a2852', '#865a86', '#d8a0b4'], warm: ['#6a3c64', '#d894ac', '#fff0ee'], floor: ['#38264e', '#7c5280', '#d49cb0'], keep: .05, orb: [-26, 64, 90], halo: '#ffb0a0', glare: .75, spin: 0, mark: .7, key: '#fff8f6', bounce: '#ecd4e0', rim: '#ffb4b4', rimPower: 1.5, shade: '#341c50', shadow: .34, haze: '#d088a8', air: [.7, .3, 0, 1.4] })],
  [mood(1, { sky: ['#1b184c', '#84426c', '#ffb440'], cloud: '#ffb860', cool: ['#2c2448', '#7c566a', '#d89a6c'], warm: ['#6a3c34', '#ec9630', '#ffe48c'], floor: ['#2a2346', '#6e5068', '#d8a070'], keep: .08, orb: [-54, 88, 110], halo: '#ffe6a4', glare: .8, spin: .5, mark: 1, key: '#fff6e6', bounce: '#ead8d2', rim: '#ffd674', rimPower: 1.7, shade: '#241c48', shadow: .36, haze: '#d8a068', air: [.5, .7, .55, 2] }),
    mood(0, { sky: ['#151f50', '#4c70b4', '#d8f2ff'], cloud: '#bfe0ff', cool: ['#202a54', '#5a6ea4', '#a6c4e6'], warm: ['#38487c', '#8aacd8', '#faf4de'], floor: ['#1e2850', '#4e609c', '#a4bce6'], keep: .04, orb: [-54, 88, 110], halo: '#e0f4ff', glare: .8, spin: .5, mark: 1, key: '#fafcff', bounce: '#dce2f4', rim: '#cfeaff', rimPower: 1.7, shade: '#182452', shadow: .36, haze: '#90b4e0', air: [.5, .7, .55, 2] })],
  [mood(1, { sky: ['#17103c', '#7c3458', '#ffb83c'], cloud: '#ffcc74', cool: ['#28203f', '#745068', '#dca070'], warm: ['#5e3430', '#ee9c30', '#ffe894'], floor: ['#251e3e', '#665064', '#e0ac7a'], keep: .05, orb: [-80, 108, 134], halo: '#fff0bc', glare: 1, spin: .95, mark: 1, other: ['#9fd0ff', '#4a62a8'], key: '#fff8ea', bounce: '#e8dce0', rim: '#ffe08c', rimPower: 1.9, shade: '#201840', shadow: .36, haze: '#e0b070', air: [.4, 1, 1, 2.6] }),
    mood(0, { sky: ['#101a48', '#4466ac', '#dff6ff'], cloud: '#d4ecff', cool: ['#1a2450', '#526aa4', '#a8caec'], warm: ['#34447c', '#8cb0dc', '#fbf6e0'], floor: ['#1a2450', '#48609c', '#a8c6ee'], keep: .03, orb: [-80, 108, 134], halo: '#eefaff', glare: 1, spin: .95, mark: 1, other: ['#ffc060', '#8a5690'], key: '#fbfdff', bounce: '#e6dfe8', rim: '#d8f2ff', rimPower: 1.9, shade: '#162050', shadow: .36, haze: '#a0c4ec', air: [.4, 1, 1, 2.6] })],
];
/** 每一階、每種天象掛的是哪一顆：0 日輪、1 缺一角的太陽、2 滿月、3 血月、4 黑日、5 日月合一。 */
export const orbs = [[0, 2], [1, 3], [4, 4], [5, 5]] as const;
export const start = copyTones(moods[0]![0]);

const from = new Vector2(-.5, .86);
/** 讓平面角色和立牌用上同一份光。 */
export function shine({ uniforms: u }: Air, mood: Mood) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower; u.rimFrom.value.copy(from).normalize();
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog; u.shadeTint.value.copy(mood.shadeTint); u.shadow.value = mood.shadow;
}

/** 著色器用：把主景圖的明暗換成這一階的顏色。進出都是螢幕色彩，最後用 `linear` 轉回去。 */
export const toned = `
  uniform vec3 cool0, cool1, cool2, warm0, warm1, warm2, floor0, floor1, floor2; uniform float keep;
  vec3 ramp(vec3 a, vec3 b, vec3 c, float t) { return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.); }
  vec3 screen(vec3 c) { return pow(max(c, 0.), vec3(1. / 2.2)); }
  vec3 linear(vec3 c) { return pow(clamp(c, 0., 1.), vec3(2.2)); }
  /* soil：1 是石板地 */
  vec3 toned(vec3 s, float soil) {
    float t = smoothstep(.10, .93, dot(s, vec3(.3, .59, .11))), lit = smoothstep(-.16, .12, s.r - s.b);
    vec3 v = mix(mix(ramp(cool0, cool1, cool2, t), ramp(warm0, warm1, warm2, t), lit), s, keep);
    return mix(v, mix(ramp(floor0, floor1, floor2, t), s, keep), soil * (1. - .55 * smoothstep(.62, .85, t) * lit));
  }`;
