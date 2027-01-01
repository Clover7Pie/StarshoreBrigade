import { bosses } from '../../../hunt/roster';
import { openCampaign } from '../../campaign/store';
import { disk, hasProgress, needsGuide, standalone } from '../../offline/install';
import { assets, assetUrl } from '../../shell/catalog';
import { chapterOf } from '../../campaign/road';
import { chapterCard, quarry } from '../../port/depart';
import { goLandscape } from '../../shell/device';
import type { ScreenDef } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import { muteButton } from '../../ui/mute';
import { watchSaveTrouble } from '../../ui/save-trouble';
import { setOut } from '../../tutorial/first';
import { requestGuide } from '../install/request';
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
    const { save } = openCampaign(), back = hasProgress(save);
    // 打完結局就沒有「現在這一隻」了，只寫自由討伐。
    const { title } = chapterCard(save), where = chapterOf(save).cleared ? title : `${title}　${bosses[quarry(save)].name}`;
    const el = html(`<div class="title">
      <h1 class="title-logo"><img src="${assetUrl(assets.get('title/logo')!, 'full')}" alt="星岸破魔團" draggable="false"></h1>
      <nav class="title-links">${links.map(([id, name, symbol]) =>
        `<button class="plate" data-open="${id}"><span class="plate-row">${icon(symbol)}${name}</span></button>`).join('')}</nav>
      <div class="title-tools"></div>
      <div class="title-main"><button class="go title-start" autofocus${back ? ' aria-describedby="title-where"' : ''}><span class="ol">${back ? '繼續' : '開始'}冒險</span></button>
        ${back ? `<p class="title-where ol" id="title-where">${where}</p>` : ''}</div>
    </div>`);
    const mute = muteButton(), tools = el.querySelector('.title-tools')!;
    tools.append(mute.el);
    watchSaveTrouble(nav);
    // 蘋果手機和平板：還在瀏覽器裡就放一個入口；剛裝好、還沒有進度的人提醒把舊進度搬過來。
    if (device.apple && !standalone()) {
      const add = html('<button class="plate title-install"><span class="plate-row">加到主畫面</span></button>');
      add.onclick = () => { requestGuide(null); nav.open('install'); };
      tools.prepend(add);
    } else if (device.apple && !back) {
      el.append(html('<p class="note title-problem title-moved">在瀏覽器玩過？到「進度轉移」匯入。</p>'));
    }
    await el.querySelector('img')!.decode().catch(() => {});
    for (const button of el.querySelectorAll<HTMLElement>('[data-open]')) button.onclick = () => nav.open(button.dataset.open!);
    let going = false;
    const start = () => {
      if (going) return;
      going = true;
      el.querySelector('.title-problem')?.remove();
      setOut(nav).catch(cause => {
        console.warn('劇情沒接上', cause);
        el.append(html('<p class="note title-problem" role="alert">劇情沒載到，請再按一次。</p>'));
      }).finally(() => { going = false; });
    };
    el.querySelector<HTMLElement>('.title-start')!.onclick = () => {
      void goLandscape(device);
      // 第一次在瀏覽器裡開始之前，先說明要不要加到主畫面。
      if (needsGuide(device.apple, standalone(), disk())) { requestGuide(start); return nav.open('install'); }
      start();
    };
    return { el, dispose: mute.dispose };
  },
} satisfies ScreenDef;
