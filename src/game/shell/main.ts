// 新版入口。先確認裝置能不能玩、顯示進度，再載入 3D 程式與畫面。
import '../ui/ui.css';
import { mountIcons } from '../ui/icons';
import { Loading } from '../ui/loading';
import { watchOrientation } from '../ui/rotate';
import { watchScale } from '../ui/scale';
import { showUnsupported } from '../ui/unsupported';
import { missing3D, readDevice } from './device';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

async function boot() {
  mountIcons();
  watchScale();
  const device = readDevice(), loading = new Loading(find('#loading')), game = find('#game');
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
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { starshore: app });
    await app.sync();
  } catch (error) {
    console.error(error);
    loading.fail(() => location.reload());
  }
}

void boot();
