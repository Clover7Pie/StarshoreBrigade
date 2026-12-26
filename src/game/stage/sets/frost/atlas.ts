// 由 art/scenes/frost/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  tree: { u: 0.00455, v: 0.01196, w: 0.19659, h: 0.97935, ratio: 0.38402 },
  pillar: { u: 0.20568, v: 0.02283, w: 0.2, h: 0.96848, ratio: 0.39506 },
  crystal: { u: 0.41023, v: 0.58478, w: 0.35114, h: 0.40652, ratio: 1.65241 },
  boulder: { u: 0.41023, v: 0.2913, w: 0.2375, h: 0.28478, ratio: 1.59542 },
  slab: { u: 0.65227, v: 0.36304, w: 0.28409, h: 0.21304, ratio: 2.55102 },
  shard: { u: 0.41023, v: 0.11304, w: 0.09886, h: 0.16957, ratio: 1.11538 },
  stones: { u: 0.51364, v: 0.15435, w: 0.15909, h: 0.12826, ratio: 2.37288 },
  drift: { u: 0.67727, v: 0.20435, w: 0.25114, h: 0.07826, ratio: 6.13889 },
} as const;
export type Piece = keyof typeof pieces;
