// 離線單檔的戰鬥畫面：舊版戰鬥放在 iframe 裡，用 postMessage 傳訊息。
import type { Arena, ArenaPlan, OpenArena, Report } from './arena';

// file: 頁面的來源是 null，不能當 postMessage 的目標來源。
const target = location.protocol === 'file:' ? '*' : location.origin;

export const frameArena = (box: HTMLElement, embedded: HTMLElement | null): OpenArena => (plan: ArenaPlan, report): Arena => {
  const params = new URLSearchParams({
    ...(plan.restoring ? { restore: '1' } : {}),
    online: '1', host: plan.host ? '1' : '0', seat: String(plan.me), seed: String(plan.seed),
    boss: plan.boss, crew: String(plan.seats.length), manual: '1234', mute: '0',
    party: plan.seats.map(seat => seat.hero).join(','),
    weapons: plan.seats.map(seat => seat.weapon).join(','),
    passives: plan.seats.map(seat => seat.passive ?? '').join(','),
    seats: JSON.stringify(plan.players.map(({ name, color, ai }) => ({ name, color, ai }))),
  });
  const frame = document.createElement('iframe');
  frame.title = '連線討伐戰';
  frame.dataset.options = params.toString();
  if (embedded) frame.srcdoc = JSON.parse(embedded.textContent ?? '""');
  else frame.src = './hunt.html';
  // 還在載入時先壓著。
  let backlog: unknown[] | null = [];
  const send = (message: unknown) => { if (backlog) backlog.push(message); else frame.contentWindow?.postMessage(message, target); };
  const listen = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
    const message = event.data as Report | null;
    if (message?.type === 'online-ready') { const waiting = backlog ?? []; backlog = null; waiting.forEach(send); }
    // 送不出去（連線已斷）時讓戰鬥收回這道預演。
    else if (message && !report(message) && message.type === 'online-command') send({ type: 'online-denied', round: message.round });
  };
  addEventListener('message', listen);
  box.replaceChildren(frame);
  frame.focus();
  return {
    post: order => send(order.type === 'online-seats' ? { ...order, seats: order.seats.map(({ name, color, ai }) => ({ name, color, ai })) } : order),
    focus: () => frame.focus(),
    close() { removeEventListener('message', listen); frame.remove(); },
  };
};
