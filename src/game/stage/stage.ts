import { CatmullRomCurve3, Group, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { sets } from '../shell/catalog';
import { disposeTree, ResourceScope } from './resources';
import type { Shot, StageSet, Walk } from './types';

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** 全遊戲共用的一張 3D 畫布：一次一個場景，管鏡頭、每格更新、暫停和釋放。 */
export class Stage {
  readonly camera = new PerspectiveCamera(36, 2, .1, 900);
  private readonly renderer: WebGLRenderer;
  private readonly held = new Set<string>();
  private set: { id: string; body: StageSet; scope: ResourceScope } | null = null;
  private shot = '';
  private walk: { path: CatmullRomCurve3; looks: CatmullRomCurve3; shots: Shot[]; spec: Walk; time: number; done(): void } | null = null;
  private time = 0;
  private last = 0;
  private request = 0;
  /** 最近的每格間隔（毫秒），給測速用。 */
  readonly frames: number[] = [];

  constructor(readonly canvas: HTMLCanvasElement, private readonly textures: 'full' | 'small', private readonly calm: boolean) {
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
    } catch (error) { scope.release(); throw error; }
  }

  /** 直接切到鏡位，並先把貼圖和著色器送進顯示卡，揭開畫面時不會頓一下。 */
  async cut(shot: string) {
    const { body } = this.need();
    this.shot = shot;
    this.aim(this.find(shot));
    body.enter?.(this.renderer);
    body.update?.(this.time, 0, this.camera);
    await this.renderer.compileAsync(body.scene, this.camera);
    this.renderer.render(body.scene, this.camera);
    this.run();
  }

  /** 鏡頭從目前鏡位走到另一個鏡位。玩家要求減少動態時直接切過去。 */
  travel(shot: string): Promise<void> {
    const { body } = this.need(), from = this.shot, to = this.find(shot);
    if (from === shot) return Promise.resolve();
    this.shot = shot;
    if (this.calm) { this.aim(to); return Promise.resolve(); }
    const spec = body.walks?.[`${from}>${shot}`] ?? { seconds: 1.6 }, shots = [this.find(from), ...spec.via ?? [], to];
    const curve = (key: 'at' | 'look') => new CatmullRomCurve3(shots.map(item => new Vector3(...item[key])), false, 'centripetal');
    return new Promise(done => { this.walk = { path: curve('at'), looks: curve('look'), shots, spec, time: 0, done }; });
  }

  /** 玩家在鏡頭移動時又點了一下：快轉到底。 */
  hurry() { if (this.walk) this.walk.time = Math.max(this.walk.time, this.walk.spec.seconds * .82); }

  /** 在目前場景裡開一個群組放東西。 */
  layer(): Group { const group = new Group(); this.need().body.scene.add(group); return group; }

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
    disposeTree(body.scene);
    scope.release();
    this.set = null;
    this.renderer.renderLists.dispose();
  }

  stats() {
    const { memory, render, programs } = this.renderer.info;
    return { textures: memory.textures, geometries: memory.geometries, programs: programs?.length ?? 0, calls: render.calls, triangles: render.triangles, time: this.time, paused: this.paused };
  }

  private need() { if (!this.set) throw Error('還沒有場景'); return this.set; }
  private find(name: string) {
    const shot = this.need().body.shots[name];
    if (!shot) throw Error(`場景 ${this.set!.id} 沒有鏡位 ${name}`);
    return shot;
  }

  private aim({ at, look, fov }: Shot) {
    this.camera.position.set(...at);
    this.camera.lookAt(...look);
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // 改尺寸會清空畫布，暫停中也要補一格。
    if (this.set) this.renderer.render(this.set.body.scene, this.camera);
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
    if (!this.set) return;
    this.time += delta;
    this.step(delta);
    this.set.body.update?.(this.time, delta, this.camera);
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
