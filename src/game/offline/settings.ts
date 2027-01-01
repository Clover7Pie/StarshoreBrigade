// 設定頁的「離線」分頁內容：下載進度和大小、備份提醒。
import type { BossId } from '../../hunt/roster';
import { road, roadOrder } from '../campaign/road';
import type { ScreenContext } from '../shell/types';
import { html } from '../ui/dom';
import { download, onOffline, snapshot, type Status } from './client';
import { disk, install, installable, onInstallable, readBackup, standalone, writeBackup } from './install';
import { bossReady, megabytes, sizeOf } from './plan';
import './offline.css';

const words: Record<Status, string> = {
  off: '',
  preparing: '正在準備……',
  downloading: '下載中，可以照常玩。',
  done: '下載好了，沒有網路也能玩單機。',
  battle: '戰鬥中先暫停下載。',
  saver: '省流量模式開著，沒有自動下載。',
  offline: '沒有網路，連上後會接著下載。',
  full: '裝置空間不夠，清出一些空間再試。',
  failed: '下載中斷了，等一下會再試。',
};

export function offlineSettings({ nav, device }: ScreenContext) {
  const phone = device.apple && !standalone();
  const el = html(`<div class="off-settings">
    <p class="off-state" role="status"></p>
    <div class="off-meter" role="progressbar" aria-label="離線資料下載進度" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <p class="off-size"></p>
    <p class="off-parts"></p>
    <div class="off-actions">
      <button class="plate" data-do="download" hidden><span class="plate-row"></span></button>
      ${phone ? '<button class="plate" data-do="remind" aria-pressed="false"><span class="plate-row"></span></button><button class="plate" data-do="guide"><span class="plate-row">加到主畫面的方法</span></button>' : ''}
      <button class="plate" data-do="install" hidden><span class="plate-row">安裝到${device.touch ? '手機' : '電腦'}</span></button>
    </div><p class="off-installed" role="status" hidden></p></div>`);
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const get = find<HTMLButtonElement>('[data-do=download]');
  get.onclick = () => download();

  function paint() {
    const { status, bytes, total, all, have } = snapshot(), share = total ? Math.floor(bytes / total * 100) : 0;
    find('.off-state').textContent = words[status];
    find('.off-meter').setAttribute('aria-valuenow', String(share));
    find('.off-meter i').style.width = share + '%';
    find('.off-size').textContent = total ? `${megabytes(bytes)} / ${megabytes(total)} MB（${share}%）` : '';
    if (all) {
      const chapter = roadOrder.filter(id => road[id].chapter === 1);
      const ready = (ids: readonly BossId[]) => ids.filter(id => bossReady(all, id, have)).length;
      const base = Math.floor(sizeOf(all.base, have) / Math.max(1, sizeOf(all.base)) * 100), rest = roadOrder.filter(id => !chapter.includes(id));
      find('.off-parts').innerHTML = `<span>遊戲本體與港口 ${base}%</span><span>第一章首領 ${ready(chapter)}／${chapter.length}</span><span>其他首領 ${ready(rest)}／${rest.length}</span>`;
    }
    get.hidden = !(status === 'saver' || status === 'full' || status === 'failed');
    get.querySelector('span')!.textContent = status === 'saver' ? `現在下載（約 ${megabytes(total - bytes)} MB）` : '再試一次';
  }

  if (phone) {
    const remind = find<HTMLButtonElement>('[data-do=remind]');
    const show = () => {
      const on = !readBackup(disk()).off;
      remind.setAttribute('aria-pressed', String(on));
      remind.querySelector('span')!.textContent = on ? '備份提醒：開' : '備份提醒：關';
    };
    remind.onclick = () => { writeBackup(disk(), { off: !readBackup(disk()).off }); show(); };
    find('[data-do=guide]').onclick = () => nav.open('install');
    show();
  }
  // 瀏覽器說可以裝才有這顆按鈕。問過一次就收起來，等瀏覽器下次再給。
  const add = find<HTMLButtonElement>('[data-do=install]'), told = find('.off-installed');
  const offer = () => { add.hidden = !installable(); };
  add.onclick = () => {
    void install().catch(() => false).then(done => {
      told.hidden = false;
      told.textContent = done ? '裝好了，之後從主畫面打開就能玩。' : '沒有安裝。之後想裝，再到這裡看看。';
    });
  };
  const unoffer = onInstallable(offer);
  offer();
  const off = onOffline(paint);
  paint();
  return { el, dispose: () => { off(); unoffer(); } };
}
