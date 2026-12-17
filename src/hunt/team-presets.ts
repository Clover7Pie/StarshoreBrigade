import './team-presets.css';
import { heroes } from './heroes';
import type { HuntFormation, TeamPreset } from './progress';

type PresetProgress = HuntFormation & { presets: (TeamPreset | null)[] };

function copyFormation({ team, maxTeam, manual, party, loadouts, cpuStyles }: HuntFormation) {
  return structuredClone({ team, maxTeam, manual, party, loadouts, cpuStyles });
}

const defaultName = (slot: number) => '隊伍 ' + slot;

function summary(preset: TeamPreset | null) {
  if (!preset) return '空白';
  const names = preset.party.slice(0, preset.team).map(id => heroes[id].name);
  return preset.team + ' 人・' + names.join('、');
}

export function openTeamPresets(save: PresetProgress, write: () => boolean, onLoad: (name: string) => void) {
  const dialog = document.createElement('dialog');
  dialog.id = 'teamPresetsDialog';
  dialog.setAttribute('aria-labelledby', 'teamPresetsTitle');
  const slots = save.presets.map((_, index) => {
    const slot = index + 1;
    return '<form data-preset="' + slot + '">' +
      '<label><span>' + slot + '</span><input aria-label="第 ' + slot + ' 組名稱" autocomplete="off"></label>' +
      '<small></small><button type="submit">儲存目前編成</button><button type="button" data-apply>套用編成</button></form>';
  });
  dialog.innerHTML = '<header><h2 id="teamPresetsTitle">編成預設</h2><button type="button" data-close autofocus>返回</button></header>' +
    '<div class="presetList">' + slots.join('') + '</div><p role="status"></p>';
  const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
  dialog.querySelectorAll<HTMLFormElement>('form').forEach((form, index) => {
    const name = form.querySelector<HTMLInputElement>('input')!;
    const apply = form.querySelector<HTMLButtonElement>('[data-apply]')!;
    const details = form.querySelector('small')!;
    const update = () => {
      const preset = save.presets[index];
      name.placeholder = defaultName(index + 1);
      name.value = preset?.name || (preset ? name.placeholder : '');
      apply.disabled = !preset;
      details.textContent = summary(preset);
    };
    update();
    form.addEventListener('submit', event => {
      event.preventDefault();
      const title = name.value.trim() || defaultName(index + 1);
      save.presets[index] = { name: title, ...copyFormation(save) };
      status.textContent = write() ? '已儲存「' + title + '」' : '無法存檔，僅本次有效';
      update();
    });
    apply.onclick = () => {
      const preset = save.presets[index];
      if (!preset) return;
      Object.assign(save, copyFormation(preset));
      write();
      dialog.close();
      onLoad(preset.name || defaultName(index + 1));
    };
  });
  dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
