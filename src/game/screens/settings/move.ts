// 進度轉移：匯出檔案、選檔、和目前進度對照、確認覆蓋。覆蓋後重新載入到港口。
import { bossIds } from '../../../hunt/roster';
import { openCampaign } from '../../campaign/store';
import { exportCampaign, importCampaign } from '../../campaign/transfer';
import type { CampaignSave } from '../../campaign/save';
import { gotoAfterReload } from '../../shell/goto';
import { html, icon } from '../../ui/dom';
import { comparison, type Row } from './compare';
import './settings.css';

export const fileName = '星岸破魔團進度.json';

/** 讀檔的錯誤換成玩家看得懂的話。 */
export function reason(error: unknown): string {
  const text = error instanceof Error ? error.message : '';
  if (text.includes('更新的版本')) return '這份進度是更新版的遊戲存的。請先把遊戲重新整理到最新版，再匯入一次。';
  if (text.includes('空白')) return '這個檔案是空的。請選用「匯出進度」存下來的檔案。';
  if (text.includes('版本不受支援')) return '這不是這個遊戲認得的進度檔。請選用「匯出進度」存下來的檔案。';
  if (text.includes('內容無效')) return '這個進度檔的內容壞掉了，沒有匯入。請回原本的裝置再匯出一次。';
  return '讀不懂這個檔案。請選用「匯出進度」存下來的檔案。';
}

export function moveView() {
  const el = html(`<div class="move">
    <div class="move-pick">
      <button class="plate move-big" data-do="export">${icon('transfer')}<b>匯出進度</b><small>存成一個檔案</small></button>
      <button class="plate move-big" data-do="import">${icon('codex')}<b>匯入進度</b><small>選檔後先讓你看</small></button>
    </div>
    <p class="move-status" role="status"></p>
    <input type="file" accept=".json,application/json" hidden>
    <div class="move-preview" role="group" aria-label="匯入預覽" hidden>
      <p class="move-verdict"></p>
      <div class="move-scroll" tabindex="0" role="region" aria-label="進度對照表"><table>
        <thead><tr><th scope="col">項目</th><th scope="col">目前</th><th scope="col">檔案</th></tr></thead>
        <tbody></tbody>
      </table></div>
      <div class="move-foot">
        <button class="plate" data-do="cancel"><span class="plate-row">不匯入</span></button>
        <button class="go" data-do="confirm"><span class="ol">覆蓋目前進度</span></button>
      </div>
    </div>
  </div>`);
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const input = find<HTMLInputElement>('input'), status = find('.move-status'), preview = find('.move-preview');
  let pending: CampaignSave | null = null, turn = 0;

  const say = (text: string, bad = false) => { status.textContent = text; status.classList.toggle('bad', bad); };
  const close = () => {
    turn++;
    pending = null;
    preview.hidden = true;
    find('.move-pick').hidden = false;
    el.closest('.sheet')?.classList.remove('previewing');
  };

  function open(file: CampaignSave) {
    const { totals, details, verdict } = comparison(openCampaign().save, file);
    const line = ({ name, now, file, more }: Row) => {
      const tr = document.createElement('tr'), th = document.createElement('th');
      th.scope = 'row';
      th.textContent = name;
      tr.append(th);
      for (const [side, value] of [['now', now], ['file', file]] as const) {
        const td = tr.insertCell();
        td.textContent = value;
        if (more === side) { td.className = 'more'; td.append(html('<i>較多</i>')); }
      }
      return tr;
    };
    find('tbody').replaceChildren(...[...totals, ...details].map(line));
    const note = find('.move-verdict');
    note.textContent = verdict.text;
    note.dataset.tone = verdict.tone;
    pending = file;
    say('');
    find('.move-pick').hidden = true;
    preview.hidden = false;
    el.closest('.sheet')?.classList.add('previewing');
    find('.move-scroll').scrollTop = 0;
    find('[data-do=cancel]').focus({ preventScroll: true });
  }

  find('[data-do=export]').onclick = () => {
    const campaign = openCampaign();
    // 本機存檔讀不到、或損毀又救不回來時，手上的是空白進度，匯出去反而會害人。
    const { issues, save } = campaign, blank = !bossIds.some(id => save[id].seen);
    const blocked = issues.find(({ code }) => code === 'newer' || code === 'unreadable' || blank && (code === 'damaged' || code === 'legacyDamaged'));
    if (blocked) return say('沒有匯出。' + blocked.message, true);
    const url = URL.createObjectURL(new Blob([exportCampaign(campaign.save)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: fileName }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`已存出「${fileName}」，到另一台裝置選它匯入。`);
  };
  find('[data-do=import]').onclick = () => input.click();
  input.onchange = async () => {
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    close();
    const mine = turn;
    say('讀取中…');
    try {
      const file = importCampaign(await selected.text());
      if (mine === turn && el.isConnected) open(file);
    } catch (error) { if (mine === turn) say(reason(error), true); }
  };
  find('[data-do=cancel]').onclick = () => { close(); say('沒有匯入，目前的進度沒有變。'); find('[data-do=import]').focus({ preventScroll: true }); };
  find('[data-do=confirm]').onclick = () => {
    if (!pending) return;
    const problem = openCampaign().replace(pending);
    if (problem) { close(); return say('沒有匯入。' + problem.message, true); }
    close();
    say('匯入完成，回到港口…');
    el.inert = true;
    gotoAfterReload('port');
  };

  return { el, dispose: close };
}
