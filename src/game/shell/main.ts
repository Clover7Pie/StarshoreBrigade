// 新版入口。先確認裝置能不能玩、顯示進度，再載入 3D 程式與畫面。
import '../ui/ui.css';
import { audio } from '../audio';
import { mountIcons } from '../ui/icons';
import { Loading } from '../ui/loading';
import { watchOrientation } from '../ui/rotate';
import { watchScale } from '../ui/scale';
import { showUnsupported } from '../ui/unsupported';
import { missing3D, readDevice } from './device';
import { arrival } from './goto';
import { settings } from './settings';

// 所有按鈕共用一個按鍵聲。手牌不是按鈕，有自己的選牌聲。
addEventListener('click', event => { if (event.target instanceof Element && event.target.closest('button')) audio.play('button'); }, { capture: true });

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

async function boot() {
  mountIcons();
  watchScale();
  // 「減少動態」以玩家的設定為準；沒選過時 settings 會跟著系統。
  const device = { ...readDevice(), get calm() { return settings.calm; } }, loading = new Loading(find('#loading')), game = find('#game');
  const problem = missing3D();
  if (problem) { showUnsupported(problem, device); loading.hide(); return; }
  loading.progress(.1);
  try {
    const { App } = await import('./app');
    loading.progress(.35);
    const app = new App(find('#ui'), find<HTMLCanvasElement>('#stage'), loading, device);
    watchOrientation(device, blocked => {
      game.inert = blocked;
      if (blocked) app.stage.hold('portrait'); else app.stage.resume('portrait');
    });
    // 測速與測試用：網址加 ?debug 才有。
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { starshore: app, audio });
    await app.sync();
    if (new URLSearchParams(location.search).has('debug') && new URLSearchParams(location.search).has('perf')) void (await import('./perf')).runPerf(app);
    const next = arrival();
    if (next && app.nav.has(next)) app.nav.open(next);
  } catch (error) {
    console.error(error);
    loading.fail(() => location.reload());
  }
}

void boot();
