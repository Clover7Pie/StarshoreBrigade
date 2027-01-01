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

/**
 * 檢查目前畫面每段字和它實際底色的對比：一般字 4.5，大字（24px 以上，或粗體 18.66px 以上）3。
 * 有描邊的字和描邊比；沒有的往外找第一層實心的底（包括牌子用 ::before、::after 畫的），漸層比最差的那一段。
 * 找不到底也沒有描邊，就是直接壓在場景上，也算問題。不能用的按鈕不查。和上面一樣整段送進瀏覽器執行。
 */
export function auditContrast({ ignore = '' }: { readonly ignore?: string } = {}): string[] {
  const problems = new Set<string>();
  type Rgb = readonly [number, number, number];
  // 只收實心的顏色，半透明的疊色不算底。
  const solid = (value: string): Rgb[] => [...value.matchAll(/rgba?\(([^)]+)\)|color\(srgb ([^)]+)\)/g)].flatMap(([, rgb, srgb]) => {
    const [r = 0, g = 0, b = 0, alpha = 1] = (rgb ?? srgb)!.split(/[\s,/]+/).map(Number), unit = rgb ? 255 : 1;
    return alpha > .9 ? [[r / unit, g / unit, b / unit] as const] : [];
  });
  const light = (color: Rgb) => { const [r, g, b] = color.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4); return .2126 * r! + .7152 * g! + .0722 * b!; };
  const contrast = (a: Rgb, b: Rgb) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const behind = (from: Element): Rgb[] => {
    for (let el: Element | null = from; el; el = el.parentElement) for (const part of ['::after', '::before', null]) {
      const style = getComputedStyle(el, part);
      if (part && (style.content === 'none' || style.position !== 'absolute' || Number(style.zIndex) >= 0)) continue;
      const found = solid(style.backgroundImage);
      if (found.length) return found;
      const plain = solid(style.backgroundColor);
      if (plain.length) return plain;
    }
    return [];
  };
  const walker = document.createTreeWalker(document.querySelector('#ui') ?? document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement, text = node.textContent?.trim();
    if (!el || !text || el.closest('style, svg, [inert], [hidden], :disabled, [aria-disabled=true], .sr') || ignore && el.closest(ignore) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const style = getComputedStyle(el), [color] = solid(style.color), size = parseFloat(style.fontSize);
    if (!color) continue;
    const surfaces = parseFloat(style.webkitTextStrokeWidth) >= 2 ? solid(style.webkitTextStrokeColor) : behind(el);
    const need = size >= 24 || size >= 18.66 && Number(style.fontWeight) >= 700 ? 3 : 4.5, label = `「${text.slice(0, 16)}」`;
    if (!surfaces.length) { problems.add(`文字${label}直接壓在場景上，沒有描邊也沒有底`); continue; }
    const worst = Math.min(...surfaces.map(surface => contrast(color, surface)));
    if (worst < need) problems.add(`文字${label}對比只有 ${worst.toFixed(2)}，要 ${need}`);
  }
  return [...problems];
}
