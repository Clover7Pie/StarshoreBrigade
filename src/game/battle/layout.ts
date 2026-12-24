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

/** 牌最小的寬度。比好按的下限 44 多一點點，牌在滑動時的換算誤差才不會讓它低於 44。 */
const least = 44.05;
const ratio = 52 / 44, rope = 14, sideButtons = 82;
export const railHeight = 34;
/** 角色腳底離手牌區上緣多遠（介面像素），留一點地面放影子。 */
export const footGap = 9;

/** slots 是防禦框的格數。牌比格子少時也要留出整個框，才看得到還空幾格。 */
export function layoutHand(count: number, slots: number, frame: Frame): HandLayout {
  const right = frame.width - frame.right - sideButtons, room = right - frame.left - rope * 2;
  const one = count <= 10, width = (per: number) => (room + 3) / per - 3;
  let rows = one ? 1 : 2;
  // 比基準窄的手機放不下時多排一排，牌不縮到手指按不準。
  while (!one && rows < 4 && width(Math.ceil(count / rows)) < 44) rows++;
  const per = one ? Math.min(10, Math.max(count, slots, 6)) : Math.ceil(count / rows), gapY = 8;
  const tall = Math.max(Math.min(.348 * frame.height, 176), rows * least * ratio + (rows - 1) * gapY);
  const ch = Math.min(one ? 100 : 84, (tall - (rows - 1) * gapY) / rows, Math.max(least, width(per)) * ratio), cw = ch / ratio;
  const gapX = Math.min(6, Math.max(2, (room - per * cw) / Math.max(1, per - 1)));
  const w = per * cw + (per - 1) * gapX, h = rows * ch + (rows - 1) * gapY, top = frame.height - frame.bottom - tall;
  return { cw, ch, gapX, gapY, per, rows, w, h, right, x: frame.left + rope + Math.max(0, (room - w) / 2), y: top + (tall - h) / 2, rail: top - railHeight - 2 };
}

/** 第 index 張的左上角，相對於手牌區。 */
export const slotAt = ({ cw, ch, gapX, gapY, per }: HandLayout, index: number) =>
  [index % per * (cw + gapX), Math.floor(index / per) * (ch + gapY)] as const;
