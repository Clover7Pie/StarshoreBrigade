import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture, Vector2, Vector3, Vector4 } from 'three';
import { pullOf } from '../portrait/figure';
import type { View } from '../portrait/portrait';
import type { ResourceScope } from '../stage/resources';
import { CodeMissing } from '../shell/collect';
import { Sparks } from './sparks';
import type { Moving, Picture, PictureLayout } from './types';

const layouts = import.meta.glob<PictureLayout>('../../assets/story/*/layout.json', { import: 'default' });
/** 有哪些劇情圖。加一張：素材一份、`pictures/<代號>.ts` 一份。 */
export const pictures: ReadonlyMap<string, Picture> = new Map(Object.values(import.meta.glob<Picture>('./pictures/*.ts', { eager: true, import: 'default' })).map(item => [item.id, item]));

export async function loadPicture(scope: ResourceScope, id: string, calm: boolean): Promise<Painting> {
  const def = pictures.get(id), layout = layouts[`../../assets/story/${id}/layout.json`];
  if (!def || !layout) throw Error('沒有這張劇情圖：' + id);
  const [spec, map] = await Promise.all([layout().catch(cause => { throw new CodeMissing('版面資料沒載到：' + id, { cause }); }), scope.texture('story/' + id)]);
  return scope.own(new Painting(def, spec, map, calm));
}

/** 這一層照哪一份動。切成好幾塊的共用一份。 */
export const movingOf = (def: Picture, id: string) => def.layers.find(layer => layer.id === id || layer.id === id.replace(/-\d+$/, ''));

const mix = (a: number, b: number, t: number) => a + (b - a) * t, turn = Math.PI * 2;

/** 鏡頭現在看著原圖哪裡：左上角和每像素放大幾倍。永遠不露出圖的邊緣。 */
export function shot(def: Picture, [w, h]: readonly [number, number], view: View, time: number) {
  // 一路慢慢推，快到底時減速，不會突然停住。
  const t = Math.sin(Math.min(1, time / def.seconds) * Math.PI / 2), cover = Math.max(view.width / w, view.height / h, def.end ? (view.floor + 24 * view.unit) / def.end : 0);
  const scale = cover * mix(def.from.zoom, def.to.zoom, t), wide = view.width / scale, tall = view.height / scale;
  let top = mix(def.from.at[1], def.to.at[1], t) - tall / 2;
  // 沒有畫的下半身藏在對話框後面，貼近下緣，上面才放得下頭。
  if (def.end) top = def.end - tall * (view.floor + 86 * view.unit) / view.height;
  return { t, scale, left: Math.min(w - wide, Math.max(0, mix(def.from.at[0], def.to.at[0], t) - wide / 2)), top: Math.min(h - tall, Math.max(0, top)) };
}

/** 一張會動的劇情圖：背景、前景分層推移，前景自己起伏，再加天氣。直接畫在螢幕上，不受 3D 鏡頭影響。 */
export class Painting {
  readonly root = new Group();
  private readonly parts: { mesh: Mesh<BufferGeometry, ShaderMaterial>; own: Record<string, { value: unknown }>; moving: Moving | null; middle?: readonly [number, number]; beat?: number }[] = [];
  private sparks: Sparks | null = null;
  private readonly wide = new Vector2();
  private readonly shared;
  /** 鏡頭：左上角是原圖哪一點、每像素放大幾倍。 */
  readonly lens = new Vector3();
  private time = 0;
  private there = 0;
  /** 推近了多少，0 到 1。 */
  private closer = 0;
  private close = false;
  private wanted = false;

  constructor(readonly def: Picture, private readonly layout: PictureLayout, map: Texture, private readonly calm: boolean) {
    this.shared = { map: { value: map }, view: { value: this.wide }, time: { value: 0 }, fade: { value: 0 }, tint: { value: new Vector3(1, 1, 1) } };
    const [w, h] = layout.size, [sw, sh] = layout.sheet;
    const add = (box: readonly [number, number, number, number], at: readonly [number, number], moving: Moving | null, detail: number, strands = moving?.strands) => {
      const spots: number[] = [], maps: number[] = [], bends: number[] = [], puffs: number[] = [], index: number[] = [];
      for (let row = 0; row <= detail; row++) for (let column = 0; column <= detail; column++) {
        const x = box[2] * column / detail, y = box[3] * row / detail, a = row * (detail + 1) + column;
        spots.push(box[0] + x, box[1] + y, 0); maps.push((at[0] + x) / sw, 1 - (at[1] + y) / sh);
        // 飄帶：往哪邊擺、擺多少、慢多少，算好放在頂點上。
        const pull = strands?.map(strand => ({ strand, pull: pullOf(strand, box[0] + x, box[1] + y) })).sort((one, two) => (two.pull?.weight ?? 0) - (one.pull?.weight ?? 0))[0];
        const { strand, pull: hold } = pull ?? {}, reach = hold ? hold.along ** 1.5 * hold.weight * strand!.swing : 0;
        bends.push((hold?.nx ?? 0) * reach, (hold?.ny ?? 0) * reach, hold?.along ?? 0, turn / (strand?.period ?? 1));
        let puffX = 0, puffY = 0, puffRate = 0;
        for (const { at: [cx, cy], reach: far, size, period } of moving?.breaths ?? []) {
          const dx = box[0] + x - cx, dy = box[1] + y - cy, away = Math.hypot(dx, dy) / far, hold = Math.max(0, 1 - away * away) ** 2;
          if (hold > .001) { puffX += dx / far * size * hold * 2; puffY += dy / far * size * hold * 2 - size * hold * .5; puffRate = turn / period; }
        }
        puffs.push(puffX, puffY, puffRate);
        if (row < detail && column < detail) index.push(a, a + detail + 1, a + 1, a + 1, a + detail + 1, a + detail + 2);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
      geometry.setAttribute('uv', new BufferAttribute(new Float32Array(maps), 2));
      geometry.setAttribute('bend', new BufferAttribute(new Float32Array(bends), 4));
      geometry.setAttribute('puff', new BufferAttribute(new Float32Array(puffs), 3));
      geometry.setIndex(index);
      const own = { camera: { value: new Vector3() }, pose: { value: new Vector4(0, 0, 1, 0) }, pivot: { value: new Vector2(...moving?.pivot ?? [0, 0]) }, glow: { value: 0 } };
      this.put(new Mesh(geometry, new ShaderMaterial({ uniforms: { ...this.shared, ...own }, ...blend, vertexShader: layerVertex, fragmentShader: layerFragment })), own, moving);
      Object.assign(this.parts.at(-1)!, { middle: [box[0] + box[2] / 2, box[1] + box[3] / 2], beat: this.parts.length * 1.7 });
    };
    add([0, 0, w, h], [0, 0], null, def.back ? 48 : 1, def.back);
    for (const { id, box, at } of layout.layers) {
      const moving = movingOf(def, id);
      if (!moving) throw Error(`劇情圖 ${def.id} 的 ${id} 沒有寫怎麼動`);
      add(box, at, moving, moving.strands || moving.breaths ? 48 : 1);
    }
    if (def.streams) {
      const own = { camera: { value: new Vector3() } };
      this.sparks = new Sparks(def.streams, { ...this.shared, ...own });
      this.put(this.sparks.mesh, own, null);
    }
    if (def.weather) {
      const own = { camera: { value: new Vector3() } }, geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
      geometry.setIndex([0, 1, 2, 2, 1, 3]);
      this.put(new Mesh(geometry, new ShaderMaterial({ uniforms: { ...this.shared, ...own }, defines: { [def.weather.toUpperCase()]: '' }, ...blend, vertexShader: skyVertex, fragmentShader: skyFragment })), own, null);
    }
    this.root.visible = false;
  }
  private put(mesh: Mesh<BufferGeometry, ShaderMaterial>, own: Record<string, { value: unknown }>, moving: Moving | null) {
    mesh.frustumCulled = false; mesh.renderOrder = 40 + this.parts.length;
    this.parts.push({ mesh, own, moving }); this.root.add(mesh);
  }

  show(on: boolean) {
    if (on && !this.there) { this.time = 0; this.closer = 0; }
    this.wanted = on;
    // 新的一張疊在上面淡入，舊的留在底下。
    for (const [i, { mesh }] of this.parts.entries()) mesh.renderOrder = (on ? 44 : 38) + i;
  }

  /** 推近到 `close` 寫的地方，或退回來。 */
  near(on: boolean) { this.close = on && !!this.def.close; }

  advance(ms: number, view: View) {
    this.there = Math.min(1, Math.max(0, this.there + (this.wanted ? ms / 520 : -ms / 620)));
    this.root.visible = this.there > 0;
    if (!this.there) return;
    this.time += ms / 1000;
    const { time, calm, def } = this, still = calm ? 0 : 1, { size } = this.layout, { t, ...wide } = shot(def, size, view, calm ? def.seconds * .4 : time), step = calm ? 1 : ms / 1000 / (def.close?.seconds ?? 1);
    this.closer = Math.min(1, Math.max(0, this.closer + (this.close ? step : -step)));
    const k = this.closer * this.closer * (3 - 2 * this.closer), tight = def.close && k ? shot({ ...def, from: def.close, to: def.close }, size, view, 0) : wide;
    const scale = mix(wide.scale, tight.scale, k), left = mix(wide.left, tight.left, k), top = mix(wide.top, tight.top, k);
    this.wide.set(view.width, view.height); this.lens.set(left, top, scale);
    this.shared.time.value = time * still; this.shared.fade.value = this.there * this.there * (3 - 2 * this.there);
    // 由暗轉亮：先是黑日底下的深藍紫，慢慢回到原本的顏色。
    const lit = def.dawn && !calm ? Math.min(1, time / def.dawn) : 1, ease = lit * lit * (3 - 2 * lit);
    (this.shared.tint.value as Vector3).set(mix(.34, 1, ease), mix(.32, 1, ease), mix(.52, 1, ease));
    this.sparks?.advance(calm ? 2.4 : time);
    for (const { own, moving, middle, beat: offset = 0 } of this.parts) {
      const near = moving?.near ?? 0, cx = left + view.width / scale / 2, cy = top + view.height / scale / 2, close = 1 + near * .09 * t;
      // 近的那一層多放大一點、多移一點，兩層就拉開了。
      const focus = def.to.at, more = scale * close, slide = near * (t - .5) * (def.to.at[0] - def.from.at[0]);
      const x = focus[0] + (cx - focus[0]) / close + slide, y = focus[1] + (cy - focus[1]) / close;
      (own.camera!.value as Vector3).set(x - view.width / more / 2, (moving && def.end ? cy : y) - view.height / more / 2, more);
      if (!moving) continue;
      const beat = turn * time / moving.period + (def.layers.some(({ id }) => id === moving.id) && this.layout.layers.some(({ id }) => id === moving.id) ? 0 : offset);
      if (moving.scatter && middle) {
        // 碎片：往外飄得越來越慢，各轉各的。
        const gone = 1 - Math.exp(-(calm ? 1.2 : time) / 3.2), [px, py] = moving.pivot, dx = middle[0] - px, dy = middle[1] - py, float = still * 2.5 * Math.sin(beat);
        (own.pivot!.value as Vector2).set(...middle);
        (own.pose!.value as Vector4).set(dx * moving.scatter * gone, dy * moving.scatter * gone + float, 1, Math.sin(offset * 2.3) * .22 * gone + still * .02 * Math.sin(beat * .7));
        continue;
      }
      (own.pose!.value as Vector4).set(0, -still * (moving.rise ?? 0) * (.5 + .5 * Math.sin(beat)), 1 + still * (moving.swell ?? 0) * (.5 + .5 * Math.sin(beat)), still * (moving.tilt ?? 0) * Math.PI / 180 * Math.sin(beat * .5 + 1));
      own.glow!.value = (moving.glow ?? 0) * (calm ? .3 : .5 + .5 * Math.sin(time * 3.6) * (.8 + .2 * Math.sin(time * 9.1)));
    }
  }

  dispose() { for (const { mesh } of this.parts) { mesh.geometry.dispose(); mesh.material.dispose(); } this.root.removeFromParent(); }
}

const blend = { transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: 2 } as const;
const layerVertex = `
  attribute vec4 bend; attribute vec3 puff; uniform vec2 view, pivot; uniform vec3 camera; uniform vec4 pose; uniform float time; varying vec2 vUv;
  void main() {
    vUv = uv;
    float phase = time * bend.w - bend.z * 2.6;
    vec2 p = position.xy + bend.xy * (sin(phase) + .3 * sin(phase * 1.7 + 1.)) + puff.xy * (.5 - .5 * cos(time * puff.z)) - pivot;
    float c = cos(pose.w), s = sin(pose.w);
    p = mat2(c, s, -s, c) * p * pose.z + pivot + pose.xy;
    vec2 spot = (p - camera.xy) * camera.z / view;
    gl_Position = vec4(spot.x * 2. - 1., 1. - spot.y * 2., 0., 1.);
  }`;
const layerFragment = `
  uniform sampler2D map; uniform float fade, glow; uniform vec3 tint; varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    if (t.a < .004) discard;
    vec3 c = t.rgb;
    // 發光的藍綠色：眼睛、核心和裂縫
    float cold = smoothstep(.18, .5, min(c.g, c.b) - c.r);
    c += cold * glow * vec3(.25, .75, .8);
    gl_FragColor = vec4(c * tint, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a * fade;
  }`;
const skyVertex = 'varying vec2 vAt; void main() { vAt = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const skyFragment = `
  uniform vec2 view; uniform vec3 camera; uniform float time, fade; varying vec2 vAt;
  float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 p = vec2(vAt.x * view.x, (1. - vAt.y) * view.y) / view.y; float a = 0.; vec3 c = vec3(1.);
  #ifdef RAIN
    // 三層斜雨，越近越粗越快
    for (int i = 0; i < 3; i++) {
      float n = float(i), size = 34. - n * 9.; vec2 q = vec2(p.x + p.y * .28, p.y) * vec2(size, 2.4 - n * .45); q.y -= time * (4.6 + n * 1.4);
      vec2 cell = floor(vec2(q.x, q.y + dice(vec2(floor(q.x), n)) * 9.)); vec2 f = vec2(fract(q.x), fract(q.y + dice(vec2(floor(q.x), n)) * 9.));
      float on = step(.62, dice(cell + n * 7.)); a += on * smoothstep(.09, .0, abs(f.x - .5)) * smoothstep(0., .5, f.y) * smoothstep(1., .75, f.y) * (.16 + .07 * n);
    }
    c = vec3(.72, .86, 1.);
  #endif
  #ifdef GLINT
    // 平靜的海面上一閃一閃的光。位置跟著圖走。
    vec2 at = camera.xy + p * view.y / camera.z; vec2 q = at / vec2(46., 20.); vec2 cell = floor(q), f = fract(q) - .5;
    float r = dice(cell), beat = max(0., sin(time * (1.1 + r * 1.6) + r * 40.)); vec2 o = (vec2(dice(cell + 3.), dice(cell + 9.)) - .5) * .5; vec2 d = abs(f - o) * vec2(46., 20.);
    float star = max(0., 1. - (d.x * .16 + d.y * .9)) + max(0., 1. - (d.x * .9 + d.y * .22)) * .7;
    a = star * pow(beat, 7.) * step(.7, r) * smoothstep(560., 620., at.y) * .8; c = vec3(1., .98, .86);
  #endif
  #ifdef DUST
    // 逆光裡慢慢飄的金色草屑
    for (int i = 0; i < 2; i++) {
      float n = float(i); vec2 q = (p + vec2(-time * (.018 + .012 * n), time * (.012 + .008 * n) + sin(time * .5 + p.x * 4.) * .012)) * (5.5 + n * 3.5); vec2 cell = floor(q), f = fract(q) - .5;
      vec2 o = (vec2(dice(cell + n), dice(cell + 5. + n)) - .5) * .6, d = f - o; float r = dice(cell + 11. + n), s = sin(r * 40. + time * .8), k = cos(r * 40. + time * .8);
      d = mat2(k, s, -s, k) * d;
      a += step(.7, r) * smoothstep(.05, .0, length(d * vec2(.5, 1.7))) * (.35 + .35 * sin(time * 1.3 + r * 30.));
    }
    c = vec3(1., .86, .45);
  #endif
  #ifdef MOTES
    // 跑過時往後飛的光點
    for (int i = 0; i < 2; i++) {
      float n = float(i); vec2 q = (p + vec2(time * (.16 + .12 * n), sin(time * .7 + p.x * 3.) * .02)) * (5. + n * 3.); vec2 cell = floor(q), f = fract(q) - .5;
      vec2 o = (vec2(dice(cell + n), dice(cell + 5. + n)) - .5) * .6; float r = dice(cell + 11. + n);
      a += step(.66, r) * smoothstep(.045 + .03 * r, .0, length((f - o) * vec2(.45, 1.))) * .5;
    }
    c = vec3(1., .96, .78);
  #endif
    a = clamp(a, 0., 1.) * fade;
    if (a < .004) discard;
    gl_FragColor = vec4(c * a, a);
  }`;
