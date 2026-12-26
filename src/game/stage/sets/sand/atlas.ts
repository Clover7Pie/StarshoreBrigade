// 由 art/scenes/sand/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
  obelisk: { u: 0.00455, v: 0.04936, w: 0.14432, h: 0.94206, ratio: 0.28929 },
  column: { u: 0.15341, v: 0.05794, w: 0.15511, h: 0.93348, ratio: 0.31379 },
  wall: { u: 0.31307, v: 0.66845, w: 0.53466, h: 0.32296, ratio: 3.12625 },
  paw: { u: 0.31307, v: 0.43455, w: 0.28466, h: 0.22532, ratio: 2.38571 },
  blocks: { u: 0.60227, v: 0.48605, w: 0.27784, h: 0.17382, ratio: 3.01852 },
  drum: { u: 0.31307, v: 0.26717, w: 0.22216, h: 0.1588, ratio: 2.64189 },
  dune: { u: 0.31307, v: 0.13734, w: 0.59148, h: 0.12124, ratio: 9.21239 },
  stones: { u: 0.31307, v: 0.00966, w: 0.24602, h: 0.1191, ratio: 3.9009 },
} as const;
export type Piece = keyof typeof pieces;
