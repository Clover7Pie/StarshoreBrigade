// 把特效畫出來：首領後面、前面各一個網格，每個一次畫完。
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Sphere, type Texture } from 'three';
import { airy } from '../stage/air';
import { cells, corners, type EffectNow, lay } from './effects';
import { type BossPlayer, trails } from './player';
import type { EffectSpec, ShowLayout } from './types';

const layers = ['back', 'front'] as const;
/** 特效畫在哪：首領的站位、立牌多高、一像素幾公尺、腳底和中央的像素。 */
export interface Place { readonly x: number; readonly y: number; readonly z: number; readonly tall: number; readonly scale: number; readonly middle: number; readonly ground: number }
export interface Mood { readonly calm: boolean; readonly low: boolean; /** 現在是月蝕：特效圖集裡有同名加上 `-moon` 的，就換成那一張。 */ readonly moon?: boolean }

export class EffectMesh {
  readonly meshes: readonly Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly spots = new Float32Array(corners * 2);
  private readonly local = new Float32Array(corners * 3);

  /** light 是舞台的光色與霧，和首領共用同一組，天色變了會一起變。 */
  constructor(private readonly show: ShowLayout, map: Texture, player: BossPlayer, light: ShaderMaterial['uniforms']) {
    const motions = [...player.motions.values()];
    for (const { id, effects } of motions) for (const effect of effects) for (const art of effect.arts) if (!show.arts[art]) throw Error(`動作 ${id} 用到不存在的特效圖「${art}」`);
    const { key, haze, fog, fogFrom, flash } = light;
    const material = new ShaderMaterial({
      uniforms: { map: { value: map }, key: key!, haze: haze!, fog: fog!, fogFrom: fogFrom!, flash: flash! },
      side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader, fragmentShader,
    });
    this.meshes = layers.map((layer, n) => {
      // 被打斷的動作還在散的時候，會和新動作同時畫。
      const most = (1 + trails) * Math.max(1, ...motions.map(({ effects }) => effects.filter(({ spec }) => spec.layer === layer).length)), geometry = new BufferGeometry(), index: number[] = [];
      for (let e = 0; e < most; e++) for (let j = 0; j < cells; j++) for (let k = 0; k < cells; k++) { const a = e * corners + j * (cells + 1) + k, b = a + cells + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      for (const [name, size] of [['position', 3], ['uv', 2], ['local', 3], ['look', 4]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(most * corners * size), size).setUsage(DynamicDrawUsage));
      geometry.setIndex(index).setDrawRange(0, 0);
      // 透明物件照外框中心的遠近排先後，要和立牌的中心對齊才會剛好夾在它前後；由 draw() 設定。
      geometry.boundingSphere = new Sphere();
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData.nudge = n ? .02 : -.02;
      // 首領一上場就先空畫一次，把貼圖和著色器送進顯示卡，第一招出來時才不會頓一下。
      mesh.onAfterRender = () => { mesh.userData.warm = true; };
      return mesh;
    });
  }

  /** 照播放器現在的時刻重畫。回傳有名字的特效在哪裡（定稿座標）。 */
  draw(player: BossPlayer, time: number, stir: number, place: Place, mood: Mood): Map<string, EffectNow> {
    const named = new Map<string, EffectNow>(), posture = player.posture(), count = [0, 0], { x, y, z, tall } = place;
    for (const { motion, t, gone } of player.shows) for (const effect of motion.effects) {
      const { spec } = effect;
      if (mood.calm && spec.flash || mood.low && spec.extra) continue;
      const now = effect.at(t, posture);
      if (!now) continue;
      if (spec.id) named.set(spec.id, now);
      if (now.a <= 0 || now.cut >= 1) continue;
      const layer = layers.indexOf(spec.layer);
      this.write(layer, count[layer]!++, now, spec, Math.max(now.cut, gone), time, stir, place, mood.moon);
    }
    this.meshes.forEach((mesh, i) => {
      mesh.visible = count[i]! > 0 || !mesh.userData.warm;
      // 和首領那張立牌同一個位置，只差一點點前後，和其他角色的前後順序才會正確。
      mesh.position.set(x, y, z + mesh.userData.nudge);
      mesh.geometry.boundingSphere!.center.set(0, tall / 2, 0);
      mesh.geometry.setDrawRange(0, count[i]! * cells * cells * 6);
      for (const attribute of Object.values(mesh.geometry.attributes) as BufferAttribute[]) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, count[i]! * corners * attribute.itemSize); attribute.needsUpdate = count[i]! > 0; }
    });
    return named;
  }
  dispose() { for (const mesh of this.meshes) { mesh.removeFromParent(); mesh.geometry.dispose(); } this.meshes[0]!.material.dispose(); }

  private write(layer: number, slot: number, now: EffectNow, spec: EffectSpec, cut: number, time: number, stir: number, { y, scale, middle, ground }: Place, moon = false) {
    const art = (moon ? this.show.arts[now.art + '-moon'] : undefined) ?? this.show.arts[now.art]!, { position, uv, local, look } = this.meshes[layer]!.geometry.attributes as Record<string, BufferAttribute>, at = slot * corners, [u, v, w, h] = art.at;
    lay(now, spec, art, time, stir, this.spots, this.local, 0);
    for (let j = 0, i = 0; j <= cells; j++) for (let k = 0; k <= cells; k++, i++) {
      position!.setXYZ(at + i, (this.spots[i * 2]! - middle) * scale, (ground - this.spots[i * 2 + 1]!) * scale - y, 0);
      uv!.setXY(at + i, u + w * k / cells, 1 - v - h * j / cells);
      local!.setXYZ(at + i, this.local[i * 3]!, this.local[i * 3 + 1]!, this.local[i * 3 + 2]!);
      look!.setXYZW(at + i, now.a, cut, now.white, spec.light ? 1 : 0);
    }
  }
}

const vertexShader = `
  attribute vec3 local; attribute vec4 look; varying vec2 vUv; varying vec3 vLocal; varying vec4 vLook; varying float vFar;
  void main() { vUv = uv; vLocal = local; vLook = look; vec4 view = modelViewMatrix * vec4(position, 1.); vFar = -view.z; gl_Position = projectionMatrix * view; }`;
// 散掉時不是整片變透明，而是從外緣破成一塊一塊。偏藍的水和冰，破口留一圈白沫；火、煙、沙、葉子用自己的顏色亮一階，才不會鑲白藍邊。
const fragmentShader = `
  uniform sampler2D map; uniform vec3 key; uniform float flash; varying vec2 vUv; varying vec3 vLocal; varying vec4 vLook; varying float vFar; ${airy}
  float dot2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dot2(i), dot2(i + vec2(1., 0.)), f.x), mix(dot2(i + vec2(0., 1.)), dot2(i + vec2(1., 1.)), f.x), f.y); }
  void main() {
    if (vLocal.z < 0.) discard;
    vec4 t = texture2D(map, vUv, -.5); float a = t.a * vLook.x, edge = 0.;
    if (vLook.y > 0.) {
      float n = soft(vLocal.xy * vec2(.016, .010)) * .68 + soft(vLocal.xy * .034 + 7.) * .32, left = n - (vLook.y * 1.24 - .12), w = fwidth(n) * 1.2 + .004;
      a *= smoothstep(-w, w, left); edge = 1. - smoothstep(.03, .03 + w * 2., left);
    }
    if (a < .004) discard;
    vec3 foam = vec3(.93, .98, 1.), rim = mix(min(t.rgb * 1.45 + .03, 1.), foam, smoothstep(.04, .22, t.b - t.r)), c = mix(mix(t.rgb, rim, edge * .9), foam, vLook.z);
    c = airy(c * mix(key, vec3(1.), vLook.w), vFar) * (1. + flash * .3);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
  }`;
