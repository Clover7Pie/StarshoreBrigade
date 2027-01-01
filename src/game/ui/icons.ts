import shared from '../../../art/ui/icons.svg?raw';

// 共用圖示以外、外殼才用到的幾個。畫法照 icons.svg：64×64、實心、挖空處用 --cut。
const extra = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
<symbol id="i-transfer" viewBox="0 0 64 64"><path fill="currentColor" d="M21 4 38 21H28V35H14V21H4ZM43 60 26 43H36V29H50V43H60Z"/></symbol>
<symbol id="i-lock" viewBox="0 0 64 64"><path fill="none" stroke="currentColor" stroke-width="8" d="M19 30V21C19 4 45 4 45 21V30"/><path fill="currentColor" d="M10 28H54L50 60H14Z"/><path fill="var(--cut,#0007)" d="M32 36A6 6 0 0 1 35.500 46.800L37 54H27L28.500 46.800A6 6 0 0 1 32 36Z"/></symbol>
<symbol id="i-credits" viewBox="0 0 64 64"><path fill="currentColor" d="M12 6H44L54 16V58H12Z"/><path fill="none" stroke="var(--cut,#0005)" stroke-width="5" d="M20 24H46M20 35H46M20 46H36"/></symbol>
<symbol id="i-close" viewBox="0 0 64 64"><path fill="none" stroke="currentColor" stroke-width="11" d="M13 13 51 51M51 13 13 51"/></symbol>
<symbol id="i-mute" viewBox="0 0 64 64"><path fill="currentColor" d="M4 22H16L33 7V57L16 42H4Z"/><path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" d="M43 24 59 40M59 24 43 40"/></symbol>
<symbol id="i-wheel" viewBox="0 0 64 64"><g fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"><circle cx="32" cy="32" r="17"/><path d="M32 4V60M4 32H60M12 12 52 52M52 12 12 52"/></g><circle cx="32" cy="32" r="7" fill="currentColor"/></symbol>
</svg>`;

/** 把圖示放進頁面，之後任何地方都能用 `<use href="#i-名稱">`。 */
export function mountIcons() { document.body.insertAdjacentHTML('afterbegin', shared + extra); }
