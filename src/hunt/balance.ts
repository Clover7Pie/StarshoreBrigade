import type { BossId } from './roster';

export const maxCharge = 20;

// 每席各階生命基準與固定增減。三欄依序為 2、3、4 人；1 人沿用 2 人那一欄。
const stages = [204, 162, 114, 60, 0];
const perSeatOffsets: Partial<Record<BossId, readonly [number, number, number]>> = {
  crab: [7, 6, 0],
  dragon: [-11, 0, 0],
  lava: [-12, -16, -17],
  frost: [-20, -15, -18],
  forest: [0, -16, -13],
  thunder: [5, 6, 8],
  sand: [10, 3, 0],
  silk: [20, 12, 0],
  stone: [-4, -14, -16],
  eclipse: [0, 5, 3],
};

// 1 人局沿用 2 人那一欄；個別首領機制在一個人時明顯偏易或偏難，再另外調整。
const soloAdjust: Partial<Record<BossId, number>> = { silk: 60 };

export function formHP(form: number, crew: number, boss?: BossId) {
  if (form === 4) return 0;
  const offset = boss ? (perSeatOffsets[boss]?.[Math.max(0, crew - 2)] ?? 0) + (crew === 1 ? soloAdjust[boss] ?? 0 : 0) : 0;
  return (stages[form] + offset) * crew;
}

export function formAt(life: number, crew: number, boss?: BossId) {
  return life <= formHP(3, crew, boss) ? 3 :
    life <= formHP(2, crew, boss) ? 2 : life <= formHP(1, crew, boss) ? 1 : 0;
}

export const thunderComboPerSeat = 7;
