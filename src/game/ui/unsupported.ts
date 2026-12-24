import type { Device } from '../shell/device';
import { html, icon } from './dom';

/** 不能顯示 3D 時，說明原因和可以怎麼做。 */
export function showUnsupported(problem: 'unsupported' | 'blocked', device: Device) {
  const why = problem === 'unsupported' ? '這個瀏覽器太舊，不支援 3D 畫面' : '瀏覽器的 3D 繪圖（WebGL 2）沒有開啟';
  const tips = [
    device.apple ? '把 iOS 更新到 15 以上，用 Safari 開啟' : '更新瀏覽器，或改用最新版 Chrome、Edge',
    device.touch ? '如果是從聊天程式點進來，改用瀏覽器開啟' : '到瀏覽器設定開啟「硬體加速」，再重新啟動瀏覽器',
    '還是不行就換一台裝置試試',
  ];
  const page = html(`<div id="unsupported" role="alert">
    <h1 class="ol">沒辦法顯示遊戲畫面</h1>
    <p class="note">${why}</p>
    <ul>${tips.map(tip => `<li>${tip}</li>`).join('')}</ul>
    <button class="plate"><span class="plate-row">${icon('auto')}重新檢查</span></button>
  </div>`);
  page.querySelector('button')!.onclick = () => location.reload();
  document.body.append(page);
}
