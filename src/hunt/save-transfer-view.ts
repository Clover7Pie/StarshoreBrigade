import { heroes } from './heroes';
import type { Progress } from './progress';
import { bosses, bossIds } from './roster';
import { exportProgress, importProgress } from './save-transfer';

type Transfer = {
  snapshot: () => Progress;
  replaceProgress: (incoming: Progress) => boolean;
  accepted: () => void;
  available: readonly string[];
};

export function setupSaveTransfer({ snapshot, replaceProgress, accepted, available }: Transfer) {
  const trigger = document.querySelector<HTMLButtonElement>('#saveTransfer')!;
  const dialog = document.querySelector<HTMLDialogElement>('#transferDialog')!;
  const file = dialog.querySelector<HTMLInputElement>('input[type=file]')!;
  const choose = dialog.querySelector<HTMLButtonElement>('#transferChoose')!;
  const confirm = dialog.querySelector<HTMLButtonElement>('#transferConfirm')!;
  const download = dialog.querySelector<HTMLButtonElement>('#transferExport')!;
  const cancel = dialog.querySelector<HTMLButtonElement>('#transferCancel')!;
  const status = dialog.querySelector<HTMLElement>('#transferStatus')!;
  const preview = dialog.querySelector<HTMLElement>('#transferPreview')!;
  const party = preview.querySelector<HTMLElement>('#transferParty')!;
  const rows = preview.querySelector<HTMLTableSectionElement>('tbody')!;
  let revision = 0;
  let pending: Progress | null = null;

  function showStatus(message: string, error = false) {
    status.textContent = message;
    status.classList.toggle('error', error);
  }

  function clearPreview() {
    revision++;
    pending = null;
    preview.hidden = true;
    confirm.hidden = true;
  }

  function openPreview(save: Progress) {
    const names = save.party.slice(0, save.team).map((id, seat) => (seat + 1) + 'P ' + heroes[id].name);
    const presets = save.presets.filter(Boolean).length;
    party.textContent = save.team + ' 人隊伍　' + names.join('、') + '　編成預設 ' + presets + ' 組';
    rows.replaceChildren(...bossIds.map(id => {
      const result = save[id];
      const row = document.createElement('tr');
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = bosses[id].name;
      row.append(name);
      for (const value of ['討伐 ' + result.wins + ' 次', '素材 ' + result.ore, '核心 ' + result.core]) {
        row.insertCell().textContent = value;
      }
      return row;
    }));
    pending = save;
    preview.hidden = false;
    confirm.hidden = false;
    showStatus('確認後會覆蓋此瀏覽器的進度。');
  }

  trigger.onclick = () => {
    clearPreview();
    showStatus('匯出目前進度，或選擇存檔預覽。');
    dialog.showModal();
  };
  dialog.addEventListener('close', () => {
    if (!dialog.open) clearPreview();
  });
  choose.onclick = () => file.click();
  cancel.onclick = () => dialog.close();
  download.onclick = () => {
    const url = URL.createObjectURL(new Blob([exportProgress(snapshot())], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = '星岸破魔團進度.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (!pending) showStatus('已產生進度檔案。');
  };
  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = '';
    if (!selected) return;
    clearPreview();
    const attempt = revision;
    showStatus('讀取進度檔案…');
    try {
      const save = importProgress(await selected.text(), available);
      if (dialog.open && revision === attempt) openPreview(save);
    } catch (reason) {
      if (dialog.open && revision === attempt) {
        showStatus(reason instanceof Error ? reason.message : '無法讀取存檔。', true);
      }
    }
  };
  confirm.onclick = () => {
    if (!pending) return;
    if (!replaceProgress(pending)) {
      showStatus('無法儲存，預覽僅本次有效。原有進度已保留。', true);
      return;
    }
    dialog.close();
    accepted();
  };
}
