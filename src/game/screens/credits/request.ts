// 結局演完接製作名單的約定。只有流程，名單本身進場才載入。
import type { Navigator } from '../../shell/navigator';

type Next = (nav: Navigator) => void;
let after: Next | null = null;
/** 名單畫面進場時取走。從標題或設定打開的沒有下一步，是 null。 */
export function takeNext(): Next | null { const next = after; after = null; return next; }

/** 結局之後自動播。看完或略過才做 `next`；按返回手勢離開就直接回港口。 */
export function rollCredits(nav: Navigator, next: Next) {
  after = next;
  // 名單是面板，底下要有港口：返回時不會回到演完的劇情。
  if (!nav.path.includes('port') && nav.has('port')) { nav.replace('port'); nav.open('credits'); } else nav.replace('credits');
}
