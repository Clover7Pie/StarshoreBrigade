import { AdditiveBlending, CatmullRomCurve3, Color, Group, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, type Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three';
import { sets } from '../shell/catalog';
import { Air } from './air';
import { below, type Level, levels, type Quality, sharpness, SlowWatch } from './quality';
import { disposeTree, ResourceScope } from './resources';
import { type Focus, type Push, Rig } from './rig';
import { Standee, type StandeeSpec } from './standee';
import type { Shot, StageSet, Walk, SkyMoon } from './types';

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** 全遊戲共用的一張 3D 畫布：一次一個場景，管鏡頭、每格更新、暫停和釋放。 */
export class Stage {
  readonly camera = new PerspectiveCamera(36, 2, .1, 900);
  private readonly renderer: WebGLRenderer;
  private width = 0;
  private height = 0;
  private readonly held = new Set<string>();
  private set: { id: string; body: StageSet; scope: ResourceScope } | null = null;
  private shot = '';
  private walk: { path: CatmullRomCurve3; looks: CatmullRomCurve3; shots: Shot[]; spec: Walk; time: number; done(): void } | null = null;
  private time = 0;
  private last = 0;
  private request = 0;
  private readonly rig = new Rig();
  private readonly slow = new SlowWatch();
  private readonly standees = new Set<Standee>();
  private plain: Air | null = null;
  private wanted: Quality = 'auto';
  private grade: Level = 'high';
  private readonly downgrades = new Set<(level: Level) => void>();
  private base: Shot | null = null;
  /** 角色腳底（z=0）要落在畫面多高，0 是上緣。null 是照鏡位原本的構圖。 */
  private line: number | null = null;
  /** 腳底線被設過幾次，拿來認出是誰設的。 */
  private footed = 0;
  private burst: { mesh: Mesh<PlaneGeometry, ShaderMaterial>; power: number; left: number; seconds: number } | null = null;
  private readonly point = new Vector3();
  private readonly before = new Set<(ms: number) => void>();
  /** 最近的每格間隔（毫秒），給測速用。 */
  readonly frames: number[] = [];

  constructor(readonly canvas: HTMLCanvasElement, private readonly textures: 'full' | 'small', calm: boolean) {
    this.rig.calm = calm;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    const visibility = () => document.hidden ? this.hold('background') : this.resume('background');
    document.addEventListener('visibilitychange', visibility);
    // 系統收回繪圖資源時先停，還回來後 three 會自行重建。
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.hold('lost'); });
    // 只在進場畫一次的東西（例如影子）內容已經不見，要再畫一次。
    canvas.addEventListener('webglcontextrestored', () => { this.set?.body.enter?.(this.renderer); this.resume('lost'); });
    visibility();
    this.run();
  }

  get current() { return this.set?.id ?? null; }
  scope(loaded?: (id: string) => void) { return new ResourceScope(this.renderer, this.textures, loaded); }

  /** 簡化演出。打開後不震動、不閃光、鏡頭不自己晃，換鏡位直接切過去。預設跟著系統的「減少動態」。 */
  get calm() { return this.rig.calm; }
  set calm(on: boolean) { this.rig.calm = on; if (on) this.endFlash(); this.tune(); }

  /** 畫質。`auto` 從高開始，太慢就自動降一級。 */
  get quality() { return this.wanted; }
  set quality(to: Quality) { this.wanted = to; this.grade = to === 'auto' ? 'high' : to; this.tune(); }
  /** 現在實際用的那一級。 */
  get level() { return this.grade; }
  /** 太慢而自動降級時呼叫。回傳取消用的函式。 */
  onDowngrade(listener: (level: Level) => void): () => void { this.downgrades.add(listener); return () => { this.downgrades.delete(listener); }; }

  /** 換上場景：先釋放舊的再載新的，手機記憶體不會同時裝兩份。同場景不動作。 */
  async prepare(id: string, loaded?: (asset: string) => void) {
    if (this.set?.id === id) return;
    this.clear();
    const load = sets.get(id);
    if (!load) throw Error('沒有這個 3D 場景：' + id);
    const scope = this.scope(loaded);
    try {
      const def = await load();
      this.set = { id, body: await def.load(scope), scope };
      this.tune();
    } catch (error) { scope.release(); throw error; }
  }

  /**
   * 畫面不蓋住就換場景：舊的繼續畫，新的載好、貼圖和著色器送進顯示卡後才換，中間不會閃黑，也看不到空場景。
   * `place` 在換上的同一刻呼叫，把角色站上去；舊場景的角色這時已經收掉。`wanted` 變成 false 就放棄，傳回沒有換。
   * 載入時兩個場景會同時在記憶體裡，只給場景本身不大、又沒有轉場遮罩的畫面用。
   */
  async swap(id: string, shot: string, wanted: () => boolean, place: () => void): Promise<boolean> {
    if (this.set?.id === id) return false;
    const load = sets.get(id);
    if (!load) throw Error('沒有這個 3D 場景：' + id);
    const from = this.set, scope = this.scope(), still = () => this.set === from && wanted();
    let body: StageSet | null = null;
    try {
      const def = await load();
      if (still()) body = await def.load(scope);
      if (body && still()) { body.tune?.(this.grade, this.rig.calm); await this.renderer.compileAsync(body.scene, this.camera); }
      // 一格送一張，舊場景才不會頓一下。
      if (body && still()) await scope.upload(still);
    } catch (error) { if (body) disposeTree(body.scene); scope.release(); throw error; }
    if (!body || !still()) { if (body) disposeTree(body.scene); scope.release(); return false; }
    // 從這裡到畫好第一格之前停著不畫，畫布上還是舊場景的最後一格。
    this.hold('swap');
    try {
      this.clear();
      const set = this.set = { id, body, scope };
      // 不走 tune()：那會重設畫布大小，把還沒站上首領的場景先畫出來。
      body.tune?.(this.grade, this.rig.calm);
      this.shot = shot;
      this.aim(this.find(shot));
      body.enter?.(this.renderer);
      place();
      this.spark();
      this.warmGrades();
      await this.renderer.compileAsync(body.scene, this.camera);
      if (this.set === set) this.slow.restart();
    } finally { this.resume('swap'); }
    return true;
  }

  /** 直接切到鏡位，並先把貼圖和著色器送進顯示卡，揭開畫面時不會頓一下。 */
  async cut(shot: string) {
    const { body } = this.need();
    this.shot = shot;
    this.aim(this.find(shot));
    body.enter?.(this.renderer);
    body.update?.(this.time, 0, this.camera);
    this.refresh();
    this.spark();
    this.warmGrades();
    await this.renderer.compileAsync(body.scene, this.camera);
    this.renderer.render(body.scene, this.camera);
    this.slow.restart();
    this.run();
  }

  /** 鏡頭從目前鏡位走到另一個鏡位。玩家要求減少動態時直接切過去。 */
  travel(shot: string): Promise<void> {
    const { body } = this.need(), from = this.shot, to = this.find(shot);
    if (from === shot) return Promise.resolve();
    this.shot = shot;
    if (this.rig.calm) { this.aim(to); return Promise.resolve(); }
    const spec = body.walks?.[`${from}>${shot}`] ?? { seconds: 1.6 }, shots = [this.find(from), ...spec.via ?? [], to];
    const curve = (key: 'at' | 'look') => new CatmullRomCurve3(shots.map(item => new Vector3(...item[key])), false, 'centripetal');
    return new Promise(done => { this.walk = { path: curve('at'), looks: curve('look'), shots, spec, time: 0, done }; });
  }

  /** 玩家在鏡頭移動時又點了一下：快轉到底。 */
  hurry() { if (this.walk) this.walk.time = Math.max(this.walk.time, this.walk.spec.seconds * .82); }

  /** 每格畫面更新之前呼叫，ms 是過了幾毫秒；停住時不呼叫。在這裡改的東西和網頁介面會在同一格出現。傳回取消用的函式。 */
  onFrame(run: (ms: number) => void): () => void { this.before.add(run); return () => this.before.delete(run); }

  /** 在目前場景裡開一個群組放東西。 */
  layer(): Group { const group = new Group(); this.need().body.scene.add(group); return group; }

  /** 還在載入時，先把等一下要畫的東西送進顯示卡，免得第一次出現時頓一下。 */
  async prime(run: (renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) => Promise<void>) { if (this.set) await run(this.renderer, this.set.body.scene, this.camera); }

  // ── 戰況帶動的場景變化 ──
  /** 首領換到第幾階（0～3）。不支援階段的場景會忽略。 */
  phase(form: number, seconds = 2.6) { this.set?.body.phase?.(form, seconds); }
  /** 日蝕程度 0～1，null 回到照階段走。 */
  eclipse(amount: number | null, seconds = 2.6) { this.set?.body.eclipse?.(amount, seconds); }

  /** 天上可以打碎的月亮。沒有的場景是 null。 */
  get moon(): SkyMoon | null { return this.set?.body.moon ?? null; }

  // ── 鏡頭小動作，隨時可以打斷，結束後都回到鏡位 ──
  /** 推近世界座標的一點，那一點在畫面上不會移動。 */
  push(to: Push) { if (this.base) this.rig.push(this.base, to, this.set?.body.room); }
  /** 大場面的鏡頭：把場上的一點帶到畫面的 frame 那裡。左右和遠近移動鏡頭，上下只挪畫面，地平線才不會跑掉。簡化演出時不動。 */
  focus({ to: [x, y, z], frame: [u, v], by = 0, ...rest }: Focus) {
    if (!this.base || this.rig.calm) return;
    const { at, look, fov } = this.base, tan = Math.tan(fov * Math.PI / 360), side = (look[0] - at[0]) / (at[2] - look[2]), tilt = Math.atan2(at[1] - look[1], at[2] - look[2]);
    const near = (at[2] - z) * by, left = at[2] - z - near, rise = (y - at[1]) * by;
    // 靠近之後，那一點原本會落在畫面多高。
    const down = Math.atan2(at[1] + rise - y, left), now = .5 + Math.tan(down - tilt) / tan / 2 - this.shift();
    this.rig.glide(x - at[0] - side * left - (u * 2 - 1) * tan * this.camera.aspect * left, rise, -near, now - v, rest);
  }
  /** 提早結束推近，回到鏡位。 */
  home(seconds?: number, soft?: boolean) { this.rig.home(seconds, soft); }
  /** 鏡頭還沒回到鏡位。 */
  get away() { return this.rig.away; }
  /** 場上每個角色還藏著的部分也先備好著色器。 */
  warm() { for (const standee of this.standees) standee.warm(this.renderer); }
  /** 震動，power 1 大約是畫面高度的 2%。簡化演出時不動。 */
  shake(power: number, seconds?: number) { this.rig.shake(power, seconds); }
  /** 停頓：場景時間停住幾秒（最多 0.5），用在命中的瞬間。只影響畫面，不影響規則時間。 */
  freeze(seconds: number) { this.rig.freeze(seconds); }
  /** 整個畫面閃一下。簡化演出時不閃。 */
  flash(power = .6, seconds = .18, color: string | Color = '#ffffff') {
    if (this.rig.calm || !this.set) return;
    this.spark();
    this.burst!.mesh.material.uniforms.color!.value.set(color);
    Object.assign(this.burst!, { power: Math.min(.85, power), left: seconds, seconds });
  }
  /** 準備好閃光用的那一片。換鏡位時就先做，第一次閃才不用等著色器。 */
  private spark() {
    if (!this.burst && this.set) {
      const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
        uniforms: { color: { value: new Color() }, power: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'uniform vec3 color; uniform float power; void main() { gl_FragColor = vec4(color, power); }',
      }));
      mesh.frustumCulled = false; mesh.renderOrder = 100;
      this.burst = { mesh, power: 0, left: 0, seconds: 1 };
      mesh.visible = false;
      this.set.body.scene.add(mesh);
    }
  }

  // ── 角色與位置 ──
  /** 把平面角色放進場景，光色、邊緣光、影子和霧都跟著場景走。離開場景時自動收掉。 */
  stand(spec: StandeeSpec): Standee {
    const { body } = this.need(), standee = new Standee(body.air ?? (this.plain ??= new Air()), spec);
    body.scene.add(standee.root);
    this.standees.add(standee);
    return standee;
  }
  /** 提早收掉一個角色。 */
  dismiss(standee: Standee) { if (this.standees.delete(standee)) standee.dispose(); }

  /** 介面告訴舞台「角色腳底要在畫面多高」（0 是上緣），舞台上下移動整個畫面配合，近大遠小不變。 */
  footing(line: number | null) { this.line = line === null ? null : MathUtils.clamp(line, .38, .72); this.footed++; this.settle(); return this.footed; }
  /** 放掉 `footing` 給的那一次。之後已經有別人設過就不動，換畫面時不會蓋掉下一個畫面的。 */
  unfoot(turn: number) { if (turn === this.footed) this.footing(null); }
  /** 畫面左右位置（0～1）對應到地面 z 處的 x，照沒有推近時的鏡位算。 */
  across(fraction: number, z = 0): number {
    const { at, look, fov } = this.base ?? this.find(this.shot);
    return at[0] + (look[0] - at[0]) * (at[2] - z) / (at[2] - look[2]) + (fraction * 2 - 1) * Math.tan(fov * Math.PI / 360) * this.camera.aspect * (at[2] - z);
  }

  /** 地面 z 處離地 y 公尺的地方，比腳底線（z=0 的地面）高出畫面的幾成，照沒有推近時的鏡位算。 */
  above(y: number, z = 0): number {
    const { at, look, fov } = this.base ?? this.find(this.shot), pitch = Math.atan2(at[1] - look[1], at[2] - look[2]), sin = Math.sin(pitch), cos = Math.cos(pitch);
    const rise = (y: number, z: number) => ((y - at[1]) * cos + (at[2] - z) * sin) / ((at[2] - z) * cos - (y - at[1]) * sin);
    return (rise(y, z) - rise(0, 0)) / (2 * Math.tan(fov * Math.PI / 360));
  }

  /** 世界座標的一點現在在畫面的哪裡，0～1，左上角是原點。含推近和震動。 */
  screen(x: number, y: number, z = 0): readonly [x: number, y: number] {
    this.camera.updateMatrixWorld();
    const { x: u, y: v } = this.point.set(x, y, z).project(this.camera);
    return [(u + 1) / 2, (1 - v) / 2];
  }

  /** 停止繪圖。每個理由分開記，全部解除才繼續，時間也從停下的地方接著走。 */
  hold(reason: string) { this.held.add(reason); cancelAnimationFrame(this.request); this.request = 0; }
  resume(reason: string) { this.held.delete(reason); this.run(); }
  get paused() { return this.request === 0; }

  /** 離開場景：釋放它的模型、材質和貼圖。 */
  clear() {
    if (!this.set) return;
    const { body, scope } = this.set;
    body.leave?.();
    this.walk?.done();
    this.walk = null;
    for (const standee of this.standees) standee.dispose();
    this.standees.clear();
    this.burst = null;
    this.rig.reset();
    this.base = null; this.line = null;
    this.camera.clearViewOffset();
    disposeTree(body.scene);
    scope.release();
    this.set = null;
    this.renderer.renderLists.dispose();
  }

  stats() {
    const { memory, render, programs } = this.renderer.info;
    return { textures: memory.textures, geometries: memory.geometries, programs: programs?.length ?? 0, calls: render.calls, triangles: render.triangles, time: this.time, paused: this.paused, level: this.grade };
  }

  private need() { if (!this.set) throw Error('還沒有場景'); return this.set; }
  private find(name: string) {
    const shot = this.need().body.shots[name];
    if (!shot) throw Error(`場景 ${this.set!.id} 沒有鏡位 ${name}`);
    return shot;
  }

  /** 換鏡位。推近、震動和上下對齊疊在這上面，不會改到它。 */
  private aim(shot: Shot) {
    this.base = shot;
    this.settle();
  }

  private settle() {
    if (!this.base) return;
    const { camera } = this, { at, look, fov } = this.base;
    camera.position.set(...at);
    camera.lookAt(...look);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    this.align();
    this.rig.apply(camera);
  }

  /** 上下平移畫面，讓地面 z=0 落在指定的高度。 */
  private align() {
    const { camera } = this, shift = Math.round((this.shift() + this.rig.lens) * 1e4) / 1e4;
    if (!shift) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
    if (camera.view?.enabled && camera.view.offsetY === shift) return;
    camera.setViewOffset(camera.aspect, 1, 0, shift, camera.aspect, 1);
  }

  /** 要往上挪多少（畫面高度的比例），角色腳底才會落在指定的高度。 */
  private shift() {
    if (this.line === null) return 0;
    const { at, look, fov } = this.base!, tilt = Math.atan2(at[1] - look[1], at[2] - look[2]), down = Math.atan2(at[1], at[2]);
    return .5 + Math.tan(down - tilt) / Math.tan(fov * Math.PI / 360) / 2 - this.line;
  }

  private refresh() {
    if (!this.standees.size) return;
    const { camera } = this, height = this.canvas.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    for (const standee of this.standees) standee.refresh(this.renderer, height / Math.max(1, camera.position.z - standee.at.z));
  }

  private tune() {
    this.slow.restart();
    this.resize();
    this.set?.body.tune?.(this.grade, this.rig.calm);
  }

  /** 其他畫質要用的著色器先交給顯示卡在背景編好，換畫質的那一格才不會卡住。 */
  private warmGrades() {
    const { body } = this.set!;
    if (!body.tune) return;
    // 同一格裡換過去又換回來，畫面上看不到；編好的程式會留在材質身上。
    for (const level of levels) if (level !== this.grade) { body.tune(level, this.rig.calm); this.renderer.compile(body.scene, this.camera); }
    body.tune(this.grade, this.rig.calm);
  }

  private endFlash() { if (this.burst) { this.burst.left = 0; this.burst.mesh.visible = false; } }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    // 調整設定、換場景和 ResizeObserver 可能連續通知。重設相同尺寸也會清空畫布。
    const ratio = Math.min(devicePixelRatio, sharpness[this.grade]);
    if (width === this.width && height === this.height && ratio === this.renderer.getPixelRatio()) return;
    this.renderer.setDrawingBufferSize(width, height, ratio);
    this.width = width;
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.settle();
    // 改尺寸會清空畫布，暫停中也要補一格。
    if (this.set && this.base) this.renderer.render(this.set.body.scene, this.camera);
  }

  private run() {
    if (this.request || this.held.size) return;
    this.last = performance.now();
    this.request = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number) => {
    this.request = requestAnimationFrame(this.frame);
    const gap = now - this.last, delta = Math.min(.25, Math.max(0, gap / 1000));
    this.last = now;
    this.frames.push(gap);
    if (this.frames.length > 240) this.frames.shift();
    for (const run of [...this.before]) run(delta * 1000);
    if (!this.set) return;
    if (this.wanted === 'auto' && this.grade !== 'low' && this.slow.feed(gap)) {
      this.grade = below(this.grade);
      this.tune();
      for (const listener of this.downgrades) listener(this.grade);
    }
    const moving = this.rig.step(delta, this.set.body.sway);
    this.time += moving;
    if (this.walk) this.step(moving); else this.settle();
    this.set.body.update?.(this.time, moving, this.camera);
    if (this.burst) {
      this.burst.left = Math.max(0, this.burst.left - delta);
      this.burst.mesh.visible = this.burst.left > 0;
      this.burst.mesh.material.uniforms.power!.value = this.burst.power * (this.burst.left / this.burst.seconds) ** 1.5;
    }
    // prepare 到 cut 之間仍在載入遮罩下，時間照走，等鏡位就緒再把角色和場景畫出來。
    if (!this.base) return;
    this.refresh();
    this.renderer.render(this.set.body.scene, this.camera);
  };

  private step(delta: number) {
    const walk = this.walk;
    if (!walk) return;
    walk.time = Math.min(walk.spec.seconds, walk.time + delta);
    const raw = walk.time / walk.spec.seconds, t = ease(raw);
    const at = walk.path.getPoint(t), look = walk.looks.getPoint(t), leg = t * (walk.shots.length - 1);
    const i = Math.min(walk.shots.length - 2, Math.floor(leg)), a = walk.shots[i]!, b = walk.shots[i + 1]!;
    const bob = Math.abs(Math.sin(walk.time * 5.2)) * (walk.spec.step ?? 0) * Math.sin(Math.PI * raw);
    this.aim({ at: [at.x, at.y + bob, at.z], look: [look.x, look.y + bob, look.z], fov: a.fov + (b.fov - a.fov) * (leg - i) });
    if (raw >= 1) { this.walk = null; walk.done(); }
  }
}
