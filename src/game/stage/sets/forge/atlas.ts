// 由 art/scenes/forge/make-textures.mjs 產生，不要手改。
/** 工坊圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  anvil: { u: 0.25977, v: 0.41824, w: 0.37109, h: 0.56918, ratio: 1.04972 },
  barrel: { u: 0.00781, v: 0.33962, w: 0.24414, h: 0.6478, ratio: 0.6068 },
  trough: { u: 0.00781, v: 0.01415, w: 0.29297, h: 0.31289, ratio: 1.50754 },
  bench: { u: 0.30859, v: 0.02358, w: 0.33203, h: 0.30346, ratio: 1.76166 },
  lantern: { u: 0.63867, v: 0.62421, w: 0.10742, h: 0.36321, ratio: 0.47619 },
  ingots: { u: 0.64844, v: 0.06604, w: 0.25391, h: 0.26101, ratio: 1.56627 },
} as const;
export type Piece = keyof typeof pieces;
