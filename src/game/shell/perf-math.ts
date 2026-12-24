// 測速的數字整理。不碰網頁，單元測試直接用。
export interface Frames { readonly average: number; readonly slowest: number; readonly count: number }

/** 平均，以及最慢那 5%（至少一格）的平均，單位毫秒。 */
export function frameTimes(gaps: readonly number[]): Frames {
  const mean = (values: readonly number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  const sorted = [...gaps].sort((a, b) => b - a);
  return { average: mean(sorted), slowest: mean(sorted.slice(0, Math.max(1, Math.ceil(sorted.length * .05)))), count: sorted.length };
}

export interface Measured extends Frames { readonly scene: string; readonly level: string; readonly pixels: string }
export interface Machine { readonly gpu: string; readonly screen: string; readonly quality: string; readonly browser: string }

const rate = (ms: number) => ms ? (1000 / ms).toFixed(0) : '—';
export const frameText = (ms: number) => ms ? `${ms.toFixed(1)} 毫秒（${rate(ms)} 格）` : '—';

/** 一鍵複製的那段文字。 */
export function report(machine: Machine, scenes: readonly Measured[]) {
  return [
    '星岸破魔團測速',
    `顯示卡：${machine.gpu}`,
    `畫面：${machine.screen}　畫質設定：${machine.quality}`,
    `瀏覽器：${machine.browser}`,
    ...scenes.map(one => `${one.scene}｜平均 ${frameText(one.average)}｜最慢 5% ${frameText(one.slowest)}｜畫質 ${one.level}｜${one.pixels}｜${one.count} 格`),
  ].join('\n');
}
