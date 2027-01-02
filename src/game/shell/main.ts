// 新版入口。先確認裝置能不能玩、顯示進度，再載入 3D 程式與畫面。
import '../ui/ui.css';
import { audio } from '../audio';
import { takeDebugBattle } from '../battle/debug';
import { requestedBattle } from '../battle/request';
import { atScreen, missingOffline, resetOffline, startOffline } from '../offline/client';
import { explain, watchNotices } from '../offline/ui';
import { mountIcons } from '../ui/icons';
import { Loading } from '../ui/loading';
import { watchOrientation } from '../ui/rotate';
import { watchScale } from '../ui/scale';
import { showUnsupported } from '../ui/unsupported';
import { setCurrentNav } from './current';
import { open3D, readDevice } from './device';
import { arrival, gotoAfterReload, peekArrival, rememberRoom } from './goto';
import { settings } from './settings';

// 所有按鈕共用一個按鍵聲。手牌不是按鈕，有自己的選牌聲。
addEventListener('click', event => { if (event.target instanceof Element && event.target.closest('button')) audio.play('button'); }, { capture: true });

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

async function boot() {
  mountIcons();
  watchScale();
  // 「減少動態」以玩家的設定為準；沒選過時 settings 會跟著系統。
  const device = { ...readDevice(), get calm() { return settings.calm; } }, loading = new Loading(find('#loading')), game = find('#game');
  const canvas = find<HTMLCanvasElement>('#stage'), gl = open3D(canvas);
  if (typeof gl === 'string') { showUnsupported(gl, device); loading.hide(); return; }
  loading.progress(.1);
  // 載入舞台程式期間也要允許瀏覽器還回繪圖資源，之後由 Stage 接手。
  const restore = (event: Event) => event.preventDefault();
  canvas.addEventListener('webglcontextlost', restore);
  try {
    const { App } = await import('./app');
    if (gl.isContextLost()) {
      // 瀏覽器可能無法還原。讓玩家能重試，顯示卡問題不必清除離線資料。
      const restored = await new Promise<boolean>(done => {
        const resume = () => { clearTimeout(timer); done(true); };
        const timer = setTimeout(() => { canvas.removeEventListener('webglcontextrestored', resume); done(false); }, 10_000);
        canvas.addEventListener('webglcontextrestored', resume, { once: true });
      });
      if (!restored) { loading.fail(() => location.reload()); return; }
    }
    loading.progress(.35);
    const app = new App(find('#ui'), canvas, loading, device);
    watchOrientation(device, blocked => {
      game.inert = blocked;
      if (blocked) app.stage.hold('portrait'); else app.stage.resume('portrait');
    });
    setCurrentNav(app.nav);
    // 測速與測試用：網址加 ?debug 才有。
    const query = new URLSearchParams(location.search), debug = query.has('debug');
    if (debug) Object.assign(window, { starshore: app, audio });
    // 沒網路時，還沒下載完的首領和連線共鬥不讓進去，說清楚原因。
    app.nav.refuses = id => {
      const reason = id === 'battle' && missingOffline(requestedBattle().setup.boss) ? 'boss' : (id === 'dock' || id === 'room') && !navigator.onLine ? 'online' : null;
      // 換場的通知會收掉說明牌，所以等通知完再放上去。
      if (reason) queueMicrotask(() => explain(app.nav, reason));
      return !!reason;
    };
    // 其他檢視入口和測速都要先看到標題。重整與測試網址同時指定目的地時也沿用原來的順序。
    const next = peekArrival();
    const viewer = debug && ['perf', 'boss', 'puppet', 'lesson', 'cutin', 'story', 'results', 'summon', 'gacha'].some(key => query.has(key));
    let first: 'room' | 'battle' | undefined;
    if (!viewer) {
      if (next === 'room' && navigator.onLine && !(debug && query.has('battle'))) first = 'room';
      if (next === null && takeDebugBattle()) first = 'battle';
    }
    if (first) { arrival(); rememberRoom(app.nav); }
    await app.start(first);
    app.nav.onChange(() => atScreen(app.nav.path));
    if (first) atScreen(app.nav.path);
    watchNotices(app.nav, device.apple);
    void startOffline(() => { const top = app.nav.path.at(-1)!; if (top === 'title') location.reload(); else gotoAfterReload(top); });
    if (debug && query.has('perf')) void (await import('./perf')).runPerf(app);
    if (!first) {
      const target = arrival();
      rememberRoom(app.nav);
      if (target && app.nav.has(target)) app.nav.open(target);
    }
  } catch (error) {
    console.error(error);
    // 壞掉的快取也可能讓遊戲開不起來：有網路就先清掉程式的快取再重來。
    loading.fail(() => void resetOffline().finally(() => location.reload()));
  } finally { canvas.removeEventListener('webglcontextlost', restore); }
}

void boot();
