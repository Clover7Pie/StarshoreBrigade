/** 手牌區的尺寸，單位是 844×390 基準下的介面像素（整體再由 --u 等比放大）。 */
export interface HandLayout {
  readonly cw: number; readonly ch: number; readonly gapX: number; readonly gapY: number;
  /** 每排幾張、共幾排。 */
  readonly per: number; readonly rows: number;
  /** 手牌左上角與大小。 */
  readonly x: number; readonly y: number; readonly w: number; readonly h: number;
  /** 戰況列的上緣，也就是場景看得到的下緣。這條線不隨張數移動。 */
  readonly rail: number;
  /** 手牌區右緣，右邊留給拇指的按鈕。 */
  readonly right: number;
}
export interface Frame { readonly width: number; readonly height: number; readonly left: number; readonly right: number; readonly bottom: number }

const ratio = 52 / 44, rope = 14, sideButtons = 82;
export const railHeight = 34;

/** slots 是防禦框的格數。牌比格子少時也要留出整個框，才看得到還空幾格。 */
export function layoutHand(count: number, slots: number, frame: Frame): HandLayout {
  const right = frame.width - frame.right - sideButtons, room = right - frame.left - rope * 2;
  const one = count <= 10, width = (per: number) => (room + 3) / per - 3;
  let rows = one ? 1 : 2;
  // 比基準窄的手機放不下時多排一排，牌不縮到手指按不準。
  while (!one && rows < 4 && width(Math.ceil(count / rows)) < 44) rows++;
  const per = one ? Math.min(10, Math.max(count, slots, 6)) : Math.ceil(count / rows), gapY = 8;
  const tall = Math.max(Math.min(.348 * frame.height, 176), rows * 52 + (rows - 1) * gapY);
  const ch = Math.min(one ? 100 : 84, (tall - (rows - 1) * gapY) / rows, Math.max(44, width(per)) * ratio), cw = ch / ratio;
  const gapX = Math.min(6, Math.max(2, (room - per * cw) / Math.max(1, per - 1)));
  const w = per * cw + (per - 1) * gapX, h = rows * ch + (rows - 1) * gapY, top = frame.height - frame.bottom - tall;
  return { cw, ch, gapX, gapY, per, rows, w, h, right, x: frame.left + rope + Math.max(0, (room - w) / 2), y: top + (tall - h) / 2, rail: top - railHeight - 2 };
}

/** 第 index 張的左上角，相對於手牌區。 */
export const slotAt = ({ cw, ch, gapX, gapY, per }: HandLayout, index: number) =>
  [index % per * (cw + gapX), Math.floor(index / per) * (ch + gapY)] as const;

/** 離這一點最近的牌，超出牌緣 slack 就不算。間隙也算在旁邊那張牌上，手指偏一點仍點得到。 */
export function slotUnder(layout: HandLayout, count: number, x: number, y: number, slack = 5): number | null {
  const { cw, ch, gapX, gapY, per, rows } = layout;
  const column = Math.min(per - 1, Math.max(0, Math.round((x - cw / 2) / (cw + gapX)))), row = Math.min(rows - 1, Math.max(0, Math.round((y - ch / 2) / (ch + gapY))));
  const index = row * per + column, [left, top] = slotAt(layout, index);
  return index < count && x >= left - slack && x <= left + cw + slack && y >= top - slack && y <= top + ch + slack ? index : null;
}
