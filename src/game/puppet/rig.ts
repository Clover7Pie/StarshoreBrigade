// 共用骨架。座標是母圖像素（1172×1342），新角色的母圖照同一個姿勢畫就能沿用；
// 不同的地方寫在角色自己的資料裡（見 art/characters/README.md），不要改這裡。
import type { RigSpec } from './types';

/** 看得到位置的骨頭，測試用它們檢查動作接不接得順。 */
export const bones = ['hip', 'waist', 'chest', 'head', 'shoulderN', 'elbowN', 'wristN', 'shoulderF', 'elbowF', 'wristF', 'handF', 'kneeN', 'footN', 'kneeF', 'footF', 'sword'] as const;
export type Bone = typeof bones[number];

export const sharedRig: RigSpec = {
  ground: 1318, middle: 695, tall: 1316,
  joint: {
    hip: [695, 690], waist: [697, 566], neck: [668, 318],
    shoulderN: [568, 407], wristN: [392, 650], shoulderF: [780, 402], wristF: [945, 652],
    hipN: [612, 690], ankleN: [492, 1210], hipF: [763, 690], ankleF: [800, 1210],
    ballN: [489, 1312], ballF: [880, 1312],
  },
  fold: { armN: .455, armF: .48, legN: .475, legF: .475 },
  bend: { arm: 46, leg: 66 },
  hipLine: { near: [[556, 650], [694, 724]], far: [[694, 724], [815, 655]], split: [[694, 724], [689, 760], [680, 850], [665, 1342]], band: [-38, 42] },
  spine: [612, 448],
  twist: { x: [560, 700, 792], y: [585, 430], far: -.35 },
  bag: { pivot: [604, 642], mass: [548, 700] },
  hair: { pivot: [668, 110], from: 120, to: 330 },
  chains: {
    tail1: { curve: [[572, 330], [500, 338], [430, 358], [350, 378], [270, 362], [190, 345], [110, 365], [30, 402]], links: 11, on: 'chest', gravity: 900, air: 7.5, inertia: .24, stiff: .11, bend: .3, most: 1.35, lock: 1, wave: 1, phase: 0 },
    tail2: { curve: [[556, 348], [520, 380], [470, 420], [400, 462], [310, 475], [220, 465], [140, 485], [60, 548]], links: 11, on: 'chest', gravity: 1000, air: 7, inertia: .24, stiff: .11, bend: .3, most: 1.3, lock: 1, wave: 1, phase: 1.9 },
    braid: { curve: [[606, 238], [573, 247], [507, 260], [440, 260], [387, 253], [300, 237], [240, 253], [167, 280]], links: 9, on: 'head', gravity: 2300, air: 4.2, inertia: .22, stiff: .16, bend: .32, most: 1.35, follow: .24, lock: 1, wave: .45, phase: 3.1 },
    coatN: { curve: [[622, 640], [602, 720], [568, 820], [528, 928]], links: 5, on: 'hips', gravity: 2600, air: 1.5, inertia: .22, stiff: .3, bend: .24, most: 1, lock: .6, wave: .3, phase: .8, leg: 'N' },
    coatF: { curve: [[796, 640], [812, 725], [830, 820], [846, 930]], links: 5, on: 'hips', gravity: 2600, air: 1.5, inertia: .22, stiff: .3, bend: .24, most: 1, lock: .6, wave: .3, phase: 2.2, leg: 'F' },
  },
  layers: [
    { slot: 'tail2', skin: 'chain' }, { slot: 'tail1', skin: 'chain' },
    { slot: 'guardB', skin: 'armF' }, { slot: 'handF', skin: 'handF' }, { slot: 'armF', skin: 'armF' },
    { slot: 'strapB', skin: 'strap' }, { slot: 'hairB', skin: 'head', depth: [-5, 2, .75] }, { slot: 'collarB', skin: 'torso' }, { slot: 'neck', skin: 'neck' },
    { slot: 'legF', skin: 'body' }, { slot: 'body', skin: 'body' },
    { slot: 'coatF', skin: 'chain' }, { slot: 'coatN', skin: 'chain', cast: [7, 5, .26] },
    { slot: 'bag', skin: 'bag', cast: [8, 6, .32] }, { slot: 'wrap', skin: 'torso', cast: [3, 10, .3] }, { slot: 'braid', skin: 'chain', cast: [6, 14, .25] },
    { slot: 'face', skin: 'head', depth: [5, 4, 0], cast: [2, 15, .4] }, { slot: 'hairF', skin: 'head', depth: [8, 6, 1], cast: [4, 13, .24] },
    { slot: 'cuffB', skin: 'armN' }, { slot: 'handN', skin: 'handN', cast: [8, 12, .3] }, { slot: 'sleeveN', skin: 'armN', cast: [9, 13, .34] },
    { slot: 'sword', skin: 'sword', cast: [12, 18, .26] }, { slot: 'fingers', skin: 'handN' },
  ],
};
