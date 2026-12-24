import type { HandLayout } from './layout';

/** 牌底下的圖：防禦框、空格，以及上排接到下排的繩帶。 */
export function fortArt({ cw, ch, gapX, gapY, per, rows, w, h }: HandLayout, defense: number, safe: boolean) {
  let art = '';
  if (rows > 1) for (let row = 0; row < rows - 1; row++) {
    const top = row * (ch + gapY), a = top + ch / 2, b = top + ch + gapY / 2, c = top + ch * 1.5 + gapY, right = w + 11;
    const path = `M${w - 4} ${a}H${right - 6}Q${right} ${a} ${right} ${a + 7}V${b - 5}Q${right} ${b} ${right - 6} ${b}H-5Q-11 ${b} -11 ${b + 6}V${c - 6}Q-11 ${c} -7 ${c}H-5`;
    art += `<path class="rope" d="${path}"/><path class="cord" d="${path}"/><path class="flow" d="${path}"/><path class="tip" d="M-9 ${c - 7}L3 ${c}L-9 ${c + 7}Z"/>`;
  }
  for (let row = 0; row * per < defense && row < rows; row++) {
    const cells = Math.min(per, defense - row * per), wide = cells * cw + (cells - 1) * gapX + 8, tall = ch + 8, top = row * (ch + gapY) - 4, q = 11;
    const box = `M${q - 4} ${top}H${wide - q - 4}L${wide - 4} ${top + q}V${top + tall - q}L${wide - q - 4} ${top + tall}H${q - 4}L-4 ${top + tall - q}V${top + q}Z`;
    art += `<path class="fort-rim" d="${box}"/><path class="fort" d="${box}"/>`;
    for (let cell = 0; cell < cells; cell++) art += `<rect class="cell" x="${cell * (cw + gapX) + 4}" y="${top + 8}" width="${cw - 8}" height="${ch - 8}" rx="4"/>`;
  }
  return `<svg class="${safe ? 'safe' : ''}" width="${w}" height="${h}" aria-hidden="true">${art}</svg>`;
}
