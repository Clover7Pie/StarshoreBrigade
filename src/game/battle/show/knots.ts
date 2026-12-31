// 絲結的畫法。和戰況無關，說明頁也用得到。
import type { Web } from '../../bosses/battle';

const ink = '#161c46';
/** 第幾條絲的顏色和線的樣子。 */
export const styleOf = (look: Web, link: number) => look.silk[(link - 1) % look.silk.length]!;
/** 一球絲：一個人打、或說明頁沒有對象時用。每一條的紋路不同，不只靠顏色分。 */
const swirls = ['M4 7Q10 3 16 7M3 12Q10 6 17 12M6 16.5Q11 11 15 15.5', 'M5 5L15 15M4 10L10 16M10 4L16 10', 'M3 8H17M3 12.5H17', 'M7 3V17M13 3V17M3 10H17'] as const;
export const ball = (color: string, link: number) => `<svg class="ball" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.6" fill="${color}" stroke="${ink}" stroke-width="2"/><path d="${swirls[(link - 1) % 4]}" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
/** 說明頁的示範：只知道是第幾條，畫一球絲。 */
export const plainKnot = (look: Web, link: number) => { const [color] = styleOf(look, link); return `<span class="seal knot one" aria-hidden="true" style="--c:${color}">${ball(color, link)}</span>`; };
