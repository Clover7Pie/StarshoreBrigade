/** 由一段 HTML 做出單一元素。只給程式裡寫死的內容用，玩家輸入的文字請用 textContent。 */
export function html<T extends HTMLElement = HTMLElement>(source: string): T {
  const box = document.createElement('template');
  box.innerHTML = source.trim();
  return box.content.firstElementChild as T;
}

/** 介面圖示，名稱見 art/ui/icons.svg 和 ui/icons.ts。 */
export const icon = (name: string) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
