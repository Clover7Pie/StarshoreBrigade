import { panel } from '../../../ui/panel';
import { assets } from '../../catalog';
import type { ScreenDef } from '../../types';

// 暫代的製作名單：先列出素材登記裡的用途與授權，加素材就會跟著出現。
// 正式的捲動名單由票 42（結局）新增 src/game/screens/credits/screen.ts，這一份會自動讓位。
export default {
  id: 'credits', name: '製作名單', kind: 'panel', placeholder: true,
  open({ nav }) {
    const list = document.createElement('dl');
    list.className = 'credits';
    for (const { use, source, license } of assets.values()) {
      const term = document.createElement('dt'), detail = document.createElement('dd');
      term.textContent = use;
      detail.textContent = [source.author, license.name].filter(Boolean).join('，');
      list.append(term, detail);
    }
    return { el: panel(nav, '製作名單', list) };
  },
} satisfies ScreenDef;
