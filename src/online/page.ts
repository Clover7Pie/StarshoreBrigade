// 連線房間頁的入口。網站直接走進遊戲的連線房間；離線單檔還用舊的表單頁（legacy.ts），之後一起移除。
import './page.css';

const lobby: string = import.meta.env.VITE_LOBBY_URL ?? '';
// 單檔建置的根目錄是「/」、模式是 production。這個條件在建置時就算掉，兩邊的程式和素材不會混在一起。
if (import.meta.env.MODE === 'development' || import.meta.env.BASE_URL === './') {
  // 遊戲還在下載時先和大廳接上線，走進房間就看得到清單。
  if (lobby) document.head.append(Object.assign(document.createElement('link'), { rel: 'preconnect', crossOrigin: 'anonymous', href: new URL(lobby, location.href).href }));
  void import('../game/online/boot').then(({ boot }) => boot()).catch(error => {
    console.error(error);
    document.body.append(Object.assign(document.createElement('p'), { textContent: '遊戲沒有載入成功，請檢查網路後重新整理。', role: 'alert', style: 'margin:40vh auto 0;text-align:center;color:#fff;font:700 18px sans-serif' }));
  });
} else {
  document.body.append(document.querySelector<HTMLTemplateElement>('#classic')!.content.cloneNode(true));
  void import('./legacy');
}
