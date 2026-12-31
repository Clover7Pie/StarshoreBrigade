// 由 art/scenes/thunder/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  needle: { u: 0.00398, v: 0.01244, w: 0.21962, h: 0.97851, ratio: 0.50983 },
  posts: { u: 0.22759, v: 0.3371, w: 0.25349, h: 0.65385, ratio: 0.88062 },
  pine: { u: 0.48506, v: 0.7138, w: 0.20269, h: 0.27715, ratio: 1.66122 },
  ledge: { u: 0.48506, v: 0.50339, w: 0.39691, h: 0.20136, ratio: 4.47753 },
  cloud: { u: 0.48506, v: 0.29525, w: 0.50598, h: 0.1991, ratio: 5.77273 },
  rocks: { u: 0.48506, v: 0.12557, w: 0.18725, h: 0.16063, ratio: 2.64789 },
  grass: { u: 0.67629, v: 0.15837, w: 0.16384, h: 0.12783, ratio: 2.9115 },
  slab: { u: 0.84412, v: 0.21719, w: 0.10508, h: 0.069, ratio: 3.45902 },
  chip: { u: 0.48506, v: 0.069, w: 0.07271, h: 0.04751, ratio: 3.47619 },
} as const;
export type Piece = keyof typeof pieces;
