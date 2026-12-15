// 讓鍵盤、滑鼠和觸控共用一次 click。指標手勢只能取消，不能額外送出。
export function guardPress(root: HTMLElement, hint: HTMLElement) {
  let active: HTMLButtonElement | null = null;
  let timer: number | undefined;
  let down: PointerEvent | undefined;
  let clicked: MouseEvent | undefined;
  let submitted: MouseEvent | undefined;

  function cancel() {
    clearTimeout(timer);
    active = null;
  }
  root.addEventListener('pointerdown', event => {
    cancel();
    if (!event.isPrimary || event.button !== 0) return;
    const button = (event.target as Element).closest('button');
    if (!button || button.disabled) return;
    active = button;
    down = event;
    timer = window.setTimeout(() => {
      cancel();
      if (button.title) hint.textContent = button.title;
    }, 470);
  });
  function checkLocation(event: PointerEvent) {
    if (!active || !down) return;
    const { clientX: x, clientY: y } = event;
    if (Math.hypot(x - down.clientX, y - down.clientY) > 12 ||
        !active.contains(document.elementFromPoint(x, y))) cancel();
  }
  root.addEventListener('pointermove', checkLocation);
  root.addEventListener('pointerup', event => {
    clearTimeout(timer);
    checkLocation(event);
  });
  root.addEventListener('contextmenu', event => {
    if ((event.target as Element).closest('button')) event.preventDefault();
  });
  root.addEventListener('pointercancel', cancel);
  // 觸控放開後，瀏覽器可以先送 pointerleave 再送相容的 click。
  root.addEventListener('pointerleave', event => { if (event.buttons) cancel(); });
  document.addEventListener('visibilitychange', cancel);
  window.addEventListener('blur', cancel);
  window.addEventListener('pagehide', cancel);
  window.addEventListener('resize', cancel);
  window.addEventListener('orientationchange', cancel);

  root.addEventListener('click', event => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    const repeated = submitted && event.timeStamp - submitted.timeStamp < 350 &&
      Math.hypot(event.clientX - submitted.clientX, event.clientY - submitted.clientY) < 14;
    if (event.detail && (active !== button || repeated)) {
      event.stopImmediatePropagation();
      event.preventDefault();
    } else {
      // 已有另一次有效操作（例如為下一招選牌），再點招式名稱就不算連點。
      submitted = undefined;
    }
    clicked = event.detail ? event : undefined;
    cancel();
  }, true);
  return () => { submitted = clicked; };
}
