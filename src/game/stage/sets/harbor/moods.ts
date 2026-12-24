import { Color } from 'three';
import type { Air } from '../../air';
import type { Tones } from '../../dial';

/** 一種天色。改氣氛只改這裡的數字；順序要和 `port/places.ts` 的 `skies` 相同。 */
export interface Mood extends Tones {
  /** 把天空圖改成自己的顏色多少，以及低處、高處、雲亮面、雲暗面的顏色。0 是用原圖。 */
  wash: number; skyLow: Color; skyHigh: Color; cloud: Color; cloudShade: Color;
  /** 圖片上緣再往上的顏色。暴風天空蓋過多少、染色、雲飄多快。 */
  skyTop: Color; storm: number; stormTint: Color; drift: number;
  /** 日蝕程度、彩虹濃度。 */
  eclipse: number; rainbow: number;
  /** 遠處融進去的顏色和濃度。 */
  haze: Color; fog: number;
  /** 建築、地面和小東西的染色；影子的顏色與濃度。 */
  land: Color; shade: Color; shadow: number;
  /** 角色身上的光：主光、地面反光、邊緣光。 */
  key: Color; bounce: Color; rim: Color; rimPower: number;
  /** 海：近、中、遠、亮筆觸，以及陽光閃爍。 */
  near: Color; mid: Color; far: Color; light: Color; glint: number;
  /** 窗戶和路燈亮多少。 */
  lamps: number;
  /** 風：旗子、樹、船晃多大。花瓣多少，雨多少。 */
  wind: number; petals: number; rain: number;
}
const c = (value: string) => new Color(value);

export const moods: readonly Mood[] = [
  // 晴朗
  { wash: 0, skyLow: c('#ffe3ea'), skyHigh: c('#7db6fb'), cloud: c('#fff8ee'), cloudShade: c('#cfd3f5'), skyTop: c('#5aa2f6'), storm: 0, stormTint: c('#ffffff'), drift: .0006,
    eclipse: 0, rainbow: 0, haze: c('#d3e6fb'), fog: .0075, land: c('#ffffff'), shade: c('#b8919c'), shadow: .8,
    key: c('#ffffff'), bounce: c('#fff0d8'), rim: c('#fffbe8'), rimPower: .6,
    near: c('#6fe3d3'), mid: c('#2cc0d9'), far: c('#2d8fe2'), light: c('#dcfff8'), glint: 1, lamps: .18, wind: 1, petals: .5, rain: 0 },
  // 黃昏
  { wash: 1, skyLow: c('#ffb45e'), skyHigh: c('#7c62b8'), cloud: c('#ffd9a0'), cloudShade: c('#d9728a'), skyTop: c('#4d4a9e'), storm: 0, stormTint: c('#ffd0b0'), drift: .0009,
    eclipse: 0, rainbow: 0, haze: c('#ffb98c'), fog: .0095, land: c('#ffc9a0'), shade: c('#8a5a86'), shadow: .88,
    key: c('#ffdcbc'), bounce: c('#ffc79a'), rim: c('#ffc46a'), rimPower: 1.05,
    near: c('#e8a48c'), mid: c('#a4689e'), far: c('#6c4c96'), light: c('#ffd98e'), glint: 1, lamps: .85, wind: 1.1, petals: .4, rain: 0 },
  // 陰天
  { wash: .6, skyLow: c('#b9c6cf'), skyHigh: c('#5d6f92'), cloud: c('#c6d0da'), cloudShade: c('#76839f'), skyTop: c('#3f5c86'), storm: 1, stormTint: c('#dfe7ee'), drift: .0034,
    eclipse: 0, rainbow: 0, haze: c('#a3b6c4'), fog: .0135, land: c('#a9b4cc'), shade: c('#6a6690'), shadow: .30,
    key: c('#d3dcec'), bounce: c('#b4c4d4'), rim: c('#d8ecff'), rimPower: .6,
    near: c('#6fb0b4'), mid: c('#3c7f98'), far: c('#365c86'), light: c('#d6ecf0'), glint: 0, lamps: .8, wind: 1.9, petals: 0, rain: 1 },
  // 黑日
  { wash: .8, skyLow: c('#8a78c4'), skyHigh: c('#2c2766'), cloud: c('#a898dc'), cloudShade: c('#4c4288'), skyTop: c('#1f1b52'), storm: 1, stormTint: c('#a89ae0'), drift: .0028,
    eclipse: 1, rainbow: 0, haze: c('#6a5fa8'), fog: .0125, land: c('#7a70b8'), shade: c('#4a3f86'), shadow: .35,
    key: c('#b9aee6'), bounce: c('#8f9ae0'), rim: c('#ffdfa4'), rimPower: 1.1,
    near: c('#5b78c0'), mid: c('#35499a'), far: c('#28306f'), light: c('#ffe0b0'), glint: 0, lamps: 1.15, wind: 1.5, petals: 0, rain: 0 },
  // 放晴：雨後的早晨
  { wash: .72, skyLow: c('#fff3cf'), skyHigh: c('#43aef8'), cloud: c('#ffffff'), cloudShade: c('#ffd2dc'), skyTop: c('#2f94f2'), storm: 0, stormTint: c('#ffffff'), drift: .0006,
    eclipse: 0, rainbow: 1, haze: c('#e6f7ff'), fog: .0055, land: c('#fffaf0'), shade: c('#c69a94'), shadow: .8,
    key: c('#fffdf6'), bounce: c('#ffeec4'), rim: c('#fff3c0'), rimPower: .85,
    near: c('#86f2dc'), mid: c('#2fd2e0'), far: c('#2a9df0'), light: c('#ffffff'), glint: 1.4, lamps: .1, wind: 1.1, petals: 1, rain: 0 },
];

/** 讓平面角色用上同一份光。 */
export function shine({ uniforms: u }: Air, mood: Mood) {
  u.key.value.copy(mood.key); u.bounce.value.copy(mood.bounce); u.rim.value.copy(mood.rim); u.rimPower.value = mood.rimPower;
  u.haze.value.copy(mood.haze); u.fog.value = mood.fog; u.shadeTint.value.copy(mood.shade).multiplyScalar(.55); u.shadow.value = mood.shadow * .5;
}
