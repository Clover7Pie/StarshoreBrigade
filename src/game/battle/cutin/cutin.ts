import {
  AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  type Camera, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, type Texture, Vector2, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { drawOnce } from '../../stage/brush';
import { type Beat, beatAt, calmSeconds, cue, hiltOf, onBlade, onScreen, spin, still, type Tug, tugAt } from './motion';
import { figureFragment, figureVertex, fullVertex, sceneFragment, sparkFragment, sparkVertex, sumFragment, swordFragment, swordVertex, titleFragment, titleVertex } from './shaders';
import { writeTitle } from './title';
import type { BladeLayout, FigureLayout, Performer, Spot } from './types';

/** 每把劍飛散的東西。 */
export const sparks: Readonly<Record<string, 'SPARK' | 'BUBBLE' | 'EMBER' | 'SHARD' | 'LEAF' | 'DUST'>> = {
  basic: 'SPARK', crab: 'BUBBLE', dragon: 'SHARD', lava: 'EMBER', frost: 'SHARD', forest: 'LEAF', thunder: 'SPARK', sand: 'DUST', silk: 'DUST', stone: 'SHARD', eclipse: 'EMBER',
};

export interface Sword { readonly id: string; readonly layout: BladeLayout; readonly map: Texture; readonly glow: string }
/** `done` 播完、`skipped` 玩家跳過、`left` 畫面已經離開（後面的流程不要再做）。 */
export type Ending = 'done' | 'skipped' | 'left';
export interface PlayOptions { /** 技能名稱，三到五個字最好看。 */ readonly title: string }

const blend = { transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: 2 } as const;
const vec = (spot: Spot) => new Vector2(...spot);
/** 色碼原本的數值。這裡的顏色計算全程用圖檔的數值，不轉線性。 */
const paint = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new Color().setRGB((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
/** 比戰場上所有東西（含全螢幕閃光）都晚畫。 */
const front = 300;
const pause = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

/**
 * 一張大招特寫。直接畫在螢幕上，不受 3D 鏡頭影響；不知道規則，也不碰規則時間。
 *
 *     const cutin = await loadCutin(scope, 'chidori', { sword: 'crab', calm: stage.calm });
 *     layer.add(cutin.root);                          // 早點放進場景，前幾格會先把圖送進顯示卡
 *     const ending = await cutin.play({ title: '迅雷斬' });
 *     cutin.advance(經過的毫秒);                      // 演出中每格一次
 *     cutin.skip();                                   // 玩家點了一下
 */
export class Cutin {
  readonly root = new Group();
  private readonly shared;
  private readonly look;
  private readonly figure = new Scene();
  private readonly eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly sum = new Scene();
  private readonly share = { map: { value: null as Texture | null }, share: { value: 1 }, shown: { value: 1 } };
  private readonly screen: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly title: Mesh<BufferGeometry, ShaderMaterial>;
  /** 一格的暫存圖；快速移動時用半尺寸的兩張疊時間點。 */
  private readonly sharp = new WebGLRenderTarget(4, 4, { depthBuffer: false });
  private readonly small = new WebGLRenderTarget(4, 4, { depthBuffer: false });
  private readonly pile = new WebGLRenderTarget(4, 4, { depthBuffer: false, type: HalfFloatType });
  private readonly grain = new WebGLRenderTarget(256, 256, { depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  private grained = false;
  private readonly hilt;
  private words = '';
  private time = 0;
  private finish: ((how: Ending) => void) | null = null;
  private gone = false;
  private warming = false;
  private warm = false;

  constructor(readonly who: Performer, private readonly layout: FigureLayout, map: Texture, readonly sword: Sword, private readonly calm = false) {
    const { grip, body, hand } = { grip: layout.grip, body: layout.box, hand: layout.fingers }, blade = sword.layout, hilt = this.hilt = hiltOf(grip, blade), glow = paint(sword.glow), spark = sparks[sword.id] ?? 'SPARK';
    const color = { deep: { value: paint(who.deep) }, mid: { value: paint(who.mid) }, high: { value: paint(who.high) }, accent: { value: paint(who.accent) }, glow: { value: glow } };
    this.look = { look: { value: new Vector4() }, aspect: { value: 2 }, pivot: { value: vec(who.pivot) }, drop: { value: new Vector2() }, swing: { value: 0 }, push: { value: 0 }, grow: { value: 1 }, breath: { value: 0 }, time: { value: 0 }, wind: { value: 0 }, lift: { value: 0 }, shut: { value: 0 }, glint: { value: 0 }, charge: { value: 0 } };
    this.shared = {
      size: { value: new Vector2(4, 4) }, shown: { value: 0 }, figure: { value: this.sharp.texture as Texture }, noise: { value: this.grain.texture }, heart: { value: new Vector2() }, eyeA: { value: new Vector2() }, eyeB: { value: new Vector2() }, tip: { value: new Vector2() }, fist: { value: new Vector2() },
      burst: { value: 0 }, gather: { value: 0 }, shade: { value: 0 }, rim: { value: 0 }, eye: { value: 0 }, star: { value: 0 }, flash: { value: 0 }, white: { value: 0 }, open: { value: 0 }, fade: { value: 0 }, ...color,
    };
    const held = {
      ...this.look, map: { value: map }, sheet: { value: vec(layout.sheet) }, canvas: { value: vec(layout.canvas) }, body: { value: new Vector4(...body) }, face: { value: new Vector4(...layout.face.box) }, faceAt: { value: new Vector4(...layout.face.at, layout.face.box[2], layout.face.box[3]) },
      hand: { value: new Vector4(...hand.box) }, handAt: { value: vec(hand.at) }, blade: { value: sword.map }, bladeSize: { value: vec(blade.size) }, at: { value: vec(hilt.at) }, dir: { value: vec(hilt.dir) }, far: { value: vec(hilt.far) }, span: { value: new Vector4(...hilt.map) }, slope: { value: new Vector4(...hilt.slope) },
      flat_: { value: new Vector4(blade.grip[0], blade.grip[1], blade.edge, blade.axis) }, wide: { value: new Vector3(...hilt.wide) }, ease: { value: vec(hilt.ease) }, bend: { value: hilt.bend }, burn: { value: sword.id === 'eclipse' ? 1 : 0 }, tipX: { value: blade.tip[0] }, tipT: { value: grip.tipT }, glow: { value: glow },
    };
    const defines = { STRIKE: cue.strike.toFixed(3), AGAIN: cue.again.toFixed(3) };
    this.figure.add(this.add(this.cloth(), figureVertex, figureFragment, held, defines), this.add(ribbon(hilt.map[3]), swordVertex, swordFragment, held));
    const pour = this.add(new PlaneGeometry(2, 2), fullVertex, sumFragment, this.share);
    pour.material.blendDst = OneFactor;
    this.sum.add(pour);
    this.screen = this.add(new PlaneGeometry(2, 2), fullVertex, sceneFragment, { ...this.look, ...this.shared }, { [who.element.toUpperCase()]: '', [spark]: '' });
    const dust = this.add(motes(), sparkVertex, sparkFragment, { ...held, ...this.shared, ...this.look }, { [spark]: '' });
    this.title = this.add(new BufferGeometry(), titleVertex, titleFragment, {
      ...this.shared, time: this.look.time, aspect: this.look.aspect, map: { value: null }, anchor: { value: vec(who.title) }, unit: { value: .27 }, start: { value: cue.title }, still: { value: calm ? 1 : 0 },
    });
    this.title.visible = false;
    for (const [i, mesh] of [this.screen, dust, this.title].entries()) { mesh.renderOrder = front + i; this.root.add(mesh); }
    // 每次畫到這張特寫之前，先把人和劍畫到暫存圖。還沒演過時，藉機把圖和著色器送進顯示卡。
    this.screen.onBeforeRender = (renderer, scene, camera) => {
      if (this.finish) this.draw(renderer);
      else void this.prime(renderer, scene as Scene, camera);
    };
  }
  /** 把圖和著色器送進顯示卡，只做一次。載入畫面還在時先做，開打後就不會頓。送不進去就等演出時再送。 */
  async prime(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
    if (this.warm || this.warming) return;
    this.warming = true;
    await this.prepare(renderer, scene, camera).catch(() => {});
  }

  get playing() { return this.finish !== null; }
  /** 圖和著色器都送進顯示卡了，演出第一格不會頓。 */
  get ready() { return this.warm; }
  /** 全長，秒。 */
  get seconds() { return this.calm ? calmSeconds : cue.end; }

  /** 先把字寫好，叫用時就不必等。 */
  write(text: string) {
    if (text === this.words || this.gone) return;
    this.words = text;
    const { texture, geometry, wide } = writeTitle(text, this.who.name, this.who.high), uniforms = this.title.material.uniforms;
    (uniforms.map!.value as Texture | null)?.dispose(); this.title.geometry.dispose();
    this.title.geometry = geometry; uniforms.map!.value = texture; this.title.visible = text.length > 0;
    // 字太多就縮小，不會壓到人。
    uniforms.unit!.value = Math.min(.27, .84 / wide);
  }

  /** 從頭演一次。播完、跳過或畫面離開都只會結束一次。 */
  play({ title }: PlayOptions): Promise<Ending> {
    this.end('skipped');
    if (this.gone) return Promise.resolve('left');
    this.write(title);
    this.time = 0; this.root.visible = true; this.shared.shown.value = 1;
    return new Promise(done => { this.finish = done; });
  }

  advance(ms: number) {
    if (!this.finish) return;
    this.time += Math.max(0, ms) / 1000;
    if (this.time >= this.seconds) this.end('done');
  }

  /** 停在某一刻，檢視和截圖用。 */
  seek(ms: number) { if (this.finish) this.time = Math.min(this.seconds - .001, Math.max(0, ms / 1000)); }

  skip() { this.end('skipped'); }

  private end(how: Ending) {
    const done = this.finish;
    if (!done) return;
    this.finish = null; this.root.visible = !this.warm; this.shared.shown.value = 0;
    done(how);
  }

  // ── 畫 ──
  private beat(t: number): Beat { return beatAt(this.who, t, this.look.aspect.value, this.calm); }

  /** 把某一刻的姿勢填進人和劍的著色器。 */
  private pose(t: number, beat = this.beat(t)) {
    const { look, hilt } = this, [, gy] = hilt.at;
    look.look.value.set(...beat.look as [number, number, number, number]); look.swing.value = beat.swing; look.push.value = beat.push; look.grow.value = 1 / (1 - hilt.map[3] * beat.push);
    look.breath.value = beat.breath; look.drop.value.set(0, -beat.breath * (1 - gy / this.layout.canvas[1])); look.time.value = this.calm ? still : t; look.wind.value = beat.wind; look.lift.value = beat.lift;
    look.shut.value = beat.shut ? 1 : 0; look.glint.value = beat.glint; look.charge.value = beat.charge;
  }

  private draw(renderer: WebGLRenderer) {
    const { shared, look } = this, size = renderer.getDrawingBufferSize(shared.size.value);
    look.aspect.value = size.x / size.y;
    const t = this.time, beat = this.beat(t), target = renderer.getRenderTarget(), clear = renderer.autoClear;
    if (!this.grained) this.sprinkle(renderer);
    renderer.autoClear = true;
    if (beat.blur > 1) {
      const w = size.x >> 1, h = size.y >> 1, unit = this.share;
      this.small.setSize(w, h); this.pile.setSize(w, h);
      unit.map.value = this.small.texture; unit.share.value = 1 / beat.blur;
      for (let i = 0; i < beat.blur; i++) {
        this.pose(Math.max(0, t - .009 + i / (beat.blur - 1) * .018));
        this.shoot(renderer, this.figure, this.small);
        renderer.autoClear = i === 0;
        this.shoot(renderer, this.sum, this.pile);
        renderer.autoClear = true;
      }
      shared.figure.value = this.pile.texture;
    }
    this.pose(t, beat);
    if (beat.blur <= 1) { this.sharp.setSize(size.x, size.y); this.shoot(renderer, this.figure, this.sharp); shared.figure.value = this.sharp.texture; }
    renderer.autoClear = clear; renderer.setRenderTarget(target);
    for (const key of ['burst', 'gather', 'shade', 'rim', 'eye', 'star', 'flash', 'white', 'open', 'fade'] as const) shared[key].value = beat[key];
    const { who, hilt, sword } = this, on = (spot: Spot, to: Vector2) => to.set(...onScreen(spot, beat.look)), held = (spot: Spot): Spot => { const [x, y] = spin(spot, who.pivot, beat.swing); return [x, y + look.drop.value.y]; };
    on(who.heart, shared.heart.value); on(who.eyes[0], shared.eyeA.value); on(who.eyes[1], shared.eyeB.value); on(held(hilt.at), shared.fist.value);
    on(held(onBlade(hilt, sword.layout, sword.layout.tip[0] - 14, sword.layout.tip[1], beat.push)), shared.tip.value);
  }

  private shoot(renderer: WebGLRenderer, scene: Scene, to: WebGLRenderTarget) {
    const color = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(to); renderer.setClearColor(0, 0);
    renderer.render(scene, this.eye);
    renderer.setClearColor(color, alpha);
  }

  /** 背景筆觸和火焰用的雜訊，只畫一次。 */
  private sprinkle(renderer: WebGLRenderer) {
    this.grained = true;
    drawOnce(renderer, this.grain, `
      float dice(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float wave(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dice(mod(i, n)), dice(mod(i + vec2(1, 0), n)), f.x), mix(dice(mod(i + vec2(0, 1), n)), dice(mod(i + vec2(1, 1), n)), f.x), f.y); }
      float cloud(vec2 u, float n) { return wave(u * n, n) * .52 + wave(u * n * 2. + 3., n * 2.) * .27 + wave(u * n * 4. + 7., n * 4.) * .14 + wave(u * n * 8. + 1., n * 8.) * .07; }
      void main() { gl_FragColor = vec4(clamp((cloud(vUv, 4.) - .5) * 1.5 + .5, 0., 1.), clamp((cloud(vUv + .3, 9.) - .5) * 1.5 + .5, 0., 1.), 0., 1.); }`);
  }

  /**
   * 第一次畫到之後，趁沒在演時分幾步送進顯示卡：編著色器（不卡住）、傳圖、試畫一格。
   * 每一步之間讓出時間，戰鬥中才不會頓。
   */
  private async prepare(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
    await pause(0);
    if (this.gone) return;
    const before = renderer.getRenderTarget(), jobs: Promise<unknown>[] = [];
    // 畫到暫存圖和畫到螢幕是兩種程式，先切過去再編。
    renderer.setRenderTarget(this.small); jobs.push(renderer.compileAsync(this.figure, this.eye), renderer.compileAsync(this.sum, this.eye));
    renderer.setRenderTarget(before); jobs.push(renderer.compileAsync(this.root, camera, scene));
    await Promise.all(jobs);
    const maps = (this.figure.children[0] as Mesh<BufferGeometry, ShaderMaterial>).material.uniforms;
    for (const step of [() => renderer.initTexture(maps.map!.value as Texture), () => renderer.initTexture(maps.blade!.value as Texture), () => { if (!this.grained) this.sprinkle(renderer); }, () => {
      if (this.finish) return;
      // 試畫一格：暫存圖開好，程式真的跑過一次。
      renderer.getDrawingBufferSize(this.shared.size.value); this.look.aspect.value = this.shared.size.value.x / this.shared.size.value.y;
      const { x, y } = this.shared.size.value;
      this.pose(still); this.sharp.setSize(x, y); for (const half of [this.small, this.pile]) half.setSize(x >> 1, y >> 1);
      this.shoot(renderer, this.figure, this.sharp); this.share.map.value = this.sharp.texture; this.shoot(renderer, this.sum, this.pile); renderer.setRenderTarget(null);
    }]) { await pause(20); if (this.gone) return; step(); }
    this.warm = true;
    if (!this.finish) this.root.visible = false;
  }

  // ── 網格 ──
  private add(geometry: BufferGeometry, vertexShader: string, fragmentShader: string, uniforms: ShaderMaterial['uniforms'], defines: Record<string, string> = {}) {
    const mesh = new Mesh(geometry, new ShaderMaterial({ ...blend, uniforms, vertexShader, fragmentShader, defines }));
    mesh.frustumCulled = false;
    return mesh;
  }

  /** 可以彎的人：每個頂點先算好怎麼飄、跟著手動多少，每格只要改幾個數字。 */
  private cloth() {
    const [x, y, w, h] = this.layout.box, across = Math.ceil(w / 13), down = Math.ceil(h / 13), row = across + 1, geometry = new BufferGeometry();
    const spots: number[] = [], reach: number[] = [], index: number[] = [];
    let tugs: Tug[] = [];
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
      const px = x + w * i / across, py = y + h * j / down, a = j * row + i;
      spots.push(px, py, 0); reach.push(this.who.reach(px, py)); tugs.push(tugAt(this.who.wisps, px, py));
      if (j < down && i < across) index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
    // 和鄰居平均幾次，彎曲的髮尾內側才不會折出尖角。
    for (let turn = 0; turn < 4; turn++) tugs = tugs.map((tug, a) => {
      const i = a % row, near = [tug, i ? tugs[a - 1]! : tug, i < across ? tugs[a + 1]! : tug, tugs[a - row] ?? tug, tugs[a + row] ?? tug], mean = (key: keyof Tug) => near.reduce((sum, one) => sum + one[key], 0) / 5;
      return { ...tug, x: mean('x'), y: mean('y'), whip: mean('whip'), rise: mean('rise'), along: mean('along') };
    });
    const store = (name: string, size: number, values: number[]) => geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    store('position', 3, spots); store('reach', 1, reach);
    store('tugA', 4, tugs.flatMap(tug => [tug.x, tug.y, tug.speed, tug.phase])); store('tugB', 3, tugs.flatMap(tug => [tug.along, tug.whip, tug.rise]));
    geometry.setIndex(index);
    return geometry;
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    this.end('left');
    this.root.removeFromParent();
    (this.title.material.uniforms.map!.value as Texture | null)?.dispose();
    for (const mesh of [...this.root.children, ...this.figure.children, ...this.sum.children] as Mesh<BufferGeometry, ShaderMaterial>[]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    for (const target of [this.sharp, this.small, this.pile, this.grain]) target.dispose();
  }
}

/** 劍的梯形：spot 是 [沿軸線, 往兩側]，著色器再依遠近放寬。 */
function ribbon(persp: number) {
  const geometry = new BufferGeometry(), near = Math.max(-320, -.7 / persp);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
  geometry.setAttribute('spot', new BufferAttribute(new Float32Array([near, -170, 2600, -170, near, 170, 2600, 170]), 2));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  return geometry;
}

/** 光點的種子：種類 0 沿劍身、1 在人四周、2 近景失焦。 */
function motes() {
  const geometry = new InstancedBufferGeometry(), plane = new PlaneGeometry(2, 2), kinds = [...Array<number>(34).fill(0), ...Array<number>(34).fill(1), ...Array<number>(7).fill(2)], dice = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  geometry.index = plane.index; geometry.setAttribute('position', plane.getAttribute('position')); geometry.instanceCount = kinds.length;
  geometry.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(kinds.flatMap((kind, i) => [dice(i + 1), dice(i + 71), dice(i + 191), kind])), 4));
  return geometry;
}
