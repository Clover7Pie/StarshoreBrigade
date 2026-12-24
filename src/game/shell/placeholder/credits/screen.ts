import { audioCredits } from '../../../audio';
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
    for (const { id, use, source, license } of assets.values()) {
      if (id.startsWith('audio/')) continue;
      const term = document.createElement('dt'), detail = document.createElement('dd');
      term.textContent = use;
      detail.textContent = [source.author, license.name].filter(Boolean).join('，');
      list.append(term, detail);
    }
    // 音樂和音效照授權要求列出完整署名，網址換成可以點的字。
    audioCredits().forEach(({ credit }, i) => {
      const term = document.createElement('dt'), detail = document.createElement('dd');
      term.textContent = i ? '' : '音樂與音效';
      detail.append(...credit.split(/(https:\/\/[^\s，；）]+)/).map(part => part.startsWith('https:')
        ? Object.assign(document.createElement('a'), { textContent: part.includes('creativecommons.org') ? '授權條款' : '作品頁', href: part, target: '_blank', rel: 'noreferrer' }) : part));
      list.append(term, detail);
    });
    return { el: panel(nav, '製作名單', list) };
  },
} satisfies ScreenDef;
