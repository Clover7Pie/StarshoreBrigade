// 由 art/scenes/dragon/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  ledge: { u: 0.00667, v: 0.41139, w: 0.66417, h: 0.56329, ratio: 4.47753 },
  rocks: { u: 0.6775, v: 0.52532, w: 0.31333, h: 0.44937, ratio: 2.64789 },
  grass: { u: 0.00667, v: 0.02848, w: 0.27417, h: 0.35759, ratio: 2.9115 },
  slab: { u: 0.2875, v: 0.19304, w: 0.17583, h: 0.19304, ratio: 3.45902 },
  chip: { u: 0.47, v: 0.25316, w: 0.12167, h: 0.13291, ratio: 3.47619 },
} as const;
export type Piece = keyof typeof pieces;
/** 月亮那張圖集。 */
export const moons = {
  moonFull: { u: 0.00568, v: 0.44718, w: 0.32315, h: 0.54343, ratio: 0.98272 },
  moonFrost: { u: 0.33452, v: 0.44718, w: 0.32599, h: 0.54343, ratio: 0.99136 },
  moonDark: { u: 0.66619, v: 0.44718, w: 0.32741, h: 0.54343, ratio: 0.99568 },
  chunkFull: { u: 0.00568, v: 0.01174, w: 0.29261, h: 0.42606, ratio: 1.13499 },
  chunkDark: { u: 0.30398, v: 0.01056, w: 0.29972, h: 0.42723, ratio: 1.15934 },
  chips: { u: 0.60938, v: 0.17723, w: 0.21023, h: 0.26056, ratio: 1.33333 },
} as const;
