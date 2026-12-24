export interface AuditOptions {
  /** 按鈕最小邊長與文字最小字級，螢幕上的實際大小（CSS 像素）。 */
  readonly hit?: number;
  readonly text?: number;
  /** 不檢查的範圍，例如故意演出到畫面外的東西。用的時候要在測試寫明原因。 */
  readonly ignore?: string;
}

/**
 * 檢查目前畫面：按鈕夠不夠大、文字夠不夠大、有沒有超出畫面、按鈕有沒有被蓋住。
 * 回傳問題清單，空陣列代表通過。這個函式會整段送進瀏覽器執行，所以不能引用外面的東西；
 * 測試請用 tests/browser/shell-audit.ts 的 `expectTidy`。
 */
export function auditScreen({ hit = 44, text = 14, ignore = '' }: AuditOptions = {}): string[] {
  const problems: string[] = [], slack = .6;
  const name = (el: Element) => `「${(el.getAttribute('aria-label') || el.textContent || el.id || el.className).toString().trim().replace(/\s+/g, ' ').slice(0, 24)}」`;
  const skipped = (el: Element) => !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    || el.closest('[inert], [hidden]') !== null || (ignore !== '' && el.closest(ignore) !== null);
  // 可捲動的區域裡，捲得到的內容不算超出。
  const scrolls = (el: Element) => {
    for (let box = el.parentElement; box; box = box.parentElement) {
      const style = getComputedStyle(box);
      if (/auto|scroll/.test(style.overflowY + style.overflowX)) return box;
    }
    return null;
  };
  const outside = (el: Element, box: DOMRect) => {
    const area = scrolls(el), sideways = box.left < -slack || box.right > innerWidth + slack;
    return area ? sideways && area.scrollWidth <= area.clientWidth : sideways || box.top < -slack || box.bottom > innerHeight + slack;
  };

  for (const el of document.querySelectorAll('button, a[href], input, select, textarea, summary, [role=button], [role=tab], [role=switch]')) {
    if (skipped(el)) continue;
    const box = el.getBoundingClientRect();
    if (box.width + slack < hit || box.height + slack < hit) problems.push(`按鈕${name(el)}只有 ${box.width.toFixed(1)}×${box.height.toFixed(1)}`);
    if (outside(el, box)) problems.push(`按鈕${name(el)}超出畫面`);
    else if (!scrolls(el)) {
      // 正中央和左右各取一點，只蓋到一邊也抓得到
      const cover = [.5, .2, .8].map(x => document.elementFromPoint(box.left + box.width * x, box.top + box.height / 2)).find(top => top && !el.contains(top) && !top.contains(el));
      if (cover) problems.push(`按鈕${name(el)}被${name(cover)}蓋住`);
    }
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!el || !node.textContent?.trim() || el.closest('script, style, noscript, svg') || skipped(el)) continue;
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    if (!box.width) continue;
    // 介面整體等比放大，要換算成螢幕上的大小。
    const scale = el.offsetHeight ? el.getBoundingClientRect().height / el.offsetHeight : 1;
    const size = parseFloat(getComputedStyle(el).fontSize) * (el.offsetHeight ? scale : 1);
    if (size + .05 < text) problems.push(`文字「${node.textContent.trim().slice(0, 16)}」只有 ${size.toFixed(1)}px`);
    if (outside(el, box)) problems.push(`文字「${node.textContent.trim().slice(0, 16)}」超出畫面`);
    const style = getComputedStyle(el);
    if (style.overflowX === 'hidden' && el.scrollWidth > el.clientWidth + 1) problems.push(`文字「${node.textContent.trim().slice(0, 16)}」被切掉`);
  }
  const page = document.documentElement;
  if (page.scrollWidth > innerWidth + 1 || page.scrollHeight > innerHeight + 1) problems.push(`整頁可以捲動（${page.scrollWidth}×${page.scrollHeight}）`);
  return problems;
}
