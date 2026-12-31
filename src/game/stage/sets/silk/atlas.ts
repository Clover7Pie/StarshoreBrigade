// 由 art/scenes/silk/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  pillar: { u: 0.00455, v: 0.05072, w: 0.23864, h: 0.93961, ratio: 0.53985 },
  mushroom: { u: 0.24773, v: 0.18116, w: 0.33068, h: 0.80918, ratio: 0.86866 },
  garland: { u: 0.58295, v: 0.67633, w: 0.35455, h: 0.31401, ratio: 2.4 },
  spike: { u: 0.88409, v: 0.08213, w: 0.11136, h: 0.37923, ratio: 0.6242 },
  rocks: { u: 0.58295, v: 0.47101, w: 0.30114, h: 0.19565, ratio: 3.2716 },
  lamps: { u: 0.69773, v: 0.24396, w: 0.18182, h: 0.21739, ratio: 1.77778 },
  ridge: { u: 0.24773, v: 0.01932, w: 0.43864, h: 0.15217, ratio: 6.12698 },
  stones: { u: 0.69773, v: 0.07246, w: 0.13864, h: 0.16184, ratio: 1.8209 },
} as const;
export type Piece = keyof typeof pieces;
