// 標題「開始冒險」前的引導：看完選「先用瀏覽器玩」後要接著做的事。
let next: (() => void) | null = null;
export const requestGuide = (then: (() => void) | null) => { next = then; };
export function takeRequest() { const then = next; next = null; return then; }
