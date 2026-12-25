import type { Navigator } from './navigator';

// 開遊戲時就載入的小程式（例如補播）要找得到目前的畫面導覽，正式版也一樣。
// 不能用 window.starshore：那是測試用的，網址加 ?debug 才有。
let nav: Navigator | null = null;
export const setCurrentNav = (value: Navigator) => { nav = value; };
export const currentNav = () => nav;
