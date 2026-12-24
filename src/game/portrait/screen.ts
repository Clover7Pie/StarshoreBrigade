import type { Navigator } from '../shell/navigator';
import type { ScreenDef } from '../shell/types';

// 大招特寫檢視頁，只給內部看：開發站或 VITE_CUTIN_VIEWER=1 的建置，開 game.html?debug&cutin=chidori&sword=crab&t=900。
// 不寫 t 就直接播。加 &bare 藏起按鈕、&calm 看減少動態的版本、&title=字 換技能名稱。
// 其他建置（包含公開版本）在打包時就整段拿掉，網址加什麼參數都打不開。
const viewer = import.meta.env.DEV || import.meta.env.VITE_CUTIN_VIEWER === '1';

if (viewer && typeof location !== 'undefined') {
  const query = new URLSearchParams(location.search), page = document.documentElement;
  if (query.has('debug') && query.has('cutin')) {
    const watch = new MutationObserver(() => {
      const app = (window as unknown as { starshore?: { nav: Navigator } }).starshore;
      if (page.dataset.screen !== 'title' || !app) return;
      watch.disconnect();
      app.nav.open('portrait');
    });
    watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  }
}

const closed: ScreenDef = { id: 'portrait', name: '', kind: 'panel', open({ nav }) { nav.back(); return { el: document.createElement('div') }; } };
export default viewer ? {
  id: 'portrait', name: '大招特寫檢視', kind: 'scene', view: { set: 'reef', shot: 'battle' },
  open: async context => (await import('../battle/cutin/viewer')).openCutinViewer(context),
} satisfies ScreenDef : closed;
