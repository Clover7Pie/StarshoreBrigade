import { audioCredits } from '../../../audio';
import { panel } from '../../../ui/panel';
import { assets } from '../../catalog';
import type { ScreenDef } from '../../types';

// 暫代的製作名單：音樂、字型、美術的來源與授權，內容照素材登記。
// 正式的捲動名單由票 42（結局）新增 src/game/screens/credits/screen.ts，這一份會自動讓位。
export default {
  id: 'credits', name: '製作名單', kind: 'panel', placeholder: true,
  open({ nav }) {
    const list = document.createElement('dl');
    list.className = 'credits';
    const add = (heading: string, ...content: (string | Node)[]) => {
      const term = document.createElement('dt'), detail = document.createElement('dd');
      term.textContent = heading;
      detail.append(...content);
      list.append(term, detail);
    };
    // 音樂和音效照授權要求列出完整署名，網址換成可以點的字。
    audioCredits().forEach(({ credit }, i) => add(i ? '' : '音樂與音效', ...credit.split(/(https:\/\/[^\s，；）]+)/).map(part => part.startsWith('https:')
      ? Object.assign(document.createElement('a'), { textContent: part.includes('creativecommons.org') ? '授權條款' : '作品頁', href: part, target: '_blank', rel: 'noreferrer' }) : part)));
    add('字型', '使用裝置內建的系統字型，沒有另外附字型檔。');
    // 圖片很多，同一個作者和授權的併成一行。
    const art = new Map<string, number>();
    for (const { id, source, license } of assets.values()) {
      if (id.startsWith('audio/')) continue;
      const from = [source.author, license.name].filter(Boolean).join('，');
      art.set(from, (art.get(from) ?? 0) + 1);
    }
    [...art].forEach(([from, count], i) => add(i ? '' : '美術圖片', `${from}（${count} 項）`));
    return { el: panel(nav, '製作名單', list) };
  },
} satisfies ScreenDef;
