import { assets, assetUrl } from '../../shell/catalog';
import { goLandscape } from '../../shell/device';
import type { ScreenDef } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import { setOut } from '../../tutorial/first';
import { portrait } from './portrait';
import './title.css';

const links = [['settings', '設定', 'gear'], ['transfer', '進度轉移', 'transfer'], ['credits', '製作名單', 'credits']] as const;

export default {
  id: 'title', name: '標題', kind: 'scene',
  view: { set: 'harbor', shot: 'title' },
  async open({ nav, device, scope, layer }) {
    // 千鳥站在露台右側。鏡頭往前走時會從旁邊經過，走到港口後才釋放。
    const hero = portrait(await scope.texture('title/chidori'), device.calm);
    layer.add(hero);
    const el = html(`<div class="title">
      <h1 class="title-logo"><img src="${assetUrl(assets.get('title/logo')!, 'full')}" alt="星岸破魔團" draggable="false"></h1>
      <nav class="title-links">${links.map(([id, name, symbol]) =>
        `<button class="plate" data-open="${id}"><span class="plate-row">${icon(symbol)}${name}</span></button>`).join('')}</nav>
      <button class="go title-start" autofocus><span class="ol">開始冒險</span></button>
    </div>`);
    await el.querySelector('img')!.decode().catch(() => {});
    for (const button of el.querySelectorAll<HTMLElement>('[data-open]')) button.onclick = () => nav.open(button.dataset.open!);
    let going = false;
    el.querySelector<HTMLElement>('.title-start')!.onclick = () => {
      void goLandscape(device);
      if (going) return;
      going = true;
      el.querySelector('.title-problem')?.remove();
      setOut(nav).catch(cause => {
        console.warn('劇情沒接上', cause);
        el.append(html('<p class="note title-problem" role="alert">劇情沒載到，請再按一次。</p>'));
      }).finally(() => { going = false; });
    };
    return { el };
  },
} satisfies ScreenDef;
