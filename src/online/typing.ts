// 在輸入框裡打字時，按鍵不能傳到頁面其他地方的快捷鍵。
// 掛在最外層的捕獲階段，之後新增的輸入框也一併涵蓋。
const editable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export function shieldTyping() {
  for (const type of ['keydown', 'keyup', 'keypress']) {
    addEventListener(type, event => { if (editable(event.target)) event.stopPropagation(); }, true);
  }
}
