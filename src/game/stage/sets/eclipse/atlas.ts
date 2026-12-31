// 由 art/scenes/eclipse/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  rocks: { u: 0.01064, v: 0.31818, w: 0.5, h: 0.64545, ratio: 2.64789 },
  grass: { u: 0.52128, v: 0.45, w: 0.4375, h: 0.51364, ratio: 2.9115 },
  slab: { u: 0.01064, v: 0.00455, w: 0.28059, h: 0.27727, ratio: 3.45902 },
  chip: { u: 0.30186, v: 0.09091, w: 0.19415, h: 0.19091, ratio: 3.47619 },
} as const;
export type Piece = keyof typeof pieces;
