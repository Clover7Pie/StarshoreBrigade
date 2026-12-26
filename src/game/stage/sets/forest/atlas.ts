// 由 art/scenes/forest/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  bend: { u: 0.00455, v: 0.00913, w: 0.20568, h: 0.98174, ratio: 0.42093 },
  trunk: { u: 0.21477, v: 0.00913, w: 0.20909, h: 0.98174, ratio: 0.42791 },
  bough: { u: 0.42841, v: 0.70091, w: 0.54318, h: 0.28995, ratio: 3.76378 },
  fern: { u: 0.42841, v: 0.4726, w: 0.17045, h: 0.21918, ratio: 1.5625 },
  stump: { u: 0.60341, v: 0.49087, w: 0.20682, h: 0.20091, ratio: 2.06818 },
  fungi: { u: 0.81477, v: 0.5137, w: 0.12386, h: 0.17808, ratio: 1.39744 },
  thicket: { u: 0.42841, v: 0.30137, w: 0.55455, h: 0.1621, ratio: 6.87324 },
  log: { u: 0.42841, v: 0.13242, w: 0.4625, h: 0.15982, ratio: 5.81429 },
} as const;
export type Piece = keyof typeof pieces;
