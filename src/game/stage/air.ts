import { Color, Vector2, Vector3 } from 'three';
import { haze, sun } from './ink';

/**
 * 場景當下的光和空氣。場景每格改它的數值，場景物件和平面角色共用同一組 uniform，
 * 所以天色一變，站在裡面的角色會一起變。沒有自己的 `Air` 的場景用預設值（晴天）。
 */
export class Air {
  readonly uniforms = {
    time: { value: 0 },
    /** 陽光的方向（指向光源）。 */
    sun: { value: sun.clone() },
    /** 照在角色上的光色，白色是原色。 */
    key: { value: new Color('#ffffff') },
    /** 從地面反上來的光色，染在角色的下半身。 */
    bounce: { value: new Color('#fff3df') },
    /** 邊緣光的顏色、從畫面哪個方向來（x 右、y 上）、強度。 */
    rim: { value: new Color('#fff6d8') },
    rimFrom: { value: new Vector2(-.62, .78) },
    rimPower: { value: .55 },
    /** 遠處融進去的顏色、從多遠開始、多快變濃。 */
    haze: { value: haze.clone() },
    fogFrom: { value: 16 },
    fog: { value: .011 },
    /** 影子的顏色與濃度，以及每高一公尺往右、往後拉多長。 */
    shadeTint: { value: new Color('#5a3f78') },
    shadow: { value: .42 },
    slant: { value: new Vector2(.80, -.95) },
    /** 閃電之類的瞬間亮度，0～1。 */
    flash: { value: 0 },
  };
}

/** 著色器用：離鏡頭 far 公尺的東西融進霧裡。要一起宣告 haze、fogFrom、fog。 */
export const airy = `
  uniform vec3 haze; uniform float fog, fogFrom;
  vec3 airy(vec3 c, float far) { return mix(c, haze, .86 * (1. - exp(-max(0., far - fogFrom) * fog))); }`;
