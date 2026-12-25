// iPhone 和 iPad 的「加到主畫面」引導。
import { openCampaign } from '../../campaign/store';
import { browserKey, hasProgress } from '../../offline/install';
import type { ScreenDef } from '../../shell/types';
import { html } from '../../ui/dom';
import { panel } from '../../ui/panel';
import { takeRequest } from './request';
import './install.css';

const share = '<svg class="install-share" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg>';

export default {
  id: 'install', name: '加到主畫面', kind: 'panel',
  open({ nav }) {
    const then = takeRequest(), progress = hasProgress(openCampaign().save);
    const steps = [
      ...progress ? ['<b>先匯出進度</b>，把檔案存好。'] : [],
      `點瀏覽器的<b>分享</b> ${share}，選<b>「加入主畫面」</b>。`,
      progress ? '從主畫面打開遊戲，到<b>「進度轉移」匯入</b>剛才的檔案。' : '以後從<b>主畫面的圖示</b>打開，就像一般 App。',
    ];
    const body = html(`<div class="install">
      <p class="install-why">主畫面版和瀏覽器版的<b>存檔是分開的</b>。只用瀏覽器玩，約一週沒打開，進度<b>可能被清掉</b>。</p>
      <ol class="install-steps">${steps.map(text => `<li><span>${text}</span></li>`).join('')}</ol>
      <p class="install-hint">在通訊軟體裡打開的話，先改用 Safari。</p>
      <div class="install-foot">
        ${progress ? '<button class="plate" data-do="export"><span class="plate-row">匯出進度</span></button>' : ''}
        <button class="go" data-do="browser"><b class="ol">${then ? '先用瀏覽器玩' : '知道了'}</b></button>
      </div></div>`);
    const el = panel(nav, '加到主畫面', body);
    el.classList.add('installing');
    const out = body.querySelector<HTMLElement>('[data-do=export]');
    if (out) out.onclick = () => nav.open('transfer');
    body.querySelector<HTMLElement>('[data-do=browser]')!.onclick = () => {
      if (then) {
        try { localStorage.setItem(browserKey, '1'); } catch { /* 下次再問一次 */ }
        const off = nav.onChange(() => { off(); if (nav.path.at(-1) === 'title') then(); });
      }
      nav.back();
    };
    return { el };
  },
} satisfies ScreenDef;
