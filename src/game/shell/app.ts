import { type Group, Group as Layer } from 'three';
import { audio } from '../audio';
import { openCampaign } from '../campaign/store';
import { watchSaveTrouble } from '../ui/save-trouble';
import { applySettings } from './apply-settings';
import { slowNotice, watchDowngrade } from './downgrade';
import { settings } from './settings';
import { disposeTree, type ResourceScope } from '../stage/resources';
import { Stage } from '../stage/stage';
import { Loading } from '../ui/loading';
import { screens, sets } from './catalog';
import { CodeMissing } from './collect';
import type { Device } from './device';
import { Navigator } from './navigator';
import type { ScreenContext, ScreenDef, ScreenView } from './types';

interface Opened { def: ScreenDef; subject: unknown; view: ScreenView; scope: ResourceScope; layer: Group; root: HTMLElement }

/** 標題之上是港口，其餘都從港口往上疊。 */
export const rootScreen = 'title', homeScreen = 'port';
/** 港口裡的建築：放港口的音樂。從劇情或戰鬥回來也會換回來。 */
const indoors: ReadonlySet<string> = new Set(['codex', 'map', 'forge', 'formation', 'trial']);

/**
 * 外殼：讓畫面上的東西永遠和導覽堆疊一致。
 * 換場時一次只做一件事；中途又改變目的地，就在做完後繼續往新的目的地走。
 */
export class App {
  readonly nav = new Navigator(rootScreen, id => screens.has(id));
  readonly stage: Stage;
  private scene: Opened | null = null;
  private panels: Opened[] = [];
  private busy = false;
  private failed = false;
  private keyboard = false;
  private readonly slow: ReturnType<typeof watchDowngrade>;

  constructor(private readonly ui: HTMLElement, canvas: HTMLCanvasElement, private readonly loading: Loading, private readonly device: Device) {
    this.stage = new Stage(canvas, device.textures, device.calm);
    applySettings(settings, this.stage, document.documentElement);
    this.slow = watchDowngrade({ stage: this.stage, settings, show: slowNotice(ui) });
    addEventListener('keydown', event => { this.keyboard = true; if (event.key === 'Escape') this.nav.back(); });
    addEventListener('pointerdown', () => { this.keyboard = false; if (this.busy) this.stage.hurry(); });
  }

  /** 先建好導覽和瀏覽器歷史。直達時保留標題的初始化，等真的返回才載入標題場景。 */
  start(first?: 'battle' | 'room') {
    if (first) {
      openCampaign();
      watchSaveTrouble(this.nav);
      audio.music('title');
      this.nav.open(first);
    }
    this.nav.onChange(() => void this.sync());
    return this.sync();
  }

  /** 把畫面追到導覽堆疊的樣子。 */
  async sync(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      while (await this.step());
      // 重試走的不一定是會收起遮罩的那條路（同場景換頁、開面板），成功了就統一在這裡收。
      if (this.failed) { this.failed = false; this.loading.hide(); }
      document.documentElement.dataset.screen = this.nav.path.at(-1);
      // 標題、港口和港口裡的各棟建築跟著場景走。戰鬥和劇情自己換。
      const place = this.scene!.def.id;
      if (place === rootScreen) audio.music('title'); else if (place === homeScreen || indoors.has(place)) audio.music('port');
      document.title = `${(this.panels.at(-1) ?? this.scene)!.def.name} · 星岸破魔團`;
    } catch (error) {
      console.error(error);
      this.failed = true;
      this.loading.fail(() => { if (error instanceof CodeMissing && navigator.onLine) location.reload(); else void this.sync(); });
    } finally { this.busy = false; }
  }

  /** 全部拆掉重來，等同離開再進場。測試釋放是否乾淨時用。 */
  async rebuild() {
    while (this.busy) await new Promise(requestAnimationFrame);
    while (this.panels.length) this.close(this.panels.pop()!);
    if (this.scene) { this.close(this.scene); this.scene = null; }
    this.stage.clear();
    const empty = this.stage.stats();
    await this.sync();
    return empty;
  }

  private async step(): Promise<boolean> {
    delete document.documentElement.dataset.screen;
    const path = this.nav.path, at = path.map(id => screens.get(id)!.kind).lastIndexOf('scene'), wanted = path.slice(at + 1);
    const scene = screens.get(path[at]!)!, same = this.scene?.def === scene && this.scene.subject === scene.subject;
    const keep = same ? this.panels.findIndex((panel, i) => panel.def.id !== wanted[i]) : 0;
    if (keep >= 0 && this.panels.length > keep) { this.close(this.panels.pop()!); this.focus(); return true; }
    if (!same) { await this.enter(scene); return true; }
    // 換頁失敗後又回到原本的畫面：把離開到一半的畫面放回來。
    if (this.scene!.root.dataset.state === 'leaving') this.reveal(this.scene!);
    const next = wanted[this.panels.length];
    if (!next) return false;
    const panel = await this.build(screens.get(next)!);
    for (const below of [this.scene!, ...this.panels]) below.root.inert = true;
    this.panels.push(panel);
    this.reveal(panel);
    return true;
  }

  private async enter(def: ScreenDef) {
    const from = this.scene, view = def.view;
    if (!view) throw Error(`畫面 ${def.id} 沒有指定 3D 場景`);
    const walking = from !== null && this.stage.current === view.set;
    if (from && from.root.dataset.state !== 'leaving') { from.root.inert = true; from.root.dataset.state = 'leaving'; from.view.leave?.(); }
    if (!walking) {
      await this.loading.show(from !== null);
      if (from) { this.close(from); this.scene = null; }
      const total = (await sets.get(view.set)?.())?.assets.length ?? 0;
      let done = 0;
      await this.stage.prepare(view.set, () => this.loading.progress(.35 + .4 * ++done / Math.max(1, total)));
      this.loading.progress(.8);
    }
    const next = await this.build(def);
    // 換一場了：提示可以再出現一次。
    this.slow.nextScene();
    if (walking) {
      await this.stage.travel(view.shot);
      this.close(from!);
    } else {
      this.loading.progress(.95);
      await this.stage.cut(view.shot);
      this.loading.hide();
    }
    this.scene = next;
    this.reveal(next);
  }

  private async build(def: ScreenDef): Promise<Opened> {
    const { subject } = def, scope = this.stage.scope(), layer = this.stage.current ? this.stage.layer() : new Layer();
    const root = document.createElement('section');
    root.className = `screen ${def.kind}`;
    root.dataset.id = def.id;
    root.dataset.state = 'waiting';
    root.inert = true;
    root.setAttribute('aria-label', def.name);
    if (def.kind === 'panel') { root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); }
    try {
      const context: ScreenContext = { nav: this.nav, device: this.device, stage: this.stage, scope, layer };
      const view = await def.open(context);
      root.append(view.el);
      this.ui.append(root);
      return { def, subject, view, scope, layer, root };
    } catch (error) { disposeTree(layer); scope.release(); throw error; }
  }

  private reveal(item: Opened) {
    void item.root.offsetWidth;
    item.root.inert = false;
    item.root.dataset.state = 'shown';
    item.view.enter?.();
    this.focus();
  }

  private close(item: Opened) {
    item.view.dispose?.();
    disposeTree(item.layer);
    item.scope.release();
    item.root.remove();
  }

  /** 最上層可以操作。面板一律接走焦點；場景只在用鍵盤操作時才接，免得觸控時冒出外框。 */
  private focus() {
    const top = this.panels.at(-1) ?? this.scene;
    if (!top) return;
    top.root.inert = false;
    if (this.keyboard || top.def.kind === 'panel') top.root.querySelector<HTMLElement>('[autofocus]')?.focus({ preventScroll: true });
  }
}
