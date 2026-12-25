import { BufferAttribute, BufferGeometry, Color, CustomBlending, Group, AddEquation, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture, Vector2, Vector3, Vector4 } from 'three';
import { Figure, type FigureOptions, frame, type Joint } from './figure';
import type { Box, Person, PortraitLayout, Spot } from './types';

/** 畫面大小與對話框上緣，CSS 像素。 */
export interface View { readonly width: number; readonly height: number; readonly unit: number; readonly floor: number; /** 中心線放在畫面寬度的哪裡，0～1。沒寫就照左右站位。 */ readonly at?: number; /** 頭頂離畫面上緣多遠。 */ readonly top?: number; /** 畫在場景裡的小人後面。 */ readonly behind?: boolean }

/** 可以彎的一片網格：頂點座標就是定稿圖的像素。 */
class Sheet {
  readonly geometry = new BufferGeometry();
  private readonly joints: Joint[] = [];
  private readonly spots: Float32Array;
  constructor(figure: Figure, [x, y, w, h]: Box, across: number, down: number, uv: (x: number, y: number) => Spot, part?: string) {
    const home: number[] = [], maps: number[] = [], index: number[] = [];
    for (let row = 0; row <= down; row++) for (let column = 0; column <= across; column++) {
      const px = x + w * column / across, py = y + h * row / down, a = row * (across + 1) + column;
      home.push(px, py); maps.push(...uv(px, py)); this.joints.push(figure.joint(px, py, part));
      if (row < down && column < across) index.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
    }
    this.spots = new Float32Array(this.joints.length * 3);
    this.geometry.setAttribute('position', new BufferAttribute(this.spots, 3).setUsage(35048));
    this.geometry.setAttribute('home', new BufferAttribute(new Float32Array(home), 2));
    this.geometry.setAttribute('uv', new BufferAttribute(new Float32Array(maps), 2));
    this.geometry.setIndex(index);
    this.bend(figure);
  }
  bend(figure: Figure) {
    const out = { x: 0, y: 0 };
    this.joints.forEach((joint, i) => { figure.place(joint, out); this.spots[i * 3] = out.x; this.spots[i * 3 + 1] = out.y; });
    this.geometry.attributes.position!.needsUpdate = true;
  }
}

/**
 * 一個人的半身立繪。直接畫在螢幕上，不受 3D 鏡頭影響。
 *
 *     const chidori = await loadPortrait(scope, 'chidori', { calm: stage.calm });
 *     layer.add(chidori.root); chidori.stand('left', view); chidori.show(true);
 *     chidori.figure.feel('angry'); chidori.figure.speak(true);
 *     chidori.advance(經過的毫秒);   // 每格一次
 */
export class Portrait {
  readonly root = new Group();
  readonly figure: Figure;
  private readonly sheets: Sheet[] = [];
  private readonly own;
  private there = 0;
  private wanted = false;
  private side: 'left' | 'right' = 'left';
  private view: View = { width: 844, height: 390, unit: 1, floor: 270 };

  constructor(readonly person: Person, private readonly layout: PortraitLayout, map: Texture, options: FigureOptions = {}) {
    this.figure = new Figure(person, options);
    const { sheet, body, face, parts } = layout, cell = (spot: Spot) => new Vector2(spot[0] - face.box[0], spot[1] - face.box[1]);
    this.cell = cell;
    this.own = {
      map: { value: map }, sheet: { value: new Vector2(...sheet) }, view: { value: new Vector2(844, 390) }, stand: { value: new Vector4(0, 0, 1, 1) },
      from: { value: cell(face.moods.normal.open) }, to: { value: cell(face.moods.normal.open) }, fromShut: { value: cell(face.moods.normal.shut) }, toShut: { value: cell(face.moods.normal.shut) },
      face: { value: new Vector4(...face.box) }, lids: { value: face.lids.map(lid => new Vector3(...lid)) }, split: { value: face.split },
      swap: { value: 0 }, shut: { value: 0 }, light: { value: 0 }, fade: { value: 0 }, dim: { value: new Color('#8e95c2') }, veil: { value: 0 },
    };
    const add = (part: Sheet, defines: Record<string, string>) => {
      const mesh = new Mesh(part.geometry, new ShaderMaterial({
        uniforms: this.own, defines, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthTest: false, depthWrite: false,
        blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: 2,
      }));
      mesh.frustumCulled = false;
      this.sheets.push(part); this.root.add(mesh);
    };
    const [bx, by] = body.box, [ax, ay] = body.at;
    add(new Sheet(this.figure, body.box, 38, 56, (x, y) => [x - bx + ax, y - by + ay]), { FACE: '' });
    // 零件在拼圖裡是放倒的。
    for (const { id, box, at } of parts) add(new Sheet(this.figure, box, 6, 20, (x, y) => [y - box[1] + at[0], x - box[0] + at[1]], id), {});
    this.root.visible = false;
    this.draw();
  }
  private readonly cell: (spot: Spot) => Vector2;

  /** 站左邊或右邊。右邊的人翻面，兩個人才會面對面。 */
  stand(side: 'left' | 'right', view: View) { this.side = side; this.view = view; this.draw(); }
  /** 進場或退場。instant 是一開始就在。 */
  show(on: boolean, instant = false) { this.wanted = on; if (instant) { this.there = on ? 1 : 0; this.draw(); } }
  get shown() { return this.wanted; }
  /** 只看得到剪影。 */
  set veiled(on: boolean) { this.own.veil.value = on ? 1 : 0; }

  advance(ms: number) {
    this.figure.advance(ms);
    this.there = Math.min(1, Math.max(0, this.there + (this.wanted ? ms / 340 : -ms / 220)));
    this.draw();
  }

  private draw() {
    const { figure, own, view, layout } = this;
    this.root.visible = this.there > 0;
    if (!this.there) return;
    for (const sheet of this.sheets) sheet.bend(figure);
    const { from, to, mix } = figure.faces, { moods } = layout.face, away = (1 - this.there) ** 3;
    own.from.value.copy(this.cell(moods[from].open)); own.fromShut.value.copy(this.cell(moods[from].shut));
    own.to.value.copy(this.cell(moods[to].open)); own.toShut.value.copy(this.cell(moods[to].shut));
    own.swap.value = mix; own.shut.value = figure.shut; own.light.value = figure.light; own.fade.value = Math.min(1, this.there * 1.6);
    // 說話的人往前站一點：從頭頂往下放大，並往中間靠。
    const { scale, x, y, flip } = frame(this.person, this.side, view, layout.art), near = 1 + .045 * figure.light, inward = view.at === undefined ? flip * figure.light * 10 * view.unit : 0, center = view.at === undefined ? x : view.at * view.width;
    own.view.value.set(view.width, view.height);
    own.stand.value.set(center + inward - flip * away * 90 * view.unit - this.person.middle * scale * near * flip, y, scale * near, flip);
    const order = view.behind ? .2 : 50;
    this.root.renderOrder = order;
    for (const mesh of this.root.children) mesh.renderOrder = order + (view.behind ? 0 : figure.speaking ? 2 : 0) + (mesh === this.root.children[0] ? 0 : view.behind ? .1 : 1);
  }

  dispose() { for (const mesh of this.root.children as Mesh<BufferGeometry, ShaderMaterial>[]) { mesh.geometry.dispose(); mesh.material.dispose(); } this.root.removeFromParent(); }
}

const vertex = `
  attribute vec2 home; uniform vec2 view; uniform vec4 stand; varying vec2 vAt, vHome;
  void main() {
    vAt = uv; vHome = home;
    vec2 spot = stand.xy + position.xy * vec2(stand.z * stand.w, stand.z);
    gl_Position = vec4(spot.x / view.x * 2. - 1., 1. - spot.y / view.y * 2., 0., 1.);
  }`;
const fragment = `
  uniform sampler2D map; uniform vec2 sheet, from, to, fromShut, toShut; uniform vec4 face; uniform vec3 lids[2], dim; uniform float split, swap, shut, light, fade, veil;
  varying vec2 vAt, vHome;
  vec4 look(vec2 at) { return texture2D(map, vec2(at.x / sheet.x, 1. - at.y / sheet.y)); }
#ifdef FACE
  /** 一種表情在現在這個眨眼程度的樣子。閉眼格的透明度記的是眼睛範圍（一半以上），只換那一塊。 */
  vec4 mood(vec2 open, vec2 closed, vec2 squeezed) {
    vec4 wide = look(vHome + open), lid = look(vHome + closed);
    float eye = clamp(lid.a * 2. - 1., 0., 1.);
    // 閉到一半：把睜開的眼睛往閉眼線壓扁，疊在閉好的眼皮上。
    vec4 half_ = look(squeezed + open); float still = clamp(look(squeezed + closed).a * 2. - 1., 0., 1.);
    float shutting = step(.001, shut), gone = smoothstep(.8, .98, shut);
    vec3 c = mix(wide.rgb, lid.rgb, eye * shutting);
    return vec4(mix(c, half_.rgb, still * shutting * (1. - gone)), wide.a);
  }
#endif
  void main() {
    vec4 t = look(vAt);
#ifdef FACE
    vec3 line = vHome.x < split ? lids[0] : lids[1];
    float level = line.x + line.y * vHome.x + line.z * vHome.x * vHome.x;
    vec2 squeezed = vec2(vHome.x, clamp(level + (vHome.y - level) / max(.06, 1. - shut), face.y + 2., face.y + face.w - 2.));
    vec4 now = mix(mood(from, fromShut, squeezed), mood(to, toShut, squeezed), swap);
    // 臉部格子的邊緣和身體一模一樣，往內 6 像素才完全換過去。
    vec2 inside = min(vHome - face.xy, face.xy + face.zw - vHome);
    t = mix(t, now, clamp(min(inside.x, inside.y) / 6., 0., 1.));
#endif
    if (t.a < .004) discard;
    vec3 c = t.rgb;
    // 在旁邊聽的人壓暗、偏藍、淡一點顏色。
    float gray = dot(c, vec3(.3, .55, .15));
    c = mix(mix(c, vec3(gray), .22) * dim * 1.05, c, light);
    c = mix(c, vec3(.035, .05, .16) + vec3(.02, .035, .08) * gray, veil);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a * fade;
  }`;
