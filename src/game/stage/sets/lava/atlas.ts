// 由 art/scenes/lava/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  fountain: { u: 0.00455, v: 0.09471, w: 0.23636, h: 0.89648, ratio: 0.51106 },
  column: { u: 0.24545, v: 0.09692, w: 0.2108, h: 0.89427, ratio: 0.4569 },
  cloud: { u: 0.4608, v: 0.59912, w: 0.50341, h: 0.39207, ratio: 2.48876 },
  shard: { u: 0.4608, v: 0.27753, w: 0.20852, h: 0.31278, ratio: 1.29225 },
  boulder: { u: 0.67386, v: 0.32489, w: 0.26364, h: 0.26542, ratio: 1.92531 },
  slab: { u: 0.4608, v: 0.13546, w: 0.26591, h: 0.13326, ratio: 3.86777 },
  vent: { u: 0.73125, v: 0.14537, w: 0.13636, h: 0.12335, ratio: 2.14286 },
  rocks: { u: 0.4608, v: 0.00991, w: 0.14034, h: 0.11674, ratio: 2.33019 },
} as const;
export type Piece = keyof typeof pieces;
