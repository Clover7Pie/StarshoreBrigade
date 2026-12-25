import { heroes } from '../../../../hunt/heroes';
import type { TeamPreset } from '../../../../hunt/progress';
import { audio } from '../../../audio';
import { openCampaign } from '../../../campaign/store';
import { assets, assetUrl } from '../../../shell/catalog';
import type { ScreenContext, ScreenView } from '../../../shell/types';
import { html } from '../../../ui/dom';
import { panel } from '../../../ui/panel';
import { faceStyle } from '../../forge/face';
import { apply, matches, nameLimit, presetName, rename, store } from '../data';
import './presets.css';

/** 蓋掉原本那一組之前要再按一次，隔多久沒按就取消（毫秒）。 */
const doubt = 3000;

export function openPresets({ nav }: ScreenContext): ScreenView {
  const campaign = openCampaign(), body = html(`<div class="presets"><div class="presets-row"></div><p class="presets-said" role="status"></p></div>`);
  const row = body.querySelector<HTMLElement>('.presets-row')!, said = body.querySelector<HTMLElement>('.presets-said')!;
  let sure = -1, timer = 0, left = false;

  function crew(preset: TeamPreset) {
    return preset.party.slice(0, preset.team).map((hero, seat) => {
      const id = preset.loadouts[seat]![hero]!.weapon;
      return `<i style="${faceStyle(hero)}"><img src="${assetUrl(assets.get('swords/' + id)!, 'icon')}" alt="" draggable="false"></i>`;
    }).join('');
  }
  function save(edit: Parameters<typeof campaign.update>[0] extends (save: infer S) => unknown ? (save: S) => S : never, told: string) {
    const { problem } = campaign.update(now => ({ save: edit(now) }));
    said.textContent = problem ? problem.message : told;
    return !problem;
  }
  function draw() {
    row.innerHTML = campaign.save.presets.map((preset, slot) => {
      const using = matches(campaign.save, preset), label = preset ? preset.party.slice(0, preset.team).map(hero => heroes[hero].name).join('、') : '空的';
      return `<section class="presets-slot${using ? ' using' : ''}${preset ? '' : ' empty'}" aria-label="第 ${slot + 1} 組">
        ${preset ? `<input maxlength="${nameLimit}" aria-label="第 ${slot + 1} 組的名稱" autocomplete="off" enterkeyhint="done">` : `<b class="presets-blank">第 ${slot + 1} 組</b>`}
        <p class="presets-crew" role="img" aria-label="${label}">${preset ? crew(preset) : '<span>空的</span>'}</p>
        ${preset ? `<button class="plate on presets-apply" data-apply="${slot}" ${using ? 'disabled' : ''}><span>${using ? '使用中' : '套用'}</span></button>` : ''}
        <button class="plate presets-store${sure === slot ? ' sure' : ''}" data-store="${slot}" ${using ? 'disabled' : ''}><span>${sure === slot ? '確定蓋掉' : preset ? '存到這組' : '存下現在'}</span></button></section>`;
    }).join('');
    row.querySelectorAll('.presets-slot').forEach((box, slot) => {
      const preset = campaign.save.presets[slot] ?? null, input = box.querySelector('input');
      if (input) {
        input.value = presetName(preset, slot);
        // 離開輸入框就記住，不必另外按儲存。
        input.onchange = () => { save(now => rename(now, slot, input.value), '改好名字了'); input.value = presetName(campaign.save.presets[slot] ?? null, slot); };
        input.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing) input.blur(); if (event.key !== 'Escape') event.stopPropagation(); };
      }
      const use = box.querySelector<HTMLButtonElement>('[data-apply]'), keep = box.querySelector<HTMLButtonElement>('[data-store]')!;
      if (use) use.onclick = () => {
        // 沒存進去就留在這裡，讓人看到原因。
        if (left || !save(now => apply(now, slot), '')) return;
        left = true; audio.play('match'); nav.back();
      };
      keep.onclick = () => {
        clearTimeout(timer);
        if (campaign.save.presets[slot] && sure !== slot) {
          sure = slot; timer = window.setTimeout(() => {
            // 只把字改回來，不整排重畫：旁邊可能正在打名字。
            sure = -1;
            const again = row.querySelector<HTMLElement>(`[data-store="${slot}"]`)!;
            again.classList.remove('sure'); again.firstElementChild!.textContent = '存到這組';
          }, doubt);
        } else { sure = -1; save(now => store(now, slot), `存到「${presetName(campaign.save.presets[slot] ?? null, slot)}」了`); audio.play('ward'); }
        draw();
        row.querySelector<HTMLElement>(`[data-store="${slot}"]:not(:disabled)`)?.focus({ preventScroll: true });
      };
    });
  }
  draw();
  const el = panel(nav, '編成預設', body);
  el.classList.add('presets-back');
  return { el, dispose: () => clearTimeout(timer) };
}
