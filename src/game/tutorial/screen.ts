import type { Navigator } from '../shell/navigator';
import type { ScreenDef } from '../shell/types';

// 引導檢視頁，只給內部看：開發站或 VITE_PUPPET_VIEWER=1 的建置。
// 開 game.html?debug&lesson=pick 看單獨一則疊在真實戰場上的樣子；lesson=all 從頭打一場完整的教學戰。
// 其他建置（包含公開版本）在打包時就整段拿掉，網址加什麼參數都打不開。
const viewer = import.meta.env.DEV || import.meta.env.VITE_PUPPET_VIEWER === '1';

if (viewer && typeof location !== 'undefined') {
  const query = new URLSearchParams(location.search), page = document.documentElement;
  if (query.has('debug') && query.has('lesson')) {
    const watch = new MutationObserver(() => {
      const app = (window as unknown as { starshore?: { nav: Navigator } }).starshore;
      if (page.dataset.screen !== 'title' || !app) return;
      watch.disconnect();
      app.nav.open('tutorial');
    });
    watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  }
}

const closed: ScreenDef = { id: 'tutorial', name: '', kind: 'panel', open({ nav }) { nav.back(); return { el: document.createElement('div') }; } };
export default viewer ? {
  id: 'tutorial', name: '引導檢視', kind: 'scene', view: { set: 'reef', shot: 'battle' },
  open: async context => (await import('./viewer')).openViewer(context),
} satisfies ScreenDef : closed;
