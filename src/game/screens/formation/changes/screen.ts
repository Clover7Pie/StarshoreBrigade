import { heroes } from '../../../../hunt/heroes';
import { dismissNotices } from '../../../campaign/hunt';
import type { LineupNotice } from '../../../campaign/save';
import { openCampaign } from '../../../campaign/store';
import type { ScreenDef } from '../../../shell/types';
import { html } from '../../../ui/dom';
import { panel } from '../../../ui/panel';
import './changes.css';

const where = ({ place, name }: LineupNotice) => place === null ? '現在的隊伍' : `預設「${name || `隊伍 ${place + 1}`}」`;

/** 舊存檔裡重複的夥伴被換掉了：說明換了誰、為什麼。看過就不再出現。 */
export default {
  id: 'changes', name: '隊伍調整', kind: 'panel',
  open({ nav }) {
    const campaign = openCampaign(), { notices } = campaign.save, groups = new Map<string, LineupNotice[]>();
    for (const notice of notices) groups.set(where(notice), [...groups.get(where(notice)) ?? [], notice]);
    const body = html(`<div class="changes"><p>同一位夥伴現在只能上場一次。<br>重複的位置，已經換成沒上場的人。</p><ul></ul><button class="go changes-ok"><b class="ol">知道了</b></button></div>`), list = body.querySelector('ul')!;
    for (const [place, items] of groups) {
      const item = html(`<li><b></b><span></span></li>`);
      // 預設名稱是玩家自己打的字。
      item.querySelector('b')!.textContent = place;
      item.querySelector('span')!.textContent = items.map(({ seat, from, to }) => `第 ${seat + 1} 位 ${heroes[from].name} → ${heroes[to].name}`).join('、');
      list.append(item);
    }
    const el = panel(nav, '隊伍有調整', body);
    body.querySelector('button')!.onclick = () => nav.back();
    // 真的出現在畫面上才算看過。
    return { el, enter: () => { if (notices.length) campaign.update(save => ({ save: dismissNotices(save) })); } };
  },
} satisfies ScreenDef;
