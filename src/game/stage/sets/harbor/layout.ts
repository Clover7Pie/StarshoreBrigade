// 港口的擺設：什麼東西放在哪。單位公尺，x 往右、z 越大越靠近鏡頭，海在 z 小的那一邊。
// 港口畫面用同一份資料決定名牌貼在哪、手指點到哪一棟，所以這裡不能引用 3D 的東西。
import { type Piece, pieces } from './atlas';

export const shore = -17, edge = 12.5, terrace = 3.2, water = -1.1;

/** 一塊立著的手繪圖。`y` 是底邊離地多高，`bend` 是隨風晃的幅度（公尺）。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly y?: number; readonly flip?: boolean; readonly bend?: number; /** 能點的建築。 */ readonly id?: BuildingId }
export type BuildingId = 'guild' | 'forge' | 'codex' | 'dock';
export const buildingIds: readonly BuildingId[] = ['guild', 'forge', 'codex', 'dock'];

export const buildings: Readonly<Record<BuildingId, Card>> = {
  guild: { id: 'guild', piece: 'guild', x: -9, z: -13.5, wide: 8.8 },
  forge: { id: 'forge', piece: 'forge', x: -3.7, z: -16, wide: 7.4 },
  codex: { id: 'codex', piece: 'codex', x: 5.6, z: -15.4, wide: 6.9 },
  // 站在水邊自己的木台上，台面和石板地一樣高。
  dock: { id: 'dock', piece: 'dock', x: 11.6, z: -17.3, wide: 7.8, y: -.92 },
};
export const ship: Card = { piece: 'ship', x: 20.5, z: -27, wide: 12.5, y: -2.1 };

export const props: readonly Card[] = [
  { piece: 'tree', x: -16.2, z: -15.4, wide: 6.2, bend: .09 }, { piece: 'bent', x: -14.4, z: -12, wide: 4.4, bend: .09 },
  { piece: 'tree', x: 1.7, z: -16.6, wide: 3.4, bend: .06, flip: true }, { piece: 'bent', x: 17.4, z: -14.6, wide: 4.6, bend: .09, flip: true },
  { piece: 'bush', x: -5.2, z: -12.7, wide: 1.6, bend: .02 }, { piece: 'bed', x: -13.4, z: -9.4, wide: 4.2, bend: .02 }, { piece: 'bed', x: 13.6, z: -9.8, wide: 4.2, bend: .02, flip: true },
  { piece: 'cart', x: 12.4, z: -12.6, wide: 2.9 }, { piece: 'crates', x: 8.6, z: -13.2, wide: 1.9 }, { piece: 'bench', x: -11.2, z: -6.2, wide: 2.4 },
  { piece: 'lamp', x: -5.3, z: -9.4, wide: .74 }, { piece: 'lamp', x: 2.3, z: -9.4, wide: .74 }, { piece: 'lamp', x: -10.2, z: -2.6, wide: .74 }, { piece: 'lamp', x: 10.2, z: -2.6, wide: .74 },
];

/** 露台階梯兩側花台上的花，從標題往外看時當近景。 */
export const terraceProps: readonly Card[] = [-1, 1].map(side => ({ piece: 'bush', x: side * 3.75, z: edge + .3, y: 3.62, wide: 1.55, bend: .015, flip: side > 0 }));

export const tallOf = ({ piece, wide }: Card) => wide / pieces[piece].ratio;
/** 一張圖上的某一點（左右 0～1、由下往上 0～1）在場景裡的位置。 */
export function spotOn(card: Card, across: number, up: number): [number, number, number] {
  return [card.x + ((card.flip ? 1 - across : across) - .5) * card.wide, (card.y ?? 0) + up * tallOf(card), card.z];
}

/** 會亮的地方：在圖上的位置、光暈半徑（公尺）、多亮。`fire` 會跳動。 */
export interface Lit { readonly on: Card; readonly at: readonly [number, number]; readonly size: number; readonly power: number; readonly kind?: 'fire' | 'beacon' }
export const lights: readonly Lit[] = [
  ...([[.252, .505], [.647, .505], [.152, .245], [.75, .245], [.905, .43], [.905, .23]] as const).map(at => ({ on: buildings.guild, at, size: 1.15, power: .5 })),
  { on: buildings.forge, at: [.555, .27], size: 2.5, power: 1, kind: 'fire' }, { on: buildings.forge, at: [.125, .285], size: 1, power: .5 }, { on: buildings.forge, at: [.876, .285], size: 1, power: .5 },
  { on: buildings.codex, at: [.33, .33], size: 1.7, power: .55 }, { on: buildings.codex, at: [.857, .33], size: 1.7, power: .55 }, { on: buildings.codex, at: [.585, .875], size: 1.5, power: .9, kind: 'beacon' },
  { on: buildings.dock, at: [.262, .555], size: 1.3, power: .9 }, { on: buildings.dock, at: [.21, .29], size: 1, power: .5 }, { on: buildings.dock, at: [.595, .505], size: 1, power: .5 },
  { on: ship, at: [.97, .42], size: 1.8, power: .8 }, { on: ship, at: [.8, .37], size: 1.8, power: .5 },
  ...props.filter(({ piece }) => piece === 'lamp').map(on => ({ on, at: [.5, .86] as const, size: 1.15, power: .9 })),
];
