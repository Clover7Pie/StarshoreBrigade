// 連線房間頁（room.html）的入口：架起遊戲外殼，直接走進連線共鬥。從這裡回港口就是遊戲的港口，不用換頁。
import '../ui/ui.css';
import { audio } from '../audio';
import { App } from '../shell/app';
import { setCurrentNav } from '../shell/current';
import { missing3D, readDevice } from '../shell/device';
import { settings } from '../shell/settings';
import { html } from '../ui/dom';
import { mountIcons } from '../ui/icons';
import { Loading } from '../ui/loading';
import { watchOrientation } from '../ui/rotate';
import { watchScale } from '../ui/scale';
import { showUnsupported } from '../ui/unsupported';

export async function boot() {
  mountIcons();
  watchScale();
  const game = html('<main id="game"><canvas id="stage" aria-hidden="true"></canvas><div id="ui"></div></main>');
  const cover = html('<div id="loading" role="progressbar" aria-label="載入中" aria-valuemin="0" aria-valuemax="100"></div>');
  document.body.append(game, cover);
  // 所有按鈕共用一個按鍵聲。手牌不是按鈕，有自己的選牌聲。
  addEventListener('click', event => { if (event.target instanceof Element && event.target.closest('button')) audio.play('button'); }, { capture: true });
  const device = { ...readDevice(), get calm() { return settings.calm; } }, loading = new Loading(cover), problem = missing3D();
  if (problem) { showUnsupported(problem, device); loading.hide(); return; }
  const app = new App(game.querySelector<HTMLElement>('#ui')!, game.querySelector('canvas')!, loading, device);
  // 從這裡回港口時，沒播完的劇情也要接得上。
  setCurrentNav(app.nav);
  watchOrientation(device, blocked => {
    game.inert = blocked;
    if (blocked) app.stage.hold('portrait'); else app.stage.resume('portrait');
  });
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { starshore: app, audio });
  app.nav.replace('room');
}
