// 平靜的樣子：一整張圖，用格子輕輕推，看起來在呼吸、鉗子跟著動；眨眼是蓋上眼皮。
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture } from 'three';
import { smooth } from '../puppet/skeleton';
import type { BossPosture } from './skeleton';
import type { BossRig, ShowLayout } from './types';

const cell = 34;
type Calm = NonNullable<ShowLayout['calm']>;

export class CalmSkin {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly rest: Float32Array;
  /** 眼皮從第幾個點開始，每片四個點。 */
  private readonly lids: number;

  constructor({ arts }: ShowLayout, private readonly calm: Calm, private readonly rig: BossRig, map: Texture) {
    const spots: number[] = [], uv: number[] = [], index: number[] = [];
    const sheet = (art: string, [x, y, w, h]: readonly [number, number, number, number], size: number) => {
      const [u, v, uw, vh] = arts[art]!.at, nx = Math.max(1, Math.ceil(w / size)), ny = Math.max(1, Math.ceil(h / size)), start = spots.length / 3;
      for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) { spots.push(x + w * k / nx, y + h * j / ny, 0); uv.push(u + uw * k / nx, 1 - v - vh * j / ny); }
      for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) { const a = start + j * (nx + 1) + k, b = a + nx + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      return start;
    };
    sheet(calm.art, calm.rect, cell);
    this.lids = spots.length / 3;
    for (const { art, rect } of calm.lids) sheet(art, rect, Infinity);
    this.rest = Float32Array.from(spots);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(spots), 3).setUsage(DynamicDrawUsage)).setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)).setIndex(index);
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      uniforms: { map: { value: map }, shown: { value: 0 } }, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D map; uniform float shown; varying vec2 vUv; void main() { vec4 t = texture2D(map, vUv, -.6); float a = t.a * shown; if (a < .002) discard; gl_FragColor = vec4(t.rgb * a, a); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }

  /** 平靜圖上的一點現在被推到哪裡。 */
  move(posture: BossPosture, x: number, y: number): [number, number] {
    let dx = 0, dy = 0;
    for (const { on, at: [cx, cy], radius: [rx, ry] } of this.rig.calm ?? []) { const near = Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2) ** 2; dx += near * posture.value(on + '.x'); dy += near * posture.value(on + '.y'); }
    return [x + dx, y + dy];
  }
  draw(posture: BossPosture) {
    const shown = this.mesh.material.uniforms.shown!.value = smooth(0, .6, posture.value('calm'));
    this.mesh.visible = shown > 0;
    if (!shown) return;
    const spots = this.mesh.geometry.attributes.position as BufferAttribute, { rest, lids } = this;
    for (let i = 0; i < spots.count; i++) {
      let y = rest[i * 3 + 1]!;
      // 眼皮從上往下蓋：上緣不動，下緣照眼睛閉多少拉下來
      if (i >= lids) { const n = (i - lids) >> 2, top = this.calm.lids[n]!.rect[1], shut = 1 - posture.value(this.rig.eyes[n]! + '.sy'); y = top + (y - top) * Math.max(0, Math.min(1, shut * 1.1)); }
      const [px, py] = this.move(posture, rest[i * 3]!, y);
      spots.setXY(i, px, py);
    }
    spots.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
