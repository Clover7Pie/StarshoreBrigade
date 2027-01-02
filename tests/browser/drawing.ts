import type { BrowserContext, LaunchOptions, Page } from '@playwright/test';

// 測試怎麼畫 3D 畫面。Windows 本機用顯示卡；雲端沒有顯示卡，用軟體畫，戰場一格要將近一秒。
// 本機設 SOFT=1 就和雲端一樣用軟體畫。
export const soft = process.platform !== 'win32' || !!process.env.SOFT;

/** 開瀏覽器的參數。軟體畫時介面不經過模擬的顯示卡，只有 3D 畫布用。 */
export const drawing = (options: LaunchOptions): LaunchOptions => {
  const args = process.env.STARSHORE_GL === 'mesa' && process.platform === 'linux'
    ? ['--ozone-platform=x11', '--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-gpu-compositing']
    : soft ? ['--disable-gpu', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
  const launch = { ...options, args: [...options.args ?? [], ...args] };
  if (process.env.STARSHORE_SHM === '1' && !options.ignoreDefaultArgs) {
    launch.ignoreDefaultArgs = ['--disable-dev-shm-usage'];
  }
  return launch;
};

/**
 * 軟體畫時省著畫：3D 畫布用很少的像素，而且隔一陣子才真的畫一次，中間留著上一張。
 * 只省掉畫的那一步；每格的時間、動作、規則、介面和版面都照常，網頁上的尺寸也不變。
 * 要在開頁面之前呼叫。`every` 是隔幾毫秒畫一次，0 是每格都畫、只減少像素。
 * 真的要讀 3D 畫面顏色的測試用 `test.use({ thrifty: false })` 關掉；看得出大概顏色就好的用 `'small'`。
 */
export const saveDrawing = async (context: BrowserContext, every = 500) => { if (!soft) return; await quiet(context); await context.addInitScript(every => {
  const stage = (gl: WebGL2RenderingContext) => gl.canvas instanceof HTMLCanvasElement && gl.canvas.isConnected;
  // 只有舞台會問這個值；網頁本身的縮放不變，版面不會跑掉。
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => .25 });
  let last = -Infinity, open = true;
  // 角色暫存圖只供這一格的主畫布取樣。主畫布原本就不畫的格子仍換姿勢、算尺寸、
  // 更新腳底與影子，僅把重複覆寫同張圖的工作併到下次取樣。新建或改尺寸照常畫。
  type Figure = { still: boolean; live: { scene: { traverseVisible(visit: (part: object) => void): void } } | null };
  type View = { standees: Set<Figure>; refresh(): void; set?: { body: { scene: object } };
    renderer: { getRenderTarget(): unknown; render(scene: object, camera: object): void } };
  const pending = new WeakSet<Figure>();
  // 新露出的部件必須在這一格上傳。即使只出現一格，資源檢查也要看得到它。
  const seen = new WeakSet<object>();
  function firstAppearance(figure: Figure) {
    let fresh = false;
    figure.live?.scene.traverseVisible(part => {
      if (!seen.has(part)) { seen.add(part); fresh = true; }
    });
    return fresh;
  }
  function batch(view: View) {
    const refresh = view.refresh.bind(view), { renderer } = view, render = renderer.render.bind(renderer);
    let deferred = false;
    view.refresh = () => {
      deferred = !open;
      const changed: Figure[] = [];
      for (const figure of view.standees) {
        // 畫主畫布的格子也要記住已上傳的部件，避免下一格又當成第一次出現。
        if (!figure.still && !firstAppearance(figure) && !open) {
          pending.add(figure);
          figure.still = true;
          changed.push(figure);
        } else if (open && pending.delete(figure) && figure.still) {
          // 這一格姿勢未變，但上次改姿勢後還沒畫過。
          figure.still = false;
          changed.push(figure);
        }
      }
      try { refresh(); } finally { for (const figure of changed) figure.still = open; }
    };
    // 暫停時改尺寸、或切鏡位等著色器期間跨格，也必須在主畫布取樣前補齊。
    renderer.render = (scene, camera) => {
      if (open && deferred && scene === view.set?.body.scene && !renderer.getRenderTarget()) view.refresh();
      render(scene, camera);
    };
  }
  let batched = false;
  // 比舞台早登記，所以每一格都先跑。逐格讀色的測試不合併。
  requestAnimationFrame(function beat(now) {
    requestAnimationFrame(beat);
    open = now - last >= every;
    if (open) last = now;
    if (every && !batched) {
      const view = (window as unknown as { starshore?: { stage: View } }).starshore?.stage;
      if (view) { batch(view); batched = true; }
    }
  });
  const canvas = HTMLCanvasElement.prototype, get = canvas.getContext;
  canvas.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) { return get.call(this, kind as 'webgl2', kind === 'webgl2' ? { ...options, antialias: false } : options); } as typeof get;
  const gl = WebGL2RenderingContext.prototype, elsewhere = new WeakSet<WebGL2RenderingContext>(), bind = gl.bindFramebuffer;
  gl.bindFramebuffer = function (target, buffer) { if (target !== this.READ_FRAMEBUFFER) { if (buffer) elsewhere.add(this); else elsewhere.delete(this); } bind.call(this, target, buffer); };
  for (const name of ['clear', 'drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) {
    const real = gl[name] as (...args: unknown[]) => void;
    // 畫到貼圖上的是之後要用的東西，照畫。
    (gl as unknown as Record<string, unknown>)[name] = function (this: WebGL2RenderingContext, ...args: unknown[]) { if (open || elsewhere.has(this) || !stage(this)) real.apply(this, args); };
  }
}, every); };
/** 軟體畫沒有平行編譯著色器，three 每次都會提一句。和遊戲無關，不算主控台的警告。 */
export const quiet = (context: BrowserContext) => soft ? context.addInitScript(() => {
  const warn = console.warn; console.warn = (...args: unknown[]) => { if (!String(args[0]).includes('KHR_parallel_shader_compile')) warn.apply(console, args); };
}) : Promise.resolve();
/** 沒有顯示卡時等久一點。 */
export const patient = (ms: number, slower = 4) => soft ? ms * slower : ms;

type Wait = { timeout?: number };
/** 一組函式裡只要有帶 timeout 的，就照機器放慢。 */
const stretch = <T extends object>(target: T, slower: number): T => new Proxy(target, {
  get(from, name) {
    const value = Reflect.get(from, name, from) as unknown;
    if (name === 'not' || name === 'resolves' || name === 'rejects') return stretch(value as object, slower);
    if (typeof value !== 'function') return value;
    return (...args: unknown[]) => {
      const last = args.at(-1) as Wait | undefined, longer = last && typeof last === 'object' && typeof last.timeout === 'number' ? [...args.slice(0, -1), { ...last, timeout: last.timeout * slower }] : args;
      return (value as (...args: unknown[]) => unknown).apply(from, longer);
    };
  },
});
/** 測試自己寫的等待時間，在沒有顯示卡的機器上一律放長。只有等多久變了，要等到什麼不變。 */
export const patientExpect = <T extends (...args: never[]) => object>(expect: T, slower = 3): T => soft ? new Proxy(expect, {
  apply: (from, self, args) => stretch(Reflect.apply(from, self, args) as object, slower),
  get(from, name) {
    const value = Reflect.get(from, name, from) as unknown;
    if (name !== 'poll') return value;
    return (read: unknown, options?: Wait) => (value as (...args: unknown[]) => unknown).call(from, read, options?.timeout ? { ...options, timeout: options.timeout * slower } : options);
  },
}) : expect;
/** 同上，給頁面自己的等待。 */
export const patientPage = (page: Page, slower = 3) => {
  if (!soft) return page;
  type Waits = Record<string, (...args: unknown[]) => unknown>;
  // 等待的選項放在最後一個：waitForFunction 是第三個，waitForSelector 是第二個。
  for (const [name, at] of [['waitForFunction', 2], ['waitForSelector', 1]] as const) {
    const waits = page as unknown as Waits, real = waits[name]!;
    waits[name] = (...args) => { const options = args[at] as Wait | undefined; if (options?.timeout) args[at] = { ...options, timeout: options.timeout * slower }; return real.apply(page, args); };
  }
  return page;
};
/** 測試自己訂的時限也放長。 */
export const patientTest = <T extends { setTimeout(ms: number): void }>(test: T, slower = 3): T => { const set = test.setTimeout; if (soft) test.setTimeout = ms => set(ms * slower); return test; };
