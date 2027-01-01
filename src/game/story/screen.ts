import { audio, storyMusic } from '../audio';
import type { Navigator } from '../shell/navigator';
import type { ScreenDef } from '../shell/types';
import { booked, nextAct, openStory, playScript, storyIds } from './flow';

// 直接看某一段：開發站或 VITE_STORY_VIEWER=1 的建置，開 ?debug&story=prologue&line=5。
// 用逗號隔開就一段接一段演：story=prologue,before-crab。
// 其他建置（包含公開版本）在打包時就整段拿掉，網址加什麼參數都不會跳過去。
const viewer = import.meta.env.DEV || import.meta.env.VITE_STORY_VIEWER === '1';

if (viewer && typeof location !== 'undefined') {
  const query = new URLSearchParams(location.search), page = document.documentElement, ids = query.get('story')?.split(',') ?? [];
  if (query.has('debug') && ids[0]) {
    const watch = new MutationObserver(() => {
      const app = (window as unknown as { starshore?: { nav: Navigator } }).starshore;
      if (page.dataset.screen !== 'title' || !app) return;
      watch.disconnect();
      const bare = query.has('bare'), play = (nav: Navigator, [id, ...rest]: string[], start = 0): void => void openStory(nav, storyIds().includes(id!) ? id! : 'prologue', { start, bare, next: rest.length ? nav => play(nav, rest) : undefined });
      play(app.nav, ids, (Number(query.get('line')) || 1) - 1);
    });
    watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  }
}

export default {
  id: 'story', name: '劇情', kind: 'scene',
  // 場景跟著要演的那一段走。
  get view() { const place = booked()?.script.place; return { set: place?.set ?? 'harbor', shot: place?.shot ?? 'port' }; },
  get subject() { return booked(); },
  async open(context) {
    const now = booked(), { nav } = context;
    if (!now) { nav.back(); return { el: document.createElement('div') }; }
    const { script, options: { start, bare, campaign, next } } = now, telling = await playScript(context, script, { start, bare, campaign });
    let here = true;
    void telling.done.then(ending => {
      if (!here || nextAct(nav, now, ending)) return;
      if (typeof next === 'function') next(nav); else if (next) nav.replace(next); else nav.back();
    });
    if (viewer) Object.assign(window, { story: telling });
    return { el: telling.el, enter: () => { audio.music(storyMusic(script.event)); telling.start(); }, leave: () => { here = false; }, dispose: () => { here = false; telling.dispose(); if (viewer && (window as { story?: unknown }).story === telling) delete (window as { story?: unknown }).story; } };
  },
} satisfies ScreenDef;
