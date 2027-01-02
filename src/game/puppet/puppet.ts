import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DstAlphaFactor, DynamicDrawUsage, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture, Vector2, ZeroFactor } from 'three';
import type { Sole } from '../stage/standee';
import { Player, type PlayOptions } from './player';
import { type Face, type Hand, instead } from './pose';
import { type Posture, rad, Skeleton, smooth, type Spot, turn } from './skeleton';
import { type Frame, hairSwing, type Mover, mover, net, reach, triangles } from './skins';
import type { HeadLayout, LayerArt, LayerSpec, Moment, OutfitLayout, Skin, SwordArt } from './types';

/** 載好的素材：版面加貼圖。 */
export interface Dressed<T> { readonly id: string; readonly art: T; readonly map: Texture }

interface Layer {
  readonly spec: LayerSpec; readonly variant?: string; readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; readonly cast?: Mesh<BufferGeometry, ShaderMaterial>;
  /** 握劍手臂的第二份，畫在臉和前髮後面。和 `mesh` 共用網格。 */
  readonly under?: { readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; readonly cast?: Mesh<BufferGeometry, ShaderMaterial> };
  readonly move: Mover; readonly spots: BufferAttribute; readonly cover: BufferAttribute; readonly sleeve?: Float32Array;
}
/** 握劍的手臂、手和劍，前後關係要一起換。 */
const holding: readonly Skin[] = ['armN', 'handN', 'sword'];
/** 圖要裝得下所有動作和最長的劍：公尺，身高 1 時的大小。單元測試會量。 */
export const roomFor = { width: 2, height: 1.59, foot: .066 } as const;

/**
 * 會動的小人。原點是兩腳中間的地面，直接交給舞台：
 *
 *     const puppet = await loadPuppet(scope, 'chidori', { outfit: 'courier', sword: 'basic' });
 *     const standee = stage.stand(puppet.standing(2.4)).place(x);
 *     puppet.play('slash', { ms: 300, on: moment => … });
 *     // 每格
 *     puppet.advance(經過的毫秒); standee.place(x + puppet.travel);
 *
 * 貼圖歸載入它的 `ResourceScope`；幾何和材質用完呼叫 `dispose()`，或登記給同一個 scope。
 */
export class Puppet {
  readonly root = new Group();
  readonly player: Player;
  readonly skeleton: Skeleton;
  /** 身上的影子要不要畫。低畫質時關掉，少畫三分之一。 */
  shading = true;
  private readonly head: Layer[];
  /** 這位角色有畫的表情、手型和道具。 */
  private readonly tools: HeadLayout['tools'];
  private readonly drawn: ReadonlySet<string | undefined>;
  private outfit: { readonly id: string; readonly layers: Layer[] } | null = null;
  private blade: { readonly id: string; readonly art: SwordArt; readonly layers: Layer[] } | null = null;
  private scale = 1;
  private readonly spot: Spot = [0, 0];

  constructor(head: Dressed<HeadLayout>, on?: (moment: Moment, action: string, ms: number) => void) {
    this.skeleton = new Skeleton(head.art.grip, head.art.rig);
    this.player = new Player(this.skeleton, on);
    this.head = head.art.layers.map(art => this.layer(art, head.map));
    this.tools = head.art.tools;
    this.drawn = new Set(head.art.layers.map(({ variant }) => variant));
  }

  /** 交給 `stage.stand()` 的規格。height 是腳底到頭頂，公尺。 */
  standing(height: number) {
    this.scale = height / this.skeleton.rig.tall;
    this.root.scale.set(this.scale, -this.scale, this.scale);
    return { art: this.root, layered: true, height: roomFor.height * height, width: roomFor.width * height, foot: roomFor.foot };
  }

  /** 換衣服。動作不中斷。 */
  wear({ id, art, map }: Dressed<OutfitLayout>) {
    this.drop(this.outfit?.layers);
    this.outfit = { id, layers: art.layers.map(layer => this.layer(layer, map)) };
  }
  /** 換劍。 */
  hold({ id, art, map }: Dressed<SwordArt>) {
    this.drop(this.blade?.layers);
    const whole: LayerArt = { slot: 'sword', rect: art.box, at: [0, 0, 1, 1], grid: 4000, cells: [[-1, -1, 0], [0, -1, 0]] };
    this.blade = { id, art, layers: [this.layer(whole, map, art.glow)] };
  }
  get wearing() { return this.outfit?.id ?? null; }
  get holding() { return this.blade?.id ?? null; }

  /** 播動作。move 是動作裡的移動要走幾公尺，往面對的方向是正的。 */
  play(id: string, { move = 0, ...rest }: PlayOptions = {}) { this.player.play(id, { ...rest, move: move / this.scale }); }
  /** 目前總共移動了幾公尺。擺放的人要把它加到站位上，腳才會釘在地面。 */
  get travel() { return this.player.travel * this.scale; }
  /** 衣物擺動幅度 0～1。減少動態時建議 .35。 */
  set sway(amount: number) { this.player.sway = amount; }
  get sway() { return this.player.sway; }

  /** 跟著舞台的設定走：簡化演出時擺動減輕，低畫質時擺動小一點、不畫身上的影子。每格呼叫也可以。 */
  follow({ calm, level }: { readonly calm: boolean; readonly level: 'high' | 'mid' | 'low' }) { this.sway = calm ? .35 : level === 'low' ? .6 : 1; this.shading = level !== 'low'; }

  /** 往前推進幾毫秒並更新畫面。倍速就乘上倍數。 */
  advance(ms: number) { this.player.advance(ms); this.draw(); }

  /** 劍身在哪裡，公尺，相對站的位置。給劍光和命中特效用；ago 是幾毫秒前。 */
  edge(ago = 0): { readonly from: Spot; readonly tip: Spot } | null {
    if (!this.blade) return null;
    const { art } = this.blade, posture = this.player.posture(ago), place = ([x, y]: Spot): Spot => { const { middle, ground } = this.skeleton.rig; return [(x - middle - this.player.travel) * this.scale, (ground - y) * this.scale]; };
    return { from: place(posture.onSword(art.edge)), tip: place(posture.onSword(...art.tip)) };
  }

  /** 手上的道具敲到東西的那一點，公尺，相對站的位置。沒拿道具是 null。 */
  get tip(): Spot | null {
    const { tool } = this.player.posture().pose, at = tool && this.tools?.[tool];
    if (!at) return null;
    const [x, y] = this.player.posture().onSword(...at), { middle, ground } = this.skeleton.rig;
    return [(x - middle - this.player.travel) * this.scale, (ground - y) * this.scale];
  }

  /** 依現在的姿勢更新每一層。 */
  draw() {
    const posture = this.player.posture(), drape = this.player.drape(posture), frame: Frame = { posture, drape, hair: hairSwing(posture, drape) }, { pose } = posture;
    const { middle, ground } = this.skeleton.rig, tool = pose.tool && this.drawn.has(pose.tool) ? pose.tool : null;
    this.root.position.set(-(middle + posture.root) * this.scale, ground * this.scale, 0);
    // 腳跟和腳掌取比較低的那一點，舞台靠它決定腳下的影子。
    const { joint } = this.skeleton.rig, sole = (foot: Posture['footN'], ball: number, heel: number): Sole => {
      const low = Math.max(...[ball, heel].map(x => { foot.map(x, ground, this.spot); return this.spot[1]; }));
      foot.map((ball + heel) / 2, ground, this.spot);
      return { x: (this.spot[0] - middle - posture.root) * this.scale, lift: Math.max(0, ground - low) * this.scale };
    };
    this.root.userData.soles = [sole(posture.footN, joint.ballN[0], joint.ankleN[0]), sole(posture.footF, joint.ballF[0], joint.ankleF[0])];
    for (const layer of [...this.head, ...this.outfit?.layers ?? [], ...this.blade?.layers ?? []]) {
      const { mesh, cast, spec, variant, move, spots } = layer, wanted = spec.slot === 'face' ? this.have(pose.face) : spec.slot === 'handF' ? this.have(pose.hand) : tool;
      mesh.visible = spec.slot === 'sword' ? tool === null : variant === undefined || variant === wanted;
      const back = spec.slot === 'sword' && pose.behind;
      if (cast) cast.visible = mesh.visible && this.shading && !back;
      if (!mesh.visible) { if (layer.under) { layer.under.mesh.visible = false; if (layer.under.cast) layer.under.cast.visible = false; } continue; }
      const { layers } = this.skeleton.rig, order = back ? -1 : layers.indexOf(spec);
      mesh.renderOrder = order * 2 + 1;
      if (cast) cast.renderOrder = order * 2;
      if (layer.under) this.tuck(layer, back ? 0 : Math.min(1, Math.max(0, pose.tuck)), layers);
      const array = spots.array as Float32Array, out = this.spot;
      for (let i = 0; i < spots.count; i++) { move(frame, i, out); array[i * 3] = out[0]; array[i * 3 + 1] = out[1]; }
      spots.needsUpdate = true;
      if (layer.sleeve) this.fold(layer, layer.sleeve, posture);
      if (spec.slot === 'sword') for (const item of [mesh, layer.under?.mesh]) if (item) item.material.uniforms.emit!.value = pose.emit;
    }
  }

  /** 這個表情或手型沒有畫，就用替代的那一張。 */
  private have(wanted: Face | Hand) { return this.drawn.has(wanted) ? wanted : instead[wanted] ?? wanted; }

  dispose() { this.drop(this.head); this.drop(this.outfit?.layers); this.drop(this.blade?.layers); this.outfit = this.blade = null; this.root.removeFromParent(); }

  /**
   * 手臂經過頭部時改畫到臉後面。後面那份一直是實的，前面那份淡掉，所以沒有重疊的地方看不出變化，
   * 重疊的地方是淡過去，不會突然換前後。
   */
  private tuck({ mesh, cast, under, spec }: Layer, k: number, layers: readonly LayerSpec[]) {
    // 塞在臉和它底下那一層之間，彼此的順序不變。
    const order = (n: number) => (layers.findIndex(({ slot }) => slot === 'face') * 2 - 1) + (layers.indexOf(spec) * 2 + n) / (layers.length * 2 + 1);
    const mix = (item: Mesh<BufferGeometry, ShaderMaterial> | undefined, visible: boolean, veil: number) => { if (item) { item.visible = visible; item.material.uniforms.veil!.value = veil; } };
    mix(mesh, k < 1, 1 - k); mix(cast, k < 1 && !!cast?.visible, 1 - k);
    mix(under!.mesh, k > 0, 1); mix(under!.cast, k > 0 && this.shading, k);
    under!.mesh.renderOrder = order(1);
    if (under!.cast) under!.cast.renderOrder = order(0);
  }

  /** 手臂轉離原位時，袖籠疊在胸口的那半圈淡出，肩膀不會浮出一圈線。 */
  private fold({ cover, spots }: Layer, along: Float32Array, { pose, chest, armN: { root } }: Posture) {
    const k = smooth(14, 62, Math.abs(turn(pose.n1 - chest - this.skeleton.limbs.armN.angle))), c = Math.cos(-chest * rad), s = Math.sin(-chest * rad);
    const alpha = cover.array as Float32Array, at = spots.array;
    for (let i = 0; i < cover.count; i++) {
      const u = along[i]!;
      if (u > 34 || k === 0) { alpha[i] = 1; continue; }
      const dx = at[i * 3]! - root[0], dy = at[i * 3 + 1]! - root[1], x = dx * c - dy * s, y = dx * s + dy * c;
      alpha[i] = 1 - k * smooth(2, 30, x * .96 + Math.max(0, y) * .28) * smooth(34, -6, u);
    }
    cover.needsUpdate = true;
  }

  private layer(art: LayerArt, map: Texture, glow?: string): Layer {
    const spec = this.skeleton.rig.layers.find(({ slot }) => slot === art.slot);
    if (!spec) throw Error('骨架沒有這個圖層：' + art.slot);
    const mesh = net(art), move = mover(spec, mesh, art, this.skeleton), n = mesh.x.length, geometry = new BufferGeometry();
    const spots = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage), cover = new BufferAttribute(new Float32Array(n).fill(1), 1);
    geometry.setAttribute('position', spots).setAttribute('uv', new BufferAttribute(mesh.uv, 2)).setAttribute('cover', cover);
    geometry.setIndex(triangles(mesh.quads));
    const make = (fragmentShader: string, uniforms: object, blend: object) => {
      const made = new Mesh(geometry, new ShaderMaterial({ uniforms: { map: { value: map }, shift: { value: new Vector2() }, veil: { value: 1 }, ...uniforms }, vertexShader, fragmentShader, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, ...blend }));
      made.frustumCulled = false;
      this.root.add(made);
      return made;
    };
    const draw = () => ({
      mesh: make(paint, { glow: { value: new Color(glow ?? '#000000') }, emit: { value: 0 } }, {}),
      // 只加深已經有圖的地方，不會超出輪廓。
      ...spec.cast ? { cast: make(shade, { shift: { value: new Vector2(spec.cast[0], spec.cast[1]) }, power: { value: spec.cast[2] } }, { blendSrc: DstAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }) } : {},
    });
    return {
      spec, variant: art.variant, move, spots, cover, ...spec.slot === 'sleeveN' ? { sleeve: reach(mesh, this.skeleton) } : {},
      ...draw(), ...holding.includes(spec.skin) ? { under: draw() } : {},
    };
  }
  private drop(layers: Layer[] = []) { for (const { mesh, cast, under } of layers) { mesh.geometry.dispose(); for (const item of [mesh, cast, under?.mesh, under?.cast]) if (item) { item.material.dispose(); item.removeFromParent(); } } }
}

const vertexShader = `
  attribute float cover; uniform vec2 shift; varying vec2 vUv; varying float vCover;
  void main() { vUv = uv; vCover = cover; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy + shift, 0., 1.); }`;
// 輸出線性、乘過透明度的顏色，交給舞台的角色畫布。
const paint = `
  uniform sampler2D map; uniform vec3 glow; uniform float emit, veil; varying vec2 vUv; varying float vCover;
  void main() {
    vec4 t = texture2D(map, vUv, -.7); float a = t.a * vCover * veil;
    if (a < .002) discard;
    vec3 c = t.rgb;
    // 劍身：越接近發光色的地方越亮
    if (emit > 0.) c += glow * emit * .22 * (1. - smoothstep(.12, .5, distance(sqrt(c), sqrt(glow))));
    gl_FragColor = vec4(c * a, a);
  }`;
const shade = `
  uniform sampler2D map; uniform float power, veil; varying vec2 vUv; varying float vCover;
  void main() { float a = texture2D(map, vUv, 2.).a * vCover * power * veil; gl_FragColor = vec4(vec3(.075, .03, .135) * a, a); }`;
