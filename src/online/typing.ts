// 在輸入框裡打字時，按鍵不能傳到頁面其他地方的快捷鍵。
// 掛在最外層的捕獲階段，之後新增的輸入框也一併涵蓋；要比戰鬥畫面的快捷鍵先掛上。
const editable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export function shieldTyping() {
  for (const type of ['keydown', 'keyup', 'keypress']) {
    addEventListener(type, event => { if (editable(event.target)) event.stopImmediatePropagation(); }, true);
  }
}

// 限制輸入框的長度。輸入法選字期間不動文字，選字完成後才套用限制；回傳目前是否正在選字。
export function limitInput(input: HTMLInputElement, clamp: (text: string) => string,
  onSettled: (text: string) => void = () => {}) {
  let composing = false;
  const settle = () => {
    if (composing) return;
    const text = clamp(input.value);
    if (text !== input.value.trim()) input.value = text;
    onSettled(text);
  };
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; settle(); });
  input.addEventListener('input', event => { if (!(event as InputEvent).isComposing) settle(); });
  return () => composing;
}
